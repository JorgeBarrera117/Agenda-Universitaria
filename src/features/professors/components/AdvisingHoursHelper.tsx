import React from 'react';
import { CalendarPlus, Check } from 'lucide-react';
import { TimePickerField } from '../../../shared/components/pickers/TimePickerField';
import { optionCardClass } from '../../../shared/styles/surfaces';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { ADVISING_DAYS, EMPTY_ADVISING_DRAFT, advisingLine, isAdvisingRangeInvalid, type AdvisingDraft } from '../utils/advisingHours';

interface AdvisingHoursHelperProps {
  /** Lo que se está armando; lo guarda el formulario para no perderlo si se toca «Guardar» antes de sumarlo. */
  draft: AdvisingDraft;
  onChange: (draft: AdvisingDraft) => void;
  /** Recibe la línea lista («Martes y Jueves de 14:00 a 16:00») para sumarla al texto. */
  onAdd: (line: string) => void;
}

/**
 * Atajo para el horario de asesoría: días + desde/hasta con el reloj de la app. Escribe la línea
 * en el texto (que sigue siendo libre: se puede agregar "previa cita", la oficina, etc.). Los días son
 * las mismas casillas que en «Nueva clase» (ley de similitud).
 */
export const AdvisingHoursHelper: React.FC<AdvisingHoursHelperProps> = ({ draft, onChange, onAdd }) => {
  const { settings } = useAppSettings();
  const invalid = isAdvisingRangeInvalid(draft);
  const line = advisingLine(draft, settings.timeFormat);

  const toggle = (day: string) =>
    onChange({ ...draft, days: ADVISING_DAYS.filter((name) => (name === day ? !draft.days.includes(name) : draft.days.includes(name))) });

  return (
    <div className="space-y-2.5">
      <p className="text-xs font-semibold text-[var(--color-md-on-surface)]">Armar el horario con el reloj</p>
      <div className="grid grid-cols-6 gap-1 sm:max-w-md sm:gap-2" role="group" aria-label="Días de asesoría">
        {ADVISING_DAYS.map((day) => {
          const selected = draft.days.includes(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={selected}
              aria-label={day}
              onClick={() => toggle(day)}
              className={`relative flex min-h-12 min-w-0 items-center justify-center text-13px ${optionCardClass(selected)} ${selected ? 'pb-2.5 font-bold' : 'font-medium'}`}
            >
              {day.slice(0, 3)}
              {selected && <Check className="absolute bottom-1 h-3 w-3" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:max-w-md">
        <TimePickerField value={draft.from} onChange={(from) => onChange({ ...draft, from })} ariaLabel="Desde" dialogTitle="Asesoría desde" />
        <TimePickerField value={draft.to} onChange={(to) => onChange({ ...draft, to })} ariaLabel="Hasta" dialogTitle="Asesoría hasta" invalid={invalid} />
      </div>
      {invalid && (
        <p role="alert" className="text-xs font-semibold text-[var(--color-md-error)]">
          La hora final debe ser después de la inicial.
        </p>
      )}
      <button
        type="button"
        disabled={!line}
        onClick={() => {
          if (!line) return;
          onAdd(line);
          onChange({ ...EMPTY_ADVISING_DRAFT, from: draft.from, to: draft.to });
        }}
        className="hit-44 inline-flex h-10 max-w-full items-center gap-2 rounded-full bg-[var(--color-md-secondary-container)] px-4 text-13px font-bold text-[var(--color-md-on-secondary-container)] transition-[opacity,transform] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
      >
        <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{line ? `Agregar «${line}»` : 'Agregar al texto'}</span>
      </button>
    </div>
  );
};
