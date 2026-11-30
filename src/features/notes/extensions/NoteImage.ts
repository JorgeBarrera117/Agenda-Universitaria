import Image from '@tiptap/extension-image';
import { NodeSelection } from '@tiptap/pm/state';
import { startBlockDrag } from '../utils/blockDrag';

/**
 * Posición de una foto respecto al texto:
 * - 'center': sola en su línea, centrada (como hasta ahora).
 * - 'left' / 'right': a un lado, con el texto que sigue rodeándola (como «Ajustar texto» de Word).
 */
export type ImageAlign = 'center' | 'left' | 'right';

export const IMAGE_ALIGNS: readonly ImageAlign[] = ['left', 'center', 'right'];
export const MIN_IMAGE_WIDTH = 20;
export const MAX_IMAGE_WIDTH = 100;
/** Ancho con el que una foto pasa a un lado si aún no tenía uno: deja sitio al texto. */
export const SIDE_IMAGE_DEFAULT_WIDTH = 45;

function isImageAlign(value: unknown): value is ImageAlign {
  return typeof value === 'string' && (IMAGE_ALIGNS as readonly string[]).includes(value);
}

export function clampImageWidth(value: number): number {
  return Math.round(Math.min(MAX_IMAGE_WIDTH, Math.max(MIN_IMAGE_WIDTH, value)));
}

function parseWidth(element: HTMLElement): number | null {
  const raw = Number.parseFloat(element.getAttribute('data-width') ?? '');
  return Number.isFinite(raw) ? clampImageWidth(raw) : null;
}

export interface NoteImageAttrs {
  src: string;
  alt?: string | null;
  /** Ancho en % del ancho del apunte; null = tamaño natural (hasta el 100 %). */
  width: number | null;
  align: ImageAlign;
}

/**
 * Foto del apunte con tamaño y posición. Se guardan en el HTML como `data-width`/`data-align`
 * (más `style="width:…%"` para que el lector, que muestra el HTML saneado, la vea igual).
 *
 * En el editor usa una vista propia (NodeView). Con la foto seleccionada, como en Word o Canva:
 * - un punto en cada esquina cambia el tamaño arrastrando (dedo, lápiz o mouse);
 * - el asa de arriba (✥) la lleva a otro lugar del apunte; en la PC también se arrastra la foto.
 * ProseMirror no ve esos eventos (stopEvent) y cada cambio se guarda al soltar: una sola
 * transacción, que Deshacer revierte de una vez.
 */
export const NoteImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element: HTMLElement) => parseWidth(element),
        renderHTML: (attributes: Record<string, unknown>) =>
          typeof attributes.width === 'number'
            ? { 'data-width': String(attributes.width), style: `width: ${attributes.width}%` }
            : {},
      },
      align: {
        default: 'center',
        parseHTML: (element: HTMLElement) => {
          const value = element.getAttribute('data-align');
          return isImageAlign(value) ? value : 'center';
        },
        renderHTML: (attributes: Record<string, unknown>) =>
          attributes.align && attributes.align !== 'center' ? { 'data-align': String(attributes.align) } : {},
      },
    };
  },

  addNodeView() {
    return ({ node: initialNode, getPos, editor }) => {
      let node = initialNode;
      const dom = document.createElement('div');
      dom.className = 'note-image';
      const img = document.createElement('img');
      img.draggable = false;
      // Puntos de las esquinas (tamaño) y asa para mover
      const CORNERS = ['nw', 'ne', 'sw', 'se'] as const;
      const handles = CORNERS.map((corner) => {
        const handle = document.createElement('span');
        handle.className = 'note-image-handle';
        handle.dataset.corner = corner;
        handle.setAttribute('aria-hidden', 'true');
        return handle;
      });
      const mover = document.createElement('span');
      mover.className = 'note-image-move';
      mover.title = 'Arrastra para mover la imagen';
      mover.setAttribute('aria-hidden', 'true');
      mover.innerHTML =
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3"/></svg>';
      dom.append(img, ...handles, mover);
      const isControl = (target: EventTarget | null) =>
        target instanceof globalThis.Node && (mover.contains(target) || handles.some((handle) => handle.contains(target)));

      const render = () => {
        const attrs = node.attrs as NoteImageAttrs;
        if (img.getAttribute('src') !== attrs.src) img.src = attrs.src;
        img.alt = attrs.alt ?? '';
        dom.dataset.align = attrs.align;
        dom.style.width = attrs.width ? `${attrs.width}%` : '';
        dom.classList.toggle('has-width', Boolean(attrs.width));
      };
      render();

      // Redimensionar arrastrando un punto de esquina (Pointer Events: dedo, lápiz y mouse)
      let drag: { pointerId: number; handle: HTMLElement; direction: 1 | -1; startX: number; startPx: number; containerPx: number; width: number } | null = null;

      const onPointerDown = (event: PointerEvent) => {
        const handle = event.currentTarget as HTMLElement;
        event.preventDefault();
        event.stopPropagation();
        handle.setPointerCapture(event.pointerId);
        const container = editor.view.dom.getBoundingClientRect().width || 1;
        drag = {
          pointerId: event.pointerId,
          handle,
          // Puntos de la derecha: hacia afuera es a la derecha; los de la izquierda, al revés
          direction: handle.dataset.corner?.endsWith('e') ? 1 : -1,
          startX: event.clientX,
          startPx: dom.getBoundingClientRect().width,
          containerPx: container,
          width: (node.attrs as NoteImageAttrs).width ?? 100,
        };
        dom.classList.add('is-resizing');
      };

      const onPointerMove = (event: PointerEvent) => {
        if (!drag || event.pointerId !== drag.pointerId) return;
        const align = (node.attrs as NoteImageAttrs).align;
        // Arrastrar un punto hacia afuera agranda la foto; centrada crece por los dos lados a la vez
        const factor = drag.direction * (align === 'center' ? 2 : 1);
        const px = drag.startPx + (event.clientX - drag.startX) * factor;
        drag.width = clampImageWidth((px / drag.containerPx) * 100);
        dom.style.width = `${drag.width}%`;
        dom.classList.add('has-width');
      };

      const onPointerUp = (event: PointerEvent) => {
        if (!drag || event.pointerId !== drag.pointerId) return;
        const { width } = drag;
        drag = null;
        dom.classList.remove('is-resizing');
        const pos = typeof getPos === 'function' ? getPos() : undefined;
        if (typeof pos !== 'number') return;
        const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, width });
        tr.setSelection(NodeSelection.create(tr.doc, pos));
        editor.view.dispatch(tr);
      };

      for (const handle of handles) {
        handle.addEventListener('pointerdown', onPointerDown);
        handle.addEventListener('pointermove', onPointerMove);
        handle.addEventListener('pointerup', onPointerUp);
        handle.addEventListener('pointercancel', onPointerUp);
        // Si el sistema interrumpe el gesto (p. ej. una llamada), se guarda lo arrastrado hasta ahí
        handle.addEventListener('lostpointercapture', onPointerUp);
      }

      // Mover: desde el asa (dedo o mouse) o, en la PC, arrastrando la foto ya seleccionada
      const beginMove = (event: PointerEvent, from: HTMLElement) =>
        startBlockDrag(editor.view, node, event, {
          handle: from,
          source: dom,
          ghost: { label: 'Mover imagen', imageSrc: (node.attrs as NoteImageAttrs).src },
        });
      const onMoverDown = (event: PointerEvent) => {
        event.preventDefault();
        event.stopPropagation();
        beginMove(event, mover);
      };
      mover.addEventListener('pointerdown', onMoverDown);

      // PC: con el mouse, la foto seleccionada se arrastra sin el asa (desde 6 px, para no confundir un clic)
      let pending: { pointerId: number; x: number; y: number } | null = null;
      const onImageDown = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse' || event.button !== 0 || !dom.classList.contains('ProseMirror-selectednode')) return;
        event.preventDefault();
        pending = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        img.setPointerCapture(event.pointerId);
      };
      const onImageMove = (event: PointerEvent) => {
        if (!pending || event.pointerId !== pending.pointerId) return;
        if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) < 6) return;
        pending = null;
        beginMove(event, img);
      };
      const onImageUp = (event: PointerEvent) => {
        if (pending && event.pointerId === pending.pointerId) pending = null;
      };
      img.addEventListener('pointerdown', onImageDown);
      img.addEventListener('pointermove', onImageMove);
      img.addEventListener('pointerup', onImageUp);
      img.addEventListener('pointercancel', onImageUp);

      return {
        dom,
        update: (updated) => {
          if (updated.type !== node.type) return false;
          node = updated;
          render();
          return true;
        },
        selectNode: () => dom.classList.add('ProseMirror-selectednode'),
        deselectNode: () => dom.classList.remove('ProseMirror-selectednode'),
        // Los puntos y el asa son de la foto, no del editor; con el mouse, la foto seleccionada también
        // (se arrastra para moverla)
        stopEvent: (event) =>
          isControl(event.target) ||
          (event.target === img && event.type.startsWith('pointer') && dom.classList.contains('ProseMirror-selectednode') && (event as PointerEvent).pointerType === 'mouse'),
        ignoreMutation: () => true,
        destroy: () => {
          for (const handle of handles) {
            handle.removeEventListener('pointerdown', onPointerDown);
            handle.removeEventListener('pointermove', onPointerMove);
            handle.removeEventListener('pointerup', onPointerUp);
            handle.removeEventListener('pointercancel', onPointerUp);
            handle.removeEventListener('lostpointercapture', onPointerUp);
          }
          mover.removeEventListener('pointerdown', onMoverDown);
          img.removeEventListener('pointerdown', onImageDown);
          img.removeEventListener('pointermove', onImageMove);
          img.removeEventListener('pointerup', onImageUp);
          img.removeEventListener('pointercancel', onImageUp);
        },
      };
    };
  },
});
