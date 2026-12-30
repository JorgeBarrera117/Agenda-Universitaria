import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { BACK_PRIORITY, useBackButton } from '../../../shared/hooks/useBackButton';

/**
 * PC: mini barra junto al texto elegido con el ratón, como en Word. Con el teclado no sale (estorbaría al
 * escribir) y con el dedo tampoco: ahí ya está el menú de Android, y en el teléfono sus herramientas salen
 * en la barra de abajo.
 */
export function useSelectionBar(editor: Editor | null, enabled: boolean) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!editor || !enabled) return;
    const hasText = () => {
      const { selection, doc } = editor.state;
      // En un bloque de código no hay negrita ni colores
      return selection instanceof TextSelection && !selection.empty && !selection.$from.parent.type.spec.code && doc.textBetween(selection.from, selection.to, ' ').trim() !== '';
    };
    let startedInText = false;
    let timer = 0;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('[data-selection-bar]')) return;
      setOpen(false);
      window.clearTimeout(timer);
      startedInText = event.button === 0 && event.pointerType === 'mouse' && editor.view.dom.contains(target) && !target?.closest('[data-editor-control]');
    };
    // Se puede soltar fuera del apunte al arrastrar deprisa: por eso se escucha en toda la ventana
    const onPointerUp = () => {
      if (!startedInText) return;
      startedInText = false;
      timer = window.setTimeout(() => setOpen(hasText()), 60);
    };
    const onSelection = () => {
      if (!hasText()) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      // Mayús + flechas cambia lo elegido: se sigue con el teclado
      if (event.key === 'Escape' || event.shiftKey) setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('keydown', onKeyDown, true);
    editor.on('selectionUpdate', onSelection);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('keydown', onKeyDown, true);
      editor.off('selectionUpdate', onSelection);
      setOpen(false);
    };
  }, [editor, enabled]);

  useBackButton(() => {
    setOpen(false);
    return true;
  }, BACK_PRIORITY.MODAL, open);

  return { selectionBarOpen: open, closeSelectionBar: () => setOpen(false) };
}
