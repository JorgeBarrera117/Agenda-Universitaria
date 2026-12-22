import type { ScheduleSlot } from '../../schedule/types';
import type { Subject } from '../../subjects/types';
import type { AppSettings } from '../../settings/types';
import type { AgendaEvent } from '../../agenda/types';
import { buildAgendaReminders, momentOn } from '../../agenda/services/agendaNotifications.ts';
import { addDaysToKey, fromDateKey, holidayKeysBetween, relativeDayLabel, scheduleWeekday, toDateKey } from '../../agenda/utils/agendaDates.ts';
import type { WeatherForReminders } from '../../weather/types';
import { buildDailySummaries, buildWeatherSummaries, describeSlot, leadMinutes } from '../../../shared/services/notificationTexts.ts';

/**
 * Centro de avisos de la campana (ADR 044). Solo funciones puras que reciben los datos y la hora:
 * - «Lo que viene»: los mismos avisos que programa el servicio de notificaciones, de hoy a 7 días.
 * - «Pendiente»: tareas vencidas sin hacer y cumpleaños de hoy.
 */

/** Días hacia adelante que muestra «Lo que viene» (hoy cuenta). */
export const ALERT_CENTER_DAYS = 7;

export type UpcomingAlertKind = 'class' | 'summary' | 'agenda';

export interface UpcomingAlert {
  /** Estable entre dibujos (para la lista y para «visto»). */
  id: string;
  at: Date;
  kind: UpcomingAlertKind;
  title: string;
  body: string;
  /** Evento de la agenda que abre al tocarlo. */
  eventId?: string;
  /** Tipo y título del evento, para la etiqueta «Agenda · Tipo» y su ícono. */
  eventType?: AgendaEvent['type'];
  eventTitle?: string;
  /** Clase del horario (avisos de clase). */
  slotId?: string;
  /** Día del aviso (clase o resumen), "YYYY-MM-DD". */
  dateKey?: string;
  subject?: Subject;
}

export interface PendingItem {
  /** Cambia si cambia el motivo (otra fecha, otro día): así vuelve a encender el punto. */
  id: string;
  kind: 'overdue' | 'birthday';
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
  // Con el clima activo, el resumen dice lo mismo que la notificación (ADR 052)
  const weatherSummaries = buildWeatherSummaries([...slots], [...subjects], settings, weather, now);

  for (let offset = 0; offset < days; offset += 1) {
    const dateKey = addDaysToKey(todayKey, offset);
    // Un día libre no avisa de clases ni del resumen (igual que el servicio de notificaciones)
    if (holidays.has(dateKey)) continue;
    const weekday = scheduleWeekday(dateKey);
    const summary = weatherSummaries.find((item) => item.dateKey === dateKey) ?? summaries.find((item) => item.weekday === weekday);
    if (summary) {
      const time = `${String(summary.hour).padStart(2, '0')}:${String(summary.minute).padStart(2, '0')}`;
      alerts.push({ id: `summary:${dateKey}`, at: fromDateKey(dateKey, time), kind: 'summary', title: summary.title, body: summary.body, dateKey });
    }
    for (const slot of slots) {
      if (slot.dayOfWeek !== weekday) continue;
      const { subject, before, start } = describeSlot(slot, [...subjects], settings);
      if (settings.notify15MinBefore) {
        alerts.push({
          id: `class:${slot.id}:${dateKey}:before`,
          at: momentOn(dateKey, slot.startTime || '08:00', leadMinutes(settings)),
          kind: 'class',
          ...before,
          subject,
          slotId: slot.id,
          dateKey,
        });
      }
      if (settings.notifyAtClassStart) {
        alerts.push({ id: `class:${slot.id}:${dateKey}:start`, at: momentOn(dateKey, slot.startTime || '08:00'), kind: 'class', ...start, subject, slotId: slot.id, dateKey });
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
        subject,
      };
    });
  return [...birthdays, ...overdue];
}

/** ¿Hay algo en «Pendiente» que no estaba la última vez que se abrió la campana? */
export function hasUnseenPending(items: readonly PendingItem[], seenIds: ReadonlySet<string>): boolean {
  return items.some((item) => !seenIds.has(item.id));
}

export interface AlertDayGroup {
  /** «Hoy», «Mañana» o «Jueves 18 de diciembre». */
  label: string;
  dateKey: string;
  alerts: UpcomingAlert[];
}

/** Agrupa «Lo que viene» por día. */
export function groupAlertsByDay(alerts: readonly UpcomingAlert[], todayKey: string, longLabel: (key: string) => string): AlertDayGroup[] {
  const groups: AlertDayGroup[] = [];
  for (const alert of alerts) {
    const dateKey = toDateKey(alert.at);
    let group = groups.find((g) => g.dateKey === dateKey);
    if (!group) {
      const relative = relativeDayLabel(dateKey, todayKey);
      group = { dateKey, label: relative === 'Hoy' || relative === 'Mañana' ? relative : longLabel(dateKey), alerts: [] };
      groups.push(group);
    }
    group.alerts.push(alert);
  }
  return groups;
}

/** A dónde lleva tocar un aviso: la ficha del evento, la de la materia (clase) o el Horario (resumen). */
export type AlertTarget = { kind: 'event'; id: string } | { kind: 'subject'; id: string } | { kind: 'schedule' } | { kind: 'campus' };

export function alertTarget(alert: Pick<UpcomingAlert, 'eventId' | 'subject' | 'kind'>): AlertTarget {
  if (alert.eventId) return { kind: 'event', id: alert.eventId };
  if (alert.kind === 'class' && alert.subject) return { kind: 'subject', id: alert.subject.id };
  return { kind: 'schedule' };
}
