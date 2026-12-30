import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { Bold, Eraser, Highlighter, Italic, Link as LinkIcon, Palette, RemoveFormatting, Underline } from 'lucide-react';
import type { HighlightColor } from '../../extensions/NoteHighlight';
import { saveLastHighlight } from '../../utils/editorPreferences';
import { optionHelp } from '../../utils/optionHelp';
import type { TextFormat } from '../../utils/textFormat';
import { HighlightSwatches, TextColorSwatches } from './ColorSwatches';
import { ToolbarButton } from './ToolbarButton';

interface SelectionBarProps {
  editor: Editor;
  format: TextFormat;
  lastHighlight: HighlightColor;
  setLastHighlight: (color: HighlightColor) => void;
  openLinkDialog: () => void;
  onClose: () => void;
  /** La cinta: la mini barra no la tapa. */
  ribbon: React.RefObject<HTMLElement | null>;
}

const GAP_PX = 10;
const EDGE_PX = 8;
/** La barra de estado de abajo. */
const STATUS_PX = 48;

/** PC: lo que más se hace con un texto elegido, justo encima de él. */
export const SelectionBar: React.FC<SelectionBarProps> = ({ editor, format, lastHighlight, setLastHighlight, openLinkDialog, onClose, ribbon }) => {
  const barRef = useRef<HTMLDivElement>(null);
  const [palette, setPalette] = useState<'highlight' | 'color' | null>(null);
  const { activeHighlight, activeTextColor } = format;
  const chain = () => editor.chain().focus();

  // Encima de lo elegido; si no cabe, debajo. Escribe la posición en el elemento: no hace falta otro render
  const place = useCallback(() => {
    const bar = barRef.current;
    if (!bar || editor.isDestroyed) return;
    const { from, to, head } = editor.state.selection;
    const start = editor.view.coordsAtPos(from);
    const end = editor.view.coordsAtPos(to, -1);
    const caret = head === from ? start : end;
    const top = (ribbon.current?.getBoundingClientRect().bottom ?? 0) + EDGE_PX;
    const bottom = window.innerHeight - STATUS_PX;
    const { offsetWidth: width, offsetHeight: height } = bar;
    const above = start.top - GAP_PX - height;
    const y = above >= top ? above : end.bottom + GAP_PX;
    // Lo elegido salió de la pantalla: la barra también. Muy largo y a caballo: se queda arriba, a la vista
    const gone = end.bottom < top || start.top > bottom;
    const center = Math.abs(start.top - end.top) < 4 ? (start.left + end.right) / 2 : caret.left;
    bar.style.visibility = gone ? 'hidden' : 'visible';
    bar.style.left = `${Math.round(Math.max(EDGE_PX, Math.min(center - width / 2, document.documentElement.clientWidth - width - EDGE_PX)))}px`;
    bar.style.top = `${Math.round(y + height > bottom ? top : y)}px`;
  }, [editor, ribbon]);
  // En cada render: la negrita ensancha el texto y la paleta cambia el alto
  useLayoutEffect(place);
  useEffect(() => {
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [place]);

  const togglePalette = (name: 'highlight' | 'color') => setPalette((current) => (current === name ? null : name));
  const clearColor = palette === 'highlight' ? () => chain().unsetHighlight().run() : () => chain().unsetColor().run();

  return createPortal(
    <div
      ref={barRef}
      data-selection-bar="true"
      role="toolbar"
      aria-label="Formato del texto elegido"
      className="fixed z-40 w-max rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-1 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
    >
      <div className="flex items-center gap-0.5">
        <ToolbarButton label="Negrita (Ctrl+B)" icon={Bold} isActive={editor.isActive('bold')} onClick={() => chain().toggleBold().run()} />
        <ToolbarButton label="Cursiva (Ctrl+I)" icon={Italic} isActive={editor.isActive('italic')} onClick={() => chain().toggleItalic().run()} />
        <ToolbarButton label="Subrayado (Ctrl+U)" icon={Underline} isActive={editor.isActive('underline')} onClick={() => chain().toggleUnderline().run()} />
        <span className="mx-0.5 h-6 w-px bg-[var(--color-md-outline-variant)]" aria-hidden="true" />
        <ToolbarButton label="Resaltar" help={optionHelp('inicio', 'highlight')} icon={Highlighter} isActive={palette === 'highlight'} menuTrigger indicatorColor={activeHighlight ?? lastHighlight} onClick={() => togglePalette('highlight')} />
        <ToolbarButton label="Color del texto" help={optionHelp('inicio', 'color')} icon={Palette} isActive={palette === 'color'} menuTrigger indicatorHex={activeTextColor ?? undefined} onClick={() => togglePalette('color')} />
        <span className="mx-0.5 h-6 w-px bg-[var(--color-md-outline-variant)]" aria-hidden="true" />
        <ToolbarButton
          label={editor.isActive('link') ? 'Editar enlace' : 'Enlace'}
          help={optionHelp('insertar', 'link')}
          icon={LinkIcon}
          isActive={editor.isActive('link')}
          onClick={() => {
            onClose();
            openLinkDialog();
          }}
        />
        <ToolbarButton label="Borrar formato" help={optionHelp('inicio', 'clear')} icon={RemoveFormatting} onClick={() => chain().unsetAllMarks().run()} />
      </div>
      {palette && (
        <div role="group" aria-label={palette === 'highlight' ? 'Colores del resaltador' : 'Colores del texto'} className="mt-1 flex items-center gap-2 border-t border-[var(--color-md-outline-variant)] px-1.5 pb-1 pt-2">
          {palette === 'highlight' ? (
            <HighlightSwatches
              current={activeHighlight}
              last={lastHighlight}
              verb="Resaltar"
              onChoose={(color) => {
                chain().setHighlight(color).run();
                setLastHighlight(color);
                saveLastHighlight(color);
                setPalette(null);
              }}
            />
          ) : (
            <TextColorSwatches
              current={activeTextColor}
              className="flex items-center gap-2"
              onChoose={(value) => {
                chain().setColor(value).run();
                setPalette(null);
              }}
            />
          )}
          <ToolbarButton
            label={palette === 'highlight' ? 'Quitar resaltado' : 'Color normal'}
            icon={Eraser}
            disabled={palette === 'highlight' ? !activeHighlight : !activeTextColor}
            onClick={() => {
              clearColor();
              setPalette(null);
            }}
          />
        </div>
      )}
    </div>,
    document.body
  );
};
