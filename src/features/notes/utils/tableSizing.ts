/**
 * Cuentas del ancho de las columnas y el alto de las filas de una tabla. Los anchos se guardan como
 * partes de mil del ancho de la tabla, no en píxeles: el mismo apunte se ve en el teléfono, en la PC y en
 * papel, y la tabla siempre cabe. Sin DOM, con pruebas (`npm run test:apuntes`).
 */

/** Suma de los anchos guardados de una tabla. */
const WHOLE = 1000;
/** Ancho de una columna por debajo del cual ya no se lee ni se encuentra con el dedo (px). */
export const MIN_COLUMN_PX = 36;
export const MIN_TABLE_WIDTH = 20;
export const MIN_ROW_PX = 24;
export const MAX_ROW_PX = 900;
/** Medidas de la tabla a las que se pega al arrastrar (% del texto). */
const WIDTH_STOPS = [25, 33, 50, 67, 75, 100];

export interface SizedCell {
  colspan?: unknown;
  colwidth?: unknown;
}

/** Anchos guardados de cada columna según la primera fila (ahí están todas); null si no tiene. */
export function storedWidths(firstRow: readonly SizedCell[]): (number | null)[] {
  return firstRow.flatMap(({ colspan, colwidth }) => {
    const span = typeof colspan === 'number' && colspan > 0 ? colspan : 1;
    const widths: unknown[] = Array.isArray(colwidth) ? colwidth : [];
    return Array.from({ length: span }, (_, index) => {
      const width = widths[index];
      return typeof width === 'number' && width > 0 ? width : null;
    });
  });
}

/** Parte de la tabla (de 0 a 1) que ocupa cada columna. Una columna nueva toma el ancho medio de las demás. */
export function columnShares(widths: readonly (number | null)[]): number[] {
  const known = widths.filter((width): width is number => width !== null);
  const average = known.length > 0 ? known.reduce((sum, width) => sum + width, 0) / known.length : 1;
  const filled = widths.map((width) => width ?? average);
  const total = filled.reduce((sum, width) => sum + width, 0);
  return filled.map((width) => width / total);
}

/** Lo que se guarda: enteros que suman mil. */
export function storedShares(shares: readonly number[]): number[] {
  let done = 0;
  let sum = 0;
  return shares.map((share) => {
    sum += share;
    const next = Math.round(sum * WHOLE);
    const width = Math.max(1, next - done);
    done = next;
    return width;
  });
}

function smallest(columns: number, minShare: number): number {
  return Math.min(minShare, 1 / columns);
}

/** Arrastrar el borde entre dos columnas: lo que gana una lo cede la otra, y la tabla no cambia de ancho. */
export function moveColumnEdge(shares: readonly number[], index: number, delta: number, minShare: number): number[] {
  if (index < 0 || index >= shares.length - 1) return [...shares];
  const min = smallest(shares.length, minShare);
  const both = shares[index] + shares[index + 1];
  const left = both <= min * 2 ? both / 2 : Math.min(both - min, Math.max(min, shares[index] + delta));
  return shares.map((share, column) => (column === index ? left : column === index + 1 ? both - left : share));
}

/** Botones − y +: las columnas elegidas crecen o encogen y las demás se reparten el resto en proporción. */
export function growColumns(shares: readonly number[], columns: readonly number[], delta: number, minShare: number): number[] {
  const chosen = new Set(columns);
  const others = shares.filter((_, column) => !chosen.has(column));
  if (others.length === 0 || chosen.size === 0) return [...shares];
  const min = smallest(shares.length, minShare);
  const chosenNow = 1 - others.reduce((sum, share) => sum + share, 0);
  const chosenNext = Math.min(1 - min * others.length, Math.max(min * chosen.size, chosenNow + delta * chosen.size));
  const next = shares.map((share, column) => (chosen.has(column) ? (share / chosenNow) * chosenNext : (share / (1 - chosenNow)) * (1 - chosenNext)));
  // Nadie por debajo del mínimo: lo que falta lo ponen los que tienen de sobra
  const missing = next.reduce((sum, share) => sum + Math.max(0, min - share), 0);
  const spare = next.reduce((sum, share) => sum + Math.max(0, share - min), 0);
  if (missing === 0 || spare === 0) return next;
  return next.map((share) => (share <= min ? min : share - ((share - min) / spare) * missing));
}

export function clampTableWidth(percent: number): number {
  return Math.round(Math.min(100, Math.max(MIN_TABLE_WIDTH, percent)));
}

/** Ancho de la tabla al arrastrar su borde derecho: se pega a las medidas habituales. */
export function snapTableWidth(percent: number): number {
  return WIDTH_STOPS.find((stop) => Math.abs(stop - percent) <= 1.5) ?? clampTableWidth(percent);
}

export function clampRowHeight(px: number): number {
  return Math.round(Math.min(MAX_ROW_PX, Math.max(MIN_ROW_PX, px)));
}

/** «3,2 cm», como en Word. */
export function heightLabel(px: number): string {
  return `${((px * 2.54) / 96).toFixed(1).replace('.', ',')} cm`;
}

export function widthLabel(share: number): string {
  return `${Math.round(share * 100)} %`;
}
