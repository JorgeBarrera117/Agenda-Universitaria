import React, { useEffect, useRef } from 'react';
import { ArrowLeft, Edit2 } from 'lucide-react';
import { useIsStuck } from '../hooks/useIsStuck';
import { CONTENT_MAX_WIDTH_CLASS } from '../styles/surfaces';

interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  onBack: () => void;
  backLabel: string;
  /** Acciones propias de la pantalla (Guardar, deshacer, compartir…), a la derecha. */
  actions?: React.ReactNode;
  /** h1 en pantallas principales (Ajustes); h2 en formularios y sub-páginas. */
  titleAs?: 'h1' | 'h2';
  /**
   * Oculta el título a la vista (sigue para el lector de pantalla): para pantallas que ya muestran
   * el título en grande debajo y solo lo suben a la cápsula al desplazarse (editor de apuntes).
   */
  hideTitle?: boolean;
  /**
   * PC (≥1024 px): barra de título plana a todo el ancho, como la de Word, con el título siempre
   * visible. Debajo se acopla la cinta del editor de apuntes.
   */
  desktopTitleBar?: boolean;
  /** Si existe, el título es un botón con lápiz (p. ej. cambiar nombre, materia y etiquetas). */
  onTitleClick?: () => void;
  /** Ayuda del botón del título. */
  titleActionLabel?: string;
  /** Para anular el ancho de borde a borde (-mx-4) donde el contenedor no tiene margen. */
  className?: string;
  style?: React.CSSProperties;
}

/** Botón de icono para las acciones del encabezado (deshacer, compartir…), 36px como el de volver. */
export const PAGE_HEADER_ICON_BUTTON =
  // Con fondo tonal siempre visible (no solo al pasar el cursor): se ve que es un botón
  'hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-md-on-surface)_22%,var(--color-md-surface-container))] text-[var(--color-md-on-surface)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-md-on-surface)_18%,transparent)] transition-[background-color,transform] duration-150 hover:bg-[color-mix(in_srgb,var(--color-md-on-surface)_30%,var(--color-md-surface-container))] active:scale-95 disabled:pointer-events-none disabled:opacity-40';

/** Acción principal del encabezado (Guardar). */
export const PAGE_HEADER_PRIMARY_BUTTON =
  'hit-44 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-primary)] px-5 text-sm font-bold text-[var(--color-md-on-primary)] shadow-xs transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-hover)] active:scale-95 disabled:pointer-events-none disabled:opacity-40';

/**
 * Acción secundaria del encabezado (Editar en las fichas): píldora suave. Como en iPhone, «Editar» no es
 * la acción principal de una ficha; la principal (Marcar como hecha, Contacto, Abrir…) va en la ficha y
 * es la única llena de la pantalla (auditoría de diseño, hallazgo 04).
 */
export const PAGE_HEADER_SECONDARY_BUTTON =
  'hit-44 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-secondary-container)] px-4 text-sm font-bold text-[var(--color-md-on-secondary-container)] transition-all duration-150 ease-out hover:brightness-[0.97] active:scale-95 disabled:pointer-events-none disabled:opacity-40';

/** Estas pantallas ocultan el Navbar: el encabezado se pega al borde superior. */
const topEdge = () => 0;

/**
 * Barra del encabezado (borrador): como la barra superior de la app, a todo el ancho, pegada arriba
 * y con solo las esquinas de abajo redondeadas. El relleno de `before:` la une con el borde de
 * arriba mientras no está pegada (el contenedor deja unos píxeles de aire encima).
 */
const BAR_CLASS =
  'app-top-bar relative flex items-center gap-2.5 rounded-b-[24px] border-b border-[var(--color-md-outline-variant)]/35 bg-[var(--color-md-surface-container)]/95 px-3 py-2.5 backdrop-blur-md shadow-[0_1px_2px_rgb(0_0_0/0.05),0_6px_16px_-6px_rgb(0_0_0/0.18)] before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-6 before:bg-[var(--color-md-surface-container)]/95 sm:px-4';

/**
 * PC: la barra es gemela de la de arriba de la app (Navbar): a todo el ancho de la ventana desde 768 px
 * (aunque la pantalla vaya en una columna centrada), con su mismo alto y el contenido alineado al ancho
 * de los apartados. --scrollbar-w descuenta la barra de desplazamiento de 100vw.
 */
const FULL_BLEED_CLASS =
  'md:mr-0 md:px-0 md:ml-[calc(50%_-_(100vw_-_var(--scrollbar-w,0px))/2)] md:w-[calc(100vw_-_var(--scrollbar-w,0px))]';
const NAVBAR_HEIGHT_CLASS = 'lg:min-h-[76px] lg:py-0 lg:px-4 xl:min-h-20';

/** PC: botón de volver del tamaño del avatar de la barra de la app, y título y ayuda con su misma letra. */
const PC_BACK_BUTTON_CLASS = 'lg:h-11 lg:w-11 lg:rounded-2xl xl:h-12 xl:w-12 [&>svg]:lg:h-5 [&>svg]:lg:w-5';
const PC_TITLE_CLASS = 'lg:text-lg lg:font-extrabold lg:leading-tight xl:text-xl';

/** Ancho de la barra de desplazamiento de la ventana, en --scrollbar-w (para el ancho completo en PC). */
function useScrollbarWidthVar() {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => root.style.setProperty('--scrollbar-w', `${Math.max(0, window.innerWidth - root.clientWidth)}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
}

/** PC: barra de título plana (sin cápsula flotante), sobre la cinta del editor. */
const DESKTOP_TITLE_BAR_CLASS =
  'wide:rounded-none wide:border-x-0 wide:border-t-0 wide:bg-[var(--color-md-surface-container)] wide:px-4 wide:py-2 wide:shadow-none wide:backdrop-blur-none';

/**
 * Encabezado de las pantallas de crear, editar, ver y Ajustes (borrador): una barra como la superior
 * de la app, a todo el ancho y con solo las esquinas de abajo redondeadas, con botón de volver,
 * título y subtítulo, y las acciones de cada pantalla. Se queda fija arriba al hacer scroll.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  onBack,
  backLabel,
  actions,
  titleAs: Title = 'h2',
  hideTitle = false,
  desktopTitleBar = false,
  onTitleClick,
  titleActionLabel,
  className = '-mx-4',
  style,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const isStuck = useIsStuck(ref, topEdge);
  useScrollbarWidthVar();

  return (
    <div
      ref={ref}
      style={style}
      data-stuck={isStuck || undefined}
      // Escape vuelve atrás donde hay esta barra (useEscapeBack)
      data-page-back
      className={`sticky top-0 z-40 pb-2 ${className} ${FULL_BLEED_CLASS}`}
    >
      <div className={`${BAR_CLASS} ${desktopTitleBar ? DESKTOP_TITLE_BAR_CLASS : NAVBAR_HEIGHT_CLASS}`}>
        {/* En PC, el contenido de la barra se alinea con el de los apartados, como en la barra de arriba;
            entra desde la derecha (top-bar-push), como al abrir una pantalla en iOS */}
        <div className={`top-bar-push flex min-w-0 flex-1 items-center gap-2.5 lg:mx-auto ${desktopTitleBar ? '' : `lg:gap-3.5 ${CONTENT_MAX_WIDTH_CLASS}`}`}>
        <button
          type="button"
          onClick={onBack}
          title={backLabel}
          aria-label={backLabel}
          // En PC, del tamaño del avatar de la barra de la app: el título queda a la misma altura y distancia
          // Relleno con la píldora de la barra (la misma de la pestaña activa): contrasta con la barra oscura y
          // se reconoce como botón de un vistazo. Antes era del color de la barra con un borde casi invisible.
          className={`hit-44 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[var(--top-pill)] text-[var(--top-on-pill)] shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-[transform,filter] duration-150 hover:brightness-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--top-ink)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--top-fill)] ${desktopTitleBar ? '' : PC_BACK_BUTTON_CLASS}`}
        >
          <ArrowLeft className="h-4.5 w-4.5 stroke-[2.5]" aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1">
          <Title
            className={
              hideTitle
                ? `sr-only ${desktopTitleBar ? 'wide:not-sr-only wide:truncate wide:text-base wide:font-black wide:tracking-tight wide:text-[var(--color-md-on-surface)]' : ''}`
                : `font-black tracking-tight text-[var(--color-md-on-surface)] ${onTitleClick ? 'text-sm leading-snug sm:text-base' : 'truncate text-base sm:text-lg'} ${desktopTitleBar ? '' : PC_TITLE_CLASS}`
            }
          >
            {onTitleClick ? (
              <button
                type="button"
                onClick={onTitleClick}
                title={titleActionLabel}
                className="-mx-1 inline-flex max-w-full items-center gap-1.5 rounded-md px-1 text-left transition-colors hover:bg-[var(--color-md-surface-container-high)]"
              >
                {/* Hasta dos líneas: en el teléfono las acciones dejan poco ancho */}
                <span className="line-clamp-2 break-words">{title}</span>
                <Edit2 className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                {titleActionLabel && <span className="sr-only">: {titleActionLabel.toLowerCase()}</span>}
              </button>
            ) : (
              title
            )}
          </Title>
          {subtitle && (
            <p className={`truncate text-11px font-medium text-[var(--color-md-on-surface-variant)] ${desktopTitleBar ? '' : 'lg:mt-0.5 lg:text-13px'}`}>{subtitle}</p>
          )}
        </div>

        {actions && <div className="flex shrink-0 items-center gap-0.5">{actions}</div>}
        </div>
      </div>
    </div>
  );
};
