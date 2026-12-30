import React from 'react';
import { Star } from 'lucide-react';
import { canBeFavorite } from '../../utils/editorFavorites';
import type { EditorOption } from '../../utils/editorOptions';
import { ToolTile } from './ToolTile';

interface OptionTilesProps {
  options: EditorOption[];
  favorites: readonly string[];
  /** Eligiendo favoritas: tocar una opción la pone o la quita, no la usa. */
  picking: boolean;
  /** Ya no caben más favoritas. */
  full: boolean;
  onChoose: (option: EditorOption) => void;
  /** Tocar una opción apagada dice por qué lo está. */
  onExplain: (reason: string) => void;
}

/** Cuadrícula de opciones con su nombre: ícono arriba y nombre debajo. */
export const OptionTiles: React.FC<OptionTilesProps> = ({ options, favorites, picking, full, onChoose, onExplain }) => (
  <div className="grid grid-cols-4 gap-1">
    {options.map((option) => {
      const favorite = favorites.includes(option.key);
      return (
        <ToolTile
          key={option.key}
          icon={option.icon}
          name={option.name}
          label={picking ? `${option.name}: ${favorite ? 'quitar de favoritas' : 'poner en favoritas'}` : undefined}
          help={option.help}
          isActive={picking ? favorite : option.isActive}
          toggle={picking || !option.menuTrigger}
          danger={option.danger && !picking}
          disabled={picking ? !canBeFavorite(option.key) || (full && !favorite) : option.disabled}
          offReason={picking ? undefined : option.offReason}
          onExplain={onExplain}
          onClick={() => onChoose(option)}
        >
          {picking && canBeFavorite(option.key) && <Star className={`absolute right-1.5 top-1.5 h-3.5 w-3.5 ${favorite ? 'fill-current' : 'opacity-60'}`} aria-hidden="true" />}
        </ToolTile>
      );
    })}
  </div>
);
