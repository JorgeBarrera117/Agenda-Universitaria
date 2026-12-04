import React from 'react';
import { HEADER_SCRIM_CLASS } from '../styles/surfaces';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import { NOTCH_FILL, NOTCH_GAP, NOTCH_RADIUS, useSectionTabs } from './sectionTabs';
import { SectionTabPieces } from './SectionTabPieces';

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

/** Sombra de la cabecera con piezas: sigue su silueta (hueco y esquina curva incluidos), ver index.css. */
const NOTCHED_SHADOW = '[filter:var(--notched-shadow)]';

const SectionActions: React.FC<Pick<SectionHeaderProps, 'controls' | 'secondary' | 'secondaryOnPhone' | 'primary'>> = ({
  controls,
  secondary,
  secondaryOnPhone,
  primary,
}) =>
  controls || secondary || primary ? (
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
  ) : null;

/**
 * Cabecera común de los apartados principales (conexión uniforme): título, dato clave al lado,
 * una línea de ayuda y, a la derecha, en este orden: controles de vista, acciones secundarias
 * delineadas y una sola acción principal rellena en el color del apartado.
 *
 * La acción principal se oculta al desplazarse (variante `scrolled:`), cuando aparece su botón
 * flotante del mismo color; así nunca hay dos «agregar» a la vista.
 *
 * En los apartados con dos secciones (Materias | Docentes, Apuntes | Archivos), con el acabado Suave
 * en tableta y PC, la cabecera y el selector son una sola pieza (ADR 021): arriba a la derecha sube
 * con el título; arriba a la izquierda deja un hueco donde encajan las dos secciones como piezas
 * sueltas, separadas por un margen; abajo sigue a todo el ancho con la ayuda y las acciones. Donde
 * la parte alta se une al cuerpo, una esquina curva hacia dentro.
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, badge, subtitle, ...actions }) => {
  const tabs = useSectionTabs();
  const { settings } = useAppSettings();
  const isWide = useMediaQuery('(min-width: 768px)');

  if (tabs && isWide && settings.cardSurfaceStyle === 'soft') {
    const fill = { backgroundColor: NOTCH_FILL };
    return (
      <header className={`grid grid-cols-[auto_minmax(0,1fr)] ${NOTCHED_SHADOW}`}>
        {/* El hueco: las dos secciones, a un margen de la parte alta y del cuerpo */}
        <div className="flex items-end" style={{ paddingRight: NOTCH_GAP, paddingBottom: NOTCH_GAP }}>
          <SectionTabPieces {...tabs} />
        </div>
        {/* Parte alta: el título */}
        <div className="relative flex min-w-0 flex-wrap items-center gap-2 px-5 pb-1.5 pt-3.5" style={{ ...fill, borderTopLeftRadius: NOTCH_RADIUS, borderTopRightRadius: NOTCH_RADIUS }}>
          {/* Esquina curva hacia dentro: une la parte alta con el cuerpo, junto al hueco */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0"
            style={{
              left: -NOTCH_RADIUS,
              width: NOTCH_RADIUS,
              height: NOTCH_RADIUS,
              background: `radial-gradient(circle at 0 0, transparent ${NOTCH_RADIUS - 0.5}px, ${NOTCH_FILL} ${NOTCH_RADIUS}px)`,
            }}
          />
          <h2 className="text-2xl font-black tracking-tight text-[var(--color-md-on-surface)]">{title}</h2>
          {badge}
        </div>
        {/* Cuerpo a todo el ancho: la ayuda y las acciones */}
        <div
          className="col-span-2 flex items-center justify-between gap-3 px-5 pb-4 pt-2"
          style={{ ...fill, borderTopLeftRadius: NOTCH_RADIUS, borderBottomLeftRadius: NOTCH_RADIUS, borderBottomRightRadius: NOTCH_RADIUS }}
        >
          <p className="min-w-0 text-13px text-[var(--color-md-on-surface-variant)]">{subtitle}</p>
          <SectionActions {...actions} />
        </div>
      </header>
    );
  }

  return (
    <header className={`flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between ${HEADER_SCRIM_CLASS}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-black tracking-tight text-[var(--color-md-on-surface)] sm:text-2xl">{title}</h2>
          {badge}
        </div>
        <p className="mt-0.5 text-xs text-[var(--color-md-on-surface-variant)] sm:text-13px">{subtitle}</p>
      </div>
      <SectionActions {...actions} />
    </header>
  );
};
