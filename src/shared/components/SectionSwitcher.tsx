import React from 'react';
import { BookOpen, FileText, FolderKanban, Users } from 'lucide-react';
import { SegmentedControl, type SegmentedOption } from './form/SegmentedControl';
import { FloatingSectionSwitcher } from './FloatingSectionSwitcher';
import { FolderTabs } from './FolderTabs';
import { AREA_COLOR } from './floatingStyles';
import { NAV_TAB_OF, NAV_TAB_SECTIONS, type SectionId } from '../navigation/sections';

interface SectionSwitcherProps {
  activeSection: SectionId;
  onChange: (section: SectionId) => void;
  counts: Partial<Record<SectionId, number>>;
}

const SECTION_LABEL: Record<SectionId, string> = {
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

/**
 * Selector de las pestañas que agrupan dos secciones (Materias | Profesores, Apuntes | Archivos).
 * - Teléfono: botones flotantes bajo el botón de agregar (FloatingSectionSwitcher).
 * - Tableta y PC: el botón segmentado M3 arriba, como el resto de la app. Con el acabado Suave,
 *   pestañas de carpeta que salen de la cabecera de la sección (FolderTabs, ADR 021).
 * No se muestra en Horario ni en Agenda.
 */
export const SectionSwitcher: React.FC<SectionSwitcherProps> = ({ activeSection, onChange, counts }) => {
  const tab = NAV_TAB_OF[activeSection];
  const sections = NAV_TAB_SECTIONS[tab];

  if (sections.length < 2) return null;

  const labelOf = (section: SectionId) => {
    const count = counts[section];
    return typeof count === 'number' ? `${SECTION_LABEL[section]} (${count})` : SECTION_LABEL[section];
  };
  const iconOf = (section: SectionId, className: string) => {
    const Icon = SECTION_ICON[section];
    return Icon ? <Icon className={className} aria-hidden="true" /> : null;
  };
  const ariaLabel = tab === 'courses' ? 'Ver materias o docentes' : 'Ver apuntes o archivos';

  // El mismo color que su botón flotante del teléfono (Materias índigo, Profesores verde azulado,
  // Apuntes terracota, Archivos azul cobalto)
  const areaColor = (section: SectionId): string =>
    section === 'subjects' || section === 'professors' || section === 'notes' || section === 'documents' ? AREA_COLOR[section] : AREA_COLOR.schedule;

  const options: SegmentedOption<SectionId>[] = sections.map((section) => ({
    value: section,
    label: labelOf(section),
    icon: iconOf(section, 'h-4 w-4 shrink-0'),
    color: areaColor(section),
  }));

  return (
    <>
      <FloatingSectionSwitcher
        value={activeSection}
        onChange={onChange}
        ariaLabel={ariaLabel}
        options={sections.map((section) => ({
          value: section,
          label: SECTION_LABEL[section],
          icon: iconOf(section, 'h-5 w-5 shrink-0'),
          color: areaColor(section),
        }))}
      />
      {/* En PC y tableta, centrado */}
      <div className="hidden md:mb-3 md:flex md:justify-center md:soft:hidden">
          {/* Fondo de superficie sólido (sin md-card, que con el acabado Cristal deja ver el patrón) */}
          <SegmentedControl
            value={activeSection}
            onChange={onChange}
            options={options}
            ariaLabel={ariaLabel}
            className="w-full max-w-md shadow-xs"
          />
      </div>
      {/* Con Suave: pestañas de carpeta pegadas a la cabecera (sin margen debajo) */}
      <div className="folder-tabs-row hidden md:soft:block">
        <FolderTabs value={activeSection} onChange={onChange} options={options} ariaLabel={ariaLabel} />
      </div>
    </>
  );
};
