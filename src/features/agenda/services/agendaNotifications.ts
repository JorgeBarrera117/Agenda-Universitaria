import type { Subject } from '../../subjects/types';
import { AGENDA_STUDY_DAYS, AGENDA_STUDY_LABEL, AGENDA_TYPE_LABEL, type AgendaEvent } from '../types/index.ts';
import { addDaysToKey, fromDateKey, holidayKeysBetween, relativeDayLabel, scheduleWeekday, toDateKey } from '../utils/agendaDates.ts';
import { alertMoments, effectiveDate } from '../utils/agendaAlerts.ts';

/**
 * Avisos de la agenda y días libres para el servicio de notificaciones (Android y escritorio).
 * Solo funciones puras: reciben los datos y la hora actual y devuelven qué avisar y cuándo.
 */

/** Días hacia adelante en que se buscan días libres para no avisar de clases. */
export const HOLIDAY_HORIZON_DAYS = 56;
/** Máximo de avisos de la agenda programados a la vez (los más cercanos; Android admite unos 500 en total). */
const MAX_AGENDA_REMINDERS = 150;

/** Hash de 32 bits estable para derivar ids numéricos de notificación. */
export function hash32(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash << 5) - hash + text.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export interface AgendaReminderSpec {
  id: number;
  /** Evento de la agenda: tocar el aviso abre su ficha. */
  eventId: string;
  at: Date;
  title: string;
  body: string;
  subject?: Subject;
  /** Grabación propia del evento (ADR 051). */
  sound?: string;
}

/** Avisos de tareas, exámenes y recordatorios que aún no pasaron, del más cercano al más lejano. */
export function buildAgendaReminders(events: readonly AgendaEvent[], subjects: readonly Subject[], now: Date): AgendaReminderSpec[] {
  const specs: AgendaReminderSpec[] = [];
  const todayKey = toDateKey(now);
  for (const event of events) {
    const moments = alertMoments(event, now);
    if (moments.length === 0) continue;
    const subject = event.subjectId ? subjects.find((s) => s.id === event.subjectId) : undefined;
    const date = effectiveDate(event, todayKey);
    const time = event.time ? ` a las ${event.time}` : '';
    const subjectPart = subject ? ` · ${subject.name}` : '';
    moments.forEach((moment, index) => {
      // "hoy", "mañana" o la fecha, vistos desde el momento del aviso
      const day = relativeDayLabel(date, toDateKey(moment.at)).toLowerCase();
      let title: string;
      let body: string;
      if (event.type === 'task') {
        title = `Tarea: ${event.title}`;
        body = `Vence ${day}${time}${subjectPart}`;
      } else if (event.type === 'exam') {
        title = `Examen: ${event.title}`;
        body = `Es ${day}${time}${subjectPart}${event.place ? ` · ${event.place}` : ''}`;
      } else if (event.type === 'lesson' || event.type === 'forum' || event.type === 'birthday') {
        title = `${AGENDA_TYPE_LABEL[event.type]}: ${event.title}`;
        body = `Es ${day}${time}${subjectPart}`;
      } else {
        title = event.title;
        body = `Recordatorio para ${day}${time}${subjectPart}`;
      }
      // El primer aviso conserva el id de siempre; los demás, uno propio por evento y momento
      const seed = index === 0 ? event.id : `${event.id}:${moment.kind}:${moment.key}`;
      specs.push({ id: 4_000_000 + (hash32(seed) % 10_000_000), eventId: event.id, at: moment.at, title, body, subject, sound: event.sound });
    });
  }
  // Avisos de repaso de los exámenes: N días antes, a las 18:00
  for (const event of events) {
    if (event.type !== 'exam' || event.done || !event.study?.length) continue;
    const subject = event.subjectId ? subjects.find((s) => s.id === event.subjectId) : undefined;
    for (const lead of event.study) {
      const days = AGENDA_STUDY_DAYS[lead];
      const at = fromDateKey(addDaysToKey(event.date, -days), '18:00');
      if (at.getTime() <= now.getTime()) continue;
      specs.push({
        eventId: event.id,
        id: 4_000_000 + (hash32(`${event.id}:study:${lead}`) % 10_000_000),
        at,
        title: `Repasa para: ${event.title}`,
        body: `El examen es en ${days === 1 ? '1 día' : `${days} días`}${subject ? ` · ${subject.name}` : ''} (${AGENDA_STUDY_LABEL[lead].toLowerCase()})`,
        subject,
        sound: event.sound,
      });
    }
  }
  return specs.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_AGENDA_REMINDERS);
}

/** Días libres ("YYYY-MM-DD") de hoy a HOLIDAY_HORIZON_DAYS adelante. */
export function upcomingHolidayKeys(events: readonly AgendaEvent[], now: Date): Set<string> {
  const today = toDateKey(now);
  return holidayKeysBetween(events, today, addDaysToKey(today, HOLIDAY_HORIZON_DAYS));
}

/** ¿Hay algún día libre próximo que caiga en ese día de la semana (1 = lunes … 7 = domingo)? */
export function holidayFallsOn(holidays: ReadonlySet<string>, weekday: number): boolean {
  for (const key of holidays) if (scheduleWeekday(key) === weekday) return true;
  return false;
}

/**
 * Fechas de las próximas semanas en ese día de la semana que NO son días libres. Android repite los
 * avisos de clase cada semana y no puede saltarse un día: si hay un día libre, esas clases se
 * programan fecha por fecha durante HOLIDAY_HORIZON_DAYS (se vuelve a calcular al abrir la app).
 */
export function classDatesSkippingHolidays(weekday: number, holidays: ReadonlySet<string>, now: Date): string[] {
  const today = toDateKey(now);
  const dates: string[] = [];
  for (let offset = 0; offset <= HOLIDAY_HORIZON_DAYS; offset += 1) {
    const key = addDaysToKey(today, offset);
    if (scheduleWeekday(key) === weekday && !holidays.has(key)) dates.push(key);
  }
  return dates;
}

/** Momento de un aviso en una fecha y hora, adelantado `minutesBefore` minutos. */
export function momentOn(dateKey: string, time: string, minutesBefore = 0): Date {
  return new Date(fromDateKey(dateKey, time).getTime() - minutesBefore * 60_000);
}
