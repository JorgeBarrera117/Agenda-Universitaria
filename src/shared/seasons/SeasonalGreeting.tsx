import React from 'react';
import { X } from 'lucide-react';
import { useSeasonGreeting } from './useSeasonGreeting';

/**
 * Saludo de temporada como tarjeta, al final del Horario: en el teléfono y la tableta, donde la
 * cabecera no tiene sitio para él. En PC va en la cabecera (SeasonalGreetingChip).
 */
export const SeasonalGreeting: React.FC<{ className?: string }> = ({ className = '' }) => {
  const state = useSeasonGreeting();
  if (!state) return null;
  const { greeting, Icon, hideForToday } = state;

  return (
    // Con Suave: tarjeta de papel con su sombra, como las demás del Horario (ADR 021)
    <section
      aria-label="Saludo de temporada"
      className={`flex items-center gap-3 rounded-3xl bg-[var(--color-md-primary-container)] py-2.5 pl-3 pr-1.5 text-[var(--color-md-on-primary-container)] shadow-2xs soft:rounded-[28px] soft:bg-[var(--folder-fill)] soft:text-[var(--color-md-on-surface)] soft:shadow-[var(--md-elevation-soft)] ${className}`}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl soft:rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-snug">{greeting.title}</p>
        <p className="text-xs leading-snug opacity-90 soft:text-[var(--color-md-on-surface-variant)] soft:opacity-100">{greeting.message}</p>
      </div>
      <button
        type="button"
        onClick={hideForToday}
        aria-label="Ocultar el saludo por hoy"
        title="Ocultar por hoy"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-md-on-primary-container)]/[0.08] soft:hover:bg-[var(--color-md-on-surface)]/[0.08]"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </section>
  );
};

/**
 * Saludo de temporada compacto, en el hueco libre de la cabecera de cada apartado (PC, ADR 021):
 * no ocupa una fila propia y se ve en todos los menús. Con Suave, sobre un velo del mismo papel.
 */
export const SeasonalGreetingChip: React.FC<{ className?: string }> = ({ className = '' }) => {
  const state = useSeasonGreeting();
  if (!state) return null;
  const { greeting, Icon, hideForToday } = state;

  return (
    <section
      aria-label="Saludo de temporada"
      className={`flex min-w-0 items-center gap-2.5 rounded-full bg-[var(--color-md-primary-container)] py-1 pl-1 pr-1 text-[var(--color-md-on-primary-container)] soft:bg-[var(--color-md-on-surface)]/[0.05] soft:text-[var(--color-md-on-surface)] ${className}`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-xs font-bold">{greeting.title}</p>
        <p className="truncate text-11px opacity-90 soft:text-[var(--color-md-on-surface-variant)] soft:opacity-100">{greeting.message}</p>
      </div>
      <button
        type="button"
        onClick={hideForToday}
        aria-label="Ocultar el saludo por hoy"
        title="Ocultar por hoy"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-md-on-primary-container)]/[0.08] soft:hover:bg-[var(--color-md-on-surface)]/[0.08]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
};
