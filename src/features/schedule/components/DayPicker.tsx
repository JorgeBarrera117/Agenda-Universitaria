import React from 'react';
import { Check } from 'lucide-react';
import { optionCardClass } from '../../../shared/styles/surfaces';
import { DAY_NAMES, SHORT_DAY_NAMES, type DayOfWeek } from '../types';

const WEEK: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 7];

interface DayPickerProps {
  value: readonly DayOfWeek[];
  onPick: (day: DayOfWeek) => void;
  /** Se puede marcar más de un día (clase nueva); si no, se elige uno (editar). */
  multiple: boolean;
}

/**
 * Los siete días en una sola fila de casillas iguales, como una semana de calendario (ley de Jacob). El ✓
 * va aparte, bajo el nombre: al marcar un día nada se mueve ni salta de línea.
 */
export const DayPicker: React.FC<DayPickerProps> = ({ value, onPick, multiple }) => (
  <div role={multiple ? 'group' : 'radiogroup'} aria-label={multiple ? 'Días de clase' : 'Día de la clase'} className="grid grid-cols-7 gap-0.5 sm:gap-2">
    {WEEK.map((day) => {
      const selected = value.includes(day);
      return (
        <button
          key={day}
          type="button"
          role={multiple ? undefined : 'radio'}
          {...(multiple ? { 'aria-pressed': selected } : { 'aria-checked': selected })}
          aria-label={DAY_NAMES[day]}
          onClick={() => onPick(day)}
          className={`relative flex min-h-14 min-w-0 items-center justify-center text-13px ${optionCardClass(selected)} ${selected ? 'font-bold' : 'font-medium'}`}
        >
          {SHORT_DAY_NAMES[day]}
          {selected && <Check className="absolute bottom-1 h-3.5 w-3.5" aria-hidden="true" />}
        </button>
      );
    })}
  </div>
);
