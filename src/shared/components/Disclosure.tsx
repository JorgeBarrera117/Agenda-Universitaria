import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';

interface DisclosureProps {
  title: string;
  /** Lo que está elegido ahora, en una línea (se ve con la sección plegada). */
  summary?: string;
  icon?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  /** Clases extra de la fila que pliega y despliega. */
  className?: string;
}

/**
 * Sección plegable (divulgación progresiva, ADR 020): lo poco usado queda plegado y su resumen
 * dice qué está elegido, sin tener que abrirla para recordarlo. La usan Sala Local y Ajustes.
 */
export const Disclosure: React.FC<DisclosureProps> = ({ title, summary, icon, open, onToggle, children, className = '' }) => {
  const panelId = useId();
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-[var(--color-md-on-surface)]/5 active:scale-[0.99] ${className}`}
      >
        {icon && <span className="flex shrink-0 text-[var(--color-md-primary)] [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">{title}</span>
          {summary && <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">{summary}</span>}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)] transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId} className="mt-1">
          {children}
        </div>
      )}
    </div>
  );
};
