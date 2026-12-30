import React from 'react';
import { TableSizePicker } from './TableSizePicker';
import { leaveWord } from '../../utils/editorInsert';
import type { Editor } from '@tiptap/react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import { MEDIA_MENU_ITEMS } from '../../utils/editorToolbarOptions';

interface InsertMenusProps {
  editor: Editor;
  docked: boolean;
  menus: ToolbarMenus;
  isProcessingImage: boolean;
  openCamera: () => void;
  openGallery: () => void;
  openShapes: () => void;
  openDiagram: () => void;
  onRecordVoice?: () => void;
}

/** Menús para insertar: la cuadrícula de «Insertar tabla» y el «+» de fotos y voz (teléfono). */
export const InsertMenus: React.FC<InsertMenusProps> = ({ editor, docked, menus, isProcessingImage, openCamera, openGallery, openShapes, openDiagram, onRecordVoice }) => {
  const { openMenu, setOpenMenu, menuRef, menuClass, anchorStyle } = menus;
  return (
    <>
      {/* Insertar tabla con cuadrícula: se elige filas × columnas como en Word */}
      {openMenu === 'tablegrid' && (
        <div
          ref={menuRef}
          role="group"
          aria-label="Insertar tabla"
          className={`${menuClass} ${docked ? 'left-0' : 'left-1/2 -translate-x-1/2'} w-max p-3`}
          style={anchorStyle}
        >
          <TableSizePicker
            touch={!docked || window.matchMedia('(pointer: coarse)').matches}
            onChoose={(rows, cols) => {
              setOpenMenu(null);
              editor.chain().focus().command(leaveWord).insertTable({ rows, cols, withHeaderRow: true }).run();
            }}
          />
        </div>
      )}
      {/* Teléfono: el botón «+» de fotos y voz */}
      {openMenu === 'media' && (
        <div ref={menuRef} role="menu" aria-label="Añadir foto, forma, diagrama o nota de voz" className={`${menuClass} right-0 w-60 p-1.5`}>
          {MEDIA_MENU_ITEMS.filter((item) => item.id !== 'voice' || onRecordVoice).map(({ id, label, icon: ItemIcon }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              disabled={(id === 'camera' || id === 'gallery') && isProcessingImage}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOpenMenu(null);
                if (id === 'camera') openCamera();
                else if (id === 'gallery') openGallery();
                else if (id === 'shape') openShapes();
                else if (id === 'diagram') openDiagram();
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
