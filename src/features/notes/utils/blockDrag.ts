import type { Node as PMNode } from '@tiptap/pm/model';
import type { EditorView } from '@tiptap/pm/view';
import { moveBlockNodeInView } from './editorInsert.ts';
import { alignForDrag, nearestEdge, placeImage, placementLabel, type BlockEdge, type ImagePlacement } from './imageLayout.ts';

/**
 * Arrastrar una foto o una nota de voz a otro lugar del apunte, con el dedo o el mouse (Pointer
 * Events), como en Word o Canva. Mientras se arrastra:
 * - una línea marca dónde quedará (siempre entre bloques del apunte, nunca dentro de una lista o
 *   tabla: así no se rompe su estructura);
 * - con una foto, un recuadro de su tamaño muestra además de qué lado queda: llevarla a la izquierda o
 *   a la derecha pone el texto a su lado, y al centro la deja sola;
 * - una miniatura sigue al puntero y lo dice con palabras;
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
  /** Foto: dónde está ahora. Con esto, arrastrarla hacia un lado la cambia de lado. */
  placement?: ImagePlacement;
  /** Punto donde empezó el gesto, si no es el del evento (el arrastre arranca tras unos píxeles). */
  origin?: { x: number; y: number };
}

/** Distancia a las barras (o al borde de la ventana) desde la que la página se desplaza sola (px). */
const EDGE_ZONE = 72;
const MAX_SCROLL_STEP = 18;

/** Los eventos del puntero siguen llegando a `element` aunque salga de él. */
export function capturePointer(element: Element, pointerId: number): void {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    // Sin captura (puntero ya liberado): los eventos siguen llegando mientras esté encima
  }
}

function scrollParent(element: HTMLElement): HTMLElement | null {
  let current = element.parentElement;
  while (current && current !== document.body) {
    const { overflowY } = window.getComputedStyle(current);
    if ((overflowY === 'auto' || overflowY === 'scroll') && current.scrollHeight > current.clientHeight) return current;
    current = current.parentElement;
  }
  return null;
}

/** Zona del texto (sin el relleno del editor), en coordenadas de la ventana. */
export function contentBox(element: HTMLElement): { left: number; width: number } {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  // Con la hoja a escala (zoom), el relleno se declara sin escala y el rectángulo ya viene escalado
  const scale = element.offsetWidth > 0 ? rect.width / element.offsetWidth : 1;
  const paddingLeft = (Number.parseFloat(style.paddingLeft) || 0) * scale;
  const paddingRight = (Number.parseFloat(style.paddingRight) || 0) * scale;
  return { left: rect.left + paddingLeft, width: Math.max(1, rect.width - paddingLeft - paddingRight) };
}

/**
 * Franja de la ventana donde se ve el texto, sin las barras de arriba y de abajo. Se busca qué hay en
 * pantalla: así vale igual para la cinta de la PC, la barra del teléfono y la app de Android.
 */
export function visibleBand(view: EditorView): { top: number; bottom: number } {
  const viewport = window.visualViewport;
  const start = viewport?.offsetTop ?? 0;
  const end = start + (viewport?.height ?? window.innerHeight);
  const { left, width } = contentBox(view.dom);
  const x = Math.min(Math.max(left + width / 2, 1), window.innerWidth - 1);
  const isPage = (y: number) => {
    const hit = document.elementFromPoint(x, y);
    return hit !== null && (view.dom.contains(hit) || hit.contains(view.dom));
  };
  const reach = (end - start) * 0.4;
  let top = start;
  while (top < start + reach && !isPage(top + 1)) top += 8;
  let bottom = end;
  while (bottom > end - reach && !isPage(bottom - 1)) bottom -= 8;
  return { top, bottom };
}

/**
 * Bordes entre los bloques del apunte. Lo que flota a un lado no cuenta: no ocupa línea propia. Encima de
 * un texto con una foto al lado, el sitio es antes de la foto: así la foto no se separa de su texto.
 */
function blockEdges(view: EditorView, dragged: HTMLElement | null | undefined): BlockEdge[] {
  const edges: BlockEdge[] = [];
  // Principio de las fotos a un lado que van justo antes del bloque que se mira, y hasta dónde bajan
  let floatStart: number | null = null;
  let floatBottom = 0;
  view.state.doc.forEach((block, pos) => {
    const dom = view.nodeDOM(pos);
    if (!(dom instanceof HTMLElement) || dom === dragged || (dragged && dom.contains(dragged) && block.isAtom)) return;
    const rect = dom.getBoundingClientRect();
    if (window.getComputedStyle(dom).float !== 'none') {
      floatStart ??= pos;
      floatBottom = Math.max(floatBottom, rect.bottom);
      return;
    }
    edges.push({ pos: floatStart ?? pos, y: rect.top }, { pos: pos + block.nodeSize, y: rect.bottom });
    floatStart = null;
  });
  // El apunte termina en una foto a un lado: también se puede soltar debajo de ella
  if (floatStart !== null && edges.length > 0) edges.push({ pos: view.state.doc.content.size, y: floatBottom });
  // Un apunte con solo fotos a un lado: al principio o al final
  if (edges.length === 0) {
    const rect = view.dom.getBoundingClientRect();
    edges.push({ pos: 0, y: rect.top }, { pos: view.state.doc.content.size, y: rect.bottom });
  }
  return edges;
}

/** El borde entre bloques más cercano a esa altura: el mismo sitio al arrastrar, al soltar un archivo y al tocar en modo «Mover». */
export function dropEdgeAt(view: EditorView, y: number, dragged?: HTMLElement | null): BlockEdge | null {
  return nearestEdge(blockEdges(view, dragged), y);
}

function createIndicator(className: string): HTMLDivElement {
  const line = document.createElement('div');
  line.className = className;
  line.setAttribute('aria-hidden', 'true');
  document.body.append(line);
  return line;
}

function createGhost({ label, imageSrc }: BlockDragOptions['ghost']): { ghost: HTMLDivElement; text: HTMLSpanElement } {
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
  return { ghost, text };
}

/** Empieza a arrastrar `node` desde un pointerdown. Devuelve una función que cancela el arrastre. */
export function startBlockDrag(view: EditorView, node: PMNode, event: PointerEvent, options: BlockDragOptions): () => void {
  const { handle, source, placement } = options;
  const pointerId = event.pointerId;
  capturePointer(handle, pointerId);
  const scroller = scrollParent(view.dom);
  const band = visibleBand(view);
  const startX = options.origin?.x ?? event.clientX;
  const sourceRect = source?.getBoundingClientRect() ?? null;
  const indicator = createIndicator('note-drop-indicator');
  const preview = placement && sourceRect ? createIndicator('note-drop-preview') : null;
  const { ghost, text: ghostText } = createGhost(options.ghost);
  source?.classList.add('is-dragging');
  document.documentElement.classList.add('note-block-dragging');

  let lastX = event.clientX;
  let lastY = event.clientY;
  let target: BlockEdge | null = null;
  let next: ImagePlacement | null = placement ?? null;
  let frame = 0;
  let paintFrame = 0;
  let finished = false;

  const paint = () => {
    const box = contentBox(view.dom);
    target = dropEdgeAt(view, lastY, source);
    indicator.style.display = target ? 'block' : 'none';
    if (target) {
      indicator.style.top = `${target.y}px`;
      indicator.style.left = `${box.left}px`;
      indicator.style.width = `${box.width}px`;
    }
    if (placement && sourceRect) {
      const align = alignForDrag(placement.align, sourceRect.left + sourceRect.width / 2 - box.left, lastX - startX, box.width);
      // Cambiar de lado pone el texto al lado; en su mismo lado, sigue como estaba
      next = align === placement.align ? placement : placeImage(placement, { align, wrap: placement.align === 'center' ? true : placement.wrap });
      ghostText.textContent = placementLabel(next);
      if (preview && target) {
        const width = next.width === placement.width || next.width === null ? sourceRect.width : (box.width * next.width) / 100;
        const left = align === 'left' ? box.left : align === 'right' ? box.left + box.width - width : box.left + (box.width - width) / 2;
        preview.style.top = `${target.y + 6}px`;
        preview.style.left = `${left}px`;
        preview.style.width = `${width}px`;
        preview.style.height = `${(sourceRect.height / (sourceRect.width || 1)) * width}px`;
      }
    }
    // La miniatura no se sale de la ventana
    const ghostRect = ghost.getBoundingClientRect();
    const x = Math.min(lastX + 14, window.innerWidth - ghostRect.width - 8);
    const y = lastY + 14 + ghostRect.height > band.bottom ? lastY - ghostRect.height - 14 : lastY + 14;
    ghost.style.transform = `translate(${Math.max(8, x)}px, ${y}px)`;
  };
  // Un solo dibujo por cuadro, aunque el puntero avise más seguido
  const schedulePaint = () => {
    if (paintFrame) return;
    paintFrame = window.requestAnimationFrame(() => {
      paintFrame = 0;
      if (!finished) paint();
    });
  };

  // Desplazamiento automático cerca de los bordes (mientras el puntero siga ahí)
  const autoScroll = () => {
    if (finished) return;
    let step = 0;
    if (lastY < band.top + EDGE_ZONE) step = -Math.ceil(Math.min(1, (band.top + EDGE_ZONE - lastY) / EDGE_ZONE) * MAX_SCROLL_STEP);
    else if (lastY > band.bottom - EDGE_ZONE) step = Math.ceil(Math.min(1, (lastY - (band.bottom - EDGE_ZONE)) / EDGE_ZONE) * MAX_SCROLL_STEP);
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
    window.cancelAnimationFrame(paintFrame);
    indicator.remove();
    preview?.remove();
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
    schedulePaint();
  }
  function onUp(upEvent: PointerEvent) {
    if (upEvent.pointerId !== pointerId) return;
    upEvent.preventDefault();
    lastX = upEvent.clientX;
    lastY = upEvent.clientY;
    paint();
    const drop = target;
    const change = placement && next && next !== placement ? next : undefined;
    cleanup();
    if (drop) moveBlockNodeInView(view, node, drop.pos, change && { ...change });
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
