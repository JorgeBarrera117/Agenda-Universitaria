import type { BlockType } from '../types/editorToolbar';

/** Tamaños de letra de la barra: cuál se ve de verdad donde está el cursor y a cuáles se puede cambiar. */

export interface FontSizeOption {
  id: string;
  label: string;
  /** Lo que se guarda en el texto; null = el tamaño propio del párrafo o del título. */
  value: string | null;
  px: number;
}

const NORMAL_PX = 16;
/** Como se pintan en index.css (sin la escala de texto de Ajustes, que agranda todo por igual). */
const BLOCK_PX: Record<BlockType, number> = { paragraph: NORMAL_PX, quote: NORMAL_PX, h1: 24, h2: 20, h3: 17, code: 14 };

const FIXED_SIZES: readonly { id: string; label: string; px: number }[] = [
  { id: 'small', label: 'Pequeño', px: 13 },
  { id: 'normal', label: 'Normal', px: NORMAL_PX },
  { id: 'large', label: 'Grande', px: 19 },
  { id: 'xlarge', label: 'Muy grande', px: 24 },
  { id: 'huge', label: 'Enorme', px: 30 },
];

/** El tamaño que tiene un bloque sin cambiarle la letra. Con normas APA, los títulos también son de 12 pt. */
export function blockFontPx(block: BlockType, apa = false): number {
  return apa && block !== 'code' ? NORMAL_PX : BLOCK_PX[block];
}

/** Las opciones del menú. En un título, primero la suya, para poder volver a ella. */
export function fontSizeOptions(blockPx: number): FontSizeOption[] {
  if (blockPx === NORMAL_PX) return FIXED_SIZES.map((size) => ({ ...size, value: size.px === NORMAL_PX ? null : `${size.px}px` }));
  return [
    { id: 'block', label: blockPx < NORMAL_PX ? 'El del código' : 'El del título', value: null, px: blockPx },
    // El mismo número dos veces confunde: con 24 ya está la opción de arriba
    ...FIXED_SIZES.filter((size) => size.px !== blockPx).map((size) => ({ ...size, value: `${size.px}px` })),
  ];
}

/** Píxeles de un tamaño guardado («19px», o «14pt» en un texto pegado de Word). */
export function parseFontPx(value: unknown): number | null {
  const match = typeof value === 'string' ? /^([\d.]+)(px|pt)$/.exec(value.trim()) : null;
  if (!match) return null;
  const px = Number(match[1]) * (match[2] === 'pt' ? 4 / 3 : 1);
  return Number.isFinite(px) && px > 0 ? Math.round(px) : null;
}

/** El tamaño siguiente (+1) o el anterior (−1), contando el propio del bloque; null = ya no hay más. */
export function nextFontSize(px: number, blockPx: number, step: 1 | -1): FontSizeOption | null {
  const options = fontSizeOptions(blockPx).sort((a, b) => a.px - b.px);
  return (step === 1 ? options.find((option) => option.px > px) : options.reverse().find((option) => option.px < px)) ?? null;
}
