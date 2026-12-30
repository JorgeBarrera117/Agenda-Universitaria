import React from 'react';
import { ChevronDown } from 'lucide-react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import type { BlockType } from '../../types/editorToolbar';
import { BLOCK_TYPES, STYLE_PREVIEW_CLASS } from '../../utils/editorToolbarOptions';
import { optionHelp, tipProps } from '../../utils/optionHelp';
import type { TextFormat } from '../../utils/textFormat';

interface StylesGalleryProps {
  format: TextFormat;
  menus: ToolbarMenus;
  chooseBlock: (block: BlockType) => void;
}

/** PC: galería de Estilos (grupo de Inicio, entre Párrafo y Edición). */
export const StylesGallery: React.FC<StylesGalleryProps> = ({ format, menus, chooseBlock }) => {
  const { currentBlock, currentBlockInfo } = format;
  const { openMenu, openAnchoredMenu } = menus;
  return (
    <>
      {/* Tableta vertical: el estilo actual y su menú */}
      <button
        type="button"
        data-menu-trigger="true"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => openAnchoredMenu('block', 'Tipo de bloque')}
        aria-label={`Tipo de bloque: ${currentBlockInfo.label}`}
        aria-haspopup="menu"
        aria-expanded={openMenu === 'block'}
        className={`flex h-[58px] min-[1200px]:h-[66px] w-20 flex-col items-center justify-center gap-0.5 rounded-md border px-1 min-[1100px]:hidden ${
          openMenu === 'block'
            ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
        }`}
      >
        <span className={`leading-none ${STYLE_PREVIEW_CLASS[currentBlock]}`} aria-hidden="true">
          Aa
        </span>
        <span className="flex items-center gap-0.5 text-11px leading-none">
          {currentBlockInfo.short}
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </span>
      </button>
      <div className="hidden items-stretch gap-1 min-[1100px]:flex">
        {BLOCK_TYPES.map((block) => {
          const isCurrent = block.id === currentBlock;
          return (
            <button
              key={block.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => chooseBlock(block.id)}
              aria-pressed={isCurrent}
              {...tipProps(block.label, optionHelp('inicio', `block-${block.id}`))}
              className={`flex h-[58px] min-[1200px]:h-[66px] w-14 flex-col items-center justify-center gap-0.5 rounded-md border px-1 transition-colors duration-150 ${
                isCurrent
                  ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                  : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
              }`}
            >
              <span className={`leading-none ${STYLE_PREVIEW_CLASS[block.id]}`} aria-hidden="true">
                Aa
              </span>
              <span className="w-full truncate text-center text-11px leading-none">{block.short}</span>
            </button>
          );
        })}
      </div>
    </>
  );
};
