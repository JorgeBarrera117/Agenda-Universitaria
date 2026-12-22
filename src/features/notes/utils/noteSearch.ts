import type { Note } from '../types/index.ts';
import { comparableName } from '../../../shared/utils/comparableName.ts';
import { notePlainText } from './notePreview.ts';

/** Un apunte listo para buscar en él: su texto (sin el formato) y sus etiquetas, sin tildes. */
export interface SearchableNote {
  note: Note;
  text: string;
  tags: string[];
}

/** Se busca en el texto que se lee, no en el HTML: «strong» o «style» no deben encontrarlo todo. */
export function toSearchable(note: Note, categoryName: string): SearchableNote {
  const tags = (note.tags ?? []).map(comparableName);
  return { note, tags, text: comparableName(`${note.title} ${categoryName} ${tags.join(' ')} ${notePlainText(note.content)}`) };
}

/** Todas las palabras deben estar; las que empiezan por «#» buscan solo en las etiquetas. */
export function matchesNote(item: SearchableNote, query: string): boolean {
  return comparableName(query)
    .split(' ')
    .filter((word) => word && word !== '#')
    .every((word) => (word.startsWith('#') ? item.tags.some((tag) => tag.startsWith(word.slice(1))) : item.text.includes(word)));
}

/** Etiquetas que se proponen mientras se escribe «#…», de la más usada a la menos. */
export function suggestTags(notes: readonly Note[], query: string, limit = 10): string[] {
  const last = query.split(/\s+/).at(-1) ?? '';
  if (!last.startsWith('#')) return [];
  const typed = comparableName(last.slice(1));
  const uses = new Map<string, number>();
  for (const note of notes) for (const tag of note.tags ?? []) uses.set(tag, (uses.get(tag) ?? 0) + 1);
  if ([...uses.keys()].some((tag) => comparableName(tag) === typed)) return [];
  return [...uses]
    .filter(([tag]) => !/\s/.test(tag) && comparableName(tag).startsWith(typed))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
    .slice(0, limit)
    .map(([tag]) => tag);
}

/** La búsqueda con la etiqueta elegida en lugar de lo que se estaba escribiendo. */
export const completeTag = (query: string, tag: string): string => query.replace(/\S*$/, `#${tag}`);
