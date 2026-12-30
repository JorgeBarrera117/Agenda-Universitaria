import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { FLOATING_SURFACE_SHADOW } from './floatingStyles';

/**
 * Fila que se desliza de lado (filtros, paletas, categorías…) con flechas para moverse a la izquierda
 * y a la derecha. Cada flecha aparece solo si hay más contenido hacia ese lado, y ese borde se
 * desvanece. En pantallas táctiles no salen: la fila se desliza con el dedo y la flecha tapaba el texto de
 * la última opción. Si todo cabe (o la fila se parte en varias líneas en pantallas anchas), no hay flechas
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
      <div className="contents pointer-coarse:hidden">
        {edges.left && <ScrollArrow direction="left" onClick={() => scrollBy(-1)} />}
        {edges.right && <ScrollArrow direction="right" onClick={() => scrollBy(1)} />}
      </div>
    </div>
  );
}

interface ScrollArrowProps {
  direction: 'left' | 'right';
  onClick: () => void;
  label?: string;
  /** Dónde va; por defecto, a media altura del borde. */
  className?: string;
}

/** Flecha redonda para deslizar una fila; va encima del borde que se desvanece. Se toca en 44 px. */
export function ScrollArrow({ direction, onClick, label, className }: ScrollArrowProps) {
  const Icon = direction === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      data-no-swipe="true"
      aria-label={label ?? (direction === 'left' ? 'Ver lo anterior' : 'Ver más')}
      className={`absolute z-10 h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[var(--color-md-card-bg)] text-[var(--color-md-primary)] ${FLOATING_SURFACE_SHADOW} transition-transform duration-150 ease-out before:absolute before:-inset-1 before:content-[''] active:scale-95 ${
        className ?? `top-1/2 flex -translate-y-1/2 ${direction === 'left' ? 'left-0' : 'right-0'}`
      }`}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
