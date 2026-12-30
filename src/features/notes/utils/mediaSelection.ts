import type { Editor } from '@tiptap/react';
import { NodeSelection, Selection } from '@tiptap/pm/state';
import type { NoteImageAttrs } from '../extensions/NoteImage';
import { focusAfterMedia } from './editorInsert';

/** Cambios sobre la foto o la nota de voz seleccionada en el apunte. */

/**
 * Tras insertar una imagen TipTap la deja seleccionada (NodeSelection): lo siguiente que se escriba
 * o inserte la reemplazaría. Se lleva el cursor al párrafo de debajo (creándolo si no existe).
 */
export function placeCursorAfterImage(editor: Editor): void {
  const { state, view } = editor;
  const sel = state.selection;
  if (!(sel instanceof NodeSelection)) return;
  const tr = state.tr;
  if (!tr.doc.resolve(sel.to).nodeAfter) {
    tr.insert(sel.to, state.schema.nodes.paragraph.create());
  }
  tr.setSelection(Selection.near(tr.doc.resolve(sel.to), 1)).scrollIntoView();
  view.dispatch(tr);
  view.focus();
}

/** Intercambia el bloque seleccionado con el anterior (-1) o el siguiente (+1), conservándolo seleccionado. */
export function moveSelectedMedia(editor: Editor, direction: -1 | 1): void {
  const { state, view } = editor;
  const sel = state.selection;
  if (!(sel instanceof NodeSelection)) return;
  const $pos = state.doc.resolve(sel.from);
  const index = $pos.index();
  const sibling = $pos.parent.maybeChild(index + direction);
  if (!sibling) return;

  const tr = state.tr.delete(sel.from, sel.to);
  const insertAt = direction < 0 ? sel.from - sibling.nodeSize : sel.from + sibling.nodeSize;
  tr.insert(insertAt, sel.node);
  tr.setSelection(NodeSelection.create(tr.doc, insertAt)).scrollIntoView();
  view.dispatch(tr);
  focusAfterMedia(view);
}

/** Cambia atributos de la foto seleccionada sin perder la selección (sigue su barra de acciones). */
export function updateSelectedImage(editor: Editor, attrs: Partial<NoteImageAttrs>): void {
  const { state, view } = editor;
  const sel = state.selection;
  if (!(sel instanceof NodeSelection) || sel.node.type.name !== 'image') return;
  const tr = state.tr.setNodeMarkup(sel.from, undefined, { ...sel.node.attrs, ...attrs });
  tr.setSelection(NodeSelection.create(tr.doc, sel.from));
  view.dispatch(tr);
}
