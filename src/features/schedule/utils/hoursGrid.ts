import type { ScheduleSlot } from '../types/index.ts';
import { endTimeForStart, minutesOf, usualDurationMinutes } from './slotPlanning.ts';

/** Con pocas clases, la cuadrícula muestra al menos estas horas: menos parecería una lista. */
const MIN_HOURS = 6;

/** De qué hora a qué hora va la cuadrícula: de la primera clase a la última, en horas enteras. */
export function hoursRange(slots: readonly Pick<ScheduleSlot, 'startTime' | 'endTime'>[]): { from: number; to: number } {
  if (slots.length === 0) return { from: 8, to: 8 + MIN_HOURS };
  const from = Math.floor(Math.min(...slots.map((slot) => minutesOf(slot.startTime))) / 60);
  const to = Math.min(24, Math.max(from + MIN_HOURS, Math.ceil(Math.max(...slots.map((slot) => minutesOf(slot.endTime))) / 60)));
  return { from: Math.min(from, to - MIN_HOURS), to };
}

/**
 * Bloque que se propone al tocar un rato libre: empieza a esa hora (o al acabar la clase que la ocupa en
 * parte), dura lo habitual y no pisa la clase siguiente.
 */
export function blockAt(slots: readonly ScheduleSlot[], day: number, hour: string): { start: string; end: string } {
  const own = slots.filter((slot) => slot.dayOfWeek === day);
  const hourEnd = minutesOf(hour) + 60;
  const busy = own.filter((slot) => slot.startTime <= hour && slot.endTime > hour && minutesOf(slot.endTime) < hourEnd);
  const start = busy.length > 0 ? busy.map((slot) => slot.endTime).sort().at(-1)! : hour;
  const end = endTimeForStart(start, { start: '', end: '' }, usualDurationMinutes(slots));
  const next = own.map((slot) => slot.startTime).filter((time) => time > start).sort()[0];
  return { start, end: next && next < end ? next : end };
}
