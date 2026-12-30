import type { AgendaEvent, AgendaRepeat } from '../types';
import type { ScheduleSlot } from '../../schedule/types';
import {
  MONTHS_LONG,
  MONTHS_SHORT,
  WEEKDAYS_LONG,
  WEEKDAYS_SHORT,
  fromDateKey,
  monthGrid,
  toDateKey,
  type MonthCell,
} from '../../../shared/utils/calendarDates.ts';

/**
 * Fechas de la agenda como texto "YYYY-MM-DD" en hora local: se comparan y ordenan como texto y no
 * sufren el corrimiento de zona horaria de toISOString(). Las básicas viven en shared/utils/calendarDates.
 */
export { MONTHS_LONG, fromDateKey, monthGrid, toDateKey, type MonthCell };

export function addDaysToKey(key: string, days: number): string {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(fromDateKey(value).getTime());
}

export function isTimeValue(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** ¿El evento ocupa ese día? (los días libres pueden abarcar varios días) */
export function eventCoversDay(event: AgendaEvent, dayKey: string): boolean {
  if (event.type === 'holiday' && event.endDate && event.endDate > event.date) {
    return dayKey >= event.date && dayKey <= event.endDate;
  }
  return event.date === dayKey;
}

/** Día libre o feriado que cae en esa fecha, si hay. */
export function holidayOn(events: readonly AgendaEvent[], dayKey: string): AgendaEvent | undefined {
  return events.find((event) => event.type === 'holiday' && eventCoversDay(event, dayKey));
}

/** Una clase con el día en que cae. */
export interface DatedClass {
  date: string;
  slot: ScheduleSlot;
}

/** La próxima clase de una materia después de hoy, saltando los días libres; null si no tiene en 5 semanas. */
export function nextClassOf(subjectId: string, slots: readonly ScheduleSlot[], events: readonly AgendaEvent[], todayKey: string): DatedClass | null {
  const own = slots.filter((slot) => slot.subjectId === subjectId);
  if (own.length === 0) return null;
  for (let day = 1; day <= 35; day += 1) {
    const date = addDaysToKey(todayKey, day);
    const [first] = own.filter((slot) => slot.dayOfWeek === scheduleWeekday(date)).sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (first && !holidayOn(events, date)) return { date, slot: first };
  }
  return null;
}

/** Fechas de días libres entre dos días (inclusive), para no avisar de clases en ellas. */
export function holidayKeysBetween(events: readonly AgendaEvent[], fromKey: string, toKey: string): Set<string> {
  const keys = new Set<string>();
  for (const event of events) {
    if (event.type !== 'holiday') continue;
    let key = event.date;
    const last = event.endDate && event.endDate > event.date ? event.endDate : event.date;
    let guard = 0;
    while (key <= last && guard < 400) {
      if (key >= fromKey && key <= toKey) keys.add(key);
      key = addDaysToKey(key, 1);
      guard += 1;
    }
  }
  return keys;
}

/** Días que tiene un mes (month: 0 = enero). */
function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** Misma fecha `months` meses después; si ese mes es más corto, su último día (31 ene → 28 feb). */
export function addMonthsToKey(key: string, months: number): string {
  const [year, month, day] = key.split('-').map(Number);
  const total = month - 1 + months;
  const y = year + Math.floor(total / 12);
  const m = ((total % 12) + 12) % 12;
  return toDateKey(new Date(y, m, Math.min(day, daysInMonth(y, m))));
}

/** Fechas de una repetición: desde `start` hasta `until`, como mucho `max`. */
export function repeatDates(start: string, repeat: Pick<AgendaRepeat, 'unit' | 'every'>, until: string, max: number): string[] {
  const dates: string[] = [];
  for (let i = 0; dates.length < max; i += 1) {
    const key =
      repeat.unit === 'month'
        ? addMonthsToKey(start, i * repeat.every)
        : addDaysToKey(start, i * repeat.every * (repeat.unit === 'week' ? 7 : 1));
    if (key > until) break;
    dates.push(key);
  }
  return dates;
}

/** Próxima vez que cae un evento anual desde hoy (hoy cuenta); un 29 de febrero pasa al 28 si el año no es bisiesto. */
export function nextYearlyKey(dateKey: string, todayKey: string): string {
  if (dateKey >= todayKey) return dateKey;
  const [, month, day] = dateKey.split('-').map(Number);
  let year = Number(todayKey.slice(0, 4));
  const onYear = (y: number) => toDateKey(new Date(y, month - 1, Math.min(day, daysInMonth(y, month - 1))));
  let key = onYear(year);
  if (key < todayKey) {
    year += 1;
    key = onYear(year);
  }
  return key;
}


/** Desde cuántos días de distancia se escribe el año: en diciembre, «lun 4 ene» es el que viene. */
const YEAR_SHOWN_AFTER_DAYS = 180;

/** "Hoy", "Mañana", "Ayer" o "mar 24 nov" (con el año si está lejos). */
export function relativeDayLabel(key: string, todayKey: string): string {
  if (key === todayKey) return 'Hoy';
  if (key === addDaysToKey(todayKey, 1)) return 'Mañana';
  if (key === addDaysToKey(todayKey, -1)) return 'Ayer';
  const date = fromDateKey(key);
  const isFar = Math.abs(date.getTime() - fromDateKey(todayKey).getTime()) > YEAR_SHOWN_AFTER_DAYS * 86_400_000;
  const sameYear = !isFar || key.slice(0, 4) === todayKey.slice(0, 4);
  return `${WEEKDAYS_SHORT[date.getDay()]} ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}${sameYear ? '' : ` ${date.getFullYear()}`}`;
}

/** "Martes 24 de noviembre". */
export function longDayLabel(key: string): string {
  const date = fromDateKey(key);
  return `${WEEKDAYS_LONG[date.getDay()]} ${date.getDate()} de ${MONTHS_LONG[date.getMonth()].toLowerCase()}`;
}

/** Día de la semana como en el horario: 1 = lunes … 7 = domingo. */
export function scheduleWeekday(key: string): number {
  const day = fromDateKey(key).getDay();
  return day === 0 ? 7 : day;
}
