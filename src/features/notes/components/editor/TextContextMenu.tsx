import React from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { Bold, BookPlus, ClipboardPaste, Copy, Italic, RemoveFormatting, Scissors, Search, TextSelect, Underline } from 'lucide-react';
import type { TextContextMenuState } from '../../hooks/useTextContextMenu';
import { addWordToDictionary } from '../../services/spellingService';
import { clipboardCommand, pastePlainText } from '../../utils/editorClipboard';

/** Una opción del menú del clic derecho del texto (PC). */
interface ContextMenuItem {
  id: string;
  label: string;
  /** Sin icono, el texto se alinea con los demás (sugerencias de ortografía). */
  icon?: React.ComponentType<{ className?: string }>;
  run: () => void;
  disabled?: boolean;
  shortcut?: string;
  /** En negrita: las sugerencias de ortografía, como en Word. */
  emphasis?: boolean;
}

interface TextContextMenuProps {
  editor: Editor;
  menu: TextContextMenuState;
  menuRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onSearch: () => void;
  showNotice: (text: string) => void;
}

/** PC: menú del clic derecho: ortografía, portapapeles, formato básico y buscar. */
export const TextContextMenu: React.FC<TextContextMenuProps> = ({ editor, menu, menuRef, onClose, onSearch, showNotice }) => {
  const hasSelection = !editor.state.selection.empty;
  const spelling = menu.spelling;
  /** Cambia la palabra mal escrita por la sugerencia, conservando su formato (si no cambió entretanto). */
  const replaceMisspelling = (suggestion: string) => {
    if (!spelling) return;
    const { from, to, word } = spelling;
    if (to > editor.state.doc.content.size || editor.state.doc.textBetween(from, to) !== word) return;
    editor
      .chain()
      .focus()
      .command(({ tr }) => {
        tr.insertText(suggestion, from, to);
        return true;
      })
      .run();
  };
  const spellingSection: ContextMenuItem[] = spelling
    ? [
        ...(spelling.suggestions.length > 0
          ? spelling.suggestions.map((suggestion, index) => ({ id: `spell-${index}`, label: suggestion, emphasis: true, run: () => replaceMisspelling(suggestion) }))
          : [{ id: 'spell-none', label: 'Sin sugerencias', disabled: true, run: () => undefined }]),
        { id: 'spell-add', label: 'Agregar al diccionario', icon: BookPlus, run: () => void addWordToDictionary(spelling.word) },
      ]
    : [];
  const contextMenuSections: ContextMenuItem[][] = [
    ...(spellingSection.length > 0 ? [spellingSection] : []),
    [
      { id: 'cut', label: 'Cortar', icon: Scissors, run: () => clipboardCommand(editor, 'cut', showNotice), disabled: !hasSelection, shortcut: 'Ctrl+X' },
      { id: 'copy', label: 'Copiar', icon: Copy, run: () => clipboardCommand(editor, 'copy', showNotice), disabled: !hasSelection, shortcut: 'Ctrl+C' },
      { id: 'paste', label: 'Pegar como texto', icon: ClipboardPaste, run: () => void pastePlainText(editor, showNotice), shortcut: 'Ctrl+V' },
    ],
    [
      { id: 'bold', label: 'Negrita', icon: Bold, run: () => editor.chain().focus().toggleBold().run(), shortcut: 'Ctrl+B' },
      { id: 'italic', label: 'Cursiva', icon: Italic, run: () => editor.chain().focus().toggleItalic().run(), shortcut: 'Ctrl+I' },
      { id: 'underline', label: 'Subrayado', icon: Underline, run: () => editor.chain().focus().toggleUnderline().run(), shortcut: 'Ctrl+U' },
      { id: 'clear', label: 'Borrar formato', icon: RemoveFormatting, run: () => editor.chain().focus().unsetAllMarks().clearNodes().run() },
    ],
    [
      { id: 'search', label: hasSelection ? 'Buscar la selección' : 'Buscar en el apunte', icon: Search, run: () => onSearch(), shortcut: 'Ctrl+F' },
      { id: 'select-all', label: 'Seleccionar todo', icon: TextSelect, run: () => editor.chain().focus().selectAll().run(), shortcut: 'Ctrl+A' },
    ],
  ];

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label="Opciones del texto"
      className="m3-menu-enter fixed z-50 w-60 rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
      // Alto aproximado: 360 px, más cada fila de ortografía (34 px) y su divisor
      style={{
        left: Math.max(8, Math.min(menu.x, window.innerWidth - 248)),
        top: Math.max(8, Math.min(menu.y, window.innerHeight - 360 - (spellingSection.length > 0 ? spellingSection.length * 34 + 9 : 0))),
      }}
    >
      {contextMenuSections.map((section, sectionIndex) => (
        <React.Fragment key={sectionIndex}>
          {sectionIndex > 0 && <div className="my-1 h-px bg-[var(--color-md-outline-variant)]" role="separator" />}
          {section.map((item) => {
            const ItemIcon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onClose();
                  item.run();
                }}
                className="flex min-h-[34px] w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)] focus-visible:bg-[var(--color-md-surface-container)] disabled:opacity-40"
              >
                {ItemIcon ? (
                  <ItemIcon className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                ) : (
                  <span className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className={`flex-1 ${item.emphasis ? 'font-bold' : ''}`}>{item.label}</span>
                {item.shortcut && <span className="text-11px text-[var(--color-md-on-surface-variant)]">{item.shortcut}</span>}
              </button>
            );
          })}
        </React.Fragment>
      ))}
    </div>,
    document.body
  );
};
