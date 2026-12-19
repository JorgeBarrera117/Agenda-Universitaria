import React from 'react';
import { SegmentedControl } from './form/SegmentedControl';
import { FloatingSectionSwitcher } from './FloatingSectionSwitcher';
import { buildSectionTabs, sectionAreaColor, sectionIcon, SECTION_LABEL } from './sectionTabs';
import type { SectionId } from '../navigation/sections';

interface SectionSwitcherProps {
  activeSection: SectionId;
  onChange: (section: SectionId) => void;
  counts: Partial<Record<SectionId, number>>;
  /** El estudiante conectó su campus: la Agenda se divide en Agenda | Campus. */
  hasCampus: boolean;
}

/**
 * Selector de las pestañas que agrupan dos secciones (Agenda | Campus, Materias | Docentes, Apuntes | Archivos).
 * - Teléfono: botones flotantes bajo el botón de agregar (FloatingSectionSwitcher).
 * - Tableta y PC: el botón segmentado M3 arriba, como el resto de la app. Con el acabado Suave no
 *   se muestra: las secciones van como piezas encajadas en la cabecera (SectionHeader, ADR 021).
 * No se muestra en Horario, en Estudio ni en la Agenda sin campus.
 */
export const SectionSwitcher: React.FC<SectionSwitcherProps> = ({ activeSection, onChange, counts, hasCampus }) => {
  const tabs = buildSectionTabs(activeSection, counts, hasCampus);
  if (!tabs) return null;

  return (
    <>
      <FloatingSectionSwitcher
        value={activeSection}
        onChange={onChange}
        ariaLabel={tabs.ariaLabel}
        options={tabs.options.map(({ value }) => ({
          value,
          label: SECTION_LABEL[value],
          icon: sectionIcon(value, 'h-5 w-5 shrink-0'),
          color: sectionAreaColor(value),
        }))}
      />
      {/* En PC y tableta, centrado */}
      <div className="hidden md:mb-3 md:flex md:justify-center md:soft:hidden">
        {/* Fondo de superficie sólido (sin md-card, que con el acabado Cristal deja ver el patrón) */}
        <SegmentedControl
          value={activeSection}
          onChange={onChange}
          options={tabs.options}
          ariaLabel={tabs.ariaLabel}
          className="w-full max-w-md shadow-xs"
        />
      </div>
    </>
  );
};
