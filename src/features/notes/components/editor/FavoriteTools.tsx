import React from 'react';
import type { EditorOption } from '../../utils/editorOptions';
import { ToolbarButton } from './ToolbarButton';

interface FavoriteToolsProps {
  favorites: EditorOption[];
  docked: boolean;
  /** `button`: el que se tocó, para abrir su menú justo debajo (PC). */
  onRun: (option: EditorOption, button: HTMLElement | null) => void;
  /** Tocar una favorita apagada dice por qué lo está. */
  onExplain: (reason: string) => void;
}

/** Las opciones favoritas del alumno: en la PC, junto a Deshacer; en el teléfono, al principio de Inicio. */
export const FavoriteTools: React.FC<FavoriteToolsProps> = ({ favorites, docked, onRun, onExplain }) => {
  const groupRef = React.useRef<HTMLDivElement>(null);
  if (favorites.length === 0) return null;
  return (
    <>
      <div
        ref={groupRef}
        role="group"
        aria-label="Favoritas"
        // El título del apunte tiene que leerse: en una ventana mediana salen las cuatro primeras y en una
        // tableta vertical ninguna (ahí están en «Opciones»)
        className={docked ? 'hidden shrink-0 items-center gap-0.5 min-[1000px]:flex max-[1299px]:[&>button:nth-child(n+5)]:hidden' : 'flex shrink-0 items-center gap-1'}
      >
        {favorites.map(({ key, name, detail, icon, isActive, disabled, offReason, help, danger, menuTrigger, indicatorColor, indicatorHex }, index) => (
          <ToolbarButton
            key={key}
            label={detail ? `${name} (${detail})` : name}
            icon={icon}
            isActive={isActive}
            disabled={disabled}
            offReason={offReason}
            help={help}
            danger={danger}
            onExplain={onExplain}
            menuTrigger={menuTrigger}
            indicatorColor={indicatorColor}
            indicatorHex={indicatorHex}
            compact={docked}
            onClick={() => onRun(favorites[index], groupRef.current?.querySelectorAll('button')[index] ?? null)}
          />
        ))}
      </div>
      <span className={`mx-0.5 w-px shrink-0 bg-[var(--color-md-outline-variant)] ${docked ? 'hidden h-5 min-[1000px]:block' : 'h-6'}`} aria-hidden="true" />
    </>
  );
};
