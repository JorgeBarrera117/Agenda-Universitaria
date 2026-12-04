import React from 'react';
import { HEADER_SCRIM_CLASS } from '../styles/surfaces';

/** Acción principal de un apartado: la única rellena, en el color del apartado (ADR 020). */
export interface SectionPrimaryAction {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  /** Color del apartado (`AREA_COLOR`), el mismo de su botón flotante y su selector. */
  color: string;
  ariaLabel?: string;
}

export interface SectionHeaderProps {
  title: string;
  /** Junto al título: semestre, pendientes de hoy… */
  badge?: React.ReactNode;
  subtitle: string;
  /** Controles de la vista (Semana | Día…): se ven siempre, también en el teléfono. */
  controls?: React.ReactNode;
  /** Acciones secundarias delineadas. Por defecto solo en PC y tableta (en el teléfono van en la cápsula flotante). */
  secondary?: React.ReactNode;
  /** Mostrar las secundarias también en el teléfono: cuando la cápsula ya lleva el selector de sección. */
  secondaryOnPhone?: boolean;
  /** En el teléfono la reemplaza el botón flotante de agregar, del mismo color. */
  primary?: SectionPrimaryAction;
}

/** Botón secundario de cabecera: delineado, la misma altura que la acción principal. */
export const SECTION_SECONDARY_BUTTON =
  'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--color-md-outline)] px-4 text-sm font-bold text-[var(--color-md-primary)] transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--color-md-primary)]/[0.08] active:scale-[0.98] [&_svg]:h-4 [&_svg]:w-4';

/**
 * Cabecera común de los apartados principales (conexión uniforme): título, dato clave al lado,
 * una línea de ayuda y, a la derecha, en este orden: controles de vista, acciones secundarias
 * delineadas y una sola acción principal rellena en el color del apartado.
 *
 * La acción principal se oculta al desplazarse (variante `scrolled:`), cuando aparece su botón
 * flotante del mismo color; así nunca hay dos «agregar» a la vista.
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, badge, subtitle, controls, secondary, secondaryOnPhone, primary }) => (
  // section-header: con Suave, la pestaña de carpeta activa se une a ella (ver FolderTabs e index.css)
  <header className={`section-header flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between ${HEADER_SCRIM_CLASS}`}>
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-black tracking-tight text-[var(--color-md-on-surface)] sm:text-2xl">{title}</h2>
        {badge}
      </div>
      <p className="mt-0.5 text-xs text-[var(--color-md-on-surface-variant)] sm:text-13px">{subtitle}</p>
    </div>

    {(controls || secondary || primary) && (
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {controls}
        {secondary && <div className={`${secondaryOnPhone ? 'flex' : 'hidden sm:flex'} flex-wrap items-center gap-2`}>{secondary}</div>}
        {primary && (
          <button
            type="button"
            onClick={primary.onClick}
            aria-label={primary.ariaLabel}
            style={{ backgroundColor: primary.color }}
            className="hidden h-10 items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-bold text-white shadow-xs transition-[filter,transform,opacity] duration-200 ease-out hover:brightness-110 active:scale-[0.98] sm:inline-flex scrolled:sm:pointer-events-none scrolled:sm:scale-90 scrolled:sm:opacity-0 [&_svg]:h-4 [&_svg]:w-4"
          >
            {primary.icon}
            {primary.label}
          </button>
        )}
      </div>
    )}
  </header>
);
