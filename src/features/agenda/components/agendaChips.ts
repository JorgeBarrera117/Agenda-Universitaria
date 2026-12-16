/** Fichas de opción del formulario de la agenda (avisos y repeticiones). */
export const AGENDA_CHIP_CLASS = 'hit-44 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors';
export const agendaChipTone = (selected: boolean) =>
  selected
    ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
    : 'border border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]';
