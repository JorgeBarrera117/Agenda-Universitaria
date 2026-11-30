import { useEffect } from 'react';

const THRESHOLD = 48;
/** Desplazamiento mínimo para decidir la dirección (evita parpadeos con el temblor del dedo). */
const DIRECTION_SLOP = 12;

/**
 * Marca en :root si la página ya se desplazó (data-scrolled="true" pasados 48 px) y hacia dónde
 * (data-scroll-dir="down" | "up").
 *
 * Antes, cada pestaña tenía su propio estado "desplazado" para encoger un botón de su cabecera.
 * Al cruzar el umbral se volvían a dibujar las cinco pestañas enteras, también las ocultas: en un
 * teléfono modesto eso daba un tirón al empezar a desplazarse. Ahora hay un solo escuchador que
 * cambia atributos, y las variantes CSS `scrolled:` y `scrolldown:` hacen el resto sin volver a
 * dibujar nada.
 *
 * La dirección esconde los botones flotantes del teléfono al bajar (dejan ver los botones de las
 * tarjetas) y los devuelve al subir, como pide Material. `resetKey` (la pestaña activa) los vuelve a
 * mostrar al cambiar de sección.
 */
export function useScrolledAttribute(resetKey?: unknown): void {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    let current: boolean | null = null;
    let direction: 'up' | 'down' = 'up';
    let lastY = window.scrollY || root.scrollTop || 0;
    root.setAttribute('data-scroll-dir', direction);

    const update = () => {
      frame = 0;
      const y = window.scrollY || root.scrollTop || 0;
      const scrolled = y > THRESHOLD;
      if (scrolled !== current) {
        current = scrolled;
        root.setAttribute('data-scrolled', scrolled ? 'true' : 'false');
      }

      const delta = y - lastY;
      let next = direction;
      if (y <= THRESHOLD) next = 'up';
      else if (delta > DIRECTION_SLOP) next = 'down';
      else if (delta < -DIRECTION_SLOP) next = 'up';
      if (Math.abs(delta) > DIRECTION_SLOP || y <= THRESHOLD) lastY = y;
      if (next !== direction) {
        direction = next;
        root.setAttribute('data-scroll-dir', direction);
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [resetKey]);
}
