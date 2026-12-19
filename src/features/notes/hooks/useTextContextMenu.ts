import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import type { Editor } from '@tiptap/react';
import type { EditorState } from '@tiptap/pm/state';
import { hasSpellingContextMenu, onTextContextMenu, requestSpellingContextMenu } from '../services/spellingService';
import { wordAtPosition, type WordRange } from '../utils/wordAtPosition';

/** La palabra mal escrita del clic derecho, dónde está en el apunte y cómo podría escribirse. */
export type Misspelling = WordRange & { suggestions: string[] };

/**
 * Ubica en el apunte la palabra que marcó el corrector: la selección (al hacer clic derecho, Windows
 * selecciona la palabra) o la palabra bajo el puntero. Si no coincide, no se ofrece reemplazarla.
 */
function findMisspelling(state: EditorState, pos: number, word: string, suggestions: string[]): Misspelling | null {
  const { from, to } = state.selection;
  if (from !== to && state.doc.textBetween(from, to) === word) return { word, from, to, suggestions };
  const range = wordAtPosition(state.doc, pos);
  return range && range.word === word ? { ...range, suggestions } : null;
}

/** Menú del clic derecho abierto: dónde va y qué palabra marcó el corrector. */
export interface TextContextMenuState {
  x: number;
  y: number;
  fromKeyboard: boolean;
  spelling: Misspelling | null;
}

/** PC: menú del clic derecho sobre el texto del apunte (en Windows, con las sugerencias del corrector). */
export function useTextContextMenu(editor: Editor | null) {
  // PC: menú del clic derecho en el texto (posición en pantalla; con teclado se enfoca el primero)
  // En la app de Windows lleva también la palabra mal escrita y las sugerencias del corrector
  const [contextMenu, setContextMenu] = useState<TextContextMenuState | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  // App de Windows: el clic derecho espera las sugerencias del corrector antes de abrir el menú
  const pendingContextMenuRef = useRef<{ x: number; y: number; fromKeyboard: boolean; pos: number } | null>(null);
  useEffect(() => {
    if (!editor) return;
    return onTextContextMenu(({ misspelledWord, suggestions }) => {
      const pending = pendingContextMenuRef.current;
      pendingContextMenuRef.current = null;
      if (!pending) return;
      setContextMenu({
        x: pending.x,
        y: pending.y,
        fromKeyboard: pending.fromKeyboard,
        spelling: misspelledWord ? findMisspelling(editor.state, pending.pos, misspelledWord, suggestions) : null,
      });
    });
  }, [editor]);

  // PC: el menú del clic derecho se cierra al tocar fuera, con Escape o al desplazarse
  useEffect(() => {
    if (!contextMenu) return;
    const menu = contextMenuRef.current;
    if (contextMenu.fromKeyboard) menu?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const close = () => setContextMenu(null);
    const onPointerDown = (event: PointerEvent) => {
      if (!menu?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        editor?.commands.focus();
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const items = Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? []);
      const index = items.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
      items[next]?.focus();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [contextMenu, editor]);

  const openContextMenu = (event: ReactMouseEvent<HTMLElement>) => {
    if (!editor) return;
    // Fotos y notas de voz conservan su propio comportamiento
    if (event.target instanceof Element && event.target.closest('img, [data-node-view-wrapper], input, button')) return;
    // Web: Mayús + clic derecho abre el menú del navegador, que es el que trae las sugerencias de ortografía
    if (event.shiftKey && !hasSpellingContextMenu()) return;
    const fromKeyboard = event.clientX === 0 && event.clientY === 0;
    let x = event.clientX;
    let y = event.clientY;
    if (fromKeyboard) {
      // Desde el teclado: junto al cursor del texto
      try {
        const caret = editor.view.coordsAtPos(editor.state.selection.head);
        x = caret.left;
        y = caret.bottom;
      } catch {
        // Sin coordenadas: el menú se coloca arriba a la izquierda del área visible
      }
    }
    if (hasSpellingContextMenu()) {
      // App de Windows: el evento sigue para que el corrector calcule las sugerencias de la palabra
      // bajo el puntero; el menú se abre cuando llegan (efecto de onTextContextMenu)
      const pos = fromKeyboard ? editor.state.selection.head : (editor.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? editor.state.selection.head);
      pendingContextMenuRef.current = { x, y, fromKeyboard, pos };
      requestSpellingContextMenu();
      return;
    }
    event.preventDefault();
    setContextMenu({ x, y, fromKeyboard, spelling: null });
  };
  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  return { contextMenu, contextMenuRef, openContextMenu, closeContextMenu };
}
