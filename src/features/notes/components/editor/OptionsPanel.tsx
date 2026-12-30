import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { ChevronRight, Search, X } from 'lucide-react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import type { ToolbarSections } from '../../hooks/useToolbarSections';
import type { ToolbarSection } from '../../types/editorToolbar';
import { searchOptions, type EditorOption } from '../../utils/editorOptions';
import { TOOLBAR_SECTIONS } from '../../utils/editorToolbarOptions';

interface OptionsPanelProps {
  editor: Editor;
  docked: boolean;
  menus: ToolbarMenus;
  sections: ToolbarSections;
  options: EditorOption[];
  /** Lo que tapa el teclado en el navegador del teléfono: el panel cabe en lo que queda. */
  keyboardInset: number;
}

/**
 * Todas las opciones del editor con su nombre: por apartado (los de la barra) o buscándolas por lo que
 * hacen. En la barra casi todas son un ícono solo; aquí se lee qué es cada una.
 */
export const OptionsPanel: React.FC<OptionsPanelProps> = ({ editor, docked, menus, sections, options, keyboardInset }) => {
  const { menuRef, setOpenMenu } = menus;
  const { activeSection, chooseSection } = sections;
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<ToolbarSection>(activeSection);
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => searchOptions(options, query), [options, query]);
  const searching = query.trim() !== '';
  const tabs = TOOLBAR_SECTIONS.filter((item) => options.some((option) => option.section === item.id));
  const shown = tabs.some((item) => item.id === tab) ? tab : 'inicio';
  const groups = [...new Set(options.filter((option) => option.section === shown).map((option) => option.group))];
  const current = Math.min(cursor, results.length - 1);

  // Al cambiar de apartado se empieza por arriba y su botón queda a la vista
  useLayoutEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
    chipsRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [shown, searching]);
  useLayoutEffect(() => {
    // Con el dedo no (teléfono o tableta): abriría el teclado encima de las opciones
    if (docked && window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
  }, [docked]);

  const choose = (option: EditorOption) => {
    if (option.disabled) return;
    // Desde el buscador el teclado estaba abierto: se devuelve al apunte para que no se cierre
    if (document.activeElement === inputRef.current) editor.commands.focus();
    if (option.section !== 'archivo' && option.section !== activeSection) chooseSection(option.section);
    else setOpenMenu(null);
    // Los menús se colocan bajo su botón, que aparece con el apartado
    if (option.menuTrigger) window.setTimeout(option.run, 0);
    else option.run();
  };

  const showTab = (id: ToolbarSection) => {
    setTab(id);
    if (id !== 'archivo') chooseSection(id, true);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && results[current]) {
      event.preventDefault();
      choose(results[current]);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (results.length === 0) return;
      event.preventDefault();
      const next = (current + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      setCursor(next);
      listRef.current?.querySelectorAll('[role="option"]')[next]?.scrollIntoView({ block: 'nearest' });
    }
  };

  return (
    <div
      ref={menuRef}
      role="dialog"
      aria-label="Todas las opciones"
      // Alto fijo: al cambiar de apartado, los botones no se mueven de sitio bajo el dedo
      style={{ height: docked ? 'min(28rem, calc(100dvh - 12rem))' : `min(25rem, calc(100dvh - ${keyboardInset + 116}px))` }}
      className={`m3-menu-enter absolute z-20 flex flex-col overflow-hidden rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)] ${
        docked ? 'right-4 top-[calc(100%+8px)] w-[27rem] origin-top-right' : 'inset-x-2 bottom-[calc(100%+8px)] mx-auto max-w-xl origin-bottom'
      }`}
    >
      <div className="shrink-0 p-3 pb-2">
        <div className="flex items-center gap-2 rounded-full bg-[var(--color-md-surface)] pl-3.5 pr-1 focus-within:ring-2 focus-within:ring-[var(--color-md-primary)]">
          <Search className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={searching}
            aria-controls="note-options-list"
            aria-activedescendant={searching && results[current] ? `note-option-${current}` : undefined}
            aria-label="Buscar una opción"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="¿Qué quieres hacer?"
            autoComplete="off"
            enterKeyHint="go"
            className="h-11 min-w-0 flex-1 border-none bg-transparent p-0 text-sm text-[var(--color-md-on-surface)] outline-none placeholder:text-[var(--color-md-on-surface-variant)] focus:ring-0"
          />
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => (searching ? setQuery('') : setOpenMenu(null))}
            aria-label={searching ? 'Borrar lo escrito' : 'Cerrar las opciones'}
            title={searching ? 'Borrar lo escrito' : 'Cerrar'}
            className="hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {!searching && (
          <div
            ref={chipsRef}
            role="tablist"
            aria-label="Apartados"
            className="-mx-3 mt-2.5 flex gap-1.5 overflow-x-auto px-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={shown === id}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => showTab(id)}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${
                  shown === id
                    ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                    : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-highest)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {sections.visibleSections.find((item) => item.id === id)?.label ?? label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div ref={listRef} id="note-options-list" role={searching ? 'listbox' : undefined} aria-label={searching ? 'Resultados' : undefined} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
        {searching ? (
          results.length > 0 ? (
            results.map((option, index) => (
              <button
                key={option.key}
                id={`note-option-${index}`}
                type="button"
                role="option"
                aria-selected={index === current}
                disabled={option.disabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                className={`flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-3 text-left transition-colors disabled:opacity-40 ${
                  index === current && docked ? 'bg-[var(--color-md-surface)]' : 'hover:bg-[var(--color-md-surface-container)]'
                }`}
              >
                <option.icon className="h-5 w-5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[var(--color-md-on-surface)]">{option.name}</span>
                  <span className="block truncate text-11px text-[var(--color-md-on-surface-variant)]">
                    {option.sectionLabel}
                    {option.detail && ` · ${option.detail}`}
                  </span>
                </span>
                {option.menuTrigger && <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />}
              </button>
            ))
          ) : (
            <p className="px-4 py-6 text-center text-sm text-[var(--color-md-on-surface-variant)]" role="status">
              No hay ninguna opción con ese nombre. Prueba con otra palabra, como «foto», «tabla» o «título».
            </p>
          )
        ) : (
          groups.map((group) => (
            <section key={group} aria-label={group}>
              {groups.length > 1 && <h3 className="px-2 pb-1 pt-2 text-11px font-bold text-[var(--color-md-on-surface-variant)]">{group}</h3>}
              <div className="grid grid-cols-4 gap-1">
                {options
                  .filter((option) => option.section === shown && option.group === group)
                  .map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      disabled={option.disabled}
                      aria-pressed={option.menuTrigger ? undefined : option.isActive}
                      title={option.detail ? `${option.name} (${option.detail})` : option.name}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose(option)}
                      className={`flex min-h-[66px] flex-col items-center gap-1 rounded-2xl px-0.5 pb-1.5 pt-2.5 text-center transition-colors active:scale-95 disabled:opacity-40 ${
                        option.isActive
                          ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                          : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                      }`}
                    >
                      <option.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className="line-clamp-2 text-11px font-medium leading-tight">{option.name}</span>
                    </button>
                  ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
};
