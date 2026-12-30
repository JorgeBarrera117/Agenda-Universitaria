import React from 'react';
import { X } from 'lucide-react';
import { useSeasonGreeting } from './useSeasonGreeting';

/**
 * Saludo de temporada en el teléfono y la tableta, donde la cabecera no tiene sitio para él: una píldora
 * de una sola línea justo debajo de la cabecera del Horario (ADR 021, decisión 56). Se ve al abrir la
 * agenda y no ocupa una tarjeta ni queda junto al botón de agregar. En PC va en la cabecera
 * (SeasonalGreetingChip).
 */
export const SeasonalGreeting: React.FC<{ className?: string }> = ({ className = '' }) => {
  const state = useSeasonGreeting();
  if (!state) return null;
  const { greeting, Icon, hideForToday } = state;

  return (
    // Con Suave: pieza de papel con la sombra de las tarjetas, como los rótulos de lista
    <section
      aria-label="Saludo de temporada"
      className={`flex w-fit max-w-full items-center gap-2 rounded-full bg-[var(--color-md-primary-container)] py-1 pl-1 pr-0.5 text-[var(--color-md-on-primary-container)] shadow-2xs soft:bg-[var(--folder-fill)] soft:text-[var(--color-md-on-surface)] soft:shadow-[var(--md-elevation-soft)] ${className}`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="line-clamp-2 min-w-0 text-xs leading-snug">
        <strong className="font-bold">{greeting.title}</strong>
        <span className="opacity-90 soft:text-[var(--color-md-on-surface-variant)] soft:opacity-100"> · {greeting.message}</span>
      </p>
      <button
        type="button"
        onClick={hideForToday}
        aria-label="Ocultar el saludo por hoy"
        title="Ocultar por hoy"
        className="hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-md-on-primary-container)]/[0.08] soft:hover:bg-[var(--color-md-on-surface)]/[0.08]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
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
        className="hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-md-on-primary-container)]/[0.08] soft:hover:bg-[var(--color-md-on-surface)]/[0.08]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
};
