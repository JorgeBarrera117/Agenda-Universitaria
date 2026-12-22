import type { ScheduleSlot } from '../../features/schedule/types';
import type { Subject } from '../../features/subjects/types';
import type { AppSettings } from '../../features/settings/types';
import type { WeatherForReminders } from '../../features/weather/types';
import { daySummaryWeather } from '../../features/weather/utils/weather.ts';
import { describeSlotLocation, isSlotVirtual } from '../../features/schedule/utils/slotModality.ts';
import { addDaysToKey, scheduleWeekday, toDateKey } from '../../features/agenda/utils/agendaDates.ts';
import { effectiveDate } from '../../features/agenda/utils/agendaAlerts.ts';
import { AGENDA_TYPE_LABEL, type AgendaEvent, type AgendaEventType } from '../../features/agenda/types/index.ts';
import { formatClockTime, formatTimeRange } from '../utils/timeFormat.ts';

/**
 * Textos de los avisos de clase y del resumen del día. Solo funciones puras: las usan el servicio de
 * notificaciones (lo que suena) y el panel de avisos de la campana (lo que se ve), así dicen lo mismo.
 */

/** Minutos de anticipación del aviso «antes de la clase» (Ajustes → Notificaciones). */
export function leadMinutes(settings: Pick<AppSettings, 'reminderLeadMinutes'>): number {
  return settings.reminderLeadMinutes ?? 15;
}

/** «15 min» o «1 h», como en las fichas de «¿Cuánto antes?». */
export function leadLabel(minutes: number): string {
  return minutes === 60 ? '1 h' : `${minutes} min`;
}

/** Ids de los resúmenes del día: por encima de los de las clases (máx. 999 992), uno por día. */
const DAILY_SUMMARY_ID_BASE = 1_000_000;

/** Lo que lleva el aviso del resumen en vez del id de una actividad: al tocarlo se abre el resumen de hoy. */
export const DAY_SUMMARY_LINK = 'resumen:hoy';

/** Resumen del día: un aviso por cada día con clases, a la hora elegida (Android y escritorio). */
export function buildDailySummaries(
  slots: ScheduleSlot[],
  subjects: Subject[],
  settings: AppSettings
): { id: number; weekday: number; hour: number; minute: number; title: string; body: string }[] {
  if (!settings.dailySummaryEnabled) return [];
  const [hour, minute] = (settings.dailySummaryTime || '07:00').split(':').map(Number);
  const summaries = [];
  for (let day = 1; day <= 7; day++) {
    const daySlots = slots.filter((slot) => slot.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (daySlots.length === 0) continue;
    const items = daySlots.map((slot) => {
      const name = subjects.find((s) => s.id === slot.subjectId)?.name || 'Clase';
      return `${formatClockTime(slot.startTime, settings.timeFormat)} ${name}`;
    });
    const shown = items.slice(0, 4).join(' · ');
    const rest = items.length > 4 ? ` y ${items.length - 4} más` : '';
    summaries.push({
      id: DAILY_SUMMARY_ID_BASE + day,
      weekday: day,
      hour,
      minute,
      title: `Hoy tienes ${daySlots.length} ${daySlots.length === 1 ? 'clase' : 'clases'}`,
      body: `${shown}${rest}`,
    });
  }
  return summaries;
}

/** Cómo se cuenta cada tipo en «2 clases, 1 examen y 1 tarea». */
const TYPE_COUNT: Record<Exclude<AgendaEventType, 'holiday'>, [string, string]> = {
  exam: ['examen', 'exámenes'],
  lesson: ['lección', 'lecciones'],
  forum: ['foro', 'foros'],
  task: ['tarea', 'tareas'],
  reminder: ['recordatorio', 'recordatorios'],
  birthday: ['cumpleaños', 'cumpleaños'],
};

/** «2 clases, 1 examen y 1 tarea»; vacío si no hay nada. */
export function dayCounts(classes: number, events: readonly AgendaEvent[]): string {
  const parts = classes > 0 ? [`${classes} ${classes === 1 ? 'clase' : 'clases'}`] : [];
  for (const [type, [one, many]] of Object.entries(TYPE_COUNT)) {
    const count = events.filter((event) => event.type === type).length;
    if (count > 0) parts.push(`${count} ${count === 1 ? one : many}`);
  }
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : parts.join('');
}

/** Lo de la agenda que cae ese día, por hora (lo que no tiene hora, al final). Los días libres no cuentan. */
export function agendaOfDay(events: readonly AgendaEvent[], dateKey: string): AgendaEvent[] {
  return events
    .filter((event) => event.type !== 'holiday' && effectiveDate(event, dateKey) === dateKey)
    .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || a.title.localeCompare(b.title));
}

export interface DatedSummary {
  /** El mismo id que el resumen semanal de ese día: si uno ya salió hoy, el otro no se repite. */
  id: number;
  dateKey: string;
  weekday: number;
  hour: number;
  minute: number;
  title: string;
  body: string;
}

/**
 * Los resúmenes con fecha: los de los días con actividades en la agenda (ADR 054) o con pronóstico
 * (ADR 052). Al resumen de siempre le suman lo de la agenda, el clima y, si va a llover a la hora de una
 * clase presencial, el paraguas. Un día sin clases pero con actividades también tiene el suyo. Sin el
 * resumen del día activo, el paraguas llega solo, a la misma hora. Los días libres los descarta quien llama.
 */
export function buildDatedSummaries(
  slots: ScheduleSlot[],
  subjects: Subject[],
  events: readonly AgendaEvent[],
  settings: AppSettings,
  weather: WeatherForReminders | null,
  now: Date
): DatedSummary[] {
  const [hour, minute] = (settings.dailySummaryTime || '07:00').split(':').map(Number);
  const weekly = buildDailySummaries(slots, subjects, settings);
  const today = toDateKey(now);
  const summaries: DatedSummary[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const dateKey = addDaysToKey(today, offset);
    const weekday = scheduleWeekday(dateKey);
    const classes = slots.filter((slot) => slot.dayOfWeek === weekday).length;
    const agenda = settings.dailySummaryEnabled ? agendaOfDay(events, dateKey).filter((event) => !event.done) : [];
    if (classes === 0 && agenda.length === 0) continue;
    const { line, umbrella } = weather
      ? daySummaryWeather(slots, subjects, dateKey, weather.forecast, weather.adviseRain, settings.timeFormat)
      : { line: null, umbrella: null };
    const base = { id: DAILY_SUMMARY_ID_BASE + weekday, dateKey, weekday, hour, minute };
    const summary = weekly.find((item) => item.weekday === weekday);
    const climate = [line, umbrella].filter(Boolean).join(' ');
    const shown = agenda.slice(0, 3).map((event) => `${AGENDA_TYPE_LABEL[event.type]}: ${event.title}${event.time ? ` (${formatClockTime(event.time, settings.timeFormat)})` : ''}`);
    const agendaLine = `${shown.join(' · ')}${agenda.length > 3 ? ` y ${agenda.length - 3} más` : ''}`;
    if (settings.dailySummaryEnabled && (agendaLine || climate)) {
      summaries.push({ ...base, title: `Hoy tienes ${dayCounts(classes, agenda)}`, body: [summary?.body, agendaLine, climate].filter(Boolean).join('\n') });
    } else if (!summary && umbrella) summaries.push({ ...base, title: 'Hoy lleva paraguas', body: umbrella });
  }
  return summaries;
}

/** Textos comunes de los recordatorios de una clase: primero la hora y el aula, que es lo que se busca al recibirlos. */
export function describeSlot(slot: ScheduleSlot, subjects: Subject[], settings: AppSettings) {
  const subject = subjects.find((s) => s.id === slot.subjectId);
  const subjectName = subject?.name || 'Clase';
  // Lo que no se llenó (aula, código) no se menciona: «Sin asignar» no ayuda a llegar a la clase
  const place = describeSlotLocation(slot) ?? (isSlotVirtual(slot) ? 'Virtual' : null);
  const body = (when: string) => [when, place, subject?.code].filter(Boolean).join(' · ');
  return {
    subject,
    before: {
      title: `En ${leadLabel(leadMinutes(settings))}: ${subjectName}`,
      body: body(`Empieza a las ${formatClockTime(slot.startTime, settings.timeFormat)}`),
    },
    start: {
      title: `Empieza ${subjectName}`,
      body: body(formatTimeRange(slot.startTime, slot.endTime, settings.timeFormat)),
    },
  };
}

/** «15 min antes de cada clase y al empezar»; vacío si no avisa de las clases. */
export function classMomentsSentence(settings: Pick<AppSettings, 'notify15MinBefore' | 'notifyAtClassStart' | 'reminderLeadMinutes'>): string {
  const before = settings.notify15MinBefore ? `${leadLabel(leadMinutes(settings))} antes de cada clase` : '';
  if (!settings.notifyAtClassStart) return before;
  return before ? `${before} y al empezar` : 'al empezar cada clase';
}

/** Texto del aviso de prueba: dice los momentos que de verdad están elegidos. */
export function testNotificationBody(settings: AppSettings, scheduled: boolean): string {
  if (!scheduled) return 'Así se ven los avisos en este navegador.';
  const moments = classMomentsSentence(settings);
  return moments ? `Todo listo: te avisará ${moments}.` : 'Todo listo: así llegarán los avisos de tu agenda.';
}
