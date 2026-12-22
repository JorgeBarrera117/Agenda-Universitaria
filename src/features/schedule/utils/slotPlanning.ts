import type { DayOfWeek, ScheduleSlot } from '../types';

/** Un bloque de clase por crear o editar: el día y las horas «HH:MM». */
export interface PlannedSlot {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}

export interface SlotConflict {
  dayOfWeek: DayOfWeek;
  /** La clase del horario con la que se cruza. */
  slot: ScheduleSlot;
}

/** Duración que se propone si el horario aún no tiene clases de las que aprender. */
const DEFAULT_DURATION_MINUTES = 120;
const LAST_MINUTE = 23 * 60 + 59;

/** Minutos desde la medianoche de una hora «HH:MM». */
export function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

function clockOf(totalMinutes: number): string {
  const minutes = Math.min(LAST_MINUTE, Math.max(0, totalMinutes));
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Clases del horario que se cruzan con los bloques pedidos: la misma regla que aplica el repositorio al guardar. */
export function findSlotConflicts(slots: readonly ScheduleSlot[], planned: readonly PlannedSlot[], excludeId?: string): SlotConflict[] {
  return planned.flatMap((block) => {
    if (!block.startTime || !block.endTime || block.startTime >= block.endTime) return [];
    return slots
      .filter(
        (slot) =>
          slot.id !== excludeId &&
          slot.dayOfWeek === block.dayOfWeek &&
          block.startTime < slot.endTime &&
          block.endTime > slot.startTime,
      )
      .map((slot) => ({ dayOfWeek: block.dayOfWeek, slot }));
  });
}

/**
 * Cuánto suele durar una clase, para no pedirlo cada vez (ley de Tesler): lo más repetido en la materia
 * y, si aún no tiene clases, en todo el horario.
 */
export function usualDurationMinutes(slots: readonly ScheduleSlot[], subjectId?: string): number {
  const ofSubject = slots.filter((slot) => slot.subjectId === subjectId);
  const counts = new Map<number, number>();
  for (const slot of ofSubject.length > 0 ? ofSubject : slots) {
    const minutes = minutesOf(slot.endTime) - minutesOf(slot.startTime);
    if (minutes > 0) counts.set(minutes, (counts.get(minutes) ?? 0) + 1);
  }
  let usual = DEFAULT_DURATION_MINUTES;
  let best = 0;
  for (const [minutes, count] of counts) {
    if (count > best) {
      best = count;
      usual = minutes;
    }
  }
  return usual;
}

/**
 * Hora de fin al elegir el inicio: si ya había un bloque válido, conserva su duración (como los
 * calendarios conocidos); si no, propone la habitual. Lo que el estudiante ya puso y es válido no se pierde.
 */
export function endTimeForStart(start: string, previous: { start: string; end: string }, usualMinutes: number): string {
  if (!start) return previous.end;
  if (previous.end && !previous.start && previous.end > start) return previous.end;
  const previousMinutes = previous.start && previous.end ? minutesOf(previous.end) - minutesOf(previous.start) : 0;
  return clockOf(minutesOf(start) + (previousMinutes > 0 ? previousMinutes : usualMinutes));
}

/** Total de horas de clase de la semana, en minutos. */
export function weeklyMinutes(slots: readonly ScheduleSlot[]): number {
  return slots.reduce((total, slot) => total + Math.max(0, minutesOf(slot.endTime) - minutesOf(slot.startTime)), 0);
}
