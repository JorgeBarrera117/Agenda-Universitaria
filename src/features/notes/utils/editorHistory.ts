import type { Editor } from '@tiptap/react';
import type { MouseEvent } from 'react';
import { focusAfterMedia } from './editorInsert';

/**
 * Deshacer y Rehacer desde los botones. En el teléfono no abren el teclado: si estaba cerrado, tapaba
 * justo lo que se acababa de recuperar.
 */
export function undoEdit(editor: Editor | null): void {
  if (editor?.commands.undo()) focusAfterMedia(editor.view);
}

export function redoEdit(editor: Editor | null): void {
  if (editor?.commands.redo()) focusAfterMedia(editor.view);
}

/** El botón no le quita el cursor al apunte: si se estaba escribiendo, el teclado sigue abierto. */
export function keepEditorFocus(event: MouseEvent): void {
  event.preventDefault();
}
