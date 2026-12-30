import { clampTableWidth, snapTableWidth } from './tableSizing.ts';

/**
 * Dónde queda una tabla a lo ancho del texto. Se guarda en % del ancho del texto, como sus medidas: así
 * vale igual en el teléfono, en la PC y en papel. Solo cuentas, sin DOM: las usan el arrastre de la tabla
 * (NoteTable.ts), la barra, Word y las pruebas.
 */

/** null: a la izquierda. Un número: a cuánto del borde izquierdo del texto (%). */
export type TablePlace = number | 'center' | 'right' | null;

export interface TablePlacement {
  /** Ancho en % del ancho del texto; null = todo el ancho. */
  width: number | null;
  place: TablePlace;
  /** El texto que sigue pasa a su lado (solo cuenta pegada a la izquierda o a la derecha). */
  beside: boolean;
}

/** Ancho que toma una tabla que ocupaba todo al elegir de qué lado va con un botón. */
const PLACED_WIDTH = 60;
/** Con el texto al lado, lo más ancha que puede ser: el resto es para leer. */
export const BESIDE_MAX_WIDTH = 65;
const BESIDE_WIDTH = 50;
/** Arrastrada hacia un lado, una tabla de todo el ancho se encoge para caber; de aquí no baja. */
const SQUEEZED_WIDTH = 40;
/** Distancia a la que se pega a la izquierda, al centro o a la derecha (%). */
const SNAP = 2.5;
/** Desvío que no cuenta: quien la sube o la baja con el dedo nunca va del todo recto (%). */
const DRIFT = 4;
const FULL_WIDTH_DRIFT = 12;

export function isFullWidth({ width }: Pick<TablePlacement, 'width'>): boolean {
  return width === null || width >= 100;
}

/** A cuánto del borde izquierdo del texto empieza la tabla (%). */
export function tableLeft({ width, place }: Pick<TablePlacement, 'width' | 'place'>): number {
  const free = 100 - (width ?? 100);
  if (place === null) return 0;
  if (place === 'center') return free / 2;
  return place === 'right' ? free : Math.min(place, free);
}

/** ¿El texto pasa al lado de la tabla? */
export function hasTextBesideTable({ width, place, beside }: TablePlacement): boolean {
  return beside && width !== null && width <= BESIDE_MAX_WIDTH && (place === null || place === 'right');
}

/** El sitio para una tabla que empieza en `left`; cerca de un lado o del centro, se pega. */
export function placeFor(width: number | null, left: number): TablePlace {
  const free = 100 - (width ?? 100);
  if (left <= SNAP || free < 1) return null;
  if (left >= free - SNAP) return 'right';
  return Math.abs(left - free / 2) <= SNAP ? 'center' : Math.round(left);
}

/** Una tabla de todo el ancho no tiene lado; fuera de los lados, el texto no puede ir junto a ella. */
export function tidyPlacement({ width, place, beside }: TablePlacement): TablePlacement {
  if (width === null || width >= 100) return { width: null, place: null, beside: false };
  const next = clampTableWidth(width);
  return { width: next, place: typeof place === 'number' ? placeFor(next, Math.min(place, 100 - next)) : place, beside: beside && (place === null || place === 'right') };
}

/** La tabla tras arrastrarla `dx` (% del ancho del texto) hacia un lado. */
export function dragPlacement(current: TablePlacement, dx: number): TablePlacement {
  if (isFullWidth(current)) {
    if (Math.abs(dx) < FULL_WIDTH_DRIFT) return current;
    // No le queda sitio a los lados: se encoge hacia donde la llevan
    return tidyPlacement({ width: Math.max(SQUEEZED_WIDTH, 100 - Math.abs(dx)), place: dx > 0 ? 'right' : null, beside: false });
  }
  if (Math.abs(dx) < DRIFT) return current;
  const place = placeFor(current.width, Math.max(0, tableLeft(current) + dx));
  return place === current.place ? current : { ...current, place };
}

/** Arrastrar el borde derecho: la izquierda no se mueve, salvo al centro, donde crece por los dos lados. */
export function resizePlacement(current: TablePlacement, dx: number): TablePlacement {
  const width = current.width ?? 100;
  if (hasTextBesideTable(current)) return tidyPlacement({ ...current, width: Math.min(BESIDE_MAX_WIDTH, snapTableWidth(width + dx)) });
  if (current.place === 'center') return tidyPlacement({ ...current, width: snapTableWidth(width + dx * 2) });
  const left = tableLeft(current);
  const next = Math.min(100 - left, snapTableWidth(width + dx));
  return tidyPlacement({ ...current, width: next, place: left === 0 ? null : placeFor(next, left) });
}

/** Botones «A la izquierda», «Al centro» y «A la derecha». */
export function alignTable(current: TablePlacement, place: 'center' | 'right' | null): TablePlacement {
  return tidyPlacement({ ...current, width: isFullWidth(current) ? PLACED_WIDTH : current.width, place });
}

/** «Texto al lado»: si no está a un lado va a la izquierda, y si era muy ancha se achica para dejar sitio. */
export function toggleBeside(current: TablePlacement): TablePlacement {
  if (hasTextBesideTable(current)) return { ...current, beside: false };
  const width = current.width !== null && current.width <= BESIDE_MAX_WIDTH ? current.width : BESIDE_WIDTH;
  return { width, place: current.place === 'right' ? 'right' : null, beside: true };
}

/** Lo que dice la miniatura al arrastrarla. */
export function tablePlacementLabel(placement: TablePlacement): string {
  if (isFullWidth(placement)) return 'A todo el ancho';
  const side = placement.place === null ? 'A la izquierda' : placement.place === 'right' ? 'A la derecha' : placement.place === 'center' ? 'Al centro' : `A ${placement.place} % del borde izquierdo`;
  return hasTextBesideTable(placement) ? `${side}, con el texto al lado` : side;
}

/** Con el texto al lado, lo que necesita cada columna para no partir las palabras (px). */
const BESIDE_COLUMN_PX = 78;

/** Medidas y sitio en CSS. Van en el propio HTML: el lector y la impresión la ven igual que el editor. */
export function placementStyle(placement: TablePlacement, columns: number, minWidthPx: number): Record<string, string> {
  if (isFullWidth(placement)) return {};
  const { width, place } = placement;
  if (hasTextBesideTable(placement)) {
    const right = place === 'right';
    return {
      float: right ? 'right' : 'left',
      // El ancho pedido, sin dejar al texto menos de unas palabras por línea ni partir las de la tabla. El
      // último término vale 0 o 100 %: si en esta pantalla no caben las dos cosas, la tabla va sola
      width: `max(min(${width}%, max(45%, 100% - 9rem)), ${columns * BESIDE_COLUMN_PX}px, min(100%, (${columns * BESIDE_COLUMN_PX}px - 62%) * 999))`,
      'max-width': '100%',
      margin: right ? '0.25rem 0 0.5rem 1rem' : '0.25rem 1rem 0.5rem 0',
    };
  }
  return {
    width: `${width}%`,
    ...(place === null
      ? {}
      : place === 'center'
        ? { 'margin-left': 'auto', 'margin-right': 'auto' }
        : place === 'right'
          ? { 'margin-left': 'auto' }
          : // Con muchas columnas el mínimo puede pasar del ancho pedido: que no se salga por la derecha
            { 'margin-left': `min(${tableLeft(placement)}%, max(0px, 100% - ${minWidthPx}px))` }),
  };
}

/** Lee `data-place`. */
export function parsePlace(value: string | null): TablePlace {
  if (value === 'center' || value === 'right') return value;
  const left = Number.parseFloat(value ?? '');
  return Number.isFinite(left) && left > 0 && left < 100 ? Math.round(left) : null;
}
