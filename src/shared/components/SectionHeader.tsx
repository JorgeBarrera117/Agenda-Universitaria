import React from 'react';
import { HEADER_SCRIM_CLASS } from '../styles/surfaces';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import { NOTCH_FILL, NOTCH_GAP, NOTCH_RADIUS, SECTION_INK, SECTION_INK_MUTED, sectionMatteFill, useSectionTabs } from './sectionTabs';
import { SectionBrowserTabs, SectionTabPieces } from './SectionTabPieces';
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
  /**
   * Con Suave: lo que encaja en el hueco de la cabecera cuando el apartado no tiene dos secciones ni
   * controles de vista (una NotchPiece con un dato del día). Si no, no se muestra.
   */
  notch?: React.ReactNode;
  /**
   * Con Suave: las vistas del apartado como piezas del hueco (Semana | Día del Horario, con
   * `SectionTabPieces`), iguales a las de las secciones. Reemplazan a `controls` en el hueco.
   */
  notchTabs?: React.ReactNode;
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
 * Dato de la cabecera con Suave (el semestre del Horario): en el teléfono, gemelo de «Compartir» (mismo
 * alto, forma, letra e ícono) pero sin borde, porque no se toca; desde tableta, junto al título, más chico.
 */
export const SECTION_INFO_CHIP =
  'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent bg-[var(--color-md-on-surface)]/[0.07] px-4 text-sm font-bold text-[var(--section-ink,var(--color-md-on-surface))] [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 [&_svg]:text-[var(--section-ink-muted,var(--color-md-on-surface-variant))] sm:h-7 sm:px-3 sm:text-xs';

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
} as React.CSSProperties;

/** Sombra de la cabecera con piezas: sigue su silueta (hueco y esquina curva incluidos), ver index.css. */
const NOTCHED_SHADOW = '[filter:var(--notched-shadow)]';

const SectionActions: React.FC<
  Pick<SectionHeaderProps, 'controls' | 'secondary' | 'secondaryOnPhone' | 'primary'> & {
    /** Suave: la acción principal en tinta, con su ícono en un círculo del color del apartado. */
    ink?: boolean;
  }
> = ({ controls, secondary, secondaryOnPhone, primary, ink = false }) =>
  controls || secondary || primary ? (
    // Si solo está la principal, en el teléfono no se ve (la reemplaza el botón flotante): sin hueco vacío
    <div className={`${controls || secondary ? 'flex' : 'hidden sm:flex'} shrink-0 flex-wrap items-center gap-2`}>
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
 * Con el acabado Suave, en el teléfono, la tableta y la PC, la cabecera es una pieza de papel (ADR 021;
 * en el teléfono desde la decisión 50, que quita la cápsula flotante y deja solo el botón de agregar). En los apartados
 * con dos secciones (Materias | Docentes, Apuntes | Archivos) la cabecera y el selector son una sola pieza: arriba a la derecha sube
 * con el título; arriba a la izquierda deja un hueco donde encajan las dos secciones como piezas
 * sueltas, separadas por un margen; abajo sigue a todo el ancho con la ayuda y las acciones. Donde
 * la parte alta se une al cuerpo, una esquina curva hacia dentro.
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, greeting = false, badge, subtitle, notch: notchPiece, notchTabs, areaColor, fill: ownFill, ink, inkMuted, ...actions }) => {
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

  /**
   * Cabecera con hueco (Suave): a la izquierda, arriba, lo que encaja en el hueco (las vistas, las dos
   * secciones o un dato del día); a su lado, la parte alta con el título, su dato y el saludo; abajo,
   * a todo el ancho, la ayuda y las acciones. En PC todos los apartados usan esta misma silueta.
   */
  const renderNotched = (notch: React.ReactNode, headingText: string, actionsBelow: typeof actions) => {
    const fill = { backgroundColor: NOTCH_FILL };
    const hasActions = Boolean(actionsBelow.controls || actionsBelow.secondary || actionsBelow.primary);
    const deep = Boolean(areaColor && !ownFill);
    const tokens = deep ? DEEP_TOKENS : undefined;
    return (
      <header
        className={`grid ${notch ? 'grid-cols-[auto_minmax(0,1fr)]' : 'grid-cols-1'} ${NOTCHED_SHADOW}`}
        style={headerStyle(deep)}
      >
        {notch && (
          // El hueco: lo que encaja, a un margen de la parte alta y del cuerpo
          <div className="flex min-w-max items-end" style={{ paddingRight: NOTCH_GAP, paddingBottom: NOTCH_GAP }}>
            {notch}
          </div>
        )}
        {/* Parte alta: el título */}
        <div
          className="relative flex min-w-0 flex-wrap items-center gap-2 px-4 pb-1.5 pt-3.5 sm:px-5"
          data-deep-header={deep || undefined}
          style={{ ...fill, ...tokens, borderTopLeftRadius: NOTCH_RADIUS, borderTopRightRadius: NOTCH_RADIUS }}
        >
          {notch && (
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
          <h2 className="text-xl font-black tracking-tight text-[var(--section-ink,var(--color-md-on-surface))] sm:text-2xl">{headingText}</h2>
          {/* En el teléfono el dato del título baja a la fila de las acciones (ver abajo) */}
          {badge && <span className="hidden sm:contents">{badge}</span>}
          {/* En PC, el saludo de temporada ocupa el hueco libre a la derecha del título */}
          {greeting && <SeasonalGreetingChip className="ml-auto hidden max-w-[22rem] lg:flex" />}
        </div>
        {/* Cuerpo a todo el ancho: la ayuda y las acciones (en el teléfono, una debajo de la otra) */}
        <div
          className="col-span-full flex flex-col items-stretch gap-2.5 px-4 pb-4 pt-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5"
          data-deep-header={deep || undefined}
          style={{
            ...fill,
            ...tokens,
            borderTopLeftRadius: notch ? NOTCH_RADIUS : 0,
            borderBottomLeftRadius: NOTCH_RADIUS,
            borderBottomRightRadius: NOTCH_RADIUS,
          }}
        >
          <p className="min-w-0 text-13px text-[var(--section-ink-muted,var(--color-md-on-surface-variant))]">{subtitle}</p>
          {(hasActions || badge) && (
            // Teléfono: las acciones a la izquierda y el dato del título (el semestre, los pendientes) a la
            // derecha, en el hueco libre. Desde tableta la fila desaparece (contents) y el dato va junto al título
            <div className="flex items-center gap-2 sm:contents">
              <SectionActions {...actionsBelow} secondaryOnPhone ink />
              {badge && <div className="ml-auto flex shrink-0 items-center sm:hidden">{badge}</div>}
            </div>
          )}
        </div>
      </header>
    );
  };

  if (isSoft && tabs) {
    // Apartados con dos secciones. Teléfono y tableta: pestañas de navegador unidas a la cabecera, como
    // la versión nativa (TabbedSectionHeader); el nombre lo muestra la pestaña activa. En PC, la misma
    // silueta que los demás apartados: las dos secciones en el hueco y el nombre del apartado como título.
    const deep = Boolean(areaColor && !ownFill);
    const hasActions = Boolean(actions.controls || actions.secondary || actions.primary);
    const firstActive = tabs.options[0]?.value === tabs.value;
    return (
      <>
        <header className={`flex flex-col lg:hidden ${NOTCHED_SHADOW}`} style={headerStyle(deep)}>
          <h2 className="sr-only">{title}</h2>
          <div className="flex min-w-0 items-end gap-2">
            <SectionBrowserTabs {...tabs} />
          </div>
          <div
            className="flex flex-col items-stretch gap-2.5 px-4 pb-4 pt-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5"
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
            <p className="min-w-0 text-sm text-[var(--section-ink-muted,var(--color-md-on-surface-variant))]">{subtitle}</p>
            {(hasActions || badge) && (
              <div className="flex flex-wrap items-center gap-2 sm:contents">
                <SectionActions {...actions} secondaryOnPhone ink />
                {badge}
              </div>
            )}
          </div>
        </header>
        <div className="hidden lg:block">{renderNotched(<SectionTabPieces {...tabs} />, tabs.title, actions)}</div>
      </>
    );
  }

  if (isSoft) {
    // Lo que encaja en el hueco: los controles de vista (Semana | Día del Horario); si no, una pieza
    // con un dato (la fecha en Agenda, los minutos en Estudio). Sin ninguno no hay hueco y la parte
    // alta ocupa todo el ancho.
    // Los controles que encajan en el hueco no se repiten abajo
    const actionsBelow = !actions.controls ? actions : { ...actions, controls: undefined };
    return renderNotched(notchTabs ?? actions.controls ?? notchPiece, title, actionsBelow);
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
