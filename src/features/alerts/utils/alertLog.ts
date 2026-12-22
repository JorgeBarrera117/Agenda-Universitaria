import type { AgendaEvent } from '../../agenda/types';
import type { CampusMoment, CampusNews } from '../../campus/types';
import type { ScheduleSlot } from '../../schedule/types';
import type { AppSettings } from '../../settings/types';
import type { Subject } from '../../subjects/types';
import type { WeatherForReminders } from '../../weather/types';
import type { AlertLogEntry } from '../types';
import { CAMPUS_NEWS_LABEL, campusNewsLine } from '../../campus/utils/campusNewsText.ts';
import { formatClockTime } from '../../../shared/utils/timeFormat.ts';
import { addDaysToKey, fromDateKey, relativeDayLabel, toDateKey } from '../../agenda/utils/agendaDates.ts';
import { effectiveDate } from '../../agenda/utils/agendaAlerts.ts';
import { ALERT_CENTER_DAYS, buildUpcomingAlerts, type UpcomingAlert } from './alertCenter.ts';

/**
 * Avisos que ya llegaron (ADR 054). Solo funciones puras:
 * - `arrivedAlerts`: qué avisos tocaron entre dos momentos, para guardarlos.
 * - `buildInbox`: lo guardado y las novedades del campus, repartidos entre hoy y el historial.
 */

/** Días que se conserva el historial. */
export const ALERT_LOG_DAYS = 30;

/** Desde cuándo buscar avisos: la última revisión, sin pasar de una semana. La primera vez, el día de hoy. */
export function deliveryStart(last: string | null, now: Date): Date {
  const today = toDateKey(now);
  const saved = last ? new Date(last) : null;
  if (!saved || Number.isNaN(saved.getTime())) return fromDateKey(today);
  const oldest = fromDateKey(addDaysToKey(today, 1 - ALERT_CENTER_DAYS));
  // Si el reloj del equipo se atrasó, se sigue desde ahora
  return new Date(Math.min(now.getTime(), Math.max(saved.getTime(), oldest.getTime())));
}

function toEntry(alert: UpcomingAlert): AlertLogEntry {
  return {
    // Los avisos de una clase («antes» y «al empezar») hablan de lo mismo: comparten fila
    id: alert.kind === 'class' ? `class:${alert.slotId}:${alert.dateKey}` : alert.kind === 'summary' ? alert.id : `agenda:${alert.eventId}:${alert.at.getTime()}`,
    kind: alert.kind,
    at: alert.at.toISOString(),
    dateKey: alert.dateKey,
    title: alert.title,
    body: alert.body,
    subjectId: alert.subject?.id,
    subjectName: alert.subject?.name,
    slotId: alert.slotId,
    startTime: alert.startTime,
    endTime: alert.endTime,
    place: alert.place,
    eventId: alert.eventId,
    eventType: alert.eventType,
    eventTitle: alert.eventTitle,
    eventDate: alert.eventDate,
    eventTime: alert.eventTime,
    eventPlace: alert.eventPlace,
  };
}

/** Los avisos cuya hora pasó después de `from` y hasta `now` (también con la app cerrada). */
export function arrivedAlerts(
  slots: readonly ScheduleSlot[],
  subjects: readonly Subject[],
  events: readonly AgendaEvent[],
  settings: AppSettings,
  from: Date,
  now: Date,
  weather: WeatherForReminders | null = null
): AlertLogEntry[] {
  if (from.getTime() >= now.getTime()) return [];
  const days = Math.round((fromDateKey(toDateKey(now)).getTime() - fromDateKey(toDateKey(from)).getTime()) / 86_400_000) + 1;
  const createdAt = new Map([...slots, ...events].map((item) => [item.id, item.createdAt]));
  const rows = new Map<string, AlertLogEntry>();
  for (const alert of buildUpcomingAlerts(slots, subjects, events, settings, from, days, weather)) {
    if (alert.at.getTime() > now.getTime()) break;
    // Lo que se creó después de esa hora no pudo avisar
    const created = createdAt.get(alert.slotId ?? alert.eventId ?? '');
    if (created && new Date(created).getTime() > alert.at.getTime()) continue;
    const entry = toEntry(alert);
    rows.set(entry.id, entry);
  }
  return [...rows.values()];
}

/** Una fila de la campana: un aviso que llegó o algo que cambió en el campus. */
export type InboxRow = { id: string; at: Date } & (
  | {
      type: 'alert';
      alert: UpcomingAlert;
      /** La actividad ya se marcó como hecha. */
      done: boolean;
      /** Su actividad o su materia ya no existe: la fila se lee, pero no abre nada. */
      gone: boolean;
    }
  | { type: 'campus'; news: CampusNews; event?: AgendaEvent; subject?: Subject }
  /** Muchas novedades de una sola actualización: una fila, para no tapar lo demás. */
  | { type: 'campusMany'; count: number; ids: string[] }
);

export interface InboxDay {
  dateKey: string;
  rows: InboxRow[];
}

export interface Inbox {
  today: InboxRow[];
  history: InboxDay[];
}

/** Novedades de una misma actualización que se muestran una por una. */
const CAMPUS_ROWS_AT_ONCE = 3;

function alertRow(entry: AlertLogEntry, subjects: readonly Subject[], events: ReadonlyMap<string, AgendaEvent>, todayKey: string): InboxRow {
  const event = entry.eventId ? events.get(entry.eventId) : undefined;
  const subjectId = event ? event.subjectId : entry.subjectId;
  const subject = subjectId ? subjects.find((item) => item.id === subjectId) : undefined;
  const at = new Date(entry.at);
  return {
    id: entry.id,
    at,
    type: 'alert',
    done: Boolean(event?.done),
    gone: entry.kind === 'agenda' ? !event : entry.kind === 'class' && !subject,
    alert: {
      ...entry,
      at,
      subject,
      // La actividad como está ahora: si cambió de fecha, la campana no repite la anterior
      ...(event && { eventType: event.type, eventTitle: event.title, eventDate: effectiveDate(event, todayKey), eventTime: event.time, eventPlace: event.place }),
    },
  };
}

function campusRows(news: readonly CampusNews[], subjects: readonly Subject[], events: ReadonlyMap<string, AgendaEvent>): InboxRow[] {
  const bySync = new Map<string, CampusNews[]>();
  for (const item of news) bySync.set(item.at, [...(bySync.get(item.at) ?? []), item]);
  const rows: InboxRow[] = [];
  for (const [at, items] of bySync) {
    if (items.length > CAMPUS_ROWS_AT_ONCE) {
      rows.push({ id: `campus:${at}`, at: new Date(at), type: 'campusMany', count: items.length, ids: items.map((item) => item.id) });
      continue;
    }
    for (const item of items) {
      const event = events.get(item.eventId);
      rows.push({ id: `campus:${item.id}`, at: new Date(at), type: 'campus', news: item, event, subject: subjects.find((subject) => subject.id === event?.subjectId) });
    }
  }
  return rows;
}

/** «vie 25 dic, 23:59», dentro de una frase. */
const momentText = (moment: CampusMoment, todayKey: string, format: AppSettings['timeFormat']): string =>
  `${relativeDayLabel(moment.date, todayKey).toLowerCase()}${moment.time ? `, ${formatClockTime(moment.time, format)}` : ''}`;

/** «Cambió de fecha · Cierra: mañana, 23:59 (antes, hoy, 23:59)». */
export function campusRowDetail(news: CampusNews, todayKey: string, format: AppSettings['timeFormat']): string {
  const line = campusNewsLine(news, (moment) => momentText(moment, todayKey, format));
  return `${CAMPUS_NEWS_LABEL[news.kind]} · ${line.label}: ${line.to}${line.from ? ` (antes: ${line.from})` : ''}`;
}

/** Hoy (lo último que llegó, primero) y los días anteriores, del más reciente al más viejo. */
export function buildInbox(log: readonly AlertLogEntry[], news: readonly CampusNews[], subjects: readonly Subject[], events: readonly AgendaEvent[], todayKey: string): Inbox {
  const byId = new Map(events.map((event) => [event.id, event]));
  const rows = [...log.map((entry) => alertRow(entry, subjects, byId, todayKey)), ...campusRows(news, subjects, byId)].sort((a, b) => b.at.getTime() - a.at.getTime());
  const inbox: Inbox = { today: [], history: [] };
  for (const row of rows) {
    const dateKey = toDateKey(row.at);
    if (dateKey >= todayKey) {
      inbox.today.push(row);
      continue;
    }
    const last = inbox.history[inbox.history.length - 1];
    if (last?.dateKey === dateKey) last.rows.push(row);
    else inbox.history.push({ dateKey, rows: [row] });
  }
  return inbox;
}
