import { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { BACK_PRIORITY, useBackButton } from '../../../shared/hooks/useBackButton';
import { getSearchState } from '../extensions/SearchReplace';

/** Buscar y reemplazar en el apunte (Ctrl+F y Ctrl+H con la cinta acoplada de la PC). */
export function useEditorSearch(editor: Editor | null, docked: boolean) {
  const [searchMode, setSearchMode] = useState<'find' | 'replace' | null>(null);
  // Cada apertura (Ctrl+F, Ctrl+H o el botón) suma uno: el efecto toma la selección y enfoca el cuadro
  const [searchOpenCount, setSearchOpenCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // PC: Ctrl+F busca y Ctrl+H reemplaza, como en Word (solo con la cinta acoplada)
  useEffect(() => {
    if (!docked) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'f' && key !== 'h') return;
      event.preventDefault();
      setSearchMode(key === 'f' ? 'find' : 'replace');
      setSearchOpenCount((count) => count + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docked]);

  // PC: al abrir la búsqueda, el texto seleccionado (una línea) se busca directamente, como en Word
  useEffect(() => {
    if (searchOpenCount === 0 || !editor) return;
    const { from, to } = editor.state.selection;
    const selected = from !== to ? editor.state.doc.textBetween(from, to, ' ').trim() : '';
    if (selected && selected.length <= 80 && !selected.includes('\n')) {
      setSearchQuery(selected);
      editor.commands.setSearchQuery(selected);
    }
    const timer = window.setTimeout(() => searchInputRef.current?.select(), 0);
    return () => window.clearTimeout(timer);
    // Solo al pedir abrirla (no en cada cambio del editor)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchOpenCount]);

  const searchInfo = editor ? getSearchState(editor.state) : null;
  const searchTotal = searchInfo?.matches.length ?? 0;
  const searchCurrent = searchInfo && searchInfo.current >= 0 ? searchInfo.current + 1 : 0;
  const openSearch = (mode: 'find' | 'replace') => {
    setSearchMode(mode);
    setSearchOpenCount((count) => count + 1);
  };

  const closeSearch = () => {
    setSearchMode(null);
    editor?.commands.setSearchQuery('');
    editor?.commands.focus();
  };
  // Android: Atrás cierra la búsqueda, no el apunte
  useBackButton(() => {
    closeSearch();
    return true;
  }, BACK_PRIORITY.MODAL, searchMode !== null);

  return {
    searchMode,
    setSearchMode,
    searchQuery,
    setSearchQuery,
    replaceText,
    setReplaceText,
    searchInputRef,
    searchTotal,
    searchCurrent,
    openSearch,
    closeSearch,
  };
}

export type EditorSearch = ReturnType<typeof useEditorSearch>;
