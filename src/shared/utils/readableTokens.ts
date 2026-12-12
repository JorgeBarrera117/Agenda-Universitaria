import type { ThemeTokenSet } from './theme';

/**
 * Red de seguridad de contraste para cualquier paleta (ADR 021, decisión 48).
 *
 * Las paletas propias (creadas a mano, con colores exactos o tomadas de una foto) pueden traer un
 * principal o un texto demasiado claros para leerse sobre sus tarjetas. Antes de pintar la app se
 * corrige solo lo que no llega al mínimo, aclarando u oscureciendo el mismo color:
 * no cambia de tono, así la paleta se reconoce. Las paletas que ya cumplen quedan intactas.
 */

/** Texto normal legible (WCAG 1.4.3). */
const TEXT_MIN = 4.5;
/** Bordes de campos y controles (WCAG 1.4.11). */
const UI_MIN = 3;
/**
 * Jerarquía de capas: lo mínimo que deben separarse del color de las tarjetas el fondo de la app, los
 * contenedores tonales (píldoras, chips, tarjeta destacada) y los campos. Sin esto, en muchas paletas
 * claras las tarjetas eran casi del color del fondo y no se distinguía dónde empezaba cada contenido.
 */
const LAYER_MIN = 1.1;
const CONTAINER_MIN = 1.15;
/** Paso de cada ajuste de capa: más fino que el del texto, para mover el color lo justo. */
const LAYER_STEP = 0.015;

/** Paso de cada ajuste (mezcla hacia blanco o negro) y número máximo de pasos. */
const STEP = 0.04;
const MAX_STEPS = 60;

type Rgb = [number, number, number];

const HEX = /^#[0-9a-f]{6}$/i;

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: Rgb): string => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** El color mezclado con blanco o negro (`amount` de 0 a 1). */
const mixToward = (hex: string, target: 'white' | 'black', amount: number): string => {
  const end = target === 'white' ? 255 : 0;
  return toHex(toRgb(hex).map((v) => v + (end - v) * amount) as Rgb);
};

const luminance = (hex: string): number => {
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = toRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Aclara u oscurece `color` hasta que contraste lo pedido con todos los fondos (o hasta el límite). */
function pushUntil(color: string, backgrounds: string[], min: number, target: 'white' | 'black'): string {
  let next = color;
  for (let step = 0; step < MAX_STEPS && backgrounds.some((bg) => contrast(next, bg) < min); step++) {
    next = mixToward(next, target, STEP);
  }
  return next;
}

/** Aleja `color` de `from` (mezclando hacia `target`) hasta separarse lo pedido. */
function separate(color: string, from: string, min: number, target: 'white' | 'black'): string {
  let next = color;
  for (let step = 0; step < MAX_STEPS * 2 && contrast(next, from) < min; step++) {
    next = mixToward(next, target, LAYER_STEP);
  }
  return next;
}

/** Hacia dónde alejarse de `from`: al lado contrario de donde está, salvo que ya toque el extremo. */
const awayFrom = (color: string, from: string): 'white' | 'black' => (luminance(color) <= luminance(from) ? 'black' : 'white');

/**
 * Capas que se distinguen: el fondo se aparta de las tarjetas (si ya no puede, por ser negro o blanco
 * puro, son las tarjetas las que se apartan) y los contenedores tonales se apartan de las tarjetas.
 * Se mueve solo la luminosidad del mismo color, así cada paleta conserva su tono.
 */
function separateLayers(t: ThemeTokenSet): void {
  const surface = separate(t.surface, t.cardBg, LAYER_MIN, awayFrom(t.surface, t.cardBg));
  if (contrast(surface, t.cardBg) >= LAYER_MIN) t.surface = surface;
  else t.cardBg = separate(t.cardBg, t.surface, LAYER_MIN, awayFrom(t.cardBg, t.surface));

  if (HEX.test(t.primaryContainer)) t.primaryContainer = separate(t.primaryContainer, t.cardBg, CONTAINER_MIN, awayFrom(t.primaryContainer, t.cardBg));
  if (HEX.test(t.secondaryContainer)) t.secondaryContainer = separate(t.secondaryContainer, t.cardBg, LAYER_MIN, awayFrom(t.secondaryContainer, t.cardBg));
  if (HEX.test(t.surfaceContainerHigh))
    t.surfaceContainerHigh = separate(t.surfaceContainerHigh, t.cardBg, LAYER_MIN, awayFrom(t.surfaceContainerHigh, t.cardBg));
}

/** Texto sobre un relleno: se aleja del relleno (hacia blanco si es más claro que él, si no hacia negro). */
const readableOn = (fill: string, text: string): string =>
  pushUntil(text, [fill], TEXT_MIN, luminance(text) >= luminance(fill) ? 'white' : 'black');

export function ensureReadableTokens(source: ThemeTokenSet, isDark: boolean): ThemeTokenSet {
  const t: ThemeTokenSet = { ...source };
  const colors = [t.primary, t.cardBg, t.surface, t.onSurface, t.onSurfaceVariant];
  if (!colors.every((c) => HEX.test(c))) return source;

  // 0. Jerarquía: fondo, tarjetas y contenedores que se distinguen (antes del texto, que se mide sobre ellos)
  separateLayers(t);

  // 1. Lo que se usa como texto sobre tarjetas y fondo
  const towardText = isDark ? 'white' : 'black';
  const pages = [t.cardBg, t.surface];
  t.onSurface = pushUntil(t.onSurface, pages, TEXT_MIN, towardText);
  t.onSurfaceVariant = pushUntil(t.onSurfaceVariant, pages, TEXT_MIN, towardText);
  if (HEX.test(t.outline)) t.outline = pushUntil(t.outline, pages, UI_MIN, towardText);
  const primary = pushUntil(t.primary, pages, TEXT_MIN, towardText);
  if (primary !== t.primary) {
    t.primary = primary;
    t.primaryHover = mixToward(primary, 'black', 0.12);
  }
  if (t.accent && HEX.test(t.accent)) t.accent = pushUntil(t.accent, pages, UI_MIN, towardText);

  // 2. Texto sobre cada relleno
  t.onPrimary = readableOn(t.primary, t.onPrimary);
  if (t.accent && t.onAccent && HEX.test(t.onAccent)) t.onAccent = readableOn(t.accent, t.onAccent);
  if (HEX.test(t.primaryContainer) && HEX.test(t.onPrimaryContainer))
    t.onPrimaryContainer = readableOn(t.primaryContainer, t.onPrimaryContainer);
  if (t.accentContainer && t.onAccentContainer && HEX.test(t.accentContainer) && HEX.test(t.onAccentContainer)) {
    t.onAccentContainer = readableOn(t.accentContainer, t.onAccentContainer);
  }
  if (HEX.test(t.secondaryContainer) && HEX.test(t.onSecondaryContainer)) {
    t.onSecondaryContainer = readableOn(t.secondaryContainer, t.onSecondaryContainer);
  }
  return t;
}
