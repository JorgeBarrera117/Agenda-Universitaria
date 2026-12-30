import React from 'react';
import { ChevronDown } from 'lucide-react';
import type { ToolbarMenus } from '../../hooks/useToolbarMenus';
import { optionHelp, tipProps } from '../../utils/optionHelp';
import type { TextFormat } from '../../utils/textFormat';

interface RibbonComboProps {
  id: 'font' | 'size';
  format: TextFormat;
  menus: ToolbarMenus;
  /** La barra: el menú se abre bajo el cuadro, medido desde su borde izquierdo. */
  toolbarRef: React.RefObject<HTMLDivElement | null>;
  run: () => void;
}

/** PC: la fuente y el tamaño se ven como cuadros desplegables con el valor actual. */
export const RibbonCombo: React.FC<RibbonComboProps> = ({ id, format, menus, toolbarRef, run }) => {
  const { activeFont, activeSize } = format;
  const open = menus.openMenu === id;
  return (
    <button
      type="button"
      data-menu-trigger="true"
      onMouseDown={(e) => e.preventDefault()}
      onClick={(event) => {
        const toolbar = toolbarRef.current?.getBoundingClientRect();
        menus.setComboAnchor(toolbar ? event.currentTarget.getBoundingClientRect().left - toolbar.left : null);
        run();
      }}
      aria-label={id === 'font' ? `Fuente: ${activeFont.label}` : `Tamaño de letra: ${activeSize.label}`}
      aria-haspopup="menu"
      aria-expanded={open}
      {...tipProps(id === 'font' ? 'Fuente' : 'Tamaño de letra', id === 'size' && activeSize.mixed ? 'En lo elegido hay varios tamaños.' : optionHelp('inicio', id))}
      className={`hit-44 flex h-7 min-[1200px]:h-8 shrink-0 items-center justify-between gap-1 rounded-md border px-2 text-xs transition-colors duration-150 ${
        id === 'font' ? 'w-24 min-[1100px]:w-36' : 'w-14'
      } ${
        open
          ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
          : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
      }`}
    >
      <span className="truncate" style={id === 'font' ? { fontFamily: activeFont.value ?? undefined } : undefined}>
        {id === 'font' ? activeFont.label : activeSize.mixed ? '–' : activeSize.px}
      </span>
      <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
  );
};
