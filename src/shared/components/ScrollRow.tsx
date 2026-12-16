import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Fila que se desliza de lado (filtros, paletas, categorías…) con flechas para moverse a la izquierda
 * y a la derecha. Cada flecha aparece solo si hay más contenido hacia ese lado, y ese borde se
 * desvanece. Si todo cabe (o la fila se parte en varias líneas en pantallas anchas), no hay flechas
 * ni degradado.
 *
 * `className` es la de la fila que se desliza (la de siempre, con `overflow-x-auto`); el contenedor
 * que la envuelve recibe `wrapperClassName` (p. ej. `flex-1 min-w-0` dentro de otra fila).
 */
interface ScrollRowProps extends React.HTMLAttributes<HTMLElement> {
  /** Etiqueta del contenedor que se desliza (por defecto, div). */
  as?: 'div' | 'ul';
  wrapperClassName?: string;
  /** Referencia al elemento que se desliza, si el padre también lo necesita. */
  scrollRef?: React.RefObject<HTMLDivElement | null>;
}

const EDGE = 4;
const FADE = '2.5rem';

export function ScrollRow({ as = 'div', wrapperClassName = '', scrollRef, className = '', style, children, ...rest }: ScrollRowProps) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const setNode = useCallback(
    (node: HTMLElement | null) => {
      setEl(node);
      if (scrollRef) scrollRef.current = node as HTMLDivElement | null;
    },
    [scrollRef]
  );

  useEffect(() => {
    if (!el) return;
    const update = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      const left = scrollLeft > EDGE;
      const right = scrollLeft + clientWidth < scrollWidth - EDGE;
      setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    // Cambia el ancho de la fila o su contenido (otra materia, una paleta nueva…)
    const resize = new ResizeObserver(update);
    resize.observe(el);
    const mutations = new MutationObserver(update);
    mutations.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      el.removeEventListener('scroll', update);
      resize.disconnect();
      mutations.disconnect();
    };
  }, [el]);

  const scrollBy = (direction: -1 | 1) => {
    if (!el) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.7, 120), behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  // El borde con más contenido se desvanece; el otro queda nítido
  const mask =
    edges.left || edges.right
      ? `linear-gradient(to right, ${edges.left ? `transparent, #000 ${FADE}` : '#000'}, ${
          edges.right ? `#000 calc(100% - ${FADE}), transparent` : '#000'
        })`
      : undefined;

  const rowStyle = mask ? { ...style, maskImage: mask, WebkitMaskImage: mask } : style;

  return (
    <div className={`relative min-w-0 ${wrapperClassName}`}>
      {as === 'ul' ? (
        <ul {...rest} ref={setNode} className={className} style={rowStyle}>
          {children}
        </ul>
      ) : (
        <div {...rest} ref={setNode} className={className} style={rowStyle}>
          {children}
        </div>
      )}
      {edges.left && <ScrollArrow direction="left" onClick={() => scrollBy(-1)} />}
      {edges.right && <ScrollArrow direction="right" onClick={() => scrollBy(1)} />}
    </div>
  );
}

/** Flecha redonda para deslizar una fila; va encima del borde que se desvanece. */
export function ScrollArrow({ direction, onClick }: { direction: 'left' | 'right'; onClick: () => void }) {
  const Icon = direction === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      data-no-swipe="true"
      aria-label={direction === 'left' ? 'Ver lo anterior' : 'Ver más'}
      className={`absolute top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-primary)] shadow-[0_2px_8px_rgba(0,0,0,0.2)] transition-transform duration-150 ease-out hover:brightness-95 active:scale-95 ${
        direction === 'left' ? 'left-0' : 'right-0'
      }`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
