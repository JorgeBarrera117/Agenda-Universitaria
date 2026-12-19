import React from 'react';
import { Check, Search, MoreVertical } from 'lucide-react';
import type { EditorSearch } from '../../hooks/useEditorSearch';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import type { EditorCommand } from '../../types/editorToolbar';

interface PhoneDocumentRowProps {
  menus: ToolbarMenus;
  search: EditorSearch;
  /** Compartir, exportar e imprimir: van en el menú «⋮». */
  fileCommands: EditorCommand[];
  statusSlot?: React.ReactNode;
  leading?: React.ReactNode;
  center?: React.ReactNode;
  trailing?: React.ReactNode;
}

/** Teléfono: la fila del documento (sin cabecera arriba, todo el alto queda para escribir). */
export const PhoneDocumentRow: React.FC<PhoneDocumentRowProps> = ({ menus, search, fileCommands, statusSlot, leading, center, trailing }) => {
  const { openMenu, setOpenMenu, toggleMenu, menuRef, menuClass } = menus;
  const { searchMode, openSearch } = search;
  return (
    <div className="relative mx-auto flex max-w-3xl items-center gap-0.5 pt-0.5">
      {leading}
      <div className="min-w-0 flex-1">{center}</div>
      {trailing}
      <button
        type="button"
        data-menu-trigger="true"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => toggleMenu('more')}
        aria-haspopup="menu"
        aria-expanded={openMenu === 'more'}
        aria-label="Más opciones: buscar, compartir y exportar"
        title="Más opciones"
        className={`hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors active:scale-95 ${
          openMenu === 'more'
            ? 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]'
            : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]'
        }`}
      >
        <MoreVertical className="h-5 w-5" aria-hidden="true" />
      </button>
      {openMenu === 'more' && (
        <div ref={menuRef} role="menu" aria-label="Más opciones del apunte" className={`${menuClass} right-0 max-h-[70dvh] w-64 overflow-y-auto p-1.5`}>
          {statusSlot && (
            <p className="px-3 pb-1.5 pt-1 text-11px font-medium text-[var(--color-md-on-surface-variant)]">{statusSlot}</p>
          )}
          {(
            [
              { id: 'search', label: 'Buscar y reemplazar', icon: Search, run: () => openSearch('find'), isActive: searchMode !== null },
              ...fileCommands,
            ] as EditorCommand[]
          ).map((command, index) => {
            const CommandIcon = command.icon;
            const isFirstFile = index > 0 && command.id === fileCommands[0]?.id;
            return (
              <React.Fragment key={command.id}>
                {isFirstFile && <div className="my-1 h-px bg-[var(--color-md-outline-variant)]" role="separator" />}
                <button
                  type="button"
                  role={command.isActive === undefined ? 'menuitem' : 'menuitemcheckbox'}
                  aria-checked={command.isActive === undefined ? undefined : command.isActive}
                  disabled={command.disabled}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setOpenMenu(null);
                    command.run();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
                >
                  <CommandIcon className="h-[18px] w-[18px] shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                  <span className="flex-1">{fileCommands.some((item) => item.id === command.id) && command.id !== 'share' && command.id !== 'print' ? `Exportar a ${command.label}` : command.label}</span>
                  {command.isActive && <Check className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />}
                </button>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
};
