import React from 'react';
import { Check, Image as ImageIcon, Mic, ChevronDown } from 'lucide-react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import type { ToolbarSections } from '../../hooks/useToolbarSections';
import type { MediaKind } from '../../utils/editorMedia';

interface PhoneSectionPickerProps {
  docked: boolean;
  sections: ToolbarSections;
  menus: ToolbarMenus;
  mediaKind: MediaKind | null;
}

/** Teléfono: el selector de apartado y, con una foto seleccionada, el atajo a «Formato de imagen». */
export const PhoneSectionPicker: React.FC<PhoneSectionPickerProps> = ({ docked, sections, menus, mediaKind }) => {
  const { visibleSections, activeSection, activeSectionLabel, mediaSelected, chooseSection } = sections;
  const { openMenu, toggleMenu, menuRef, menuClass } = menus;
  return (
    <>
      {/* Teléfono: el apartado (Inicio, Insertar, APA, Tabla) en un selector en vez de una fila de pestañas */}
      {!docked && (
        <button
          type="button"
          data-menu-trigger="true"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleMenu('section')}
          aria-haspopup="menu"
          aria-expanded={openMenu === 'section'}
          aria-label={`Apartado: ${activeSectionLabel}. Cambiar de apartado`}
          title="Cambiar de apartado"
          className="flex h-[38px] shrink-0 items-center gap-0.5 rounded-full bg-[var(--color-md-primary)] pl-3 pr-2 text-xs font-bold text-[var(--color-md-on-primary)] transition-transform duration-150 active:scale-95"
        >
          {activeSectionLabel}
          <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${openMenu === 'section' ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      )}
      {/* Teléfono: con una foto seleccionada, un atajo resaltado a «Formato de imagen» (no se abre solo) */}
      {!docked && mediaSelected && activeSection !== 'formato' && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => chooseSection('formato')}
          className="flex h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-primary-container)] px-3 text-xs font-bold text-[var(--color-md-on-primary-container)] ring-1 ring-[var(--color-md-primary)]/40 transition-transform duration-150 active:scale-95"
        >
          {mediaKind === 'voiceNote' ? <Mic className="h-3.5 w-3.5" aria-hidden="true" /> : <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />}
          {mediaKind === 'voiceNote' ? 'Nota de voz' : 'Imagen'}
        </button>
      )}
      {openMenu === 'section' && (
        <div ref={menuRef} role="menu" aria-label="Apartados de herramientas" className={`${menuClass} left-0 w-52 p-1.5`}>
          {visibleSections.map((item) => {
            const selected = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => chooseSection(item.id)}
                className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-sm transition-colors ${
                  selected
                    ? 'bg-[var(--color-md-secondary-container)] font-bold text-[var(--color-md-on-secondary-container)]'
                    : item.id === 'formato'
                      ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                      : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                }`}
              >
                {item.label}
                {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
};
