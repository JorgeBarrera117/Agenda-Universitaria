import React from 'react';
import { Bell, History } from 'lucide-react';
import { SectionBrowserTabs } from '../../../shared/components/SectionTabPieces';
import type { SegmentedOption } from '../../../shared/components/form/SegmentedControl';

export type AlertTab = 'today' | 'history';

const OPTIONS: SegmentedOption<AlertTab>[] = [
  { value: 'today', label: 'Avisos', icon: <Bell aria-hidden="true" /> },
  { value: 'history', label: 'Historial', icon: <History aria-hidden="true" /> },
];

/**
 * «Avisos» (hoy) e «Historial» (los días anteriores), con las mismas pestañas de navegador que
 * Materias | Docentes: la activa se une al papel de la lista que tiene debajo (`--folder-fill`).
 */
export const AlertTabs: React.FC<{
  value: AlertTab;
  onChange: (tab: AlertTab) => void;
  /** Dentro del menú de PC: la pestaña inactiva se aparta de la esquina redondeada. */
  inMenu?: boolean;
}> = ({ value, onChange, inMenu = false }) => (
  <div style={{ '--section-ink': 'var(--color-md-on-surface)' } as React.CSSProperties} className={`min-w-0 ${inMenu && value === 'history' ? 'pl-2.5' : ''}`}>
    <SectionBrowserTabs value={value} onChange={onChange} options={OPTIONS} ariaLabel="Ver los avisos de" />
  </div>
);
