import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * Android: color de las franjas de la hora (arriba) y de la barra de gestos (abajo). Desde Android 15
 * el sistema ya no respeta el color pedido y mostraba gris (SystemBarColorsPlugin.java).
 */
interface SystemBarColorsPlugin {
  setColors(options: { top: string; bottom: string }): Promise<void>;
}

const SystemBarColors = registerPlugin<SystemBarColorsPlugin>('SystemBarColors');

let pixel: CanvasRenderingContext2D | null = null;

/**
 * Cualquier color CSS (rgb, oklab, oklch, color-mix…) → «#rrggbb», o null si es casi transparente.
 * Se pinta en un lienzo de 1 px y se lee el píxel: el navegador hace la conversión.
 */
function toHex(color: string): string | null {
  if (!color || color === 'transparent' || color === 'rgba(0, 0, 0, 0)') return null;
  if (!pixel) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    pixel = canvas.getContext('2d', { willReadFrequently: true });
    if (!pixel) return null;
  }
  pixel.clearRect(0, 0, 1, 1);
  pixel.fillStyle = '#000';
  pixel.fillStyle = color;
  pixel.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
  if (a < 128) return null;
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Capa que no se desplaza: fija o pegada (barras, menús), o un fondo del alto de toda la pantalla. */
function isSteadyLayer(el: Element): boolean {
  if ((el as HTMLElement).offsetHeight >= window.innerHeight) return true;
  for (let node: Element | null = el; node; node = node.parentElement) {
    const position = getComputedStyle(node).position;
    if (position === 'fixed' || position === 'sticky') return true;
  }
  return false;
}

/**
 * Primer fondo opaco en ese punto de la pantalla, de la capa de arriba hacia abajo. Se saltan las capas
 * translúcidas (el velo de un diálogo). Abajo (`steadyOnly`) también lo que pasa por debajo al
 * desplazarse (las tarjetas), para que la franja siga al menú o al fondo y no parpadee. Arriba no: la
 * cabecera de Ajustes o de un detalle se desplaza con la página y debe contar.
 */
function colorAt(y: number, steadyOnly: boolean): string | null {
  for (const el of document.elementsFromPoint(window.innerWidth / 2, y)) {
    const hex = toHex(getComputedStyle(el).backgroundColor);
    if (hex && (!steadyOnly || isSteadyLayer(el))) return hex;
  }
  return toHex(getComputedStyle(document.body).backgroundColor);
}

/**
 * Durante el cambio de pantalla (View Transitions, navTransition.ts) las capturas tapan la página y en
 * cualquier punto solo se encuentra <html>: su fondo claro no es el color de las barras.
 */
function isPageCovered(): boolean {
  return !document.elementsFromPoint(window.innerWidth / 2, 12).some((el) => el !== document.documentElement);
}

let lastSent = '';
let timer: number | undefined;

function syncNow(): void {
  if (isPageCovered()) {
    scheduleSync();
    return;
  }
  // 12 px: algunas cabeceras (Ajustes) empiezan unos píxeles más abajo del borde
  const top = colorAt(12, false);
  const bottom = colorAt(window.innerHeight - 2, true);
  if (!top || !bottom) return;
  const key = `${top}|${bottom}`;
  if (key === lastSent) return;
  lastSent = key;
  void SystemBarColors.setColors({ top, bottom }).catch(() => {
    lastSent = '';
  });
}

/** Como mucho una vez cada 300 ms (la nieve o el temporizador cambian el DOM sin parar). */
function scheduleSync(): void {
  if (timer !== undefined) return;
  timer = window.setTimeout(() => {
    timer = undefined;
    syncNow();
  }, 300);
}

/**
 * Sigue al color de lo que toca los bordes: la barra de arriba, la cabecera de una página de detalle o
 * un editor, y el menú o el fondo de abajo. Se recalcula al cambiar la pantalla, el tema o la paleta.
 */
export function startSystemBarColorSync(): () => void {
  if (Capacitor.getPlatform() !== 'android') return () => undefined;
  const observer = new MutationObserver(scheduleSync);
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
  window.addEventListener('resize', scheduleSync);
  window.addEventListener('scroll', scheduleSync, { passive: true });
  scheduleSync();
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', scheduleSync);
    window.removeEventListener('scroll', scheduleSync);
    window.clearTimeout(timer);
    timer = undefined;
  };
}
