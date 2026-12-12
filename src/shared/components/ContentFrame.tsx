import React, { useEffect, useState } from 'react';
import { AppWallpaper } from './AppWallpaper';

interface FrameEdges {
  /** Hasta dónde llega la barra superior (px desde arriba). */
  top: number;
  /** Cuánto ocupa el menú inferior desde abajo, con el aire que lo rodea (px). */
  bottom: number;
}

/** Aire entre cada barra y el borde del contenido visible, como en la referencia del dueño. */
const FRAME_GAP_PX = 6;

/** Mide dónde terminan las barras: la de arriba y el menú de abajo (oculto en pantallas anchas). */
function measureEdges(): FrameEdges {
  const header = document.querySelector<HTMLElement>('[data-app-bar="top"]');
  const nav = document.querySelector<HTMLElement>('[data-app-bar="bottom"]');
  const top = header ? Math.max(0, Math.round(header.getBoundingClientRect().bottom) + FRAME_GAP_PX) : 0;
  const navRect = nav?.getBoundingClientRect();
  const bottom = navRect && navRect.height > 0 ? Math.max(0, Math.round(window.innerHeight - navRect.top) + FRAME_GAP_PX) : 0;
  return { top, bottom };
}

/** Una franja fija con el mismo fondo de la app (color y papel tapiz), recortada a una zona. */
const FrameCap: React.FC<{ clipPath: string }> = ({ clipPath }) => (
  <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 bg-[var(--color-md-surface)]" style={{ clipPath }}>
    <AppWallpaper secondary />
  </div>
);

/**
 * Marco del contenido (prueba): el contenido solo se ve entre la barra superior y el menú inferior.
 * Al desplazarse ya no asoma detrás de las barras ni en el aire alrededor del menú flotante: dos
 * franjas fijas con el mismo fondo lo tapan. La página sigue desplazándose como siempre (sin un
 * contenedor de scroll nuevo), así que no cambia nada más.
 */
export const ContentFrame: React.FC = () => {
  const [edges, setEdges] = useState<FrameEdges>({ top: 0, bottom: 0 });

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = measureEdges();
        setEdges((prev) => (prev.top === next.top && prev.bottom === next.bottom ? prev : next));
      });
    };
    update();
    const observer = new ResizeObserver(update);
    document.querySelectorAll<HTMLElement>('[data-app-bar]').forEach((bar) => observer.observe(bar));
    window.addEventListener('resize', update);
    // La barra flotante (acabado Suave) se acerca al borde al desplazarse
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update);
    };
  }, []);

  return (
    <>
      {edges.top > 0 && <FrameCap clipPath={`inset(0 0 calc(100% - ${edges.top}px) 0)`} />}
      {edges.bottom > 0 && <FrameCap clipPath={`inset(calc(100% - ${edges.bottom}px) 0 0 0)`} />}
    </>
  );
};
