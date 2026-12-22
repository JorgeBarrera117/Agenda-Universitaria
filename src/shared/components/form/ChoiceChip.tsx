import React from 'react';
import { Check } from 'lucide-react';
import { filterChipClass, optionChipClass } from '../../styles/surfaces';

interface ChoiceChipProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  selected: boolean;
  /** Ícono o insignia de la materia, a la izquierda. */
  icon?: React.ReactNode;
  /** Cuántos elementos hay detrás del filtro. */
  count?: number;
  /** `paper`: filtro sobre el papel tapiz · `card`: opción dentro de una tarjeta o un formulario. */
  on?: 'paper' | 'card';
}

/**
 * Ficha para elegir, una sola en toda la app (ley de similitud, ADR 053): la elegida va en el contenedor
 * primario y con ✓, así el estado no depende solo del color. Con `role="radio"` se elige una; sin él,
 * cada ficha se marca y desmarca.
 */
export const ChoiceChip: React.FC<ChoiceChipProps> = ({ selected, icon, count, on = 'paper', className = '', children, role, ...rest }) => (
  <button
    {...rest}
    type="button"
    role={role}
    {...(role === 'radio' ? { 'aria-checked': selected } : { 'aria-pressed': selected })}
    className={`${on === 'paper' ? filterChipClass(selected) : optionChipClass(selected)} ${icon ? 'pl-2.5' : ''} ${className}`}
  >
    {icon && <span className="flex shrink-0 items-center justify-center">{icon}</span>}
    <span className="min-w-0 truncate">{children}</span>
    {count !== undefined && <span className="shrink-0 text-xs font-semibold tabular-nums opacity-75">{count}</span>}
    {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
  </button>
);
