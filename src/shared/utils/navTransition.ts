import { flushSync } from 'react-dom';

/**
 * Transición suave entre pantallas (entrada y salida), como el movimiento común de la versión nativa.
 * Usa la API View Transitions del navegador: captura la pantalla que se va, aplica el cambio y
 * funde la que sale con la que llega (ver `::view-transition-*(app-main)` en index.css). Solo se
 * anima el contenido (`<main>`): las barras de arriba y de abajo se quedan quietas.
 *
 * Sin soporte (navegadores viejos), con «reducir movimiento» o con la app en segundo plano, el
 * cambio se aplica al instante. Con Ultra Fluidez el CSS deja solo un fundido breve.
 */
interface ViewTransitionLike {
  ready?: Promise<unknown>;
  finished?: Promise<unknown>;
  updateCallbackDone?: Promise<unknown>;
}
type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => ViewTransitionLike };

const ignore = () => undefined;

/** Cambios pedidos mientras se espera la captura: se aplican todos juntos en la misma transición. */
let pending: (() => void)[] | null = null;

export function navTransition(update: () => void): void {
  if (pending) {
    pending.push(update);
    return;
  }
  const doc = document as ViewTransitionDocument;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (!doc.startViewTransition || reduceMotion || document.visibilityState !== 'visible') {
    update();
    return;
  }
  const queue = [update];
  pending = queue;
  const flush = () => {
    pending = null;
    flushSync(() => queue.forEach((fn) => fn()));
  };
  try {
    // Si empieza otra antes de terminar, el navegador salta esta (el cambio igual se aplica): no es un error
    const transition = doc.startViewTransition(flush);
    transition.ready?.catch(ignore);
    transition.finished?.catch(ignore);
    transition.updateCallbackDone?.catch(ignore);
  } catch {
    if (pending === queue) {
      pending = null;
      queue.forEach((fn) => fn());
    }
  }
}
