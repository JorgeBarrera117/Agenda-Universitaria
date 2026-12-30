import React from 'react';
import { Star } from 'lucide-react';
import { canBeFavorite } from '../../utils/editorFavorites';
import type { EditorOption } from '../../utils/editorOptions';

interface OptionTilesProps {
  options: EditorOption[];
  favorites: readonly string[];
  /** Eligiendo favoritas: tocar una opción la pone o la quita, no la usa. */
  picking: boolean;
  /** Ya no caben más favoritas. */
  full: boolean;
  onChoose: (option: EditorOption) => void;
}

/** Cuadrícula de opciones con su nombre: ícono arriba y nombre debajo. */
export const OptionTiles: React.FC<OptionTilesProps> = ({ options, favorites, picking, full, onChoose }) => (
  <div className="grid grid-cols-4 gap-1">
    {options.map((option) => {
      const favorite = favorites.includes(option.key);
      const lit = picking ? favorite : option.isActive;
      return (
        <button
          key={option.key}
          type="button"
          disabled={picking ? !canBeFavorite(option.key) || (full && !favorite) : option.disabled}
          aria-pressed={picking ? favorite : option.menuTrigger ? undefined : option.isActive}
          aria-label={picking ? `${option.name}: ${favorite ? 'quitar de favoritas' : 'poner en favoritas'}` : undefined}
          title={option.detail ? `${option.name} (${option.detail})` : option.name}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChoose(option)}
          className={`relative flex min-h-[66px] flex-col items-center gap-1 rounded-2xl px-0.5 pb-1.5 pt-2.5 text-center transition-colors active:scale-95 disabled:opacity-40 ${
            lit ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]' : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
          }`}
        >
          <option.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-2 text-11px font-medium leading-tight">{option.name}</span>
          {picking && canBeFavorite(option.key) && <Star className={`absolute right-1.5 top-1.5 h-3.5 w-3.5 ${favorite ? 'fill-current' : 'opacity-60'}`} aria-hidden="true" />}
        </button>
      );
    })}
  </div>
);
