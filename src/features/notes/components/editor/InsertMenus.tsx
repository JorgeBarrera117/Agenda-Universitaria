import React from 'react';
import { leaveWord } from '../../utils/editorInsert';
import type { Editor } from '@tiptap/react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import { MEDIA_MENU_ITEMS } from '../../utils/editorToolbarOptions';

interface InsertMenusProps {
  editor: Editor;
  menus: ToolbarMenus;
  isProcessingImage: boolean;
  openCamera: () => void;
  openGallery: () => void;
  onRecordVoice?: () => void;
}

/** Menús para insertar: la cuadrícula de «Insertar tabla» (PC) y el «+» de fotos y voz (teléfono). */
export const InsertMenus: React.FC<InsertMenusProps> = ({ editor, menus, isProcessingImage, openCamera, openGallery, onRecordVoice }) => {
  const { openMenu, setOpenMenu, menuRef, menuClass, anchorStyle, tableGridHover, setTableGridHover } = menus;
  return (
    <>
      {/* Insertar tabla con cuadrícula (PC): se elige filas × columnas como en Word */}
      {openMenu === 'tablegrid' && (
        <div
          ref={menuRef}
          role="group"
          aria-label="Insertar tabla"
          className={`${menuClass} left-0 w-max p-3`}
          style={anchorStyle}
        >
          <p className="mb-2 text-xs font-bold text-[var(--color-md-on-surface)]" aria-live="polite">
            {tableGridHover.rows > 0 ? `Tabla de ${tableGridHover.rows} × ${tableGridHover.cols}` : 'Elige filas y columnas'}
          </p>
          <div className="grid grid-cols-8 gap-1" onMouseLeave={() => setTableGridHover({ rows: 0, cols: 0 })}>
            {Array.from({ length: 48 }, (_, index) => {
              const rows = Math.floor(index / 8) + 1;
              const cols = (index % 8) + 1;
              const on = rows <= tableGridHover.rows && cols <= tableGridHover.cols;
              return (
                <button
                  key={index}
                  type="button"
                  aria-label={`Tabla de ${rows} filas y ${cols} columnas`}
                  onMouseEnter={() => setTableGridHover({ rows, cols })}
                  onFocus={() => setTableGridHover({ rows, cols })}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    editor.chain().focus().command(leaveWord).insertTable({ rows, cols, withHeaderRow: true }).run();
                    setOpenMenu(null);
                    setTableGridHover({ rows: 0, cols: 0 });
                  }}
                  className={`h-4 w-4 rounded-[3px] border transition-colors ${
                    on
                      ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)]'
                      : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)]'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}
      {/* Teléfono: el botón «+» de fotos y voz */}
      {openMenu === 'media' && (
        <div ref={menuRef} role="menu" aria-label="Añadir foto o nota de voz" className={`${menuClass} right-0 w-60 p-1.5`}>
          {MEDIA_MENU_ITEMS.filter((item) => item.id !== 'voice' || onRecordVoice).map(({ id, label, icon: ItemIcon }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              disabled={id !== 'voice' && isProcessingImage}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOpenMenu(null);
                if (id === 'camera') openCamera();
                else if (id === 'gallery') openGallery();
                else onRecordVoice?.();
              }}
              className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
            >
              <ItemIcon className="h-[18px] w-[18px] shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      )}
    </>
  );
};
