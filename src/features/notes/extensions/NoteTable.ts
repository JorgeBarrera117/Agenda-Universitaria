import { Table, TableRow } from '@tiptap/extension-table';
import type { Node as PMNode } from '@tiptap/pm/model';
import { closeHistory } from '@tiptap/pm/history';
import { Plugin } from '@tiptap/pm/state';
import { isInTable, selectedRect } from '@tiptap/pm/tables';
import { Decoration, DecorationSet, type EditorView, type NodeView, type ViewMutationRecord } from '@tiptap/pm/view';
import { capturePointer, contentBox } from '../utils/blockDrag';
import { setColumnShares, setRowHeight, setTableWidth, tableShares, tableWidths } from '../utils/tableSizeCommands';
import { MIN_COLUMN_PX, clampRowHeight, clampTableWidth, heightLabel, moveColumnEdge, snapTableWidth, widthLabel } from '../utils/tableSizing';

const percent = (share: number) => `${Math.round(share * 10000) / 100}%`;

function isSized(table: PMNode): boolean {
  return table.attrs.width !== null || tableWidths(table).some((width) => width !== null);
}

/** Medidas de la tabla en CSS: ancho en % del texto y un mínimo para que cada columna se vea. */
function tableStyle(table: PMNode, cellMinWidth: number): { width: string; minWidth: string } {
  return {
    width: typeof table.attrs.width === 'number' ? `${table.attrs.width}%` : '100%',
    minWidth: `${tableWidths(table).length * cellMinWidth}px`,
  };
}

interface EdgeDrag {
  axis: 'column' | 'row';
  index: number;
  pointerId: number;
  x: number;
  y: number;
  moved: boolean;
  /** Lo que se guardará al soltar. */
  commit: (() => void) | null;
}

/**
 * Tabla con bordes que se arrastran, como en Word, Excel o Canva:
 * - el borde entre dos columnas reparte su ancho; el de la derecha cambia el de toda la tabla;
 * - el borde de abajo de una fila cambia su alto (nunca menos que su texto).
 * Con el mouse se arrastra el borde en cualquier punto; con el dedo, desde los tiradores que salen arriba y
 * a la izquierda de la tabla donde está el cursor. Se guarda al soltar: Deshacer lo revierte de una vez.
 */
class NoteTableView implements NodeView {
  dom: HTMLDivElement;
  contentDOM: HTMLTableSectionElement;
  private scroller: HTMLDivElement;
  private table: HTMLTableElement;
  private colgroup: HTMLElement;
  private edges: HTMLDivElement | null = null;
  private badge: HTMLSpanElement | null = null;
  /** Alto de la fila mientras se arrastra: va en una regla porque ProseMirror vigila los atributos de la fila. */
  private liveRow: HTMLStyleElement | null = null;
  private observer: ResizeObserver | null = null;
  private frame = 0;
  private drag: EdgeDrag | null = null;

  private node: PMNode;
  private view: EditorView;
  private getPos: () => number | undefined;
  private cellMinWidth: number;

  constructor(node: PMNode, view: EditorView, getPos: () => number | undefined, cellMinWidth: number) {
    this.node = node;
    this.view = view;
    this.getPos = getPos;
    this.cellMinWidth = cellMinWidth;
    this.dom = document.createElement('div');
    this.dom.className = 'note-table';
    this.scroller = document.createElement('div');
    this.scroller.className = 'tableWrapper';
    this.table = document.createElement('table');
    this.colgroup = document.createElement('colgroup');
    this.contentDOM = document.createElement('tbody');
    this.table.append(this.colgroup, this.contentDOM);
    this.scroller.append(this.table);
    this.dom.append(this.scroller);
    this.renderSizes(tableShares(node));
    if (view.editable) this.addEdges();
  }

  private renderSizes(shares: readonly number[], width = tableStyle(this.node, this.cellMinWidth).width): void {
    this.table.style.width = width;
    this.table.style.minWidth = tableStyle(this.node, this.cellMinWidth).minWidth;
    while (this.colgroup.childElementCount > shares.length) this.colgroup.lastElementChild?.remove();
    while (this.colgroup.childElementCount < shares.length) this.colgroup.append(document.createElement('col'));
    shares.forEach((share, index) => {
      (this.colgroup.children[index] as HTMLElement).style.width = percent(share);
    });
  }

  private addEdges(): void {
    this.edges = document.createElement('div');
    this.edges.className = 'note-table-edges';
    this.edges.contentEditable = 'false';
    this.edges.setAttribute('aria-hidden', 'true');
    // El teclado del teléfono no se abre al tocarlos (useQuietKeyboard)
    this.edges.dataset.editorControl = 'true';
    this.badge = document.createElement('span');
    this.badge.className = 'note-table-size';
    this.liveRow = document.createElement('style');
    this.dom.append(this.edges, this.liveRow);
    this.edges.addEventListener('pointerdown', this.onPointerDown);
    this.edges.addEventListener('pointermove', this.onPointerMove);
    this.edges.addEventListener('pointerup', this.onPointerUp);
    this.edges.addEventListener('pointercancel', this.onPointerCancel);
    this.edges.addEventListener('mousedown', (event) => event.preventDefault());
    this.dom.addEventListener('pointerenter', this.schedule);
    this.scroller.addEventListener('scroll', this.schedule, { passive: true });
    this.observer = new ResizeObserver(this.schedule);
    this.observer.observe(this.table);
  }

  private schedule = (): void => {
    window.cancelAnimationFrame(this.frame);
    this.frame = window.requestAnimationFrame(this.placeEdges);
  };

  /** Pone un borde sobre cada línea de la tabla. Solo si se ven: con el mouse encima o el cursor dentro. */
  private placeEdges = (): void => {
    if (!this.edges || !this.badge || !this.dom.isConnected) return;
    if (!this.drag && !this.dom.matches(':hover') && !this.dom.classList.contains('has-cursor')) return;
    const origin = this.dom.getBoundingClientRect();
    const table = this.table.getBoundingClientRect();
    const clip = this.scroller.getBoundingClientRect();
    const scale = this.scale();
    this.dom.style.setProperty('--note-ui-scale', String(Math.round((1 / Math.min(4, Math.max(0.25, scale))) * 100) / 100));
    const left = (table.left - origin.left) / scale;
    const top = (table.top - origin.top) / scale;
    const width = table.width / scale;
    const height = table.height / scale;

    const columns = Array.from(this.colgroup.children) as HTMLElement[];
    const rows = Array.from(this.contentDOM.children) as HTMLElement[];
    const wanted = columns.length + rows.length;
    const marks = Array.from(this.edges.querySelectorAll<HTMLElement>('.note-table-edge'));
    while (marks.length > wanted) marks.pop()?.remove();
    while (marks.length < wanted) {
      const mark = document.createElement('span');
      mark.className = 'note-table-edge';
      const grip = document.createElement('span');
      grip.className = 'note-table-grip';
      mark.append(grip);
      this.edges.append(mark);
      marks.push(mark);
    }
    let x = left;
    columns.forEach((column, index) => {
      const mark = marks[index];
      x += (width * (Number.parseFloat(column.style.width) || 0)) / 100;
      mark.dataset.axis = 'column';
      mark.dataset.index = String(index);
      mark.style.cssText = `left:${x}px;top:${top}px;height:${height}px`;
      // Fuera de lo que se ve de una tabla que se desplaza de lado
      const clientX = origin.left + x * scale;
      mark.hidden = clientX < clip.left - 2 || clientX > clip.right + 2;
    });
    rows.forEach((row, index) => {
      const mark = marks[columns.length + index];
      mark.dataset.axis = 'row';
      mark.dataset.index = String(index);
      mark.hidden = false;
      mark.style.cssText = `top:${(row.getBoundingClientRect().bottom - origin.top) / scale}px;left:${Math.max(0, left)}px;width:${Math.min(width, clip.width / scale)}px`;
    });
  };

  /** La hoja se ve a escala: cuántos píxeles de pantalla mide uno del apunte. */
  private scale(): number {
    return this.dom.offsetWidth > 0 ? this.dom.getBoundingClientRect().width / this.dom.offsetWidth || 1 : 1;
  }

  private onPointerDown = (event: PointerEvent): void => {
    const mark = event.target instanceof Element ? event.target.closest<HTMLElement>('.note-table-edge') : null;
    const isGrip = event.target instanceof Element && event.target.classList.contains('note-table-grip');
    // Con el dedo, solo desde el tirador: un borde al paso no debe frenar el desplazamiento de la página
    if (!mark || !this.edges || event.button !== 0 || !event.isPrimary || (event.pointerType === 'touch' && !isGrip)) return;
    event.preventDefault();
    event.stopPropagation();
    capturePointer(this.edges, event.pointerId);
    this.drag = {
      axis: mark.dataset.axis === 'row' ? 'row' : 'column',
      index: Number(mark.dataset.index),
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      commit: null,
    };
    mark.classList.add('is-dragging');
    this.dom.classList.add('is-resizing');
    window.addEventListener('keydown', this.onKeyDown, true);
  };

  private onPointerMove = (event: PointerEvent): void => {
    const { drag } = this;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.abs(drag.axis === 'row' ? dy : dx) < 3) return;
    drag.moved = true;
    if (drag.axis === 'row') this.dragRow(drag, dy);
    else this.dragColumn(drag, dx);
    this.placeEdges();
  };

  private dragColumn(drag: EdgeDrag, dx: number): void {
    const shares = tableShares(this.node);
    if (drag.index === shares.length - 1) {
      // Borde derecho: el ancho de toda la tabla; las columnas conservan su proporción
      const container = contentBox(this.dom).width;
      const start = typeof this.node.attrs.width === 'number' ? this.node.attrs.width : 100;
      const width = snapTableWidth(clampTableWidth(start + (dx / container) * 100));
      this.renderSizes(shares, `${width}%`);
      this.showBadge(`Ancho de la tabla: ${width} %`);
      drag.commit = () => this.save((pos) => (tr) => setTableWidth(tr, pos, width));
      return;
    }
    const tablePx = this.table.offsetWidth || 1;
    const next = moveColumnEdge(shares, drag.index, dx / this.scale() / tablePx, MIN_COLUMN_PX / tablePx);
    this.renderSizes(next);
    this.showBadge(`Ancho: ${widthLabel(next[drag.index])} · ${widthLabel(next[drag.index + 1])}`);
    drag.commit = () => this.save((pos) => (tr) => setColumnShares(tr, pos, next));
  }

  private dragRow(drag: EdgeDrag, dy: number): void {
    const row = this.contentDOM.children[drag.index];
    if (!(row instanceof HTMLElement) || !this.liveRow) return;
    const top = row.getBoundingClientRect().top;
    // El borde sigue al puntero aunque la página se haya movido desde que empezó
    const wanted = clampRowHeight((drag.y + dy - top) / this.scale());
    this.dom.dataset.resizingRow = 'true';
    this.liveRow.textContent = `.note-table[data-resizing-row] > .tableWrapper > table > tbody > tr:nth-child(${drag.index + 1}) { height: ${wanted}px !important; }`;
    const shown = row.getBoundingClientRect().height / this.scale();
    const fitsText = shown > wanted + 1;
    this.showBadge(fitsText ? `Alto: ${heightLabel(shown)} (el de su texto)` : `Alto: ${heightLabel(wanted)}`);
    drag.commit = () => this.save((pos) => (tr) => setRowHeight(tr, pos, drag.index, fitsText ? null : wanted));
  }

  private showBadge(text: string): void {
    if (!this.badge || !this.edges || !this.drag) return;
    const mark = this.edges.querySelector('.is-dragging');
    this.badge.textContent = text;
    this.badge.dataset.axis = this.drag.axis;
    if (mark && this.badge.parentElement !== mark) mark.append(this.badge);
  }

  private save(edit: (pos: number) => (tr: EditorView['state']['tr']) => void): void {
    const pos = this.getPos();
    if (pos === undefined) return;
    // Cada arrastre se deshace por separado, aunque vayan muy seguidos
    const tr = closeHistory(this.view.state.tr);
    edit(pos)(tr);
    this.view.dispatch(tr);
  }

  private endDrag(commit: boolean): void {
    const { drag } = this;
    if (!drag) return;
    this.drag = null;
    window.removeEventListener('keydown', this.onKeyDown, true);
    this.dom.classList.remove('is-resizing');
    this.edges?.querySelector('.is-dragging')?.classList.remove('is-dragging');
    this.badge?.remove();
    if (commit) drag.commit?.();
    delete this.dom.dataset.resizingRow;
    if (this.liveRow) this.liveRow.textContent = '';
    this.renderSizes(tableShares(this.node));
    this.schedule();
  }

  private onPointerUp = (event: PointerEvent): void => {
    if (event.pointerId === this.drag?.pointerId) this.endDrag(true);
  };

  private onPointerCancel = (event: PointerEvent): void => {
    if (event.pointerId === this.drag?.pointerId) this.endDrag(false);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    this.endDrag(false);
  };

  update(node: PMNode): boolean {
    if (node.type !== this.node.type) return false;
    this.node = node;
    if (!this.drag) this.renderSizes(tableShares(node));
    // La clase «has-cursor» se pone justo después de esta llamada
    this.schedule();
    return true;
  }

  stopEvent(event: Event): boolean {
    return event.target instanceof globalThis.Node && Boolean(this.edges?.contains(event.target));
  }

  ignoreMutation(mutation: ViewMutationRecord): boolean {
    return mutation.type !== 'selection' && !this.contentDOM.contains(mutation.target);
  }

  destroy(): void {
    window.cancelAnimationFrame(this.frame);
    window.removeEventListener('keydown', this.onKeyDown, true);
    this.observer?.disconnect();
  }
}

/** Tabla del apunte: ancho propio (`data-width`, % del texto) y columnas de distinto ancho. */
export const NoteTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null as number | null,
        parseHTML: (element: HTMLElement) => {
          const width = Number.parseFloat(element.getAttribute('data-width') ?? '');
          return Number.isFinite(width) && width < 100 ? clampTableWidth(width) : null;
        },
        renderHTML: (attributes: Record<string, unknown>) => (typeof attributes.width === 'number' ? { 'data-width': String(attributes.width) } : {}),
      },
    };
  },

  renderHTML({ node, HTMLAttributes }) {
    const { width, minWidth } = tableStyle(node, this.options.cellMinWidth);
    const sized = isSized(node);
    return [
      'table',
      { ...this.options.HTMLAttributes, ...HTMLAttributes, ...(sized ? { 'data-sized': 'true' } : {}), style: sized ? `width: ${width}; min-width: ${minWidth}` : `min-width: ${minWidth}` },
      ['colgroup', ...tableShares(node).map((share) => ['col', sized ? { style: `width: ${percent(share)}` } : {}] as const)],
      ['tbody', 0],
    ];
  },

  addNodeView() {
    return ({ node, view, getPos }) => new NoteTableView(node, view, getPos as () => number | undefined, this.options.cellMinWidth);
  },

  addProseMirrorPlugins() {
    return [
      ...(this.parent?.() ?? []),
      // La tabla donde está el cursor enseña los tiradores (con el dedo no hay «pasar por encima»)
      new Plugin({
        props: {
          decorations: (state) => {
            if (!this.editor.isEditable || !isInTable(state)) return null;
            const { tableStart, table } = selectedRect(state);
            const from = tableStart - 1;
            return DecorationSet.create(state.doc, [Decoration.node(from, from + table.nodeSize, { class: 'has-cursor' })]);
          },
        },
      }),
    ];
  },
});

/** Fila con un alto mínimo propio (`data-height`, px); si el texto necesita más, crece. */
export const NoteTableRow = TableRow.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      height: {
        default: null as number | null,
        parseHTML: (element: HTMLElement) => {
          const height = Number.parseFloat(element.getAttribute('data-height') ?? '');
          return Number.isFinite(height) ? clampRowHeight(height) : null;
        },
        renderHTML: (attributes: Record<string, unknown>) =>
          typeof attributes.height === 'number' ? { 'data-height': String(attributes.height), style: `height: ${attributes.height}px` } : {},
      },
    };
  },
});
