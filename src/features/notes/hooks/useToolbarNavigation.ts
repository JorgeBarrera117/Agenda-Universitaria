import { useCallback, useEffect, useRef, useState, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';

/** Zona de formato desplazable: degradados en los bordes cuando hay más botones fuera de la vista. */
export function useToolbarScroll() {
  const [formatScroller, setFormatScroller] = useState<HTMLDivElement | null>(null);
  const [formatOverflow, setFormatOverflow] = useState({ left: false, right: false });
  useEffect(() => {
    if (!formatScroller) return;
    const update = () => {
      const { scrollLeft, scrollWidth, clientWidth } = formatScroller;
      const left = scrollLeft > 4;
      const right = scrollLeft + clientWidth < scrollWidth - 4;
      setFormatOverflow((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    update();
    formatScroller.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(formatScroller);
    return () => {
      formatScroller.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [formatScroller]);
  const scrollFormat = (direction: -1 | 1) => {
    if (!formatScroller) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    formatScroller.scrollBy({ left: direction * Math.max(formatScroller.clientWidth * 0.7, 120), behavior: reduceMotion ? 'auto' : 'smooth' });
  };
  const resetScroll = useCallback(() => void formatScroller?.scrollTo({ left: 0 }), [formatScroller]);

  return { setFormatScroller, formatOverflow, scrollFormat, resetScroll };
}

/**
 * Teclado en la barra (patrón «toolbar» de WAI-ARIA): una sola parada de Tab para todas las
 * herramientas y las flechas para moverse entre ellas. Los botones vienen de muchos sitios (grupos,
 * menús, fotos y voz), así que el tabindex se reparte sobre el DOM tras cada render: solo la última
 * herramienta enfocada (o la primera) queda en 0. Los menús abiertos no entran en el recorrido.
 */
export function useRovingToolbar(menuRef: RefObject<HTMLDivElement | null>) {
  const formatToolbarRef = useRef<HTMLDivElement>(null);
  const rovingLabelRef = useRef<string | null>(null);
  const rovingItems = useCallback((): HTMLButtonElement[] => {
    const root = formatToolbarRef.current;
    if (!root) return [];
    return [...root.querySelectorAll<HTMLButtonElement>('button')].filter(
      (button) => !button.disabled && button.offsetParent !== null && !menuRef.current?.contains(button) && !button.closest('[role="menu"]')
    );
  }, [menuRef]);
  const applyRoving = useCallback(() => {
    const items = rovingItems();
    const current = Math.max(0, items.findIndex((button) => button.getAttribute('aria-label') === rovingLabelRef.current));
    items.forEach((button, index) => {
      button.tabIndex = index === current ? 0 : -1;
    });
  }, [rovingItems]);
  useEffect(() => {
    applyRoving();
  });

  /** ←/→ e Inicio/Fin entre las herramientas de la barra. */
  const handleToolbarKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const target = event.target as HTMLElement;
    if (menuRef.current?.contains(target) || target.closest('[role="menu"]')) return;
    const items = rovingItems();
    const index = items.indexOf(target as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const nextIndex =
      event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    const next = items[nextIndex];
    rovingLabelRef.current = next.getAttribute('aria-label');
    applyRoving();
    next.focus();
  };
  const handleToolbarFocus = (event: ReactFocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!(target instanceof HTMLButtonElement) || !rovingItems().includes(target)) return;
    rovingLabelRef.current = target.getAttribute('aria-label');
    applyRoving();
  };

  return { formatToolbarRef, handleToolbarKeyDown, handleToolbarFocus };
}

export type ToolbarScroll = ReturnType<typeof useToolbarScroll>;
export type RovingToolbar = ReturnType<typeof useRovingToolbar>;
