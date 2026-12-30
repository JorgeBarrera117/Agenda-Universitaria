import React from 'react';
import type { Editor } from '@tiptap/react';
import { Minus, Plus } from 'lucide-react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import { ToolTile } from './ToolTile';
import { readTableSize, stepColumns, stepRows, stepTableWidth } from '../../utils/tableSizeCommands';
import type { ToolbarAction } from '../../types/editorToolbar';
import { MIN_TABLE_WIDTH, heightLabel, widthLabel } from '../../utils/tableSizing';

/** Lo que cambia cada toque: 3 % del ancho de la tabla, medio centímetro de alto y 5 % del texto. */
const COLUMN_STEP = 0.03;
const ROW_STEP = 19;
const TABLE_STEP = 5;

interface TableSizeMenuProps {
  editor: Editor;
  docked: boolean;
  menus: ToolbarMenus;
  /** Igualar columnas y filas, y quitar las medidas. */
  actions: ToolbarAction[];
  trackUse: (key: string) => void;
  showNotice: (text: string) => void;
}

/** «Tamaño»: ancho de la columna, alto de la fila y ancho de la tabla con − y +, para no depender de arrastrar. */
export const TableSizeMenu: React.FC<TableSizeMenuProps> = ({ editor, docked, menus, actions, trackUse, showNotice }) => {
  const { openMenu, menuRef, menuClass, anchorStyle } = menus;
  if (openMenu !== 'tablesize') return null;
  const size = readTableSize(editor);
  if (!size) return null;
  const { columns, rows, shares, heights, tableWidth } = size;
  const columnShare = columns.reduce((sum, column) => sum + shares[column], 0);
  const rowsHeight = rows.reduce((sum, row) => sum + (heights[row] ?? 0), 0);
  const fields = [
    {
      label: columns.length > 1 ? `Ancho de ${columns.length} columnas` : 'Ancho de la columna',
      shown: widthLabel(columnShare),
      change: (direction: number) => stepColumns(editor, size, direction * COLUMN_STEP),
      // Con todas las columnas elegidas no hay de dónde tomar ancho
      canShrink: columns.length < shares.length && columnShare > size.minShare * columns.length + 0.001,
      canGrow: columns.length < shares.length && columnShare < 1 - size.minShare * (shares.length - columns.length) - 0.001,
    },
    {
      label: rows.length > 1 ? `Alto de ${rows.length} filas` : 'Alto de la fila',
      shown: heightLabel(rowsHeight),
      change: (direction: number) => stepRows(editor, size, direction * ROW_STEP),
      canShrink: true,
      canGrow: true,
    },
    {
      label: 'Ancho de la tabla',
      shown: `${tableWidth} %`,
      change: (direction: number) => stepTableWidth(editor, size, direction * TABLE_STEP),
      canShrink: tableWidth > MIN_TABLE_WIDTH,
      canGrow: tableWidth < 100,
    },
  ];
  const button =
    'flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface)] active:scale-95 disabled:opacity-40';
  return (
    <div ref={menuRef} role="group" aria-label="Tamaño de la celda" className={`${menuClass} ${docked ? 'left-0 w-80' : 'inset-x-0 mx-auto max-w-sm'} space-y-1.5 p-3`} style={anchorStyle}>
      {fields.map(({ label, shown, change, canShrink, canGrow }) => (
        <div key={label} role="group" aria-label={label} className="flex items-center gap-1">
          <span className="min-w-0 flex-1 px-1 text-sm font-medium text-[var(--color-md-on-surface)]">{label}</span>
          <button type="button" aria-label={`Menos: ${label.toLowerCase()}`} disabled={!canShrink} onMouseDown={(event) => event.preventDefault()} onClick={() => change(-1)} className={button}>
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="w-16 text-center text-sm font-bold tabular-nums text-[var(--color-md-on-surface)]" aria-live="polite">
            {shown}
          </span>
          <button type="button" aria-label={`Más: ${label.toLowerCase()}`} disabled={!canGrow} onMouseDown={(event) => event.preventDefault()} onClick={() => change(1)} className={button}>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
      <div className="grid grid-cols-3 gap-1 border-t border-[var(--color-md-outline-variant)] pt-1.5">
        {actions.map((action) => (
          <ToolTile
            key={action.id}
            icon={action.icon}
            name={action.shortLabel ?? action.label}
            label={action.label}
            disabled={action.disabled}
            offReason={action.offReason}
            onExplain={showNotice}
            onClick={() => {
              trackUse(`tabla/${action.id}`);
              action.run();
            }}
          />
        ))}
      </div>
      <p className="px-1 pt-1 text-xs leading-snug text-[var(--color-md-on-surface-variant)]">También puedes arrastrar los bordes, y mover la tabla con su botón de cuatro flechas.</p>
    </div>
  );
};
