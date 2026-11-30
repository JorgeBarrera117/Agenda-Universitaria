import { Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

/**
 * Buscar y reemplazar dentro del apunte (Ctrl+F / Ctrl+H en la PC).
 *
 * Las coincidencias no se guardan en el documento: son decoraciones que resaltan el texto. Se
 * busca por bloque de texto (párrafo, título, celda…), así una palabra con dos formatos (p. ej.
 * media en negrita) se encuentra igual; los nodos que no son texto (fórmulas, saltos de línea)
 * cortan la búsqueda para no unir palabras que no están juntas.
 */

export interface SearchMatch {
  from: number;
  to: number;
}

interface SearchState {
  query: string;
  matches: SearchMatch[];
  /** Índice de la coincidencia actual (-1 si no hay). */
  current: number;
  decorations: DecorationSet;
}

type SearchMeta = { query: string } | { current: number };

export const searchReplaceKey = new PluginKey<SearchState>('noteSearchReplace');

/** Marca que separa el texto de nodos en línea que no son texto (no coincide con nada que se escriba). */
const NON_TEXT = '￼';

function findMatches(doc: ProseMirrorNode, query: string): SearchMatch[] {
  if (!query) return [];
  const needle = query.toLocaleLowerCase('es');
  const matches: SearchMatch[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // Cada carácter del texto equivale a una posición del documento (nodos en línea = 1)
    let text = '';
    node.forEach((child) => {
      text += child.isText ? (child.text ?? '') : NON_TEXT.repeat(child.nodeSize);
    });
    const haystack = text.toLocaleLowerCase('es');
    let index = haystack.indexOf(needle);
    while (index !== -1) {
      matches.push({ from: pos + 1 + index, to: pos + 1 + index + needle.length });
      index = haystack.indexOf(needle, index + Math.max(needle.length, 1));
    }
    return false;
  });
  return matches;
}

function buildDecorations(doc: ProseMirrorNode, matches: SearchMatch[], current: number): DecorationSet {
  if (matches.length === 0) return DecorationSet.empty;
  return DecorationSet.create(
    doc,
    matches.map((match, index) =>
      Decoration.inline(match.from, match.to, { class: index === current ? 'note-search-match note-search-current' : 'note-search-match' })
    )
  );
}

/** Coincidencia más cercana a la posición (para no saltar al principio al escribir). */
function nearestIndex(matches: SearchMatch[], pos: number): number {
  if (matches.length === 0) return -1;
  const after = matches.findIndex((match) => match.from >= pos);
  return after === -1 ? 0 : after;
}

export function getSearchState(state: EditorState): SearchState | undefined {
  return searchReplaceKey.getState(state);
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    searchReplace: {
      /** Busca el texto y resalta las coincidencias (vacío = quitar el resaltado). */
      setSearchQuery: (query: string) => ReturnType;
      /** Va a la coincidencia siguiente (1) o anterior (-1) y la selecciona. */
      goToMatch: (direction: 1 | -1) => ReturnType;
      /** Reemplaza la coincidencia actual y pasa a la siguiente. */
      replaceCurrentMatch: (replacement: string) => ReturnType;
      /** Reemplaza todas las coincidencias en un solo paso (se deshace con un Ctrl+Z). */
      replaceAllMatches: (replacement: string) => ReturnType;
    };
  }
}

/** Selecciona la coincidencia y la lleva a la vista (sin quitar el foco del cuadro de búsqueda). */
function selectMatch(tr: Transaction, match: SearchMatch): Transaction {
  return tr.setSelection(TextSelection.create(tr.doc, match.from, match.to)).scrollIntoView();
}

export const SearchReplace = Extension.create({
  name: 'searchReplace',

  addCommands() {
    return {
      setSearchQuery:
        (query) =>
        ({ tr, dispatch }) => {
          if (dispatch) dispatch(tr.setMeta(searchReplaceKey, { query } satisfies SearchMeta));
          return true;
        },
      goToMatch:
        (direction) =>
        ({ state, tr, dispatch }) => {
          const search = getSearchState(state);
          if (!search || search.matches.length === 0) return false;
          const total = search.matches.length;
          const next = search.current === -1 ? 0 : (search.current + direction + total) % total;
          if (dispatch) dispatch(selectMatch(tr.setMeta(searchReplaceKey, { current: next } satisfies SearchMeta), search.matches[next]));
          return true;
        },
      replaceCurrentMatch:
        (replacement) =>
        ({ state, tr, dispatch }) => {
          const search = getSearchState(state);
          if (!search || search.current === -1) return false;
          const match = search.matches[search.current];
          if (dispatch) {
            tr.insertText(replacement, match.from, match.to);
            // Tras reemplazar, la siguiente coincidencia queda en el mismo índice
            const remaining = findMatches(tr.doc, search.query);
            const next = remaining.length === 0 ? -1 : Math.min(search.current, remaining.length - 1);
            tr.setMeta(searchReplaceKey, { current: next } satisfies SearchMeta);
            if (next !== -1) selectMatch(tr, remaining[next]);
            dispatch(tr);
          }
          return true;
        },
      replaceAllMatches:
        (replacement) =>
        ({ state, tr, dispatch }) => {
          const search = getSearchState(state);
          if (!search || search.matches.length === 0) return false;
          if (dispatch) {
            // De atrás hacia adelante: así las posiciones de las demás no se mueven
            [...search.matches].reverse().forEach((match) => tr.insertText(replacement, match.from, match.to));
            dispatch(tr);
          }
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<SearchState>({
        key: searchReplaceKey,
        state: {
          init: () => ({ query: '', matches: [], current: -1, decorations: DecorationSet.empty }),
          apply(tr, previous, _oldState, newState) {
            const meta = tr.getMeta(searchReplaceKey) as SearchMeta | undefined;
            if (meta && 'query' in meta) {
              const matches = findMatches(newState.doc, meta.query);
              const current = nearestIndex(matches, newState.selection.from);
              return { query: meta.query, matches, current, decorations: buildDecorations(newState.doc, matches, current) };
            }
            if (!previous.query) return previous;
            if (tr.docChanged || meta) {
              const matches = tr.docChanged ? findMatches(newState.doc, previous.query) : previous.matches;
              const wanted = meta && 'current' in meta ? meta.current : previous.current;
              const current = matches.length === 0 ? -1 : Math.min(Math.max(wanted, 0), matches.length - 1);
              return { ...previous, matches, current, decorations: buildDecorations(newState.doc, matches, current) };
            }
            return previous;
          },
        },
        props: {
          decorations: (state) => searchReplaceKey.getState(state)?.decorations ?? DecorationSet.empty,
        },
      }),
    ];
  },
});
