import { flushSync } from 'react-dom';

/**
 * Transición suave entre pantallas (entrada y salida), como el movimiento común de la versión nativa.
 * Usa la API View Transitions del navegador sobre `<main class="app-main">`: las barras superior e
 * inferior permanecen quietas.
 *
 * - `style: 'reveal'` (por defecto): expansión circular desde el último punto tocado al abrir
 *   (`direction: 'forward'`) y contracción hacia ese mismo origen al volver (`direction: 'back'`).
 * - `style: 'fade'`: entre los apartados. Cambia al instante, sin View Transitions, y solo queda la entrada
 *   corta de la pestaña (`m3-tab-enter`). Mientras dura una transición el navegador muestra capturas que no
 *   reciben clics: al moverse rápido por la barra, el segundo clic se perdía (ADR 055).
 *
 * Las dos capturas son transparentes (detrás se ve el papel tapiz), así que nunca deben coincidir en el
 * mismo sitio: se leerían las dos a la vez. Por eso el círculo recorta cada pantalla a su lado. Las barras
 * y el botón flotante (`data-nav-layer`) van en capas propias, por encima del contenido.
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
  skipTransition?: () => void;
}
type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => ViewTransitionLike };

interface Point {
  x: number;
  y: number;
}

const ignore = () => undefined;
const MAX_ORIGIN_STACK = 12;
const POINTER_MAX_AGE_MS = 1800;
/** Un segundo clic más cerca que esto del anterior es un doble clic, no otra orden. */
const DOUBLE_CLICK_PX = 24;

let lastPointer: (Point & { at: number }) | null = null;
const originStack: Point[] = [];
let pointerListenerAttached = false;
/** La transición que se está viendo: sus capturas tapan la pantalla y no dejan pasar los clics. */
let running: ViewTransitionLike | null = null;
/** El próximo clic cayó sobre las capturas y hay que entregarlo a lo que hay debajo. */
let rescueClick = false;

if (typeof window !== 'undefined' && !pointerListenerAttached) {
  pointerListenerAttached = true;
  window.addEventListener(
    'pointerdown',
    (event: PointerEvent) => {
      const previous = lastPointer;
      lastPointer = { x: event.clientX, y: event.clientY, at: Date.now() };
      // Pulsar otra cosa en plena animación la termina en el acto. Un doble clic en el mismo sitio no: su
      // segundo toque caería en la pantalla que se está abriendo
      const elsewhere = !previous || Math.hypot(event.clientX - previous.x, event.clientY - previous.y) > DOUBLE_CLICK_PX;
      rescueClick = running !== null && event.target === document.documentElement && elsewhere;
      if (rescueClick) running?.skipTransition?.();
    },
    { capture: true, passive: true }
  );
  window.addEventListener(
    'click',
    (event: MouseEvent) => {
      if (!rescueClick) return;
      rescueClick = false;
      if (event.target !== document.documentElement) return;
      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (!(target instanceof Element) || target === document.documentElement) return;
      target.closest<HTMLElement>('input, textarea, select, [contenteditable="true"]')?.focus();
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: event.clientX, clientY: event.clientY, view: window }));
    },
    { capture: true }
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

/** Recortes en marcha. Con `fill: 'both'` siguen vivos al terminar y afectarían a la transición siguiente. */
let revealAnimations: Animation[] = [];

/** Quita los recortes, los nombres de capa y las marcas en <html> que leen los estilos (ver index.css). */
function clearFlags(): void {
  revealAnimations.forEach((animation) => animation.cancel());
  revealAnimations = [];
  const root = document.documentElement;
  delete root.dataset.navReveal;
  root.style.removeProperty('--nav-old-shift');
  document.querySelectorAll<HTMLElement>('[data-nav-layer]').forEach((el) => el.style.removeProperty('view-transition-name'));
}

/**
 * Da nombre de capa a lo que flota sobre el contenido y devuelve dónde está cada pieza. Solo una por
 * capa y solo si se ve: el navegador cancela la transición si dos elementos comparten nombre.
 */
function nameLayers(): Map<string, DOMRect> {
  const rects = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>('[data-nav-layer]').forEach((el) => {
    const name = `app-${el.dataset.navLayer}`;
    const rect = el.getBoundingClientRect();
    if (rects.has(name) || rect.width === 0 || !el.checkVisibility()) {
      el.style.removeProperty('view-transition-name');
      return;
    }
    el.style.setProperty('view-transition-name', name);
    rects.set(name, rect);
  });
  return rects;
}

const mainRect = (): DOMRect | null => document.querySelector('.app-main')?.getBoundingClientRect() ?? null;

/** Todo menos un círculo: la parte que le toca a la pantalla que queda detrás. */
function outsideCircle(x: number, y: number, r: number): string {
  const far = 100000;
  return `path(evenodd, "M ${-far} ${-far} H ${far} V ${far} H ${-far} Z M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z")`;
}

interface RevealGeometry {
  oldTop: number;
  oldLayers: Map<string, DOMRect>;
  newLayers: Map<string, DOMRect>;
}

function runCircularReveal(origin: Point, direction: NavTransitionDirection, { oldTop, oldLayers, newLayers }: RevealGeometry): void {
  const root = document.documentElement;
  if (root.dataset.navReveal !== direction || typeof root.animate !== 'function') return;
  const rect = mainRect();
  const left = rect?.left ?? 0;
  const { innerWidth: width, innerHeight: height } = window;
  const maxR = Math.hypot(Math.max(origin.x, width - origin.x), Math.max(origin.y, height - origin.y));

  const forward = direction === 'forward';
  const timing: KeyframeAnimationOptions = forward
    ? { duration: 280, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)', fill: 'both' }
    : { duration: 230, easing: 'cubic-bezier(0.3, 0, 0.8, 0.15)', fill: 'both' };
  const radii = forward ? [0, maxR] : [maxR, 0];
  /** El círculo se mide desde el borde de cada captura; dentro de él va la pantalla que se abre o se cierra. */
  const clip = (side: 'old' | 'new', name: string, boxLeft: number, boxTop: number) => {
    const x = origin.x - boxLeft;
    const y = origin.y - boxTop;
    const inside = (side === 'new') === forward;
    revealAnimations.push(
      root.animate(
        { clipPath: radii.map((r) => (inside ? `circle(${r}px at ${x}px ${y}px)` : outsideCircle(x, y, r))) },
        { ...timing, pseudoElement: `::view-transition-${side}(${name})` }
      )
    );
  };
  try {
    clip('old', 'app-main', left, oldTop);
    clip('new', 'app-main', left, rect?.top ?? 0);
    // Las barras que siguen en las dos pantallas no se mueven; las que solo están en una se recortan con ella
    oldLayers.forEach((box, name) => !newLayers.has(name) && clip('old', name, box.left, box.top));
    newLayers.forEach((box, name) => !oldLayers.has(name) && clip('new', name, box.left, box.top));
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
/** Última transición pedida: al terminar una anterior (que el navegador salta) no se borran sus marcas. */
let currentId = 0;

/** Aplica un cambio sin animarlo: con la transición que esté por empezar (en su orden) o al instante. */
export function joinNavTransition(update: () => void): void {
  if (pending) pending.updates.push(update);
  else update();
}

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
  if (style === 'reveal') {
    startTransition(doc, batch);
    return;
  }
  // Se espera a que acabe el manejador del clic: la misma orden puede traer además una pantalla (abrir una
  // ficha de otro apartado), y entonces va todo junto con la apertura circular
  queueMicrotask(() => {
    if (pending !== batch) return;
    if (batch.style === 'reveal') {
      startTransition(doc, batch);
      return;
    }
    pending = null;
    flushSync(() => batch.updates.forEach((fn) => fn()));
  });
}

function startTransition(doc: ViewTransitionDocument, batch: PendingBatch): void {
  const performanceMode = document.documentElement.dataset.performanceMode === 'true';
  let oldTop = 0;
  let oldLayers = new Map<string, DOMRect>();
  let newLayers = new Map<string, DOMRect>();

  const flush = () => {
    pending = null;
    oldTop = mainRect()?.top ?? 0;
    flushSync(() => batch.updates.forEach((fn) => fn()));
    newLayers = nameLayers();
  };

  const id = ++currentId;
  const finish = () => {
    if (id !== currentId) return;
    running = null;
    clearFlags();
  };

  try {
    const resolvedDirection = batch.direction;
    const origin = performanceMode ? null : resolveOrigin(resolvedDirection);
    clearFlags();
    if (origin) document.documentElement.dataset.navReveal = resolvedDirection;
    oldLayers = nameLayers();
    // Si empieza otra antes de terminar, el navegador salta esta (el cambio igual se aplica): no es un error
    const transition = doc.startViewTransition!(flush);
    running = transition;
    transition.ready
      ?.then(() => {
        if (id !== currentId) return;
        // La captura se coloca donde empieza la pantalla nueva: si cambió el desplazamiento, se corrige
        // para que la anterior no salte antes de irse
        const oldShift = Math.round(oldTop - (mainRect()?.top ?? oldTop));
        document.documentElement.style.setProperty('--nav-old-shift', `${oldShift}px`);
        if (origin) runCircularReveal(origin, resolvedDirection, { oldTop, oldLayers, newLayers });
      })
      .catch(ignore);
    transition.finished?.then(finish, finish);
    transition.updateCallbackDone?.catch(ignore);
  } catch {
    running = null;
    clearFlags();
    if (pending === batch) {
      pending = null;
      batch.updates.forEach((fn) => fn());
    }
  }
}
