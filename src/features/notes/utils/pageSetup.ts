import type { NoteMargins, NotePageSetup, NotePaperSize } from '../types';

/**
 * Configuración de página de un apunte (pestaña Disposición en la PC): tamaño de hoja, márgenes y
 * número de página. Se guarda en el propio apunte (`Note.pageSetup`), como en Word, y la usan la
 * vista Hoja (paginación), la regla y la impresión.
 */

export const CM_PX = 96 / 2.54;

export const PAPER_SIZES: Record<NotePaperSize, { label: string; detail: string; widthCm: number; heightCm: number; css: string }> = {
  a4: { label: 'A4', detail: '21 × 29,7 cm', widthCm: 21, heightCm: 29.7, css: 'A4' },
  carta: { label: 'Carta', detail: '21,59 × 27,94 cm', widthCm: 21.59, heightCm: 27.94, css: 'letter' },
};

export const MARGIN_PRESETS: Record<NoteMargins, { label: string; cm: number }> = {
  normal: { label: 'Normal', cm: 2 },
  estrecho: { label: 'Estrecho', cm: 1.27 },
  moderado: { label: 'Moderado', cm: 2.54 },
  ancho: { label: 'Ancho', cm: 3.5 },
};

/** APA 7 exige 2,54 cm (1 pulgada) en todos los lados. */
export const APA_MARGIN_CM = 2.54;

export interface ResolvedPage {
  size: NotePaperSize;
  margins: NoteMargins;
  pageNumbers: boolean;
  widthCm: number;
  heightCm: number;
  marginCm: number;
  widthPx: number;
  heightPx: number;
  marginPx: number;
}

/** Valores finales de la hoja (con los de fábrica: A4, márgenes normales, sin número de página). */
export function resolvePageSetup(setup: NotePageSetup | undefined, apa: boolean): ResolvedPage {
  const size = setup?.size && PAPER_SIZES[setup.size] ? setup.size : 'a4';
  const margins = setup?.margins && MARGIN_PRESETS[setup.margins] ? setup.margins : 'normal';
  const paper = PAPER_SIZES[size];
  const marginCm = apa ? APA_MARGIN_CM : MARGIN_PRESETS[margins].cm;
  return {
    size,
    margins,
    pageNumbers: Boolean(setup?.pageNumbers),
    widthCm: paper.widthCm,
    heightCm: paper.heightCm,
    marginCm,
    widthPx: paper.widthCm * CM_PX,
    heightPx: paper.heightCm * CM_PX,
    marginPx: marginCm * CM_PX,
  };
}

/** Iguales si darían la misma hoja (para saber si hay cambios por guardar). */
export function samePageSetup(a: NotePageSetup | undefined, b: NotePageSetup | undefined): boolean {
  return (a?.size ?? 'a4') === (b?.size ?? 'a4') && (a?.margins ?? 'normal') === (b?.margins ?? 'normal') && Boolean(a?.pageNumbers) === Boolean(b?.pageNumbers);
}

/** Sin nada distinto de lo de fábrica no se guarda el campo (los apuntes de siempre quedan igual). */
export function compactPageSetup(setup: NotePageSetup | undefined): NotePageSetup | undefined {
  if (!setup) return undefined;
  const result: NotePageSetup = {};
  if (setup.size && setup.size !== 'a4') result.size = setup.size;
  if (setup.margins && setup.margins !== 'normal') result.margins = setup.margins;
  if (setup.pageNumbers) result.pageNumbers = true;
  return Object.keys(result).length > 0 ? result : undefined;
}
