import React from 'react';
import { HEADER_SCRIM_CLASS } from '../styles/surfaces';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import { NOTCH_FILL, NOTCH_RADIUS, SECTION_INK, SECTION_INK_MUTED, sectionMatteFill, useSectionTabs } from './sectionTabs';
import { SectionBrowserTabs } from './SectionTabPieces';
import { SeasonalGreetingChip } from '../seasons/SeasonalGreeting';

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
  /**
   * Muestra el saludo de temporada (en PC, junto al título). Solo en Horario, la pantalla de inicio:
   * repetido en los cinco apartados era ruido (auditoría de diseño, hallazgo 12).
   */
  greeting?: boolean;
  /** Junto al título: semestre, pendientes de hoy… */
  badge?: React.ReactNode;
  subtitle: string;
  /** Controles de la vista (Semana | Día…): se ven siempre, también en el teléfono. */
  controls?: React.ReactNode;
  /**
   * Acciones secundarias delineadas. Sin Suave, por defecto solo en PC y tableta (en el teléfono van en
   * la cápsula flotante); con Suave van siempre en la cabecera, porque no hay cápsula (decisión 50).
   */
  secondary?: React.ReactNode;
  /** Mostrar las secundarias también en el teléfono: cuando la cápsula ya lleva el selector de sección. */
  secondaryOnPhone?: boolean;
  /** En el teléfono la reemplaza el botón flotante de agregar, del mismo color. */
  primary?: SectionPrimaryAction;
  /** Con Suave: un dato junto al título en los apartados de una sola sección (HeaderDataPill: el clima, los minutos). */
  data?: React.ReactNode;
  /** Color del apartado (`AREA_COLOR`): con Suave, la cabecera lo toma en su versión mate. */
  areaColor?: string;
  /** Papel y tinta propios de la cabecera (la paleta del Estudio); van por encima del color mate. */
  fill?: string;
  ink?: string;
  inkMuted?: string;
}

/**
 * Botón secundario de cabecera: delineado, la misma altura que la acción principal. Con Suave, sobre
 * la cabecera de papel (tableta y PC), es una píldora de velo sin borde con el texto en tinta (ADR 021).
 */
export const SECTION_SECONDARY_BUTTON =
  'section-secondary-button hit-44 inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--color-md-outline)] px-4 text-sm font-bold text-[var(--color-md-primary)] transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--color-md-primary)]/[0.08] active:scale-[0.98] [&_svg]:h-4 [&_svg]:w-4 md:soft:border-transparent md:soft:bg-[var(--color-md-on-surface)]/[0.06] md:soft:text-[var(--color-md-on-surface)] md:soft:hover:bg-[var(--color-md-on-surface)]/[0.1] md:soft:[&_svg]:text-[var(--color-md-on-surface-variant)]';

/**
 * Dentro de la cabecera de color profundo, los botones y textos del tema toman la tinta clara: «Compartir»
 * queda delineado en tinta, la acción principal es una píldora de tinta con el texto del color del
 * apartado. Solo en la parte alta y el cuerpo; las piezas del hueco y los menús (en un portal) no cambian.
 */
const DEEP_TOKENS = {
  '--color-md-on-surface': 'var(--section-ink)',
  '--color-md-on-surface-variant': 'var(--section-ink-muted)',
  '--color-md-primary': 'var(--section-ink)',
  '--color-md-on-primary': 'var(--section-fill)',
  '--color-md-outline': 'color-mix(in srgb, var(--section-ink) 45%, transparent)',
  '--color-md-outline-variant': 'color-mix(in srgb, var(--section-ink) 25%, transparent)',
  // Fondo de los controles de vista (Semana | Día): un velo de tinta, para que sus textos claros se lean
  '--color-md-surface-container': 'color-mix(in srgb, var(--section-ink) 14%, transparent)',
  '--color-md-surface-container-high': 'color-mix(in srgb, var(--section-ink) 22%, transparent)',
} as React.CSSProperties;

/** Sombra de la cabecera con piezas: sigue su silueta (hueco y esquina curva incluidos), ver index.css. */
const NOTCHED_SHADOW = '[filter:var(--notched-shadow)]';

const SectionActions: React.FC<
  Pick<SectionHeaderProps, 'controls' | 'secondary' | 'secondaryOnPhone' | 'primary'> & {
    /** Suave: la acción principal en tinta, con su ícono en un círculo del color del apartado. */
    ink?: boolean;
    /** En el teléfono, los botones llegan a los dos bordes de la cabecera, como el título y su dato. */
    spread?: boolean;
  }
> = ({ controls, secondary, secondaryOnPhone, primary, ink = false, spread = false }) =>
  controls || secondary || primary ? (
    // Si solo está la principal, en el teléfono no se ve (la reemplaza el botón flotante): sin hueco vacío
    <div className={`${controls || secondary ? 'flex' : 'hidden sm:flex'} max-w-full shrink-0 flex-wrap items-center gap-2 ${spread ? 'max-sm:justify-between' : ''}`}>
      {controls}
      {secondary && <div className={`${secondaryOnPhone ? 'flex' : 'hidden sm:flex'} flex-wrap items-center gap-2`}>{secondary}</div>}
      {primary && (
        <button
          type="button"
          onClick={primary.onClick}
          aria-label={primary.ariaLabel}
          style={ink ? undefined : { backgroundColor: primary.color }}
          className={`hit-44 hidden h-10 items-center gap-2 whitespace-nowrap rounded-full text-sm font-bold transition-[filter,transform,opacity] duration-200 ease-out hover:brightness-110 active:scale-[0.98] sm:inline-flex scrolled:sm:pointer-events-none scrolled:sm:scale-90 scrolled:sm:opacity-0 [&_svg]:h-4 [&_svg]:w-4 ${
            ink
              ? 'bg-[var(--color-md-primary)] pl-1.5 pr-5 text-[var(--color-md-on-primary)] shadow-[var(--md-elevation-soft)] hover:brightness-125'
              : 'px-5 text-white shadow-xs'
          }`}
        >
          {ink ? (
            // El color del apartado sigue ahí: el del botón flotante que lo reemplaza al desplazarse
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: primary.color }}
            >
              {primary.icon}
            </span>
          ) : (
            primary.icon
          )}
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
 * Con el acabado Suave, la cabecera es una pieza del color del apartado (ADR 021 y 056). Con dos secciones
 * (Materias | Docentes, Apuntes | Archivos), van arriba como pestañas unidas a ella y la activa hace de
 * título; con una sola, el título lleva al lado su dato (el clima, los minutos).
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, greeting = false, badge, subtitle, data, areaColor, fill: ownFill, ink, inkMuted, ...actions }) => {
  const tabs = useSectionTabs();
  const { settings } = useAppSettings();
  const isSoft = settings.cardSurfaceStyle === 'soft';

  const headerStyle = (deep: boolean) =>
    ({
      ...(ownFill ? { '--section-fill': ownFill } : areaColor ? { '--section-fill': sectionMatteFill(areaColor) } : {}),
      // Con color de apartado, la cabecera es profunda y la tinta, clara
      ...(ink ? { '--section-ink': ink } : deep ? { '--section-ink': SECTION_INK } : {}),
      ...(inkMuted ? { '--section-ink-muted': inkMuted } : deep ? { '--section-ink-muted': SECTION_INK_MUTED } : {}),
    }) as React.CSSProperties;

  if (isSoft && tabs) {
    // Apartados con dos secciones: pestañas de navegador unidas a la cabecera, como la versión nativa
    // (TabbedSectionHeader). La pestaña activa es el título: no se repite al lado (ADR 056).
    const deep = Boolean(areaColor && !ownFill);
    const hasActions = Boolean(actions.controls || actions.secondary || actions.primary);
    const firstActive = tabs.options[0]?.value === tabs.value;
    return (
      <header className={`flex flex-col ${NOTCHED_SHADOW}`} style={headerStyle(deep)}>
        <h2 className="sr-only">{title}</h2>
        <div className="flex min-w-0 items-end gap-2">
          <SectionBrowserTabs {...tabs} />
        </div>
        <div
          className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2 sm:flex-nowrap sm:px-5"
          data-deep-header={deep || undefined}
          style={{
            backgroundColor: NOTCH_FILL,
            ...(deep ? DEEP_TOKENS : {}),
            borderTopLeftRadius: firstActive ? 0 : NOTCH_RADIUS,
            borderTopRightRadius: NOTCH_RADIUS,
            borderBottomLeftRadius: NOTCH_RADIUS,
            borderBottomRightRadius: NOTCH_RADIUS,
          }}
        >
          {/* Con base corta, un solo botón cabe a su lado también en el teléfono; si son dos, bajan */}
          <p className="min-w-0 flex-1 basis-36 text-sm text-[var(--section-ink-muted,var(--color-md-on-surface-variant))]">{subtitle}</p>
          {(hasActions || badge) && (
            <div className="flex flex-wrap items-center gap-2 sm:contents">
              <SectionActions {...actions} secondaryOnPhone ink />
              {badge}
            </div>
          )}
        </div>
      </header>
    );
  }

  if (isSoft) {
    // Una sola sección: tarjeta sin hueco, con el dato junto al título (PlainSectionHeader de la nativa). En PC
    // cabe todo en una franja, así lo del apartado se ve antes (ADR 056)
    const deep = Boolean(areaColor && !ownFill);
    return (
      <header
        data-deep-header={deep || undefined}
        className={`flex flex-col gap-2.5 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:gap-4 ${NOTCHED_SHADOW}`}
        style={{ ...headerStyle(deep), ...(deep ? DEEP_TOKENS : {}), backgroundColor: NOTCH_FILL, borderRadius: NOTCH_RADIUS }}
      >
        <div className="min-w-0 lg:flex-1">
          <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1.5">
            <h2 className="text-xl font-black tracking-tight text-[var(--section-ink,var(--color-md-on-surface))] sm:text-2xl">{title}</h2>
            {data && <div className="max-sm:ml-auto">{data}</div>}
            {badge}
          </div>
          <p className="mt-0.5 min-w-0 text-13px text-[var(--section-ink-muted,var(--color-md-on-surface-variant))]">{subtitle}</p>
        </div>
        {greeting && <SeasonalGreetingChip className="hidden max-w-[18rem] xl:flex" />}
        <SectionActions {...actions} secondaryOnPhone ink spread />
      </header>
    );
  }

  return (
    <header className={`flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between ${HEADER_SCRIM_CLASS}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-black tracking-tight text-[var(--section-ink,var(--color-md-on-surface))] sm:text-2xl">{title}</h2>
          {badge}
          {greeting && <SeasonalGreetingChip className="ml-1 hidden max-w-[22rem] lg:flex" />}
        </div>
        <p className="mt-0.5 text-xs text-[var(--color-md-on-surface-variant)] sm:text-13px">{subtitle}</p>
      </div>
      <SectionActions {...actions} ink={isSoft} />
    </header>
  );
};
