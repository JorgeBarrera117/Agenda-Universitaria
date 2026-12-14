import React, { createContext, useContext } from 'react';
import { BookOpen, FileText, FolderKanban, Users } from 'lucide-react';
import type { SegmentedOption } from './form/SegmentedControl';
import { AREA_COLOR } from './floatingStyles';
import { NAV_TAB_OF, NAV_TAB_SECTIONS, type SectionId } from '../navigation/sections';

/** Las dos secciones de un apartado doble (Materias | Docentes, Apuntes | Archivos) y cómo cambiar. */
export interface SectionTabs {
  value: SectionId;
  onChange: (section: SectionId) => void;
  options: SegmentedOption<SectionId>[];
  ariaLabel: string;
  /** Nombre del apartado (el de la barra de arriba): título de la cabecera en PC. */
  title: string;
}

export const SECTION_LABEL: Record<SectionId, string> = {
  schedule: 'Horario',
  agenda: 'Agenda',
  subjects: 'Materias',
  professors: 'Docentes',
  notes: 'Apuntes',
  documents: 'Archivos',
  study: 'Estudio',
};

const SECTION_ICON: Partial<Record<SectionId, React.ComponentType<{ className?: string }>>> = {
  subjects: BookOpen,
  professors: Users,
  notes: FileText,
  documents: FolderKanban,
};

export const sectionIcon = (section: SectionId, className: string): React.ReactNode => {
  const Icon = SECTION_ICON[section];
  return Icon ? <Icon className={className} aria-hidden="true" /> : null;
};

/**
 * El mismo color que su botón flotante del teléfono (Materias índigo, Docentes verde azulado,
 * Apuntes terracota, Archivos azul cobalto).
 */
export const sectionAreaColor = (section: SectionId): string =>
  section === 'subjects' || section === 'professors' || section === 'notes' || section === 'documents'
    ? AREA_COLOR[section]
    : AREA_COLOR.schedule;

/** Las pestañas del apartado de la sección activa, o null si el apartado tiene una sola sección. */
export const buildSectionTabs = (
  activeSection: SectionId,
  counts: Partial<Record<SectionId, number>>
): Omit<SectionTabs, 'onChange'> | null => {
  const tab = NAV_TAB_OF[activeSection];
  const sections = NAV_TAB_SECTIONS[tab];
  if (sections.length < 2) return null;

  return {
    value: activeSection,
    ariaLabel: tab === 'courses' ? 'Ver materias o docentes' : 'Ver apuntes o archivos',
    title: tab === 'courses' ? 'Materias' : 'Biblioteca',
    options: sections.map((section) => {
      const count = counts[section];
      return {
        value: section,
        label: typeof count === 'number' ? `${SECTION_LABEL[section]} (${count})` : SECTION_LABEL[section],
        icon: sectionIcon(section, 'h-4 w-4 shrink-0'),
        color: sectionAreaColor(section),
      };
    }),
  };
};

/**
 * Papel de la cabecera con piezas: el color mate de su apartado (--section-fill, que pone SectionHeader)
 * o, sin él, el papel de siempre (--folder-fill en index.css). La pieza activa es del mismo papel.
 */
export const NOTCH_FILL = 'var(--section-fill, var(--folder-fill))';

/**
 * Papel de la cabecera de un apartado: su color profundo, el mismo de su botón de crear. En oscuro se
 * aclara un poco (--area-lift en index.css) para que se separe del fondo.
 */
export const sectionMatteFill = (areaColor: string): string => `color-mix(in srgb, ${areaColor}, #ffffff var(--area-lift))`;

/** Tinta de las cabeceras de color profundo, y su versión tenue (ayuda, íconos). */
export const SECTION_INK = '#F6F2EA';
export const SECTION_INK_MUTED = 'rgb(246 242 234 / 0.8)';
/** Radio de la esquina curva hacia dentro de la cabecera, donde la parte alta se une al cuerpo. */
export const NOTCH_RADIUS = 24;
/** Margen entre las piezas y la cabecera. Las esquinas de las piezas (radio − margen) siguen su curva. */
export const NOTCH_GAP = 8;

/**
 * Las pestañas del apartado para su cabecera (SectionHeader): con el acabado Suave, en tableta y PC,
 * las dibuja encajadas en un hueco de la propia cabecera (ADR 021). App lo provee alrededor de las vistas.
 */
export const SectionTabsContext = createContext<SectionTabs | null>(null);

export const useSectionTabs = (): SectionTabs | null => useContext(SectionTabsContext);
