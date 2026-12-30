import type { Editor } from '@tiptap/react';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Selection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { TableMap, isInTable, selectedRect } from '@tiptap/pm/tables';
import { alignTable, isFullWidth, tidyPlacement, toggleBeside, type TablePlacement } from './tablePlacement';
import { MIN_COLUMN_PX, clampRowHeight, clampTableWidth, columnShares, growColumns, storedShares, storedWidths } from './tableSizing';

/** Parte del ancho de cada columna de una tabla del apunte. */
export function tableShares(table: PMNode): number[] {
  return columnShares(tableWidths(table));
}

export function tableWidths(table: PMNode): (number | null)[] {
  const cells: Record<string, unknown>[] = [];
  table.firstChild?.forEach((cell) => cells.push(cell.attrs));
  return storedWidths(cells);
}

/** Guarda el ancho de cada columna en sus celdas; con null, la tabla vuelve a repartirlo por igual. */
export function setColumnShares(tr: Transaction, tablePos: number, shares: readonly number[] | null): void {
  const table = tr.doc.nodeAt(tablePos);
  if (!table) return;
  const widths = shares && storedShares(shares);
  const map = TableMap.get(table);
  for (const cellPos of new Set(map.map)) {
    const cell = table.nodeAt(cellPos);
    if (!cell) continue;
    const column = map.colCount(cellPos);
    const colwidth = widths && widths.slice(column, column + Number(cell.attrs.colspan ?? 1));
    tr.setNodeMarkup(tablePos + 1 + cellPos, undefined, { ...cell.attrs, colwidth });
  }
}

/** Alto mínimo de una fila (px); null: el de su texto. */
export function setRowHeight(tr: Transaction, tablePos: number, rowIndex: number, height: number | null): void {
  const table = tr.doc.nodeAt(tablePos);
  if (!table || rowIndex >= table.childCount) return;
  let pos = tablePos + 1;
  for (let index = 0; index < rowIndex; index++) pos += table.child(index).nodeSize;
  tr.setNodeMarkup(pos, undefined, { ...table.child(rowIndex).attrs, height });
}

export function placementOf(table: PMNode): TablePlacement {
  const { width, place, beside } = table.attrs;
  return {
    width: typeof width === 'number' ? width : null,
    place: typeof place === 'number' || place === 'center' || place === 'right' ? place : null,
    beside: beside === true,
  };
}

/** Ancho de la tabla y su sitio a lo ancho del texto. */
export function setTablePlacement(tr: Transaction, tablePos: number, placement: TablePlacement): void {
  const table = tr.doc.nodeAt(tablePos);
  if (table) tr.setNodeMarkup(tablePos, undefined, { ...table.attrs, ...tidyPlacement(placement) });
}

/** La tabla del cursor, con las filas y columnas elegidas y sus medidas de ahora. */
export function readTableSize(editor: Editor) {
  const { state, view } = editor;
  if (!isInTable(state)) return null;
  const rect = selectedRect(state);
  const tablePos = rect.tableStart - 1;
  const dom = view.nodeDOM(tablePos);
  const element = dom instanceof HTMLElement ? dom.querySelector('table') : null;
  const scale = element && element.offsetWidth > 0 ? element.getBoundingClientRect().width / element.offsetWidth : 1;
  const rowElements = Array.from(element?.tBodies[0]?.rows ?? []);
  return {
    tablePos,
    shares: tableShares(rect.table),
    columns: Array.from({ length: rect.right - rect.left }, (_, index) => rect.left + index),
    rows: Array.from({ length: rect.bottom - rect.top }, (_, index) => rect.top + index),
    placement: placementOf(rect.table),
    tableWidth: typeof rect.table.attrs.width === 'number' ? rect.table.attrs.width : 100,
    minShare: element && element.offsetWidth > 0 ? MIN_COLUMN_PX / element.offsetWidth : 0.05,
    heights: rowElements.map((row) => row.getBoundingClientRect().height / scale),
  };
}

export type TableSize = NonNullable<ReturnType<typeof readTableSize>>;

/** ¿La tabla del cursor tiene alguna medida puesta a mano? */
export function tableHasSizes(state: EditorState): boolean {
  if (!isInTable(state)) return false;
  const { table } = selectedRect(state);
  let sized = table.attrs.width !== null || tableWidths(table).some((width) => width !== null);
  table.forEach((row) => {
    if (row.attrs.height !== null) sized = true;
  });
  return sized;
}

function change(editor: Editor, edit: (tr: Transaction) => void): void {
  const { tr } = editor.state;
  edit(tr);
  if (tr.docChanged) editor.view.dispatch(tr);
}

export function stepColumns(editor: Editor, size: TableSize, delta: number): void {
  change(editor, (tr) => setColumnShares(tr, size.tablePos, growColumns(size.shares, size.columns, delta, size.minShare)));
}

export function stepRows(editor: Editor, size: TableSize, deltaPx: number): void {
  change(editor, (tr) => {
    for (const row of size.rows) setRowHeight(tr, size.tablePos, row, clampRowHeight((size.heights[row] ?? 0) + deltaPx));
  });
}

export function stepTableWidth(editor: Editor, size: TableSize, delta: number): void {
  change(editor, (tr) => setTablePlacement(tr, size.tablePos, { ...size.placement, width: clampTableWidth(size.tableWidth + delta) }));
}

export function equalColumns(editor: Editor, size: TableSize): void {
  change(editor, (tr) => setColumnShares(tr, size.tablePos, size.shares.map(() => 1 / size.shares.length)));
}

/** Todas las filas tan altas como la más alta: así ninguna corta su texto. */
export function equalRows(editor: Editor, size: TableSize): void {
  const height = clampRowHeight(Math.max(...size.heights));
  change(editor, (tr) => size.heights.forEach((_, row) => setRowHeight(tr, size.tablePos, row, height)));
}

/** Quita todas las medidas: columnas iguales, filas a la altura de su texto y la tabla a todo el ancho. */
export function clearTableSizes(editor: Editor, size: TableSize): void {
  change(editor, (tr) => {
    setColumnShares(tr, size.tablePos, null);
    size.heights.forEach((_, row) => setRowHeight(tr, size.tablePos, row, null));
    setTablePlacement(tr, size.tablePos, { width: null, place: null, beside: false });
  });
}

/** Sitio de la tabla del cursor a lo ancho, o null si no hay (con todo el ancho no tiene lado). */
export function placedTable(state: EditorState): TablePlacement | null {
  if (!isInTable(state)) return null;
  const placement = placementOf(selectedRect(state).table);
  return isFullWidth(placement) ? null : placement;
}

export function placeTable(editor: Editor, size: TableSize, place: 'center' | 'right' | null): void {
  change(editor, (tr) => setTablePlacement(tr, size.tablePos, alignTable(size.placement, place)));
}

export function toggleTableBeside(editor: Editor, size: TableSize): void {
  change(editor, (tr) => setTablePlacement(tr, size.tablePos, toggleBeside(size.placement)));
}

/** ¿Hay algo antes (-1) o después (1) de la tabla del cursor, para pasarla al otro lado? */
export function canShiftTable(state: EditorState, direction: -1 | 1): boolean {
  if (!isInTable(state)) return false;
  const $table = state.doc.resolve(selectedRect(state).tableStart - 1);
  return $table.parent.maybeChild($table.index() + direction) !== null;
}

/** Cambia la tabla del cursor con el bloque de antes o de después; el cursor sigue en su celda. */
export function shiftTable(editor: Editor, size: TableSize, direction: -1 | 1): void {
  const { state, view } = editor;
  const { tablePos } = size;
  const table = state.doc.nodeAt(tablePos);
  const $table = state.doc.resolve(tablePos);
  const sibling = $table.parent.maybeChild($table.index() + direction);
  if (!table || !sibling) return;
  const to = direction < 0 ? tablePos - sibling.nodeSize : tablePos + sibling.nodeSize;
  const tr = state.tr.delete(tablePos, tablePos + table.nodeSize).insert(to, table);
  tr.setSelection(Selection.near(tr.doc.resolve(to + Math.max(1, state.selection.from - tablePos)), 1));
  view.dispatch(tr.scrollIntoView());
}
