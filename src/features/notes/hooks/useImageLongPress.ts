import { useEffect, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import { NodeSelection } from '@tiptap/pm/state';
import { Capacitor } from '@capacitor/core';
import { copyImageToSystemClipboard } from '../../../shared/utils/imageClipboard';
import { copyNoticeText, type ImageClip } from '../utils/editorMedia';
import type { MovingMedia } from './useMoveMode';

/**
 * Fotos con el dedo: un toque la selecciona sin abrir el teclado (taparía sus opciones) y una pulsación
 * prolongada (420 ms) además la copia al portapapeles del sistema.
 * Las dos funciones van en las dependencias del efecto: deben conservar su identidad entre renders.
 */
export function useImageLongPress(editor: Editor | null, onCopyImage: (clip: ImageClip) => void, showNotice: (text: string) => void, movingRef: RefObject<MovingMedia | null>) {
  useEffect(() => {
    if (!editor?.isEditable || editor.isDestroyed) return;
    const LONG_PRESS_MS = 420;
    const MOVE_TOLERANCE_PX = 10;

    let longPressTimer: number | undefined;
    let startCoords: { x: number; y: number } | null = null;
    // Momento del último toque sobre una foto: solo se bloquea el menú contextual que provoca un
    // dedo; el clic derecho del ratón en PC conserva su menú habitual
    let lastImageTouchAt = 0;

    const cancelTimer = () => {
      window.clearTimeout(longPressTimer);
      longPressTimer = undefined;
    };

    /** Selecciona exactamente la foto pulsada (aunque haya copias iguales en el apunte). */
    const selectPressedImage = (img: HTMLImageElement) => {
      const { state, view } = editor;
      // La foto vive dentro de su vista (div.note-image): la posición es la de ese contenedor
      const pos = view.posAtDOM(img.closest('.note-image') ?? img, 0);
      const imagePos = [pos, pos - 1].find((p) => p >= 0 && state.doc.nodeAt(p)?.type.name === 'image');
      if (imagePos !== undefined) {
        view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, imagePos)));
        view.dom.blur();
      }
    };

    const copyPressedImage = async (img: HTMLImageElement) => {
      // En Android la vibración la hace el puente nativo; en la web, la Vibration API
      if (!Capacitor.isNativePlatform()) navigator.vibrate?.(50);
      selectPressedImage(img);
      onCopyImage({ src: img.src, alt: img.alt || undefined });
      showNotice('Copiando imagen…');
      const result = await copyImageToSystemClipboard(img.src);
      showNotice(copyNoticeText('copiada', result));
    };

    const onTouchStart = (e: TouchEvent) => {
      cancelTimer();
      const img = (e.target as HTMLElement | null)?.closest<HTMLImageElement>('.note-image > img');
      if (!img || e.touches.length !== 1 || movingRef.current) return;
      lastImageTouchAt = Date.now();
      startCoords = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      longPressTimer = window.setTimeout(() => {
        longPressTimer = undefined;
        void copyPressedImage(img);
      }, LONG_PRESS_MS);
    };

    // Si el dedo se desplaza es un scroll, no una pulsación prolongada
    const onTouchMove = (e: TouchEvent) => {
      if (longPressTimer === undefined || !startCoords) return;
      const dx = e.touches[0].clientX - startCoords.x;
      const dy = e.touches[0].clientY - startCoords.y;
      if (Math.hypot(dx, dy) > MOVE_TOLERANCE_PX) cancelTimer();
    };

    const onTouchEnd = (e: TouchEvent) => {
      const img = (e.target as HTMLElement | null)?.closest<HTMLImageElement>('.note-image > img');
      const isTap = longPressTimer !== undefined;
      cancelTimer();
      if (!img || !isTap) return;
      // Sin el clic que viene después: enfocaría el texto y abriría el teclado
      e.preventDefault();
      selectPressedImage(img);
    };

    const onContextMenu = (e: MouseEvent) => {
      const img = (e.target as HTMLElement | null)?.closest('img');
      if (!img || Date.now() - lastImageTouchAt > 1500) return;
      // Menú nativo del WebView sobre la foto: se sustituye por la copia de la app
      e.preventDefault();
      e.stopPropagation();
      if (longPressTimer !== undefined) {
        cancelTimer();
        void copyPressedImage(img);
      }
    };

    let dom: HTMLElement | null = null;
    const bind = () => {
      if (dom) return;
      try {
        dom = editor.view.dom;
      } catch {
        // Vista aún sin montar (p. ej. al abrir el editor directo con «Tomar apunte», cuando React
        // reconecta el efecto al salir de un Suspense): se engancha al montarse (evento «mount»)
        return;
      }
      dom.addEventListener('touchstart', onTouchStart, { passive: true });
      dom.addEventListener('touchmove', onTouchMove, { passive: true });
      dom.addEventListener('touchend', onTouchEnd, { passive: false });
      dom.addEventListener('touchcancel', cancelTimer);
      dom.addEventListener('contextmenu', onContextMenu);
    };
    bind();
    editor.on('mount', bind);
    return () => {
      editor.off('mount', bind);
      cancelTimer();
      if (!dom) return;
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      dom.removeEventListener('touchcancel', cancelTimer);
      dom.removeEventListener('contextmenu', onContextMenu);
    };
  }, [editor, onCopyImage, showNotice, movingRef]);
}
