import React from 'react';
import type { Editor } from '@tiptap/react';
import { ChevronDown, ChevronUp, Replace, ReplaceAll, Search, X } from 'lucide-react';
import type { EditorSearch } from '../../hooks/useEditorSearch';
import { ToolbarButton } from './ToolbarButton';

interface SearchPanelProps {
  editor: Editor;
  docked: boolean;
  search: EditorSearch;
}

/** Cuadro de buscar y reemplazar: bajo la cinta en la PC, sobre la barra en el teléfono. */
export const SearchPanel: React.FC<SearchPanelProps> = ({ editor, docked, search }) => {
  const { searchMode, setSearchMode, searchQuery, setSearchQuery, replaceText, setReplaceText, searchInputRef, searchTotal, searchCurrent, closeSearch } = search;
  return (
    <div
      role="search"
      aria-label="Buscar y reemplazar en el apunte"
      className={`m3-menu-enter absolute z-20 rounded-2xl ${docked ? 'right-6 top-[calc(100%+8px)] w-[22rem] origin-top-right' : 'inset-x-2 bottom-[calc(100%+8px)] origin-bottom'} border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]`}
    >
      <div className="flex items-center gap-1.5">
        <label htmlFor="note-search-input" className="sr-only">
          Buscar en el apunte
        </label>
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] px-2.5 focus-within:border-[var(--color-md-primary)]">
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
          <input
            id="note-search-input"
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              editor.commands.setSearchQuery(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                editor.commands.goToMatch(event.shiftKey ? -1 : 1);
              } else if (event.key === 'Escape') {
                event.preventDefault();
                closeSearch();
              }
            }}
            placeholder="Buscar en el apunte"
            autoComplete="off"
            className="h-8 min-w-0 flex-1 border-none bg-transparent p-0 text-sm text-[var(--color-md-on-surface)] outline-none placeholder:text-[var(--color-md-on-surface-variant)] focus:ring-0"
          />
          <span className="shrink-0 text-11px tabular-nums text-[var(--color-md-on-surface-variant)]" aria-live="polite">
            {searchQuery ? (searchTotal === 0 ? 'Sin resultados' : `${searchCurrent} de ${searchTotal}`) : ''}
          </span>
        </div>
        <ToolbarButton label="Anterior (Mayús+Intro)" icon={ChevronUp} onClick={() => editor.commands.goToMatch(-1)} disabled={searchTotal === 0} />
        <ToolbarButton label="Siguiente (Intro)" icon={ChevronDown} onClick={() => editor.commands.goToMatch(1)} disabled={searchTotal === 0} />
        <ToolbarButton label="Cerrar la búsqueda (Esc)" icon={X} onClick={closeSearch} />
      </div>
      {searchMode === 'find' ? (
        <button
          type="button"
          onClick={() => setSearchMode('replace')}
          className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container)]"
        >
          <Replace className="h-3.5 w-3.5" aria-hidden="true" />
          Reemplazar…
        </button>
      ) : (
        <div className="mt-2 flex items-center gap-1.5">
          <label htmlFor="note-replace-input" className="sr-only">
            Reemplazar por
          </label>
          <input
            id="note-replace-input"
            type="text"
            value={replaceText}
            onChange={(event) => setReplaceText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                editor.commands.replaceCurrentMatch(replaceText);
              } else if (event.key === 'Escape') {
                event.preventDefault();
                closeSearch();
              }
            }}
            placeholder="Reemplazar por"
            autoComplete="off"
            className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] px-2.5 text-sm text-[var(--color-md-on-surface)] outline-none placeholder:text-[var(--color-md-on-surface-variant)] focus:border-[var(--color-md-primary)] focus:ring-0"
          />
          <button
            type="button"
            onClick={() => editor.commands.replaceCurrentMatch(replaceText)}
            disabled={searchCurrent === 0}
            className="hit-44 inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
          >
            <Replace className="h-3.5 w-3.5" aria-hidden="true" />
            Reemplazar
          </button>
          <button
            type="button"
            onClick={() => editor.commands.replaceAllMatches(replaceText)}
            disabled={searchTotal === 0}
            title="Reemplazar todas (se deshace con Ctrl+Z)"
            className="hit-44 inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
          >
            <ReplaceAll className="h-3.5 w-3.5" aria-hidden="true" />
            Todas
          </button>
        </div>
      )}
    </div>
  );
};
