import type { ScheduleSlot } from '../../schedule/types';
import type { Subject } from '../../subjects/types';
import type { AppSettings } from '../../settings/types';
import type { AgendaEvent } from '../../agenda/types';
import type { AlertKind } from '../types';
import { buildAgendaReminders, momentOn } from '../../agenda/services/agendaNotifications.ts';
import { effectiveDate } from '../../agenda/utils/agendaAlerts.ts';
import { AGENDA_TYPE_LABEL } from '../../agenda/types/index.ts';
import { describeSlotLocation, isSlotVirtual } from '../../schedule/utils/slotModality.ts';
import { formatClockTime, formatTimeRange } from '../../../shared/utils/timeFormat.ts';
import { addDaysToKey, fromDateKey, holidayKeysBetween, longDayLabel, relativeDayLabel, scheduleWeekday, toDateKey } from '../../agenda/utils/agendaDates.ts';
import type { WeatherForReminders } from '../../weather/types';
import { buildDailySummaries, buildDatedSummaries, describeSlot, leadMinutes } from '../../../shared/services/notificationTexts.ts';

/**
 * Centro de avisos de la campana (ADR 044 y 054). Solo funciones puras que reciben los datos y la hora:
 * - Los avisos que programa el servicio de notificaciones, de hoy a 7 días: de aquí sale cuándo llega
 *   el próximo y, cuando pasa su hora, lo que se guarda en la campana (alertLog.ts).
 * - «Pendiente»: tareas vencidas sin hacer y cumpleaños de hoy.
 */

/** Días hacia adelante en que se busca el próximo aviso (hoy cuenta). */
export const ALERT_CENTER_DAYS = 7;

export interface UpcomingAlert {
  /** Estable entre dibujos (para la lista y para «visto»). */
  id: string;
  at: Date;
  kind: AlertKind;
  title: string;
  body: string;
  /** Evento de la agenda que abre al tocarlo. */
  eventId?: string;
  /** Tipo y título del evento, para la etiqueta «Agenda · Tipo» y su ícono. */
  eventType?: AgendaEvent['type'];
  eventTitle?: string;
  /** Fecha del evento (no la del aviso) y su hora, para decir cuándo es visto desde hoy. */
  eventDate?: string;
  eventTime?: string;
  eventPlace?: string;
  /** Clase del horario (avisos de clase). */
  slotId?: string;
  startTime?: string;
  endTime?: string;
  /** Aula o plataforma de la clase, si la tiene. */
  place?: string;
  /** Día del aviso (clase o resumen), "YYYY-MM-DD". */
  dateKey?: string;
  subject?: Subject;
}

export interface PendingItem {
  /** Cambia si cambia el motivo (otra fecha, otro día): así vuelve a encender el punto. */
  id: string;
  kind: 'overdue' | 'birthday';
  /** El evento completo: «Hecha» y «Pasar a mañana» se deciden sin abrir su ficha. */
  event: AgendaEvent;
  title: string;
  detail: string;
  eventId: string;
  subject?: Subject;
}

/** Avisos que van a sonar desde `now` hasta el final del día `days - 1`, del más cercano al más lejano. */
export function buildUpcomingAlerts(
  slots: readonly ScheduleSlot[],
  subjects: readonly Subject[],
  events: readonly AgendaEvent[],
  settings: AppSettings,
  now: Date,
  days = ALERT_CENTER_DAYS,
  weather: WeatherForReminders | null = null
): UpcomingAlert[] {
  const todayKey = toDateKey(now);
  const lastKey = addDaysToKey(todayKey, days - 1);
  const end = fromDateKey(addDaysToKey(lastKey, 1));
  const alerts: UpcomingAlert[] = [];
  const holidays = holidayKeysBetween(events, todayKey, lastKey);
  const summaries = buildDailySummaries([...slots], [...subjects], settings);
  // Con clima o actividades ese día, el resumen dice lo mismo que la notificación (ADR 052 y 054)
  const datedSummaries = buildDatedSummaries([...slots], [...subjects], events, settings, weather, now);

  for (let offset = 0; offset < days; offset += 1) {
    const dateKey = addDaysToKey(todayKey, offset);
    // Un día libre no avisa de clases ni del resumen (igual que el servicio de notificaciones)
    if (holidays.has(dateKey)) continue;
    const weekday = scheduleWeekday(dateKey);
    const summary = datedSummaries.find((item) => item.dateKey === dateKey) ?? summaries.find((item) => item.weekday === weekday);
    if (summary) {
      const time = `${String(summary.hour).padStart(2, '0')}:${String(summary.minute).padStart(2, '0')}`;
      alerts.push({ id: `summary:${dateKey}`, at: fromDateKey(dateKey, time), kind: 'summary', title: summary.title, body: summary.body, dateKey });
    }
    for (const slot of slots) {
      if (slot.dayOfWeek !== weekday) continue;
      const { subject, before, start } = describeSlot(slot, [...subjects], settings);
      const shared = {
        kind: 'class' as const,
        subject,
        slotId: slot.id,
        dateKey,
        startTime: slot.startTime,
        endTime: slot.endTime,
        // Sin el edificio: aquí basta el aula, y completo está en la ficha
        place: describeSlotLocation({ ...slot, building: undefined }) ?? (isSlotVirtual(slot) ? 'Virtual' : undefined),
      };
      if (settings.notify15MinBefore) {
        alerts.push({
          id: `class:${slot.id}:${dateKey}:before`,
          at: momentOn(dateKey, slot.startTime || '08:00', leadMinutes(settings)),
          ...shared,
          ...before,
        });
      }
      if (settings.notifyAtClassStart) {
        alerts.push({ id: `class:${slot.id}:${dateKey}:start`, at: momentOn(dateKey, slot.startTime || '08:00'), ...shared, ...start });
      }
    }
  }

  for (const spec of buildAgendaReminders(events, subjects, now)) {
    const event = events.find((item) => item.id === spec.eventId);
    alerts.push({
      id: `agenda:${spec.id}`,
      at: spec.at,
      kind: 'agenda',
      title: spec.title,
      body: spec.body,
      eventId: spec.eventId,
      eventType: event?.type,
      eventTitle: event?.title,
      eventDate: event && effectiveDate(event, todayKey),
      eventTime: event?.time,
      eventPlace: event?.place,
      subject: spec.subject,
    });
  }

  return alerts
    .filter((alert) => alert.at.getTime() > now.getTime() && alert.at.getTime() < end.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Tareas vencidas sin hacer (de la más reciente a la más vieja) y cumpleaños de hoy. */
export function buildPendingItems(events: readonly AgendaEvent[], subjects: readonly Subject[], todayKey: string): PendingItem[] {
  const subjectOf = (event: AgendaEvent) => (event.subjectId ? subjects.find((s) => s.id === event.subjectId) : undefined);
  const birthdays = events
    .filter((event) => event.type === 'birthday' && event.date === todayKey)
    .map<PendingItem>((event) => ({
      id: `birthday:${event.id}:${todayKey}`,
      kind: 'birthday',
      title: event.title,
      detail: 'Es hoy',
      eventId: event.id,
      event,
      subject: subjectOf(event),
    }));
  const overdue = events
    .filter((event) => event.type === 'task' && !event.done && event.date < todayKey)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map<PendingItem>((event) => {
      const subject = subjectOf(event);
      return {
        id: `overdue:${event.id}:${event.date}`,
        kind: 'overdue',
        title: event.title,
        detail: `Venció ${relativeDayLabel(event.date, todayKey).toLowerCase()}${subject ? ` · ${subject.name}` : ''}`,
        eventId: event.id,
        event,
        subject,
      };
    });
  return [...birthdays, ...overdue];
}

/** ¿Hay algo en «Pendiente» que no estaba la última vez que se abrió la campana? */
export function hasUnseenPending(items: readonly PendingItem[], seenIds: ReadonlySet<string>): boolean {
  return items.some((item) => !seenIds.has(item.id));
}

/** A dónde lleva tocar un aviso: la ficha del evento, la de la materia (clase) o el resumen de ese día. */
export type AlertTarget = { kind: 'event' | 'subject'; id: string } | { kind: 'summary'; dateKey: string } | { kind: 'schedule' | 'agenda' | 'campus' | 'study' | 'campusLink' };

export function alertTarget(alert: Pick<UpcomingAlert, 'eventId' | 'subject' | 'kind' | 'dateKey'>): AlertTarget {
  if (alert.eventId) return { kind: 'event', id: alert.eventId };
  if (alert.kind === 'class' && alert.subject) return { kind: 'subject', id: alert.subject.id };
  if (alert.kind === 'summary' && alert.dateKey) return { kind: 'summary', dateKey: alert.dateKey };
  return { kind: 'schedule' };
}

/** «Resumen de hoy», «Resumen de ayer» o «Resumen del lunes 21 de diciembre». */
export function summaryTitle(dateKey: string, todayKey: string): string {
  const day = relativeDayLabel(dateKey, todayKey);
  if (day === 'Hoy' || day === 'Ayer') return `Resumen de ${day.toLowerCase()}`;
  return `Resumen del ${longDayLabel(dateKey).toLowerCase()}`;
}

export interface AlertRowText {
  title: string;
  detail: string;
  /** Segunda línea: la materia y el aula de la actividad, o el clima del resumen. */
  extra: string;
}

/**
 * Lo que dice una fila de la campana. No repite el texto de la notificación, que habla desde el momento
 * en que suena («En 15 min…», «Es mañana»): aquí se lee después, quizá otro día, y confundía.
 */
export function alertRowText(alert: UpcomingAlert, todayKey: string, settings: Pick<AppSettings, 'timeFormat'>): AlertRowText {
  const format = settings.timeFormat;
  if (alert.kind === 'class') {
    const range = alert.startTime && alert.endTime ? formatTimeRange(alert.startTime, alert.endTime, format) : '';
    return {
      title: alert.subject?.name ?? 'Clase',
      detail: [range, alert.place].filter(Boolean).join(' · '),
      extra: '',
    };
  }
  if (alert.kind === 'summary') {
    const counts = alert.title.replace(/^Hoy (tienes )?/, '');
    // El clima va en la última línea de la notificación; las clases y actividades se ven al abrirlo
    const climate = /^Clima: (.+?)(?:, lo más|\.)/m.exec(alert.body)?.[1];
    return { title: summaryTitle(alert.dateKey ?? todayKey, todayKey), detail: counts.charAt(0).toUpperCase() + counts.slice(1), extra: climate ?? '' };
  }
  const type = alert.eventType ? AGENDA_TYPE_LABEL[alert.eventType] : 'Evento';
  // «Repasa para: …» se conserva: no es el examen, es el aviso para estudiar
  const review = alert.title.startsWith('Repasa para');
  const when = alert.eventDate
    ? `${type}: ${alert.eventType !== 'task' ? '' : alert.eventDate < todayKey ? 'venció ' : 'vence '}${relativeDayLabel(alert.eventDate, todayKey).toLowerCase()}${alert.eventTime ? `, ${formatClockTime(alert.eventTime, format)}` : ''}`
    : alert.body;
  return {
    title: review ? alert.title : alert.eventTitle ?? alert.title,
    detail: when,
    extra: [alert.subject?.name, alert.eventPlace].filter(Boolean).join(' · '),
  };
}

/** «Próximo aviso: hoy, 07:45», para la cabecera del panel. */
export function nextAlertLabel(upcoming: readonly UpcomingAlert[], todayKey: string, format: AppSettings['timeFormat']): string {
  const next = upcoming[0];
  if (!next) return 'Sin avisos en 7 días';
  const time = `${String(next.at.getHours()).padStart(2, '0')}:${String(next.at.getMinutes()).padStart(2, '0')}`;
  return `Próximo aviso: ${relativeDayLabel(toDateKey(next.at), todayKey).toLowerCase()}, ${formatClockTime(time, format)}`;
}
