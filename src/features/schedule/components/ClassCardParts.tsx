import React from 'react';
import { Check, Coffee } from 'lucide-react';
import { formatDuration } from '../utils/duration';
import type { ClassState } from './classCard';

const STATE_TAG: Record<Exclude<ClassState, null>, { label: string; className: string }> = {
  now: { label: 'En curso', className: 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]' },
  next: { label: 'Próxima', className: 'bg-[color-mix(in_srgb,var(--color-md-primary)_16%,transparent)] text-[var(--color-md-on-surface)]' },
  off: { label: 'Día libre', className: 'bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)]' },
  done: { label: 'Terminada', className: 'bg-[var(--color-md-on-surface)]/[0.06] text-[var(--color-md-on-surface-variant)]' },
};

/** Estado de la clase: la misma etiqueta en Semana y en Día (ley de similitud). */
export const ClassStateTag: React.FC<{ state: ClassState }> = ({ state }) => {
  if (!state) return null;
  const tag = STATE_TAG[state];
  return (
    <span className={`inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-11px font-bold ${tag.className}`}>
      {state === 'done' && <Check className="h-3 w-3" aria-hidden="true" />}
      {tag.label}
    </span>
  );
};

/** Hueco libre entre dos clases: la misma pieza en las dos vistas; en Día dice también de qué hora a qué hora. */
export const FreeGap: React.FC<{ minutes: number; range?: string; className?: string }> = ({ minutes, range, className = '' }) => (
  <p
    className={`flex items-center justify-center gap-1.5 rounded-full border border-dashed border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] px-3 py-1 text-11px text-[var(--color-md-on-surface-variant)] soft:border-transparent ${className}`}
  >
    <Coffee className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    <span className="font-bold text-[var(--color-md-on-surface)]">{formatDuration(minutes)} libre</span>
    {range && <span className="tabular-nums">· {range}</span>}
  </p>
);
