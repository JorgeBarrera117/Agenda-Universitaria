import { flushSync } from 'react-dom';

/**
 * Transición suave entre pantallas (entrada y salida), como el movimiento común de la versión nativa.
 * Usa la API View Transitions del navegador sobre `<main class="app-main">`: las barras superior e
 * inferior permanecen quietas.
 *
 * - `style: 'reveal'` (por defecto): expansión circular desde el último punto tocado al abrir
 *   (`direction: 'forward'`) y contracción hacia ese mismo origen al volver (`direction: 'back'`).
 * - `style: 'fade'`: transición limpia de salida/entrada (usada entre las 5 pestañas principales).
 *
 * Sin soporte, con «reducir movimiento» o con la app en segundo plano, el cambio se aplica al instante.
 * Con Ultra Fluidez (`data-performance-mode='true'`) se omite el reveal y queda solo un fundido breve.
 */
export type NavTransitionStyle = 'reveal' | 'fade';
export type NavTransitionDirection = 'forward' | 'back';

export interface NavTransitionOptions {
  style?: NavTransitionStyle;
  direction?: NavTransitionDirection;
}

interface ViewTransitionLike {
  ready?: Promise<unknown>;
  finished?: Promise<unknown>;
  updateCallbackDone?: Promise<unknown>;
}
type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => ViewTransitionLike };

interface Point {
  x: number;
  y: number;
}

const ignore = () => undefined;
const MAX_ORIGIN_STACK = 12;
const POINTER_MAX_AGE_MS = 1800;

let lastPointer: (Point & { at: number }) | null = null;
const originStack: Point[] = [];
let pointerListenerAttached = false;

if (typeof window !== 'undefined' && !pointerListenerAttached) {
  pointerListenerAttached = true;
  window.addEventListener(
    'pointerdown',
    (event: PointerEvent) => {
      lastPointer = { x: event.clientX, y: event.clientY, at: Date.now() };
    },
    { capture: true, passive: true }
  );
}

function viewportCenter(): Point {
  return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
}

function resolveOrigin(direction: NavTransitionDirection): Point {
  const recentPointer = lastPointer && Date.now() - lastPointer.at < POINTER_MAX_AGE_MS ? { x: lastPointer.x, y: lastPointer.y } : null;
  if (direction === 'back') {
    return originStack.pop() ?? recentPointer ?? viewportCenter();
  }
  const point = recentPointer ?? viewportCenter();
  originStack.push(point);
  if (originStack.length > MAX_ORIGIN_STACK) originStack.shift();
  return point;
}

function clearRevealFlag(): void {
  delete document.documentElement.dataset.navReveal;
}

function runCircularReveal(origin: Point, direction: NavTransitionDirection): void {
  if (document.documentElement.dataset.navReveal !== direction) return;
  const main = document.querySelector('.app-main');
  const rect = main?.getBoundingClientRect();
  const useRect = rect && rect.width > 0 && rect.height > 0;
  const left = useRect ? rect.left : 0;
  const top = useRect ? rect.top : 0;
  const width = useRect ? rect.width : window.innerWidth;
  const height = useRect ? rect.height : window.innerHeight;
  const lx = Math.min(Math.max(origin.x - left, 0), width);
  const ly = Math.min(Math.max(origin.y - top, 0), height);
  const maxR = Math.hypot(Math.max(lx, width - lx), Math.max(ly, height - ly));
  const at = `${lx}px ${ly}px`;

  if (typeof document.documentElement.animate !== 'function') return;

  try {
    if (direction === 'forward') {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${at})`, `circle(${maxR}px at ${at})`] },
        {
          duration: 280,
          easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
          fill: 'both',
          pseudoElement: '::view-transition-new(app-main)',
        }
      );
      document.documentElement.animate(
        { opacity: [1, 0] },
        {
          duration: 140,
          easing: 'ease-out',
          fill: 'both',
          pseudoElement: '::view-transition-old(app-main)',
        }
      );
    } else {
      document.documentElement.animate(
        { clipPath: [`circle(${maxR}px at ${at})`, `circle(0px at ${at})`] },
        {
          duration: 230,
          easing: 'cubic-bezier(0.3, 0, 0.8, 0.15)',
          fill: 'both',
          pseudoElement: '::view-transition-old(app-main)',
        }
      );
      document.documentElement.animate(
        { opacity: [0, 1] },
        {
          duration: 160,
          easing: 'ease-out',
          fill: 'both',
          pseudoElement: '::view-transition-new(app-main)',
        }
      );
    }
  } catch {
    // Algunos motores antiguos lanzan si no soportan pseudoElement en WAAPI
  }
}

interface PendingBatch {
  updates: (() => void)[];
  style: NavTransitionStyle;
  direction: NavTransitionDirection;
}

/** Cambios pedidos mientras se espera la captura: se aplican todos juntos en la misma transición. */
let pending: PendingBatch | null = null;

export function navTransition(update: () => void, options?: NavTransitionOptions): void {
  const style: NavTransitionStyle = options?.style ?? 'reveal';
  const direction: NavTransitionDirection = options?.direction ?? 'forward';

  if (pending) {
    pending.updates.push(update);
    // Si cualquier actualización del lote pide reveal (ej. openDetail + cambio de pestaña), gana reveal
    if (style === 'reveal') {
      pending.style = 'reveal';
      pending.direction = direction;
    }
    return;
  }

  const doc = document as ViewTransitionDocument;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (!doc.startViewTransition || reduceMotion || document.visibilityState !== 'visible') {
    update();
    return;
  }

  const batch: PendingBatch = { updates: [update], style, direction };
  pending = batch;
  const performanceMode = document.documentElement.dataset.performanceMode === 'true';

  const flush = () => {
    pending = null;
    flushSync(() => batch.updates.forEach((fn) => fn()));
  };

  try {
    const resolvedStyle = batch.style;
    const resolvedDirection = batch.direction;
    const willReveal = resolvedStyle === 'reveal' && !performanceMode;
    const origin = willReveal ? resolveOrigin(resolvedDirection) : null;
    if (willReveal && origin) {
      document.documentElement.dataset.navReveal = resolvedDirection;
    } else {
      clearRevealFlag();
    }
    // Si empieza otra antes de terminar, el navegador salta esta (el cambio igual se aplica): no es un error
    const transition = doc.startViewTransition(flush);
    if (willReveal && origin) {
      transition.ready?.then(() => runCircularReveal(origin, resolvedDirection)).catch(ignore);
      transition.finished?.then(clearRevealFlag, clearRevealFlag);
    } else {
      transition.ready?.catch(ignore);
      transition.finished?.catch(ignore);
    }
    transition.updateCallbackDone?.catch(ignore);
  } catch {
    clearRevealFlag();
    if (pending === batch) {
      pending = null;
      batch.updates.forEach((fn) => fn());
    }
  }
}
