import React from 'react';
import { HEADER_SCRIM_CLASS } from '../styles/surfaces';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import { NOTCH_FILL, NOTCH_GAP, NOTCH_RADIUS, SECTION_INK, SECTION_INK_MUTED, sectionMatteFill, useSectionTabs } from './sectionTabs';
import { SectionBrowserTabs, SectionTabPieces } from './SectionTabPieces';
import { HEADER_WELL_TOKENS, HeaderToolsContext, useWideHeader } from './headerTools';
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
  /** El mismo dato en la cabecera de PC: encaja en su hueco, a la izquierda del título (NotchPiece). */
  notch?: React.ReactNode;
  /**
   * Lo que sirve para moverse por el apartado: buscar, ordenar y filtrar (ListToolbar). En la cabecera de PC
   * ocupa su segunda fila; en los demás casos va justo debajo de la cabecera (ADR 066).
   */
  tools?: React.ReactNode;
  /** La segunda fila de la cabecera de PC se queda a la vista al desplazarse (listas largas que se buscan). */
  pinTools?: boolean;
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

type HeaderColors = Pick<SectionHeaderProps, 'areaColor' | 'fill' | 'ink' | 'inkMuted'>;

/** Con color de apartado, la cabecera es profunda y la tinta, clara. */
const isDeepHeader = ({ areaColor, fill }: HeaderColors): boolean => Boolean(areaColor && !fill);

const headerStyle = ({ areaColor, fill, ink, inkMuted }: HeaderColors): React.CSSProperties => {
  const deep = isDeepHeader({ areaColor, fill });
  return {
    ...(fill ? { '--section-fill': fill } : areaColor ? { '--section-fill': sectionMatteFill(areaColor) } : {}),
    ...(ink ? { '--section-ink': ink } : deep ? { '--section-ink': SECTION_INK } : {}),
    ...(inkMuted ? { '--section-ink-muted': inkMuted } : deep ? { '--section-ink-muted': SECTION_INK_MUTED } : {}),
  } as React.CSSProperties;
};

/** Cabecera de PC con dos niveles (ADR 066). */
const WideHeader: React.FC<SectionHeaderProps> = ({ title, greeting = false, badge, subtitle, notch, tools, pinTools = false, areaColor, fill: ownFill, ink, inkMuted, ...actions }) => {
  const tabs = useSectionTabs();
  const colors: HeaderColors = { areaColor, fill: ownFill, ink, inkMuted };
  const deep = isDeepHeader(colors);
  const tokens = deep ? DEEP_TOKENS : undefined;
  const fill = { backgroundColor: NOTCH_FILL };
  const piece = tabs ? <SectionTabPieces {...tabs} /> : notch;
  const { controls, ...topActions } = actions;
  const hasTools = Boolean(tools || controls);
  const pinned = pinTools && hasTools;
  return (
    <header
      data-pinned-tools={pinned || undefined}
      className={`grid ${piece ? 'grid-cols-[auto_minmax(0,1fr)]' : 'grid-cols-1'} ${NOTCHED_SHADOW} ${
        // Lo que mide la barra de la app menos el nivel de arriba (52 px): solo queda fijo el de abajo
        pinned ? 'sticky top-6 z-30 xl:top-7' : ''
      }`}
      style={headerStyle(colors)}
    >
      {piece && (
        // El hueco: lo que encaja, a un margen de la parte alta y del cuerpo
        <div className="flex min-w-max items-end" style={{ paddingRight: NOTCH_GAP, paddingBottom: NOTCH_GAP }}>
          {piece}
        </div>
      )}
      {/* Nivel de arriba: qué es, cuánto hay y las acciones */}
      <div
        className="relative flex h-13 min-w-0 items-center gap-3 px-5 pt-2.5"
        data-deep-header={deep || undefined}
        style={{ ...fill, ...tokens, borderTopLeftRadius: NOTCH_RADIUS, borderTopRightRadius: NOTCH_RADIUS }}
      >
        {piece && (
          // Esquina curva hacia dentro: une la parte alta con el cuerpo, junto al hueco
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
        )}
        <h2 className="shrink-0 text-2xl font-black tracking-tight text-[var(--section-ink,var(--color-md-on-surface))]">{tabs?.title ?? title}</h2>
        {badge && <div className="flex shrink-0 items-center">{badge}</div>}
        {/* Con la fila de abajo ocupada, el resumen va junto al título si cabe entero */}
        <p className="min-w-0 flex-1 truncate text-13px text-[var(--section-ink-muted,var(--color-md-on-surface-variant))] max-xl:invisible">{hasTools && subtitle}</p>
        {greeting && <SeasonalGreetingChip className="hidden max-w-[18rem] shrink-0 xl:flex" />}
        <SectionActions {...topActions} secondaryOnPhone ink />
      </div>
      {/* Nivel de abajo, a todo el ancho: las vistas y las herramientas; sin ellas, el resumen */}
      <div
        // Se monta 1 px sobre el de arriba: con el zoom de la pantalla se veía una línea entre los dos
        // Mide siempre lo mismo (66 px): al pasar de un apartado a otro, la lista no salta
        className="col-span-full -mt-px flex h-[66px] items-center gap-2 px-3.5 pb-2.5 pt-1 [--toolbar-h:44px]"
        style={{
          ...HEADER_WELL_TOKENS,
          ...fill,
          borderTopLeftRadius: piece ? NOTCH_RADIUS : 0,
          borderBottomLeftRadius: NOTCH_RADIUS,
          borderBottomRightRadius: NOTCH_RADIUS,
        }}
      >
        {controls && (
          <div className="shrink-0" style={{ ...tokens, ...HEADER_WELL_TOKENS }}>
            {controls}
          </div>
        )}
        {tools && <HeaderToolsContext.Provider value>{tools}</HeaderToolsContext.Provider>}
        {!hasTools && <p className="px-1.5 text-sm text-[var(--section-ink-muted,var(--color-md-on-surface-variant))]">{subtitle}</p>}
      </div>
    </header>
  );
};

/** Cabecera del teléfono y la tableta, y la de los demás acabados. */
const CompactHeader: React.FC<SectionHeaderProps> = ({ title, greeting = false, badge, subtitle, data, areaColor, fill: ownFill, ink, inkMuted, ...actions }) => {
  const tabs = useSectionTabs();
  const { settings } = useAppSettings();
  const isSoft = settings.cardSurfaceStyle === 'soft';
  const colors: HeaderColors = { areaColor, fill: ownFill, ink, inkMuted };
  const deep = isDeepHeader(colors);

  if (isSoft && tabs) {
    // Apartados con dos secciones: pestañas de navegador unidas a la cabecera, como la versión nativa
    // (TabbedSectionHeader). La pestaña activa es el título: no se repite al lado (ADR 056).
    const hasActions = Boolean(actions.controls || actions.secondary || actions.primary);
    const firstActive = tabs.options[0]?.value === tabs.value;
    return (
      <header className={`flex flex-col ${NOTCHED_SHADOW}`} style={headerStyle(colors)}>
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
    // Una sola sección: tarjeta sin hueco, con el dato junto al título (PlainSectionHeader de la nativa)
    return (
      <header
        data-deep-header={deep || undefined}
        className={`flex flex-col gap-2.5 px-4 py-3 sm:px-5 ${NOTCHED_SHADOW}`}
        style={{ ...headerStyle(colors), ...(deep ? DEEP_TOKENS : {}), backgroundColor: NOTCH_FILL, borderRadius: NOTCH_RADIUS }}
      >
        <div className="min-w-0">
          <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1.5">
            <h2 className="text-xl font-black tracking-tight text-[var(--section-ink,var(--color-md-on-surface))] sm:text-2xl">{title}</h2>
            {data && <div className="max-sm:ml-auto">{data}</div>}
            {badge}
          </div>
          <p className="mt-0.5 min-w-0 text-13px text-[var(--section-ink-muted,var(--color-md-on-surface-variant))]">{subtitle}</p>
        </div>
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
      <SectionActions {...actions} />
    </header>
  );
};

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
 *
 * En la PC tiene dos niveles (ADR 066): arriba, junto al hueco de las secciones, el título, el resumen y las
 * acciones; abajo, a todo el ancho, las vistas y las herramientas de la lista. Con `pinTools`, al desplazarse
 * el nivel de arriba se esconde tras la barra de la app y el de abajo queda a la vista.
 */
export const SectionHeader: React.FC<SectionHeaderProps> = (props) =>
  useWideHeader() ? (
    <WideHeader {...props} />
  ) : (
    <>
      <CompactHeader {...props} />
      {props.tools}
    </>
  );
