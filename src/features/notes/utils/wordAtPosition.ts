import type { Node as PMNode } from '@tiptap/pm/model';

/** Letras de cualquier idioma, con tildes y diéresis, y el apóstrofo dentro de la palabra. */
const WORD_CHAR = /[\p{L}\p{M}'’]/u;
const EDGE_APOSTROPHE = /^['’]+|['’]+$/gu;
/** Ningún corrector sugiere nada útil para algo más largo. */
const MAX_WORD_LENGTH = 64;

export interface WordRange {
  word: string;
  /** Posiciones del documento (ProseMirror) donde empieza y termina la palabra. */
  from: number;
  to: number;
}

/**
 * La palabra del documento que contiene `pos` (o que termina justo en `pos`), para el menú de
 * ortografía del clic derecho. Devuelve null si ahí no hay una palabra (espacio, número, foto).
 */
export function wordAtPosition(doc: PMNode, pos: number): WordRange | null {
  if (pos < 0 || pos > doc.content.size) return null;
  const $pos = doc.resolve(pos);
  const block = $pos.parent;
  if (!block.isTextblock) return null;
  // Cada nodo en línea que no es texto (foto, fórmula, salto) ocupa una posición: se cuenta como un
  // carácter que no es letra, para que los índices del texto coincidan con las posiciones
  const text = block.textBetween(0, block.content.size, undefined, '￼');
  const offset = $pos.parentOffset;
  let start = offset;
  let end = offset;
  while (start > 0 && WORD_CHAR.test(text[start - 1])) start -= 1;
  while (end < text.length && WORD_CHAR.test(text[end])) end += 1;
  const raw = text.slice(start, end);
  const word = raw.replace(EDGE_APOSTROPHE, '');
  if (!word || word.length > MAX_WORD_LENGTH || !/\p{L}/u.test(word)) return null;
  const leading = raw.length - raw.replace(/^['’]+/u, '').length;
  const from = $pos.start() + start + leading;
  return { word, from, to: from + word.length };
}
