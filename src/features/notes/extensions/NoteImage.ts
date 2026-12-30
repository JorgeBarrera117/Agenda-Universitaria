import Image from '@tiptap/extension-image';
import { NodeSelection, Plugin, TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { capturePointer, contentBox, startBlockDrag, visibleBand } from '../utils/blockDrag';
import { IMAGE_LAYOUT_ICONS, iconMarkup } from '../utils/imageLayoutIcons';
import {
  clampImageWidth,
  imageDragLayout,
  isImageAlign,
  maxWidthFor,
  placeImage,
  resizedWidth,
  type ImageAlign,
  type ImagePlacement,
} from '../utils/imageLayout';
import { focusAfterMedia } from '../utils/editorInsert';
import { moveSelectedMedia } from '../utils/mediaSelection';

export {
  IMAGE_ALIGNS,
  MAX_IMAGE_WIDTH,
  MIN_IMAGE_WIDTH,
  SIDE_IMAGE_DEFAULT_WIDTH,
  clampImageWidth,
  type ImageAlign,
} from '../utils/imageLayout';

function parseWidth(element: HTMLElement): number | null {
  const raw = Number.parseFloat(element.getAttribute('data-width') ?? '');
  return Number.isFinite(raw) ? clampImageWidth(raw) : null;
}

export interface NoteImageAttrs extends ImagePlacement {
  src: string;
  alt?: string | null;
  /** Forma insertada desde la app de Android (se conserva para poder editarla allí). */
  shape?: string | null;
  /** Diagrama que dibuja la imagen (utils/diagramModel.ts): con él se vuelve a abrir para cambiarlo. */
  diagram?: string | null;
}

/** Lo lanza el lápiz de la barrita de una forma o un diagrama. */
export const EDIT_DRAWING_EVENT = 'note-edit-drawing';

/** Píxeles que hay que mover el puntero para que sea un arrastre y no un toque. */
const DRAG_START = { mouse: 5, touch: 8 };

/** Botones que salen sobre la foto seleccionada, como «Opciones de diseño» de Word. */
const LAYOUT_BUTTONS: readonly { align: ImageAlign; label: string }[] = [
  { align: 'left', label: 'A la izquierda, con el texto al lado' },
  { align: 'center', label: 'Al centro, en su propia línea' },
  { align: 'right', label: 'A la derecha, con el texto al lado' },
];

function selectedMediaNode(view: EditorView): NodeSelection | null {
  const { selection } = view.state;
  return selection instanceof NodeSelection && (selection.node.type.name === 'image' || selection.node.type.name === 'voiceNote') ? selection : null;
}

/**
 * Foto del apunte con tamaño y posición. Se guardan en el HTML como `data-width`, `data-align` y
 * `data-wrap` (más `style="width:…%"` para que el lector, que muestra el HTML saneado, la vea igual).
 *
 * En el editor usa una vista propia (NodeView). Con la foto seleccionada, como en Word o Canva:
 * - un punto en cada esquina cambia el tamaño arrastrando (dedo, lápiz o mouse);
 * - la foto se arrastra a otro lugar del apunte o a otro lado del texto (con el mouse, aunque no
 *   estuviera seleccionada);
 * - una barrita encima la pone a la izquierda, al centro o a la derecha con un toque.
 * ProseMirror no ve esos eventos (stopEvent) y cada cambio se guarda al soltar: una sola
 * transacción, que Deshacer revierte de una vez.
 */
export const NoteImage = Image.extend({
  // El arrastre es el propio (blockDrag.ts). El del navegador la soltaba en medio de una frase, partía
  // el párrafo en dos y no enseñaba dónde iba a quedar
  draggable: false,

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
      // Sin el atributo, el texto rodea la foto: es lo que hacían los apuntes de antes
      wrap: {
        default: true,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-wrap') !== 'none',
        renderHTML: (attributes: Record<string, unknown>) =>
          attributes.wrap === false && attributes.align !== 'center' ? { 'data-wrap': 'none' } : {},
      },
      shape: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-shape'),
        renderHTML: (attributes: Record<string, unknown>) => (typeof attributes.shape === 'string' ? { 'data-shape': attributes.shape } : {}),
      },
      diagram: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-diagram'),
        renderHTML: (attributes: Record<string, unknown>) => (typeof attributes.diagram === 'string' ? { 'data-diagram': attributes.diagram } : {}),
      },
    };
  },

  addKeyboardShortcuts() {
    const move = (direction: -1 | 1) => () => {
      if (!selectedMediaNode(this.editor.view)) return false;
      moveSelectedMedia(this.editor, direction);
      return true;
    };
    return { 'Alt-ArrowUp': move(-1), 'Alt-ArrowDown': move(1) };
  },

  addProseMirrorPlugins() {
    /** Abre un párrafo debajo de la foto o la nota de voz seleccionada y deja ahí el cursor. */
    const paragraphBelow = (view: EditorView, text: string): boolean => {
      const selection = selectedMediaNode(view);
      if (!selection || !view.editable) return false;
      const { tr, schema } = view.state;
      const paragraph = schema.nodes.paragraph.create(null, text ? schema.text(text) : null);
      tr.insert(selection.to, paragraph);
      tr.setSelection(TextSelection.create(tr.doc, selection.to + 1 + text.length));
      view.dispatch(tr.scrollIntoView());
      return true;
    };
    return [
      ...(this.parent?.() ?? []),
      // Escribir o pegar con una foto seleccionada la borraba (el texto ocupaba su lugar)
      new Plugin({
        props: {
          handleTextInput: (view, _from, _to, text) => paragraphBelow(view, text),
          handlePaste: (view) => {
            paragraphBelow(view, '');
            return false;
          },
          // El teclado de Android no pasa por `handleTextInput`: cambia la página él mismo
          handleDOMEvents: {
            // ProseMirror deja Enter al navegador en Android, y con una foto elegida este no hace nada
            keydown: (view, event) => {
              if (event.key !== 'Enter' || event.ctrlKey || event.metaKey || event.altKey) return false;
              if (!paragraphBelow(view, '')) return false;
              event.preventDefault();
              return true;
            },
            beforeinput: (view, event) => {
              if (event.inputType !== 'insertText' || !event.cancelable) return false;
              if (!paragraphBelow(view, event.data ?? '')) return false;
              event.preventDefault();
              return true;
            },
            compositionstart: (view) => {
              paragraphBelow(view, '');
              return false;
            },
          },
        },
      }),
    ];
  },

  addNodeView() {
    return ({ node: initialNode, getPos, editor }) => {
      let node = initialNode;
      const attrsNow = () => node.attrs as NoteImageAttrs;
      const dom = document.createElement('div');
      dom.className = 'note-image';
      const img = document.createElement('img');
      img.draggable = false;
      dom.append(img);

      // Puntos de las esquinas (tamaño)
      const handles = (['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
        const handle = document.createElement('span');
        handle.className = 'note-image-handle';
        handle.dataset.corner = corner;
        handle.setAttribute('aria-hidden', 'true');
        return handle;
      });
      // Medida que se ve mientras cambia el tamaño
      const badge = document.createElement('span');
      badge.className = 'note-image-size';
      badge.setAttribute('aria-hidden', 'true');

      // Barrita sobre la foto: asa para moverla y de qué lado va
      const bar = document.createElement('div');
      bar.className = 'note-image-bar';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Posición de la foto');
      const mover = document.createElement('span');
      mover.className = 'note-image-move';
      mover.title = 'Arrastra para mover la foto';
      mover.setAttribute('aria-hidden', 'true');
      mover.innerHTML = iconMarkup(IMAGE_LAYOUT_ICONS.move);
      const layoutButtons = LAYOUT_BUTTONS.map(({ align, label }) => {
        const button = document.createElement('button');
        button.type = 'button';
        // Con el teclado, las mismas opciones están en «Formato de imagen»
        button.tabIndex = -1;
        button.title = label;
        button.setAttribute('aria-label', label);
        button.innerHTML = iconMarkup(IMAGE_LAYOUT_ICONS[align]);
        button.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          applyAttrs({ ...placeImage(attrsNow(), align === 'center' ? { align } : { align, wrap: true }) });
        });
        return { align, button };
      });
      // Una forma o un diagrama se vuelve a abrir desde aquí (lo atiende useSelectedMedia)
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.tabIndex = -1;
      editButton.innerHTML = iconMarkup(IMAGE_LAYOUT_ICONS.edit);
      editButton.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        dom.dispatchEvent(new CustomEvent(EDIT_DRAWING_EVENT, { bubbles: true }));
      });
      bar.append(mover, ...layoutButtons.map(({ button }) => button), editButton);
      // Sin esto el botón se lleva el foco y se cierra el teclado del teléfono
      const keepFocus = (event: Event) => event.preventDefault();
      bar.addEventListener('mousedown', keepFocus);
      // Solo lectura (vista previa de Android): la foto, sin controles
      if (editor.isEditable) dom.append(...handles, badge, bar);

      const isControl = (target: EventTarget | null) =>
        target instanceof globalThis.Node && (bar.contains(target) || handles.some((handle) => handle.contains(target)));
      const isSelected = () => dom.classList.contains('ProseMirror-selectednode');

      const render = () => {
        const attrs = attrsNow();
        if (img.getAttribute('src') !== attrs.src) img.src = attrs.src;
        img.alt = attrs.alt ?? '';
        dom.dataset.align = attrs.align;
        editButton.hidden = !attrs.shape && !attrs.diagram;
        editButton.title = attrs.diagram ? 'Editar diagrama' : 'Editar forma y color';
        editButton.setAttribute('aria-label', editButton.title);
        if (attrs.align !== 'center' && !attrs.wrap) dom.dataset.wrap = 'none';
        else delete dom.dataset.wrap;
        dom.style.width = attrs.width ? `${attrs.width}%` : '';
        dom.classList.toggle('has-width', Boolean(attrs.width));
        for (const { align, button } of layoutButtons) {
          button.setAttribute('aria-pressed', String(attrs.align === align));
        }
      };
      render();

      /**
       * Controles a la medida de la pantalla: la hoja se ve a escala (en el teléfono, a menos de la mitad) y
       * ellos no se encogen con ella. La barrita va encima de la foto; si ahí la taparía la cinta, debajo, y
       * si la foto no cabe en la pantalla, dentro.
       */
      let band = { top: 0, bottom: 0 };
      const BAR_SPACE = 58;
      const fitControls = () => {
        const rect = dom.getBoundingClientRect();
        const shown = dom.offsetWidth > 0 ? rect.width / dom.offsetWidth : 1;
        dom.style.setProperty('--note-ui-scale', String(Math.round((1 / Math.min(4, Math.max(0.25, shown || 1))) * 100) / 100));
        const place = rect.top - band.top >= BAR_SPACE ? 'above' : band.bottom - rect.bottom >= BAR_SPACE ? 'below' : 'inside';
        bar.dataset.place = place;
        bar.style.top = place === 'inside' ? `${Math.max(10, band.top - rect.top + 10)}px` : '';
      };
      let fitFrame = 0;
      const onPageScroll = () => {
        window.cancelAnimationFrame(fitFrame);
        fitFrame = window.requestAnimationFrame(fitControls);
      };
      // La foto cambia de medida en pantalla al pasar a la vista de hoja o al acercarla
      const sizeObserver = new ResizeObserver(onPageScroll);
      const startFitting = () => {
        try {
          sizeObserver.observe(dom, { box: 'device-pixel-content-box' });
        } catch {
          sizeObserver.observe(dom);
        }
        window.addEventListener('scroll', onPageScroll, { capture: true, passive: true });
      };
      const stopFitting = () => {
        window.cancelAnimationFrame(fitFrame);
        sizeObserver.disconnect();
        window.removeEventListener('scroll', onPageScroll, true);
      };

      const position = (): number | null => {
        const pos = typeof getPos === 'function' ? getPos() : undefined;
        return typeof pos === 'number' ? pos : null;
      };
      const applyAttrs = (change: Partial<NoteImageAttrs>) => {
        const pos = position();
        if (pos === null) return;
        const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...change });
        tr.setSelection(NodeSelection.create(tr.doc, pos));
        editor.view.dispatch(tr);
      };
      const selectSelf = () => {
        const pos = position();
        if (pos === null) return;
        focusAfterMedia(editor.view);
        if (!isSelected()) editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos)));
      };

      // Redimensionar arrastrando un punto de esquina (Pointer Events: dedo, lápiz y mouse)
      let drag: { pointerId: number; direction: 1 | -1; startX: number; startPx: number; containerPx: number; max: number; width: number | null } | null = null;

      const onPointerDown = (event: PointerEvent) => {
        const handle = event.currentTarget as HTMLElement;
        event.preventDefault();
        event.stopPropagation();
        capturePointer(handle, event.pointerId);
        // El % se cuenta sobre el ancho del texto donde está la foto (una lista o una celda son más angostas)
        const { width: containerPx } = contentBox(dom.parentElement ?? editor.view.dom);
        drag = {
          pointerId: event.pointerId,
          // Puntos de la derecha: hacia afuera es a la derecha; los de la izquierda, al revés
          direction: handle.dataset.corner?.endsWith('e') ? 1 : -1,
          startX: event.clientX,
          startPx: dom.getBoundingClientRect().width,
          containerPx,
          max: maxWidthFor(attrsNow()),
          // Tocar un punto sin moverlo no cambia nada
          width: null,
        };
        dom.classList.add('is-resizing');
      };

      const onPointerMove = (event: PointerEvent) => {
        if (!drag || event.pointerId !== drag.pointerId || (drag.width === null && Math.abs(event.clientX - drag.startX) < 3)) return;
        // Arrastrar un punto hacia afuera agranda la foto; centrada crece por los dos lados a la vez
        const factor = drag.direction * (attrsNow().align === 'center' ? 2 : 1);
        drag.width = resizedWidth(drag.startPx + (event.clientX - drag.startX) * factor, drag.containerPx, drag.max);
        dom.style.width = `${drag.width}%`;
        dom.classList.add('has-width');
        badge.textContent = `${drag.width} %`;
      };

      const onPointerUp = (event: PointerEvent) => {
        if (!drag || event.pointerId !== drag.pointerId) return;
        const { width } = drag;
        drag = null;
        dom.classList.remove('is-resizing');
        badge.textContent = '';
        if (width !== null && width !== attrsNow().width) applyAttrs({ width });
      };

      for (const handle of handles) {
        handle.addEventListener('pointerdown', onPointerDown);
        handle.addEventListener('pointermove', onPointerMove);
        handle.addEventListener('pointerup', onPointerUp);
        handle.addEventListener('pointercancel', onPointerUp);
        // Si el sistema interrumpe el gesto (p. ej. una llamada), se guarda lo arrastrado hasta ahí
        handle.addEventListener('lostpointercapture', onPointerUp);
      }

      // Mover: desde el asa o arrastrando la propia foto
      let cancelMove: (() => void) | undefined;
      const beginMove = (event: PointerEvent, from: HTMLElement, origin?: { x: number; y: number }) => {
        cancelMove?.();
        const { align, wrap, width, src, shape, diagram } = attrsNow();
        cancelMove = startBlockDrag(editor.view, node, event, {
          handle: from,
          source: dom,
          ghost: { label: diagram ? 'Mover diagrama' : shape ? 'Mover forma' : 'Mover foto', imageSrc: src },
          layout: (move) => imageDragLayout({ align, wrap, width }, move),
          origin,
        });
      };
      const onMoverDown = (event: PointerEvent) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        beginMove(event, mover);
      };
      mover.addEventListener('pointerdown', onMoverDown);

      // Con el mouse se arrastra cualquier foto. Con el dedo, solo la seleccionada: si no, no se podría
      // bajar por el apunte pasando el dedo por encima de una foto
      let pending: { pointerId: number; x: number; y: number; threshold: number } | null = null;
      const onImageDown = (event: PointerEvent) => {
        if (!editor.isEditable || !event.isPrimary || event.button !== 0) return;
        const isMouse = event.pointerType === 'mouse';
        if (!isMouse && !isSelected()) return;
        event.preventDefault();
        pending = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, threshold: isMouse ? DRAG_START.mouse : DRAG_START.touch };
        capturePointer(img, event.pointerId);
      };
      const onImageMove = (event: PointerEvent) => {
        if (!pending || event.pointerId !== pending.pointerId) return;
        if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) < pending.threshold) return;
        const origin = { x: pending.x, y: pending.y };
        pending = null;
        beginMove(event, img, origin);
      };
      const onImageUp = (event: PointerEvent) => {
        if (!pending || event.pointerId !== pending.pointerId) return;
        pending = null;
        // Un clic la selecciona donde está, sin mover la página
        if (event.type === 'pointerup') selectSelf();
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
          if (isSelected()) onPageScroll();
          return true;
        },
        selectNode: () => {
          dom.classList.add('ProseMirror-selectednode');
          if (!editor.isEditable) return;
          band = visibleBand(editor.view);
          fitControls();
          // También al bajar por la página o al acomodarse el texto tras cambiarla de lado
          onPageScroll();
          startFitting();
        },
        deselectNode: () => {
          dom.classList.remove('ProseMirror-selectednode');
          stopFitting();
        },
        // Los puntos y la barrita son de la foto, no del editor; con el mouse, la foto también (se
        // selecciona y se arrastra aquí)
        stopEvent: (event) =>
          isControl(event.target) ||
          (event.target === img && editor.isEditable && event.type.startsWith('pointer') && (event as PointerEvent).pointerType === 'mouse'),
        ignoreMutation: () => true,
        destroy: () => {
          // Al soltar, la foto movida se dibuja de nuevo: ese arrastre ya terminó y no hay nada que cancelar
          cancelMove?.();
          stopFitting();
        },
      };
    };
  },
});
