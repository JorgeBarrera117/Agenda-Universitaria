import React, { createContext, useContext } from 'react';
import { BookOpen, CalendarCheck, FileText, FolderKanban, GraduationCap, Users } from 'lucide-react';
import type { SegmentedOption } from './form/SegmentedControl';
import { AREA_COLOR } from './floatingStyles';
import { NAV_TAB_OF, visibleSections, type NavTabId, type SectionId } from '../navigation/sections';

/** Las dos secciones de un apartado doble (Agenda | Campus, Materias | Docentes, Apuntes | Archivos) y cómo cambiar. */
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
  campus: 'Campus',
  subjects: 'Materias',
  professors: 'Docentes',
  notes: 'Apuntes',
  documents: 'Archivos',
  study: 'Estudio',
};

const SECTION_ICON: Partial<Record<SectionId, React.ComponentType<{ className?: string }>>> = {
  agenda: CalendarCheck,
  campus: GraduationCap,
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
    : // El Campus es parte de la Agenda: el mismo verde
      section === 'agenda' || section === 'campus'
      ? AREA_COLOR.agenda
      : AREA_COLOR.schedule;

/** Nombre del apartado y de su selector, para los que pueden tener dos secciones. */
const TAB_TEXT: Partial<Record<NavTabId, { title: string; ariaLabel: string }>> = {
  agenda: { title: 'Agenda', ariaLabel: 'Ver la agenda o las novedades del campus' },
  courses: { title: 'Materias', ariaLabel: 'Ver materias o docentes' },
  library: { title: 'Biblioteca', ariaLabel: 'Ver apuntes o archivos' },
};

/** Las pestañas del apartado de la sección activa, o null si el apartado tiene una sola sección. */
export const buildSectionTabs = (
  activeSection: SectionId,
  counts: Partial<Record<SectionId, number>>,
  hasCampus: boolean
): Omit<SectionTabs, 'onChange'> | null => {
  const tab = NAV_TAB_OF[activeSection];
  const sections = visibleSections(tab, hasCampus);
  const text = TAB_TEXT[tab];
  if (sections.length < 2 || !text) return null;

  return {
    value: activeSection,
    ...text,
    options: sections.map((section) => {
      const count = counts[section];
      return {
        value: section,
        // Lo que falta por leer del campus se ve también en el teléfono; «(3)» ahí se oculta (PieceLabel)
        label: typeof count !== 'number' ? SECTION_LABEL[section] : `${SECTION_LABEL[section]} ${section === 'campus' ? `· ${count}` : `(${count})`}`,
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
export const SECTION_INK_MUTED = 'rgb(246 242 234 / 0.92)';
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
