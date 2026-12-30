/**
 * Dónde insertar algo que parte el texto en dos: nunca en medio de una palabra. En el teléfono el cursor
 * suele quedar dentro de una, y una tabla o una foto la cortaba («medi» | «ante»).
 */
const LETTER = /[\p{L}\p{N}]/u;
const CLOSING = /[.,;:!?)\]}»”"’%]/u;

/** El lugar de `offset`, llevado al final de la palabra, con la puntuación que la cierra y su espacio. */
export function wordEndOffset(text: string, offset: number): number {
  let end = offset;
  if (end === 0 || end >= text.length || !LETTER.test(text[end - 1])) return end;
  while (end < text.length && LETTER.test(text[end])) end += 1;
  while (end < text.length && CLOSING.test(text[end])) end += 1;
  // Con el espacio antes del corte, el párrafo de debajo no empieza con un hueco
  if (text[end] === ' ') end += 1;
  return end;
}
