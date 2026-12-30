import React from 'react';
import type { Editor } from '@tiptap/react';
import { Eraser } from 'lucide-react';
import { type HighlightColor } from '../../extensions/NoteHighlight';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import { saveLastHighlight } from '../../utils/editorPreferences';
import { shadeTableCells, type ShadeTarget } from '../../utils/tableShading';
import type { TextFormat } from '../../utils/textFormat';
import { HighlightSwatches, TextColorSwatches } from './ColorSwatches';

interface ColorMenusProps {
  editor: Editor;
  menus: ToolbarMenus;
  format: TextFormat;
  lastHighlight: HighlightColor;
  setLastHighlight: (color: HighlightColor) => void;
  /** A qué se aplica el sombreado de tabla (celda, fila o columna). */
  shadeTarget: ShadeTarget;
  setShadeTarget: (target: ShadeTarget) => void;
}

/** Menús de color de la barra: sombreado de tabla, color del texto y resaltador. */
export const ColorMenus: React.FC<ColorMenusProps> = ({ editor, menus, format, lastHighlight, setLastHighlight, shadeTarget, setShadeTarget }) => {
  const { openMenu, setOpenMenu, menuRef, menuClass, anchorStyle } = menus;
  const { activeHighlight, activeTextColor, activeShade, multiCell } = format;

  const chain = () => editor.chain().focus();

  const applyHighlight = (color: HighlightColor) => {
    chain().setHighlight(color).run();
    setLastHighlight(color);
    saveLastHighlight(color);
    setOpenMenu(null);
  };

  const applyTextColor = (value: string | null) => {
    if (value) chain().setColor(value).run();
    else chain().unsetColor().run();
    setOpenMenu(null);
  };

  const applyShade = (shade: HighlightColor | null) => {
    shadeTableCells(editor, shadeTarget, shade);
    setOpenMenu(null);
  };

  return (
    <>
      {/* Sombreado de tabla: a qué se aplica y el tono (los del resaltador) */}
      {openMenu === 'shade' && (
        <div ref={menuRef} role="group" aria-label="Sombreado de la tabla" className={`${menuClass} left-0 w-max`}>
          <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Sombrear</p>
          <div role="radiogroup" aria-label="Aplicar a" className="mb-3 flex gap-1 rounded-full bg-[var(--color-md-surface-container)] p-1">
            {(
              [
                { id: 'cell', label: multiCell ? 'Celdas' : 'Celda' },
                { id: 'row', label: 'Fila' },
                { id: 'column', label: 'Columna' },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={shadeTarget === option.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShadeTarget(option.id)}
                className={`min-h-[34px] flex-1 rounded-full px-3 text-xs font-bold transition-colors ${
                  shadeTarget === option.id
                    ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                    : 'text-[var(--color-md-on-surface-variant)] hover:text-[var(--color-md-on-surface)]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <HighlightSwatches current={activeShade} verb="Sombrear" onChoose={applyShade} />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyShade(null)}
            className="hit-44 mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-surface-container)]"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Sin sombreado
          </button>
        </div>
      )}
      {/* Color del texto: 8 tonos y quitar color */}
      {openMenu === 'color' && (
        <div ref={menuRef} role="group" aria-label="Colores del texto" className={`${menuClass} w-max ${anchorStyle ? '' : 'left-1/2 -translate-x-1/2'}`}
          style={anchorStyle}>
          <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Color del texto</p>
          <TextColorSwatches current={activeTextColor} onChoose={applyTextColor} className="grid grid-cols-4 gap-2 min-[400px]:grid-cols-8" />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyTextColor(null)}
            disabled={!activeTextColor}
            className="hit-44 mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Color normal
          </button>
        </div>
      )}
      {/* Paleta del resaltador (menú M3 sobre la barra): 7 colores y quitar resaltado */}
      {openMenu === 'highlight' && (
        <div
          ref={menuRef}
          role="group"
          aria-label="Colores del resaltador"
          className={`${menuClass} w-max ${anchorStyle ? '' : 'left-1/2 -translate-x-1/2'}`}
          style={anchorStyle}
        >
          <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Resaltador</p>
          <HighlightSwatches current={activeHighlight} last={lastHighlight} verb="Resaltar" onChoose={applyHighlight} />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              chain().unsetHighlight().run();
              setOpenMenu(null);
            }}
            disabled={!activeHighlight}
            className="hit-44 mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Quitar resaltado
          </button>
        </div>
      )}
    </>
  );
};
