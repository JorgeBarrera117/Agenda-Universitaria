import {
  AGENDA_ALERT_LEADS,
  AGENDA_ALERT_MINUTES,
  AGENDA_DAILY_DAYS,
  AGENDA_MAX_ALERTS,
  AGENDA_MAX_REMIND_AT,
  AGENDA_REMINDER_LEADS,
  type AgendaAlertLead,
  type AgendaDailyReminder,
  type AgendaEvent,
  type AgendaReminderLead,
} from '../types/index.ts';
import { addDaysToKey, fromDateKey, isDateKey, isTimeValue, nextYearlyKey, toDateKey } from './agendaDates.ts';

/**
 * Avisos de un evento (ADR 043): varios a la vez, en un día y hora concretos y uno diario hasta el
 * evento. Solo funciones puras; las usan el formulario, la ficha, las copias y el servicio de avisos.
 */

/** Hora que se usa cuando el evento no tiene hora. */
export const AGENDA_DEFAULT_TIME = '08:00';

/** Para las versiones que solo conocen `remind`, el aviso nuevo más parecido sin avisar tarde. */
const COMPATIBLE: Record<AgendaAlertLead, Exclude<AgendaReminderLead, 'none'>> = {
  at: 'at',
  '15m': '1h',
  '30m': '1h',
  '1h': '1h',
  '3h': '1d',
  '1d': '1d',
  '2d': '2d',
  '3d': '2d',
  '1w': '2d',
};

const isLegacy = (lead: AgendaAlertLead): lead is Exclude<AgendaReminderLead, 'none'> =>
  (AGENDA_REMINDER_LEADS as readonly string[]).includes(lead);

/** Ordena (del más cercano al más lejano), quita repetidos y valores desconocidos y limita. */
export function cleanAlertLeads(leads: readonly unknown[]): AgendaAlertLead[] {
  return AGENDA_ALERT_LEADS.filter((lead) => leads.includes(lead)).slice(0, AGENDA_MAX_ALERTS);
}

/**
 * El `remind` que se guarda junto a `reminders`: el primer aviso que entienden las versiones
 * anteriores o, si no hay ninguno, el más parecido que avise antes.
 */
export function compatibleLead(leads: readonly AgendaAlertLead[]): AgendaReminderLead {
  if (leads.length === 0) return 'none';
  return leads.find(isLegacy) ?? COMPATIBLE[leads[0]];
}

/** Lo que se guarda en el evento para una lista de avisos: `remind` compatible y `reminders` si hace falta. */
export function alertFields(leads: readonly AgendaAlertLead[]): Pick<AgendaEvent, 'remind' | 'reminders'> {
  const clean = cleanAlertLeads(leads);
  const remind = compatibleLead(clean);
  // Un solo aviso clásico: basta `remind`, igual que antes
  const needsList = clean.length > 1 || (clean.length === 1 && clean[0] !== remind);
  return { remind, reminders: needsList ? clean : undefined };
}

/**
 * Avisos de un evento. `reminders` manda mientras `remind` siga siendo su versión compatible; si otra
 * versión (o la nativa) cambió `remind`, gana ese cambio.
 */
export function eventAlertLeads(event: Pick<AgendaEvent, 'remind' | 'reminders'>): AgendaAlertLead[] {
  const list = event.reminders ? cleanAlertLeads(event.reminders) : [];
  if (list.length > 0 && compatibleLead(list) === event.remind) return list;
  return event.remind === 'none' ? [] : [event.remind];
}

/** "YYYY-MM-DDTHH:mm" válido. */
export function isRemindAt(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  const day = value.slice(0, 10);
  // El día debe existir de verdad (un 30 de febrero no pasa a marzo)
  return isDateKey(day) && toDateKey(fromDateKey(day)) === day && isTimeValue(value.slice(11));
}

/** Ordena, quita repetidos e inválidos y limita los avisos con día y hora. */
export function cleanRemindAt(values: readonly unknown[]): string[] {
  return [...new Set(values.filter(isRemindAt))].sort().slice(0, AGENDA_MAX_REMIND_AT);
}

/** «Avisarme cada día» válido (días de la lista y hora "HH:mm"), o undefined. */
export function cleanDailyReminder(value: unknown): AgendaDailyReminder | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { days, time } = value as Record<string, unknown>;
  if (typeof days !== 'number' || !AGENDA_DAILY_DAYS.includes(days) || !isTimeValue(time)) return undefined;
  return { days, time };
}

/** Fecha que cuenta para avisar: la de este año o el próximo si el evento se repite cada año. */
export function effectiveDate(event: Pick<AgendaEvent, 'date' | 'yearly'>, todayKey: string): string {
  return event.yearly ? nextYearlyKey(event.date, todayKey) : event.date;
}

export type AgendaAlertKind = 'lead' | 'at' | 'daily';

export interface AgendaAlertMoment {
  at: Date;
  kind: AgendaAlertKind;
  /** Distingue los avisos de un mismo evento (para su id de notificación). */
  key: string;
}

/**
 * Momentos en que avisa un evento después de `now`, sin repetir el mismo minuto. Un día libre no avisa
 * y lo ya completado tampoco. Sin hora, el evento cuenta como a las 08:00.
 */
export function alertMoments(event: AgendaEvent, now: Date): AgendaAlertMoment[] {
  if (event.type === 'holiday' || event.done) return [];
  const date = effectiveDate(event, toDateKey(now));
  const eventAt = fromDateKey(date, event.time || AGENDA_DEFAULT_TIME);
  const moments: AgendaAlertMoment[] = [];
  for (const lead of eventAlertLeads(event)) {
    moments.push({ at: new Date(eventAt.getTime() - AGENDA_ALERT_MINUTES[lead] * 60_000), kind: 'lead', key: lead });
  }
  for (const value of cleanRemindAt(event.remindAt ?? [])) {
    moments.push({ at: fromDateKey(value.slice(0, 10), value.slice(11)), kind: 'at', key: value });
  }
  const daily = cleanDailyReminder(event.dailyReminder);
  if (daily) {
    for (let offset = daily.days; offset >= 0; offset -= 1) {
      const day = addDaysToKey(date, -offset);
      const at = fromDateKey(day, daily.time);
      // El mismo día del evento, solo si avisa antes de que ocurra
      if (offset === 0 && at.getTime() >= eventAt.getTime()) continue;
      moments.push({ at, kind: 'daily', key: day });
    }
  }
  const seen = new Set<number>();
  return moments
    .filter((moment) => moment.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .filter((moment) => {
      const minute = Math.floor(moment.at.getTime() / 60_000);
      if (seen.has(minute)) return false;
      seen.add(minute);
      return true;
    });
}

/** Resumen corto de los avisos para la tarjeta: «1 día antes», «1 día antes y 2 más», «cada día» o null. */
export function alertSummary(event: AgendaEvent, labels: Record<AgendaAlertLead, string>): string | null {
  const leads = eventAlertLeads(event);
  const dates = event.remindAt?.length ?? 0;
  const parts = [...leads.map((lead) => labels[lead].toLowerCase()), ...(event.dailyReminder ? ['cada día'] : []), ...(dates ? ['en una fecha elegida'] : [])];
  if (parts.length === 0) return null;
  const more = leads.length + (event.dailyReminder ? 1 : 0) + dates - 1;
  return more > 0 ? `${parts[0]} y ${more} más` : parts[0];
}
