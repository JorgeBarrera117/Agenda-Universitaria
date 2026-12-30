/**
 * Dónde queda una foto respecto al texto y qué tamaño toma. Solo cuentas, sin DOM: las usan el
 * arrastre (blockDrag.ts), la foto del editor (NoteImage.ts), la barra y las pruebas.
 *
 * - `align`: a la izquierda, al centro o a la derecha.
 * - `wrap`: con la foto a un lado, si el texto la rodea (como «Cuadrado» en Word) o si queda sola en
 *   su línea («Arriba y abajo»). Al centro siempre va sola.
 */
export type ImageAlign = 'center' | 'left' | 'right';

export const IMAGE_ALIGNS: readonly ImageAlign[] = ['left', 'center', 'right'];
export const MIN_IMAGE_WIDTH = 20;
export const MAX_IMAGE_WIDTH = 100;
/** Ancho con el que una foto pasa a un lado si no cabía junto al texto. */
export const SIDE_IMAGE_DEFAULT_WIDTH = 45;
/** Con el texto al lado, lo más ancha que puede ser: el resto es para leer. */
export const SIDE_IMAGE_MAX_WIDTH = 70;
/** Anchos a los que se pega el tamaño al arrastrar una esquina. */
const SNAP_WIDTHS = [25, 33, 50, 75, 100];
const SNAP_DISTANCE = 1.5;

export interface ImagePlacement {
  align: ImageAlign;
  /** El texto rodea la foto (solo cuenta a un lado). */
  wrap: boolean;
  /** Ancho en % del ancho del texto; null = tamaño natural. */
  width: number | null;
}

export function isImageAlign(value: unknown): value is ImageAlign {
  return typeof value === 'string' && (IMAGE_ALIGNS as readonly string[]).includes(value);
}

export function clampImageWidth(value: number, max: number = MAX_IMAGE_WIDTH): number {
  return Math.round(Math.min(max, Math.max(MIN_IMAGE_WIDTH, value)));
}

/** ¿El texto pasa al lado de la foto? */
export function hasTextBeside({ align, wrap }: Pick<ImagePlacement, 'align' | 'wrap'>): boolean {
  return align !== 'center' && wrap;
}

/** Lo más ancha que puede ser la foto donde está. */
export function maxWidthFor(placement: Pick<ImagePlacement, 'align' | 'wrap'>): number {
  return hasTextBeside(placement) ? SIDE_IMAGE_MAX_WIDTH : MAX_IMAGE_WIDTH;
}

/** La foto en su sitio nuevo: si el texto va a su lado y era muy ancha, se achica para que quepa. */
export function placeImage(current: ImagePlacement, change: Partial<Pick<ImagePlacement, 'align' | 'wrap'>>): ImagePlacement {
  const next = { ...current, ...change };
  if (hasTextBeside(next) && (next.width === null || next.width > SIDE_IMAGE_MAX_WIDTH)) next.width = SIDE_IMAGE_DEFAULT_WIDTH;
  return next;
}

/** «Texto al lado»: al centro no hay lado, así que la foto pasa a la izquierda. */
export function toggleTextBeside(current: ImagePlacement): ImagePlacement {
  if (current.align === 'center') return placeImage(current, { align: 'left', wrap: true });
  return placeImage(current, { wrap: !current.wrap });
}

/**
 * Lado en el que queda la foto al arrastrarla `dx` píxeles. Un desvío pequeño no la cambia de lado:
 * quien la sube o la baja con el dedo nunca va del todo recto.
 */
export function alignForDrag(current: ImageAlign, startCenter: number, dx: number, contentWidth: number): ImageAlign {
  if (contentWidth <= 0 || Math.abs(dx) < Math.max(36, contentWidth * 0.12)) return current;
  const center = (startCenter + dx) / contentWidth;
  return center < 0.4 ? 'left' : center > 0.6 ? 'right' : 'center';
}

/** Dónde queda la foto si se suelta ahora, para el arrastre (blockDrag.ts). */
export function imageDragLayout(placement: ImagePlacement, { dx, box, rect }: { dx: number; box: { left: number; width: number }; rect: { left: number; width: number; height: number } }) {
  const align = alignForDrag(placement.align, rect.left + rect.width / 2 - box.left, dx, box.width);
  // Cambiar de lado pone el texto al lado; en su mismo lado, sigue como estaba
  const next = align === placement.align ? placement : placeImage(placement, { align, wrap: placement.align === 'center' ? true : placement.wrap });
  const width = next.width === placement.width || next.width === null ? rect.width : (box.width * next.width) / 100;
  return {
    label: placementLabel(next),
    left: align === 'left' ? box.left : align === 'right' ? box.left + box.width - width : box.left + (box.width - width) / 2,
    width,
    height: (rect.height / (rect.width || 1)) * width,
    attrs: next === placement ? undefined : { ...next },
  };
}

/** Ancho en % al arrastrar una esquina: se pega a los tamaños habituales y respeta el máximo. */
export function resizedWidth(px: number, contentWidth: number, max: number): number {
  const percent = (px / (contentWidth || 1)) * 100;
  const snap = SNAP_WIDTHS.find((width) => width <= max && Math.abs(width - percent) <= SNAP_DISTANCE);
  return clampImageWidth(snap ?? percent, max);
}

export interface BlockEdge {
  /** Posición del documento en ese borde. */
  pos: number;
  /** Altura del borde en la ventana. */
  y: number;
}

/** El borde entre bloques más cercano al puntero (con empate, el último: queda tras lo que ya estaba). */
export function nearestEdge(edges: readonly BlockEdge[], y: number): BlockEdge | null {
  let best: BlockEdge | null = null;
  for (const edge of edges) {
    if (!best || Math.abs(edge.y - y) <= Math.abs(best.y - y)) best = edge;
  }
  return best;
}

/** Qué hace cada posición, para la miniatura del arrastre y los avisos. */
export function placementLabel({ align, wrap }: Pick<ImagePlacement, 'align' | 'wrap'>): string {
  if (align === 'center') return 'Al centro, sola en su línea';
  const side = align === 'left' ? 'A la izquierda' : 'A la derecha';
  return wrap ? `${side}, con el texto al lado` : `${side}, sola en su línea`;
}
