import React from 'react';
import { LayoutGrid, Search } from 'lucide-react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import type { EditorSearch } from '../../hooks/useEditorSearch';
import { tipProps } from '../../utils/optionHelp';
import type { ToolbarSections } from '../../hooks/useToolbarSections';

interface RibbonTabsProps {
  sections: ToolbarSections;
  search: EditorSearch;
  menus: ToolbarMenus;
  /** Barra de título del documento: a la izquierda, en el centro y a la derecha de las pestañas. */
  leading?: React.ReactNode;
  center?: React.ReactNode;
  trailing?: React.ReactNode;
  /** Opciones favoritas: a la vista desde cualquier pestaña. */
  favorites?: React.ReactNode;
}

/** PC: la fila de pestañas de la cinta, con el título del documento y «Buscar» al final. */
export const RibbonTabs: React.FC<RibbonTabsProps> = ({ sections, search, menus, leading, center, trailing, favorites }) => {
  const { visibleSections, activeSection, chooseSection, handleTabKeyDown } = sections;
  const { searchMode, openSearch, closeSearch } = search;
  return (
    <div className="flex items-center gap-2 pb-1">
      {leading}
      <div role="tablist" aria-label="Apartados de herramientas" className="flex shrink-0 items-center gap-0.5">
        {visibleSections.map((item, index) => {
          const selected = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => chooseSection(item.id)}
              className={`hit-44 h-7 shrink-0 rounded-full px-3 text-xs font-bold transition-colors duration-150 ${
                selected
                  ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                  : item.id === 'formato'
                    ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] ring-1 ring-[var(--color-md-primary)]/40 hover:brightness-95'
                    : item.id === 'tabla'
                    ? 'text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]'
                    : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <div className="min-w-0 flex-1 px-3">{center}</div>
      {favorites}
      {trailing}
      <button
        type="button"
        data-menu-trigger="true"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => menus.toggleMenu('section')}
        aria-haspopup="dialog"
        aria-expanded={menus.openMenu === 'section'}
        {...tipProps('Todas las opciones (Alt+Q)', 'Busca una opción por lo que hace y elige tus favoritas.')}
        aria-label="Todas las opciones"
        className={`hit-44 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-bold transition-colors min-[1100px]:px-3 ${
          menus.openMenu === 'section'
            ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden min-[1100px]:inline">Opciones</span>
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (searchMode ? closeSearch() : openSearch('find'))}
        aria-expanded={searchMode !== null}
        {...tipProps('Buscar y reemplazar (Ctrl+F)', 'Encuentra una palabra del apunte y, si quieres, cámbiala por otra.')}
        aria-label="Buscar y reemplazar"
        className={`hit-44 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-bold transition-colors min-[1100px]:px-3 ${
          searchMode
            ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
        }`}
      >
        <Search className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden min-[1100px]:inline">Buscar</span>
      </button>
    </div>
  );
};
