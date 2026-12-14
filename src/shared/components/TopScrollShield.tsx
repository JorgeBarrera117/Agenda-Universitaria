import React, { useEffect, useRef } from 'react';
import { AppWallpaper } from './AppWallpaper';

/**
 * Franja de fondo entre el borde de arriba de la pantalla y el pie de la barra superior de la app
 * (Navbar). Al desplazarse, el contenido pasa por debajo de ella y no se asoma por el aire que deja
 * la barra flotante ni por sus esquinas redondeadas. Las barras de Ajustes y de las fichas van dentro
 * del contenido, a todo el ancho, y no la necesitan (la franja las taparía).
 *
 * Es una copia del fondo (color de superficie + papel tapiz, ambos fijos a la pantalla) recortada
 * con clip-path a la altura de la barra: coincide al píxel con el fondo de alrededor.
 */
export const TopScrollShield: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let last = -1;

    // El pie de la barra de la app; sin ella (Ajustes, fichas, editor), la franja no tapa nada
    const measure = () => {
      frame = 0;
      const bar = [...document.querySelectorAll<HTMLElement>('header.app-top-bar')].find((el) => el.checkVisibility());
      // Con la barra flotante (aire arriba), el mismo aire queda también debajo: el contenido se pierde
      // antes de tocarla y la barra queda suelta, con el fondo alrededor
      const rect = bar?.getBoundingClientRect();
      const bottom = rect ? Math.max(0, Math.round(rect.bottom + Math.max(0, rect.top))) : 0;
      if (bottom === last || !ref.current) return;
      last = bottom;
      ref.current.style.clipPath = `inset(0 0 calc(100% - ${bottom}px) 0)`;
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // La barra aparece o desaparece al abrir Ajustes, una ficha o el editor: se vuelve a medir
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      // Encima del contenido (main, z-10) y debajo de las barras (z-40); isolate guarda dentro la copia del fondo
      className="pointer-events-none fixed inset-0 isolate z-20 bg-[var(--color-md-surface)]"
      style={{ clipPath: 'inset(0 0 100% 0)' }}
    >
      <AppWallpaper secondary />
    </div>
  );
};
