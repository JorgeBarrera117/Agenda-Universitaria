import { useEffect, useState, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import { revealCaretInBand } from '../utils/editorCaret';

/**
 * Teclado en el navegador del teléfono (Chrome en Android): la página NO se achica, solo la zona
 * visible (visualViewport), y la barra fija quedaba detrás del teclado. Se mide cuánto tapa el
 * teclado y la barra se sube esa distancia. En la app (Capacitor) la pantalla sí se achica y queda en 0
 */
export function useKeyboardInset(): number {
  const [keyboardInset, setKeyboardInset] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let frame = 0;
    const update = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        // Se compara con el alto de la PÁGINA (clientHeight), no con innerHeight: en Chrome para Android
        // innerHeight también se achica con el teclado y la diferencia daba siempre 0
        const inset = Math.max(0, Math.round(document.documentElement.clientHeight - viewport.height - viewport.offsetTop));
        setKeyboardInset((prev) => (Math.abs(prev - inset) < 2 ? prev : inset));
      });
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
  return keyboardInset;
}

/**
 * Al abrirse el teclado (la pantalla se achica o la barra sube) el cursor debe quedar en la franja
 * visible, entre el encabezado y la barra. Android además desplaza la página por su cuenta un poco
 * después y, con la hoja a escala, lo dejaba bajo el encabezado: durante ~1 s tras abrirse el
 * teclado, si algo saca el cursor de la franja, se devuelve a su sitio
 */
export function useCaretReveal(editor: Editor | null, toolbarRef: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    if (!editor) return;
    const viewport = window.visualViewport;
    const timers: number[] = [];
    let settleUntil = 0;
    let frame = 0;
    const reveal = () => {
      if (editor.isFocused) revealCaretInBand(editor.view, toolbarRef.current);
    };
    const settle = () => {
      if (!editor.isFocused) return;
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.length = 0;
      settleUntil = performance.now() + 1200;
      for (const delay of [60, 200, 450, 900]) timers.push(window.setTimeout(reveal, delay));
    };
    const onScroll = () => {
      if (performance.now() > settleUntil) return;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(reveal);
    };
    viewport?.addEventListener('resize', settle);
    window.addEventListener('resize', settle);
    window.addEventListener('scroll', onScroll, { passive: true });
    editor.on('focus', settle);
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', settle);
      window.removeEventListener('resize', settle);
      window.removeEventListener('scroll', onScroll);
      editor.off('focus', settle);
    };
  }, [editor, toolbarRef]);
}
