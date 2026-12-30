import { useEffect, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';

/** Con el teclado abierto queda bastante menos alto que el de la pantalla (las barras del navegador quitan menos). */
const KEYBOARD_CLOSED_RATIO = 0.72;

function keyboardIsClosed(): boolean {
  const height = Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight);
  return height >= window.screen.height * KEYBOARD_CLOSED_RATIO;
}

/**
 * Con el dedo, los botones de la barra no abren el teclado si estaba cerrado. Android lo saca con
 * cualquier toque mientras el apunte tiene el cursor, y tapaba el menú o lo que se acababa de cambiar.
 * El apunte conserva el cursor y la selección: solo pide no mostrar el teclado (`inputmode="none"`)
 * hasta que se toca el texto.
 */
export function useQuietKeyboard(editor: Editor | null, toolbarRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (!editor) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || editor.isDestroyed) return;
      const target = event.target as Element | null;
      const dom = editor.view.dom;
      // Los tiradores de una tabla están dentro del apunte, pero no son texto
      const isControl = toolbarRef.current?.contains(target) || Boolean(target?.closest('[data-editor-control]'));
      if (!isControl && dom.contains(target)) dom.removeAttribute('inputmode');
      else if (isControl && !target?.closest('input') && keyboardIsClosed()) dom.setAttribute('inputmode', 'none');
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [editor, toolbarRef]);
}
