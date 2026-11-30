import type { Node as PMNode } from '@tiptap/pm/model';
import type { EditorView } from '@tiptap/pm/view';
import { moveBlockNodeInView } from './editorInsert';

/**
 * Arrastrar una foto o una nota de voz a otro lugar del apunte, con el dedo o el mouse (Pointer
 * Events), como en Word o Canva. Mientras se arrastra:
 * - una línea de color marca dónde quedará (siempre entre bloques del apunte, nunca dentro de una
 *   lista o tabla: así no se rompe su estructura);
 * - una miniatura sigue al puntero;
 * - cerca del borde de arriba o de abajo la página se desplaza sola.
 * Al soltar se mueve con moveBlockNodeInView (una transacción: Deshacer la revierte entera).
 * Esc o un gesto cancelado (pointercancel) lo anulan.
 */
export interface BlockDragOptions {
  /** Elemento que recibe el puntero (tirador o la propia foto). */
  handle: HTMLElement;
  /** Vista del bloque: queda atenuada mientras se arrastra. */
  source?: HTMLElement | null;
  /** Lo que muestra la miniatura que sigue al puntero. */
  ghost: { label: string; imageSrc?: string };
}

/** Distancia al borde de la ventana desde la que la página se desplaza sola (px). */
const EDGE_TOP = 110;
const EDGE_BOTTOM = 140;
const MAX_SCROLL_STEP = 18;

function scrollParent(element: HTMLElement): HTMLElement | null {
  let current = element.parentElement;
  while (current && current !== document.body) {
    const { overflowY } = window.getComputedStyle(current);
    if ((overflowY === 'auto' || overflowY === 'scroll') && current.scrollHeight > current.clientHeight) return current;
    current = current.parentElement;
  }
  return null;
}

interface DropTarget {
  pos: number;
  /** Línea indicadora, en coordenadas de la ventana. */
  y: number;
  left: number;
  width: number;
}

/** Dónde quedaría el bloque si se suelta en (x, y): antes o después del bloque de primer nivel tocado. */
function dropTargetAt(view: EditorView, x: number, y: number): DropTarget | null {
  const editorRect = view.dom.getBoundingClientRect();
  const left = Math.min(Math.max(x, editorRect.left + 4), editorRect.right - 4);
  const top = Math.min(Math.max(y, editorRect.top + 1), editorRect.bottom - 1);
  const hit = view.posAtCoords({ left, top });
  if (!hit) return null;
  const { doc } = view.state;
  const $pos = doc.resolve(hit.pos);

  let blockStart: number;
  if ($pos.depth >= 1) {
    blockStart = $pos.before(1);
  } else if (hit.inside >= 0 && doc.resolve(hit.inside).depth === 0) {
    blockStart = hit.inside;
  } else {
    // Entre dos bloques: el que sigue (o el último del apunte)
    const index = Math.min($pos.index(0), doc.childCount - 1);
    if (index < 0) return null;
    let offset = 0;
    for (let i = 0; i < index; i += 1) offset += doc.child(i).nodeSize;
    blockStart = offset;
  }
  const block = doc.nodeAt(blockStart);
  const dom = view.nodeDOM(blockStart);
  if (!block || !(dom instanceof HTMLElement)) return null;
  const rect = dom.getBoundingClientRect();
  const before = y < rect.top + rect.height / 2;
  return {
    pos: before ? blockStart : blockStart + block.nodeSize,
    y: before ? rect.top - 2 : rect.bottom + 2,
    left: editorRect.left,
    width: editorRect.width,
  };
}

function createIndicator(): HTMLDivElement {
  const line = document.createElement('div');
  line.className = 'note-drop-indicator';
  line.setAttribute('aria-hidden', 'true');
  document.body.append(line);
  return line;
}

function createGhost({ label, imageSrc }: BlockDragOptions['ghost']): HTMLDivElement {
  const ghost = document.createElement('div');
  ghost.className = 'note-drag-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  if (imageSrc) {
    const img = document.createElement('img');
    img.src = imageSrc;
    img.alt = '';
    ghost.append(img);
  }
  const text = document.createElement('span');
  text.textContent = label;
  ghost.append(text);
  document.body.append(ghost);
  return ghost;
}

/** Empieza a arrastrar `node` desde un pointerdown. Devuelve una función que cancela el arrastre. */
export function startBlockDrag(view: EditorView, node: PMNode, event: PointerEvent, options: BlockDragOptions): () => void {
  const { handle, source } = options;
  const pointerId = event.pointerId;
  try {
    handle.setPointerCapture(pointerId);
  } catch {
    // Sin captura (puntero ya liberado): los eventos siguen llegando mientras esté encima
  }
  const scroller = scrollParent(view.dom);
  const indicator = createIndicator();
  const ghost = createGhost(options.ghost);
  source?.classList.add('is-dragging');
  document.documentElement.classList.add('note-block-dragging');

  let lastX = event.clientX;
  let lastY = event.clientY;
  let target: DropTarget | null = null;
  let frame = 0;
  let finished = false;

  const paint = () => {
    target = dropTargetAt(view, lastX, lastY);
    indicator.style.display = target ? 'block' : 'none';
    if (target) {
      indicator.style.top = `${target.y}px`;
      indicator.style.left = `${target.left}px`;
      indicator.style.width = `${target.width}px`;
    }
    ghost.style.transform = `translate(${lastX + 14}px, ${lastY + 14}px)`;
  };

  // Desplazamiento automático cerca de los bordes (mientras el puntero siga ahí)
  const autoScroll = () => {
    if (finished) return;
    const viewportHeight = window.innerHeight;
    let step = 0;
    if (lastY < EDGE_TOP) step = -Math.ceil(((EDGE_TOP - lastY) / EDGE_TOP) * MAX_SCROLL_STEP);
    else if (lastY > viewportHeight - EDGE_BOTTOM) step = Math.ceil(((lastY - (viewportHeight - EDGE_BOTTOM)) / EDGE_BOTTOM) * MAX_SCROLL_STEP);
    if (step !== 0) {
      if (scroller) scroller.scrollTop += step;
      else window.scrollBy(0, step);
      paint();
    }
    frame = window.requestAnimationFrame(autoScroll);
  };

  const cleanup = () => {
    if (finished) return;
    finished = true;
    window.cancelAnimationFrame(frame);
    indicator.remove();
    ghost.remove();
    source?.classList.remove('is-dragging');
    document.documentElement.classList.remove('note-block-dragging');
    handle.removeEventListener('pointermove', onMove);
    handle.removeEventListener('pointerup', onUp);
    handle.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('keydown', onKey, true);
    try {
      handle.releasePointerCapture(pointerId);
    } catch {
      // Ya liberado
    }
  };

  function onMove(moveEvent: PointerEvent) {
    if (moveEvent.pointerId !== pointerId) return;
    moveEvent.preventDefault();
    lastX = moveEvent.clientX;
    lastY = moveEvent.clientY;
    paint();
  }
  function onUp(upEvent: PointerEvent) {
    if (upEvent.pointerId !== pointerId) return;
    upEvent.preventDefault();
    lastX = upEvent.clientX;
    lastY = upEvent.clientY;
    paint();
    const drop = target;
    cleanup();
    if (drop) moveBlockNodeInView(view, node, drop.pos);
  }
  function onCancel(cancelEvent: PointerEvent) {
    if (cancelEvent.pointerId === pointerId) cleanup();
  }
  function onKey(keyEvent: KeyboardEvent) {
    if (keyEvent.key !== 'Escape') return;
    keyEvent.preventDefault();
    keyEvent.stopPropagation();
    cleanup();
  }

  handle.addEventListener('pointermove', onMove);
  handle.addEventListener('pointerup', onUp);
  handle.addEventListener('pointercancel', onCancel);
  window.addEventListener('keydown', onKey, true);
  paint();
  frame = window.requestAnimationFrame(autoScroll);
  return cleanup;
}
