import React, { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { TOOLBAR_CONTROL_CLASS } from '../styles/surfaces';
import { useInHeaderTools } from './headerTools';

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Nombre accesible si el placeholder no basta (por defecto, el propio placeholder). */
  ariaLabel?: string;
  className?: string;
  /** Dentro de una hoja o un diálogo: relleno tonal, porque el papel ya está debajo. */
  tonal?: boolean;
  /** Cuántos elementos coinciden: se dice al lado de lo escrito, donde está la vista. */
  results?: number;
}

/**
 * El buscador de toda la app: Docentes, Apuntes, Archivos, Ajustes y la Sala Local. Lleva el mismo papel,
 * alto y esquinas que los botones de orden y vista que tiene al lado; el borde solo aparece al escribir
 * en él (ADR 062). Solo usa tokens, así sigue a la paleta elegida y al modo oscuro.
 */
export const SearchField: React.FC<SearchFieldProps> = ({ value, onChange, placeholder, ariaLabel, className = '', tonal = false, results }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const inHeader = useInHeaderTools();

  // En la cabecera de PC, la tecla «/» lleva al buscador del apartado que está a la vista
  useEffect(() => {
    if (!inHeader) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const input = inputRef.current;
      if (!input?.checkVisibility() || document.querySelector('[aria-modal="true"], [role="menu"], [role="listbox"]')) return;
      event.preventDefault();
      input.focus();
      input.select();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inHeader]);

  // Esc borra lo escrito; con el campo vacío, sale de él (y no cierra lo que haya debajo)
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' || (!value && !inHeader)) return;
    event.stopPropagation();
    if (value) onChange('');
    else event.currentTarget.blur();
  };

  return (
    <div
      role="search"
      className={`flex min-w-0 items-center gap-2.5 ${
        tonal ? 'h-12 rounded-2xl border border-transparent bg-[var(--color-md-surface-container-high)]' : TOOLBAR_CONTROL_CLASS
      } pl-4 pr-1.5 transition-[border-color,box-shadow] duration-150 focus-within:border-[var(--color-md-primary)] focus-within:ring-2 focus-within:ring-[var(--color-md-primary)]/20 ${className}`}
    >
      <Search className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-keyshortcuts={inHeader ? '/' : undefined}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-sm font-medium text-[var(--color-md-on-surface)] placeholder:text-[var(--color-md-on-surface-variant)] placeholder:font-normal outline-none"
      />
      {results !== undefined && (
        <span role="status" className="shrink-0 text-xs font-semibold tabular-nums text-[var(--color-md-on-surface-variant)]">
          {value.trim() ? (results === 0 ? 'Sin resultados' : `${results} ${results === 1 ? 'resultado' : 'resultados'}`) : ''}
        </span>
      )}
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpiar búsqueda"
          className="hit-44 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-on-surface)]/10 hover:text-[var(--color-md-on-surface)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : (
        // Reserva el hueco del botón para que el texto no salte al escribir. En la PC enseña el atajo
        <span className="flex h-8 min-w-1 shrink-0 items-center" aria-hidden="true">
          {inHeader && (
            <kbd className="mr-1.5 flex h-6 min-w-6 items-center justify-center rounded-md bg-[var(--color-md-on-surface)]/[0.07] font-sans text-xs font-bold text-[var(--color-md-on-surface-variant)] pointer-coarse:hidden">/</kbd>
          )}
        </span>
      )}
    </div>
  );
};
