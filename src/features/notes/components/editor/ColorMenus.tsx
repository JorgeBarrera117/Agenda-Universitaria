import React from 'react';
import type { Editor } from '@tiptap/react';
import { Check, Eraser } from 'lucide-react';
import { HIGHLIGHT_COLORS, type HighlightColor } from '../../extensions/NoteHighlight';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import { saveLastHighlight } from '../../utils/editorPreferences';
import { TEXT_COLORS } from '../../utils/editorToolbarOptions';
import { shadeTableCells, type ShadeTarget } from '../../utils/tableShading';
import type { TextFormat } from '../../utils/textFormat';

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
  const { openMenu, setOpenMenu, menuRef, menuClass } = menus;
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
          <div className="flex items-center gap-2">
            {HIGHLIGHT_COLORS.map((color) => (
              <button
                key={color.id}
                type="button"
                data-color={color.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyShade(color.id)}
                aria-label={`Sombrear en ${color.label.toLowerCase()}`}
                title={color.label}
                className={`hit-44 note-hl-swatch flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${
                  activeShade === color.id
                    ? 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--color-md-surface-container-high)]'
                    : 'ring-1 ring-black/10 dark:ring-white/15'
                }`}
              >
                {activeShade === color.id && <Check className="h-4 w-4 text-[var(--color-md-on-surface)]" aria-hidden="true" />}
              </button>
            ))}
          </div>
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
        <div ref={menuRef} role="group" aria-label="Colores del texto" className={`${menuClass} left-1/2 w-max -translate-x-1/2`}>
          <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Color del texto</p>
          <div className="grid grid-cols-4 gap-2 min-[400px]:grid-cols-8">
            {TEXT_COLORS.map((color) => {
              const isCurrent = activeTextColor === color.value;
              return (
                <button
                  key={color.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTextColor(color.value)}
                  aria-label={`Texto en ${color.label.toLowerCase()}`}
                  aria-pressed={isCurrent}
                  title={color.label}
                  style={{ backgroundColor: color.value }}
                  className={`hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${
                    isCurrent ? 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--color-md-surface-container-high)]' : 'ring-1 ring-black/10 dark:ring-white/15'
                  }`}
                >
                  {isCurrent && <Check className="h-4 w-4 text-white" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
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
          className={`${menuClass} left-1/2 w-max -translate-x-1/2`}
        >
          <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Resaltador</p>
          <div className="flex items-center gap-2">
            {HIGHLIGHT_COLORS.map((color) => {
              const isCurrent = activeHighlight === color.id;
              return (
                <button
                  key={color.id}
                  type="button"
                  data-color={color.id}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyHighlight(color.id)}
                  aria-label={`Resaltar en ${color.label.toLowerCase()}`}
                  aria-pressed={isCurrent}
                  title={color.label}
                  className={`hit-44 note-hl-swatch flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${
                    isCurrent
                      ? 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--color-md-surface-container-high)]'
                      : color.id === lastHighlight
                        ? 'ring-2 ring-[var(--color-md-outline)]'
                        : 'ring-1 ring-black/10 dark:ring-white/15'
                  }`}
                >
                  {isCurrent && <Check className="h-4 w-4 text-[var(--color-md-on-surface)]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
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
