import React from 'react';
import { DAY_NAMES, type DayOfWeek, type ScheduleSlot } from '../../schedule/types';
import { fillWithInk } from '../../../shared/utils/ink';

const WEEK: readonly DayOfWeek[] = [1, 2, 3, 4, 5, 6, 7];
/** Inicial de cada día, como en los calendarios en español (X = miércoles). */
const DAY_INITIAL: Record<DayOfWeek, string> = { 1: 'L', 2: 'M', 3: 'X', 4: 'J', 5: 'V', 6: 'S', 7: 'D' };

interface SubjectWeekStripProps {
  /** Clases de esta materia. */
  slots: readonly ScheduleSlot[];
  /** Color de la materia: rellena los días con clase, igual que su ícono. */
  color: string;
  /** Día de hoy (1 = lunes … 7 = domingo): lleva contorno. */
  todayWeekday: number;
}

/**
 * Semana de la materia en siete píldoras (ADR 021): los días con clase van rellenos del color de la
 * materia y hoy lleva contorno. Es el mismo motivo de la tira de días del Horario y la Agenda, en
 * pequeño. Para el lector de pantalla se dice en texto.
 */
export const SubjectWeekStrip: React.FC<SubjectWeekStripProps> = ({ slots, color, todayWeekday }) => {
  const classDays = new Set(slots.map((slot) => slot.dayOfWeek));
  const spoken =
    classDays.size === 0
      ? 'Sin clases en el horario'
      : `Clases los ${WEEK.filter((day) => classDays.has(day))
          .map((day) => DAY_NAMES[day].toLowerCase())
          .join(', ')
          .replace(/, ([^,]*)$/, ' y $1')}`;

  return (
    <div>
      <span className="sr-only">{spoken}</span>
      <span aria-hidden="true" className="flex gap-1">
        {WEEK.map((day) => {
          const hasClass = classDays.has(day);
          const isToday = day === todayWeekday;
          return (
            <span
              key={day}
              className={`flex h-7 min-w-0 flex-1 items-center justify-center rounded-full text-11px font-bold ${
                hasClass
                  ? 'shadow-2xs'
                  : // Velo del color del texto: se ve igual sobre la tarjeta teñida y sobre una blanca
                  'bg-[var(--color-md-on-surface)]/[0.07] text-[var(--color-md-on-surface-variant)]'
              } ${isToday ? 'ring-2 ring-[var(--color-md-primary)]' : ''}`}
              style={hasClass ? fillWithInk(color) : undefined}
            >
              {DAY_INITIAL[day]}
            </span>
          );
        })}
      </span>
    </div>
  );
};
