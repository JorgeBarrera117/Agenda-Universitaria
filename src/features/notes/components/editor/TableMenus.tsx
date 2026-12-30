import React from 'react';
import type { Editor } from '@tiptap/react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import type { ToolbarAction, ToolbarGroup, ToolbarMenuId } from '../../types/editorToolbar';
import { ToolTile } from './ToolTile';

interface TableMenusProps {
  editor: Editor;
  docked: boolean;
  menus: ToolbarMenus;
  /** Los grupos de «Tabla»: de ahí salen las opciones de cada menú. */
  groups: ToolbarGroup[];
  trackUse: (key: string) => void;
  showNotice: (text: string) => void;
}

interface TableMenu {
  /** El botón de la barra que lo abre. */
  action: string;
  label: string;
  /** Sigue abierto al tocar: se agregan tres filas con tres toques. */
  stays: boolean;
  columns: string;
  hint?: string;
}

const TABLE_MENUS: Partial<Record<ToolbarMenuId, TableMenu>> = {
  tablecells: { action: 'table-cells', label: 'Filas y columnas', stays: true, columns: 'grid-cols-3' },
  tableplace: { action: 'table-place', label: 'Posición de la tabla', stays: true, columns: 'grid-cols-3', hint: 'También puedes arrastrarla con su botón de cuatro flechas.' },
  tablemerge: { action: 'merge', label: 'Combinar celdas', stays: false, columns: 'grid-cols-2' },
};

/** Menús de «Tabla»: lo que antes eran catorce botones seguidos, juntos por lo que hacen. */
export const TableMenus: React.FC<TableMenusProps> = ({ editor, docked, menus, groups, trackUse, showNotice }) => {
  const { openMenu, setOpenMenu, menuRef, menuClass, anchorStyle } = menus;
  const menu = openMenu ? TABLE_MENUS[openMenu] : undefined;
  if (!menu) return null;
  const actions = groups.flatMap((group) => [...group.actions, ...(group.rows ?? []).flat()]).find((action) => action.id === menu.action)?.menuActions ?? [];
  const choose = (action: ToolbarAction) => {
    trackUse(`tabla/${action.id}`);
    action.run();
    // Al quitar la única fila se va la tabla, y con ella su menú
    if (!menu.stays || !editor.isActive('table')) setOpenMenu(null);
  };
  // Con el ratón se pueden elegir varias celdas; con el dedo, no
  const hint = openMenu === 'tablemerge' && window.matchMedia('(pointer: fine)').matches ? 'Para unir más, arrastra el ratón sobre las celdas y toca «Combinar celdas».' : menu.hint;
  return (
    <div ref={menuRef} role="group" aria-label={menu.label} className={`${menuClass} ${docked ? 'left-0 w-80' : 'inset-x-0 mx-auto max-w-sm'}`} style={anchorStyle}>
      <div className={`grid gap-1 ${menu.columns}`}>
        {actions.map((action) => (
          <ToolTile key={action.id} icon={action.icon} name={action.shortLabel ?? action.label} label={action.label} isActive={action.isActive} disabled={action.disabled} offReason={action.offReason} onExplain={showNotice} onClick={() => choose(action)} />
        ))}
      </div>
      {hint && <p className="px-1 pt-2 text-xs leading-snug text-[var(--color-md-on-surface-variant)]">{hint}</p>}
    </div>
  );
};
