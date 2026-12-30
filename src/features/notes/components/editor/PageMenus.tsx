import React from 'react';
import type { Editor } from '@tiptap/react';
import { Check } from 'lucide-react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import type { NoteMargins, NotePaperSize } from '../../types';
import type { EditorPageLayout, PageLayoutChange } from '../../types/editorToolbar';
import { MARGIN_PRESETS, PAPER_SIZES } from '../../utils/pageSetup';
import { ParagraphSteppers } from './ParagraphSteppers';
import { ParagraphFields } from './ParagraphFields';

interface PageMenusProps {
  editor: Editor;
  docked: boolean;
  menus: ToolbarMenus;
  pageLayout?: EditorPageLayout;
  onPageLayoutChange?: PageLayoutChange;
}

/** Menús de Disposición: márgenes, tamaño de la hoja y, en el teléfono, sangría y espaciado. */
export const PageMenus: React.FC<PageMenusProps> = ({ editor, docked, menus, pageLayout, onPageLayoutChange }) => {
  const { openMenu, setOpenMenu, menuRef, menuClass, anchorStyle } = menus;
  return (
    <>
      {/* Teléfono: Disposición › Sangría y espaciado */}
      {openMenu === 'paragraph' && (
        <div ref={menuRef} role="group" aria-label="Sangría y espaciado del párrafo" className={`${menuClass} ${docked ? 'left-0 w-max' : 'inset-x-0 mx-auto max-w-sm'} p-3`}>
          {docked ? <ParagraphFields editor={editor} /> : <ParagraphSteppers editor={editor} />}
        </div>
      )}
      {/* Disposición: márgenes y tamaño de la hoja */}
      {(openMenu === 'margins' || openMenu === 'pagesize') && pageLayout && onPageLayoutChange && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={openMenu === 'margins' ? 'Márgenes' : 'Tamaño de la hoja'}
          className={`${menuClass} left-0 w-60 p-1.5`}
          style={anchorStyle}
        >
          {openMenu === 'margins' && pageLayout.apa && (
            <p className="px-3 pb-1.5 pt-1 text-11px text-[var(--color-md-on-surface-variant)]">Con las normas APA los márgenes son de 2,54 cm.</p>
          )}
          {(openMenu === 'margins'
            ? (Object.keys(MARGIN_PRESETS) as NoteMargins[]).map((id) => ({ id, label: MARGIN_PRESETS[id].label, detail: `${String(MARGIN_PRESETS[id].cm).replace('.', ',')} cm`, current: pageLayout.margins === id }))
            : (Object.keys(PAPER_SIZES) as NotePaperSize[]).map((id) => ({ id, label: PAPER_SIZES[id].label, detail: PAPER_SIZES[id].detail, current: pageLayout.size === id }))
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={option.current}
              disabled={openMenu === 'margins' && pageLayout.apa}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPageLayoutChange(openMenu === 'margins' ? { margins: option.id as NoteMargins } : { size: option.id as NotePaperSize });
                setOpenMenu(null);
              }}
              className={`hit-44 flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition-colors disabled:opacity-40 ${
                option.current
                  ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                  : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
              }`}
            >
              <span className="flex-1">{option.label}</span>
              <span className="text-xs tabular-nums text-[var(--color-md-on-surface-variant)]">{option.detail}</span>
              {option.current && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </>
  );
};
