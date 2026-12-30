import React from 'react';
import { Image as ImageIcon, Mic, ChevronUp, Workflow } from 'lucide-react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import type { ToolbarSections } from '../../hooks/useToolbarSections';
import { MEDIA_LABEL, type MediaKind } from '../../utils/editorMedia';

interface PhoneSectionPickerProps {
  docked: boolean;
  sections: ToolbarSections;
  menus: ToolbarMenus;
  mediaKind: MediaKind | null;
  isDiagram: boolean;
}

/** Teléfono: el botón del apartado, que abre todas las opciones, y, con una foto seleccionada, el atajo a «Formato de imagen». */
export const PhoneSectionPicker: React.FC<PhoneSectionPickerProps> = ({ docked, sections, menus, mediaKind, isDiagram }) => {
  const { activeSection, activeSectionLabel, mediaSelected, chooseSection } = sections;
  const { openMenu, toggleMenu } = menus;
  const MediaIcon = isDiagram ? Workflow : mediaKind === 'voiceNote' ? Mic : ImageIcon;
  return (
    <>
      {/* Teléfono: el apartado (Inicio, Insertar, APA, Tabla) en un botón que abre todas las opciones (OptionsPanel) */}
      {!docked && (
        <button
          type="button"
          data-menu-trigger="true"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleMenu('section')}
          aria-haspopup="dialog"
          aria-expanded={openMenu === 'section'}
          aria-label={`${activeSectionLabel}: ver todas las opciones`}
          title="Todas las opciones"
          className="flex h-[38px] shrink-0 items-center gap-0.5 rounded-full bg-[var(--color-md-primary)] pl-3 pr-2 text-xs font-bold text-[var(--color-md-on-primary)] transition-transform duration-150 active:scale-95"
        >
          {activeSectionLabel}
          <ChevronUp className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${openMenu === 'section' ? 'rotate-180' : ''}`} aria-hidden="true" />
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
          <MediaIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {isDiagram ? 'Diagrama' : MEDIA_LABEL[mediaKind ?? 'image']}
        </button>
      )}
    </>
  );
};
