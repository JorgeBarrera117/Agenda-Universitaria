import type { Editor } from '@tiptap/react';
import type { Mark } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';

/** Opciones de «Cambiar mayúsculas y minúsculas», como en Word. */
export type CaseMode = 'sentence' | 'lower' | 'upper' | 'title' | 'toggle';

export const CASE_MODES: { id: CaseMode; label: string; sample: string }[] = [
  { id: 'sentence', label: 'Tipo oración.', sample: 'Tipo oración.' },
  { id: 'lower', label: 'minúsculas', sample: 'minúsculas' },
  { id: 'upper', label: 'MAYÚSCULAS', sample: 'MAYÚSCULAS' },
  { id: 'title', label: 'Cada Palabra En Mayúscula', sample: 'Cada Palabra' },
  { id: 'toggle', label: 'tIPO iNVERSO', sample: 'tIPO iNVERSO' },
];

const isLetter = (ch: string) => ch.toLocaleLowerCase('es') !== ch.toLocaleUpperCase('es');

/**
 * Transforma un trozo de texto. `before` es el texto que lo precede (para saber si empieza una
 * palabra o una oración cuando la selección cruza negritas, enlaces u otras marcas).
 */
function transform(text: string, mode: CaseMode, before: string): string {
  if (mode === 'lower') return text.toLocaleLowerCase('es');
  if (mode === 'upper') return text.toLocaleUpperCase('es');
  if (mode === 'toggle') {
    return Array.from(text)
      .map((ch) => (ch === ch.toLocaleUpperCase('es') ? ch.toLocaleLowerCase('es') : ch.toLocaleUpperCase('es')))
      .join('');
  }
  let previous = before;
  let out = '';
  for (const ch of Array.from(text)) {
    if (!isLetter(ch)) {
      out += ch;
      previous += ch;
      continue;
    }
    const last = previous.slice(-1);
    const startsWord = !last || !isLetter(last) && !/[\d'’]/.test(last);
    // Inicio de oración: principio del texto o tras . ! ? ¿ ¡ (y espacios)
    const startsSentence = /(^|[.!?¿¡]\s*|^\s*)$/.test(previous);
    const upper = mode === 'title' ? startsWord : startsSentence;
    out += upper ? ch.toLocaleUpperCase('es') : ch.toLocaleLowerCase('es');
    previous += ch;
  }
  return out;
}

/**
 * Cambia mayúsculas y minúsculas de la selección (o de la palabra donde está el cursor). Reemplaza
 * el texto de verdad, conservando negritas, colores y demás marcas de cada trozo.
 */
export function applyCaseToSelection(editor: Editor, mode: CaseMode): void {
  const { state } = editor;
  let { from, to } = state.selection;
  if (from === to) {
    // Sin selección: la palabra que rodea al cursor
    const $pos = state.doc.resolve(from);
    const text = $pos.parent.textContent;
    let start = $pos.parentOffset;
    let end = $pos.parentOffset;
    while (start > 0 && isLetter(text[start - 1])) start--;
    while (end < text.length && isLetter(text[end])) end++;
    if (start === end) return;
    from = $pos.start() + start;
    to = $pos.start() + end;
  }

  const segments: { start: number; end: number; text: string; before: string; marks: readonly Mark[] }[] = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText || !node.text) return;
    const start = Math.max(from, pos);
    const end = Math.min(to, pos + node.nodeSize);
    if (start >= end) return;
    const $start = state.doc.resolve(start);
    const before = state.doc.textBetween($start.start(), start, '\n', ' ');
    segments.push({ start, end, text: node.text.slice(start - pos, end - pos), before, marks: node.marks });
  });
  if (segments.length === 0) return;

  const tr = state.tr;
  // De atrás hacia adelante: si un reemplazo cambia el largo («ß» → «SS») no mueve los anteriores
  for (const segment of [...segments].reverse()) {
    const next = transform(segment.text, mode, segment.before);
    if (next === segment.text) continue;
    tr.replaceWith(segment.start, segment.end, state.schema.text(next, segment.marks));
  }
  if (!tr.docChanged) return;
  tr.setSelection(TextSelection.create(tr.doc, tr.mapping.map(from, -1), tr.mapping.map(to)));
  editor.view.dispatch(tr);
  editor.view.focus();
}
