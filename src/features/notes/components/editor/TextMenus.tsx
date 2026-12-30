import React from 'react';
import type { Editor } from '@tiptap/react';
import { Check } from 'lucide-react';
import { LINE_HEIGHTS } from '../../extensions/LineHeight';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import type { BlockType } from '../../types/editorToolbar';
import { BLOCK_TYPES, FONT_FAMILIES, SYMBOLS } from '../../utils/editorToolbarOptions';
import { CASE_MODES, applyCaseToSelection } from '../../utils/textCase';
import type { TextFormat } from '../../utils/textFormat';

interface TextMenusProps {
  editor: Editor;
  menus: ToolbarMenus;
  format: TextFormat;
  chooseBlock: (block: BlockType) => void;
}

/** Menús de texto de la barra: tipo de bloque, fuente, tamaño, interlineado, mayúsculas y símbolos. */
export const TextMenus: React.FC<TextMenusProps> = ({ editor, menus, format, chooseBlock }) => {
  const { openMenu, setOpenMenu, menuRef, menuClass, anchorStyle } = menus;
  const { currentBlock, activeFont, activeSize, sizeOptions, activeLineHeight } = format;

  const insertSymbol = (symbol: string) => {
    // El cuadro sigue abierto: en una fórmula suelen ir varios seguidos
    editor.chain().focus().insertContent(symbol).run();
  };

  return (
    <>
      {/* Tipo de bloque: texto normal, títulos 1 a 3, cita y bloque de código */}
      {openMenu === 'block' && (
        <div ref={menuRef} role="menu" aria-label="Tipo de bloque" className={`${menuClass} left-0 w-56 p-1.5`} style={anchorStyle}>
          {BLOCK_TYPES.map((block) => {
            const BlockIcon = block.icon;
            const isCurrent = block.id === currentBlock;
            return (
              <button
                key={block.id}
                type="button"
                role="menuitemradio"
                aria-checked={isCurrent}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => chooseBlock(block.id)}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm transition-colors ${
                  isCurrent
                    ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                    : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                }`}
              >
                <BlockIcon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span className="flex-1">{block.label}</span>
                {isCurrent && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
      {/* Fuente y tamaño: listas con vista previa */}
      {(openMenu === 'font' || openMenu === 'size') && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={openMenu === 'font' ? 'Fuente' : 'Tamaño de letra'}
          className={`${menuClass} left-0 w-56 p-1.5`}
          style={anchorStyle}
        >
          {(openMenu === 'font' ? FONT_FAMILIES : sizeOptions).map((option) => {
            const isCurrent = openMenu === 'font' ? option.id === activeFont.id : 'px' in option && !activeSize.mixed && option.px === activeSize.px;
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={isCurrent}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (openMenu === 'font') {
                    if (option.value) editor.chain().focus().setFontFamily(option.value).run();
                    else editor.chain().focus().unsetFontFamily().run();
                  } else if (option.value) editor.chain().focus().setFontSize(option.value).run();
                  else editor.chain().focus().unsetFontSize().run();
                  setOpenMenu(null);
                }}
                style={openMenu === 'font' ? { fontFamily: option.value ?? undefined } : { fontSize: 'px' in option ? option.px : undefined }}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm transition-colors ${
                  isCurrent
                    ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                    : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                }`}
              >
                <span className="flex-1">{option.label}</span>
                {'px' in option && <span className={`text-xs tabular-nums ${isCurrent ? '' : 'text-[var(--color-md-on-surface-variant)]'}`}>{option.px}</span>}
                {isCurrent && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
      {/* Interlineado (PC) */}
      {openMenu === 'spacing' && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Interlineado"
          className={`${menuClass} left-0 w-44 p-1.5`}
          style={anchorStyle}
        >
          {LINE_HEIGHTS.map((option) => {
            const isCurrent = option.id === activeLineHeight.id;
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={isCurrent}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().setBlockLineHeight(option.value).run();
                  setOpenMenu(null);
                }}
                className={`hit-44 flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm tabular-nums transition-colors ${
                  isCurrent
                    ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                    : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                }`}
              >
                <span className="flex-1">{option.label}</span>
                {isCurrent && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
      {/* Cambiar mayúsculas y minúsculas (selección o palabra del cursor) */}
      {openMenu === 'case' && (
        <div ref={menuRef} role="menu" aria-label="Mayúsculas y minúsculas" className={`${menuClass} left-0 w-64 p-1.5`}>
          {CASE_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                applyCaseToSelection(editor, mode.id);
                setOpenMenu(null);
              }}
              className="flex min-h-[42px] w-full items-center rounded-2xl px-3 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)]"
            >
              {mode.label}
            </button>
          ))}
          <p className="px-3 pb-1 pt-1.5 text-11px text-[var(--color-md-on-surface-variant)]">Se aplica a lo seleccionado o a la palabra del cursor.</p>
        </div>
      )}
      {/* Símbolos frecuentes */}
      {openMenu === 'symbol' && (
        <div ref={menuRef} role="group" aria-label="Símbolos" className={`${menuClass} left-1/2 w-max -translate-x-1/2`}>
          <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Símbolos</p>
          <div className="grid grid-cols-8 gap-1">
            {SYMBOLS.map((symbol) => (
              <button
                key={symbol}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertSymbol(symbol)}
                aria-label={`Insertar ${symbol}`}
                className="hit-44 flex h-9 w-9 items-center justify-center rounded-xl text-base text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)] active:scale-95"
              >
                {symbol}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
