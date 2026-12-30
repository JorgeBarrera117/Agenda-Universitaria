import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { stepValue } from '../utils/studyStats';

interface StepperProps {
  id: string;
  label: string;
  icon: React.ReactNode;
  unit: string;
  value: number;
  /** Límites efectivos (pueden ser más estrechos que los generales: un descanso no supera la sesión). */
  min: number;
  max: number;
  /** De cuánto en cuánto avanzan − y +; en el campo se puede escribir cualquier valor. */
  step?: number;
  onChange: (value: number) => void;
}

const BUTTON =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--study-secondary-edge)] bg-[var(--study-secondary)] text-[var(--study-on-secondary)] transition-transform active:scale-95 disabled:opacity-40';

/**
 * Valor con − / + y campo numérico. Mientras se escribe se acepta cualquier texto; al salir del
 * campo (o con Enter) se valida y se ajusta a los límites, así nunca queda vacío, en 0 o negativo.
 */
export const Stepper: React.FC<StepperProps> = ({ id, label, icon, unit, value, min, max, step = 1, onChange }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const n = Number.parseInt(draft, 10);
    if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
    setDraft(null);
  };
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-md-on-surface)]">
        <span className="text-[var(--study-accent)]" aria-hidden="true">
          {icon}
        </span>
        {label}
      </label>
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => onChange(stepValue(value, -1, step, min, max))} disabled={value <= min} aria-label={`Menos ${label.toLowerCase()}`} className={BUTTON}>
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="relative min-w-0 flex-1">
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={draft ?? String(value)}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              }
            }}
            className="h-11 w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] pr-10 text-center font-display text-base tabular-nums font-bold text-[var(--color-md-on-surface)] focus:border-[var(--study-accent)] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-11px font-semibold text-[var(--color-md-on-surface-variant)]">{unit}</span>
        </div>
        <button type="button" onClick={() => onChange(stepValue(value, 1, step, min, max))} disabled={value >= max} aria-label={`Más ${label.toLowerCase()}`} className={BUTTON}>
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {/* El límite se dice al llegar a él: explica por qué − o + se apagan */}
      {(value <= min || value >= max) && (
        <p role="status" className="text-11px text-[var(--color-md-on-surface-variant)]">
          {value >= max ? `Máximo ${max}` : `Mínimo ${min}`} {unit}
        </p>
      )}
    </div>
  );
};
