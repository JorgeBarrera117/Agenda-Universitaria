import React from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { X } from 'lucide-react';
import { ToolbarButton } from './ToolbarButton';

interface NavigationPaneProps {
  editor: Editor;
  /** Dónde empieza: bajo la barra de título y la cinta (px desde arriba). */
  top: number;
  onClose: () => void;
}

/** PC: panel de navegación con los títulos del apunte, para saltar entre secciones. */
export const NavigationPane: React.FC<NavigationPaneProps> = ({ editor, top, onClose }) => {
  const headings: { pos: number; level: number; text: string }[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading') {
      headings.push({ pos, level: Number(node.attrs.level) || 1, text: node.textContent.trim() });
      return false;
    }
    return node.isBlock && !node.isTextblock;
  });
  const selectionPos = editor.state.selection.from;
  const activeHeadingPos = headings.reduce<number | null>((found, heading) => (heading.pos <= selectionPos ? heading.pos : found), null);
  const goToHeading = (pos: number) => {
    editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();
  };

  return createPortal(
    <nav
      aria-label="Panel de navegación: títulos del apunte"
      className="fixed bottom-9 left-0 z-20 flex w-64 flex-col border-r border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)]"
      style={{ top }}
    >
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Navegación</p>
        <ToolbarButton label="Cerrar el panel de navegación" icon={X} onClick={onClose} />
      </div>
      {headings.length === 0 ? (
        <p className="px-4 py-2 text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">
          Los títulos del apunte (Título 1, 2 y 3) aparecen aquí para saltar entre secciones.
        </p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {headings.map((heading) => (
            <li key={heading.pos}>
              <button
                type="button"
                onClick={() => goToHeading(heading.pos)}
                aria-current={heading.pos === activeHeadingPos ? 'location' : undefined}
                style={{ paddingLeft: `${0.5 + (heading.level - 1) * 0.875}rem` }}
                className={`block w-full truncate rounded-lg py-1.5 pr-2 text-left text-xs transition-colors ${
                  heading.pos === activeHeadingPos
                    ? 'bg-[var(--color-md-secondary-container)] font-bold text-[var(--color-md-on-secondary-container)]'
                    : `text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)] ${heading.level === 1 ? 'font-bold' : ''}`
                }`}
              >
                {heading.text || 'Título sin texto'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>,
    document.body
  );
};
