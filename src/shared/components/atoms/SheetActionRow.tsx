import React from 'react';
import { ChevronRight } from 'lucide-react';

export interface SheetActionRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  /** La acción principal de la hoja: rellena con el color de la paleta. */
  featured?: boolean;
}

/** Fila tocable de una hoja: ícono en caja tonal, título, para qué sirve y flecha. */
export const SheetActionRow: React.FC<SheetActionRowProps> = ({ icon, title, subtitle, onClick, featured = false }) => {
  const mutedInk = featured ? 'text-[var(--color-md-on-primary)]/85' : 'text-[var(--color-md-on-surface-variant)]';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-left transition-all active:scale-[0.98] ${
        featured
          ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-xs hover:brightness-110'
          : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)]'
      }`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl [&>svg]:h-5 [&>svg]:w-5 ${
          featured
            ? 'bg-white/20 text-[var(--color-md-on-primary)]'
            : 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
        }`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold leading-snug">{title}</span>
        <span className={`block text-xs leading-snug ${mutedInk}`}>{subtitle}</span>
      </span>
      <ChevronRight className={`h-4 w-4 shrink-0 ${mutedInk}`} aria-hidden="true" />
    </button>
  );
};
