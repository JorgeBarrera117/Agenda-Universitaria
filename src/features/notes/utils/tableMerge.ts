import type { Editor } from '@tiptap/react';
import type { EditorState } from '@tiptap/pm/state';
import { CellSelection, isInTable, mergeCells, selectedRect } from '@tiptap/pm/tables';

export type MergeSide = 'right' | 'left' | 'up' | 'down';

/** La celda del cursor y su vecina, elegidas; null si no hay vecina o no forman un rectángulo. */
function withNeighbor(state: EditorState, side: MergeSide): CellSelection | null {
  if (!isInTable(state)) return null;
  const { map, tableStart, top, left, bottom, right } = selectedRect(state);
  const row = side === 'down' ? bottom : side === 'up' ? top - 1 : top;
  const col = side === 'right' ? right : side === 'left' ? left - 1 : left;
  if (row < 0 || col < 0 || row >= map.height || col >= map.width) return null;
  const selection = CellSelection.create(state.doc, tableStart + map.map[top * map.width + left], tableStart + map.map[row * map.width + col]);
  // Con celdas ya unidas de por medio, puede no salir un rectángulo
  return mergeCells(state.apply(state.tr.setSelection(selection))) ? selection : null;
}

export function canMergeWith(state: EditorState, side: MergeSide): boolean {
  return withNeighbor(state, side) !== null;
}

/**
 * Une la celda del cursor con una de sus vecinas. Con el dedo no se pueden elegir varias celdas
 * arrastrando: esta es la manera de unirlas en el teléfono.
 */
export function mergeWith(editor: Editor, side: MergeSide): void {
  const selection = withNeighbor(editor.state, side);
  if (!selection) return;
  editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.setSelection(selection);
      return true;
    })
    .mergeCells()
    .run();
}
