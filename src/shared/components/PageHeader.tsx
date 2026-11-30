import React, { useRef } from 'react';
import { ArrowLeft, Edit2 } from 'lucide-react';
import { useIsStuck } from '../hooks/useIsStuck';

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
  /** Para anular el ancho de borde a borde (-mx-4/px-4) donde el contenedor no tiene margen. */
  className?: string;
  style?: React.CSSProperties;
}

/** Botón de icono para las acciones del encabezado (deshacer, compartir…), 36px como el de volver. */
export const PAGE_HEADER_ICON_BUTTON =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors duration-150 hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)] active:scale-95 disabled:pointer-events-none disabled:opacity-40';

/** Acción principal del encabezado (Guardar). */
export const PAGE_HEADER_PRIMARY_BUTTON =
  'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-primary)] px-5 text-sm font-bold text-[var(--color-md-on-primary)] shadow-xs transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-hover)] active:scale-95 disabled:pointer-events-none disabled:opacity-50';

/** Estas pantallas ocultan el Navbar: el encabezado se pega al borde superior. */
const topEdge = () => 0;

/** Cápsula del encabezado (mismo estilo que HEADER_SCRIM_CLASS), con su fondo según el estado. */
const CAPSULE_CLASS =
  'flex items-center gap-2.5 rounded-2xl border border-[var(--color-md-outline-variant)]/30 p-3 transition-[background-color,box-shadow] duration-200';

/** PC: barra de título plana (sin cápsula flotante), sobre la cinta del editor. */
const DESKTOP_TITLE_BAR_CLASS =
  'wide:rounded-none wide:border-x-0 wide:border-t-0 wide:bg-[var(--color-md-surface-container)] wide:px-4 wide:py-2 wide:shadow-none wide:backdrop-blur-none';

/**
 * Encabezado de pantalla con el estilo de Ajustes: cápsula translúcida con botón de volver
 * (cuadrado, flecha en color primario), título y subtítulo, y las acciones de cada pantalla.
 * Se queda fijo arriba al hacer scroll como una cápsula flotante: no hay franja detrás (solo se
 * ve la cápsula con sus esquinas redondeadas); al quedar pegada se vuelve más opaca y gana
 * sombra para que el contenido que pasa por debajo no estorbe la lectura.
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
  className = '-mx-4 px-4',
  style,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const isStuck = useIsStuck(ref, topEdge);

  return (
    <div
      ref={ref}
      style={style}
      data-stuck={isStuck || undefined}
      className={`sticky top-0 z-40 py-2 ${className}`}
    >
      <div
        className={`${CAPSULE_CLASS} ${
          // Pegada: 92 % + blur-lg para que el contenido que pasa por debajo no compita con el título
          isStuck
            ? 'bg-[var(--color-md-surface)]/92 shadow-md backdrop-blur-lg'
            : 'bg-[var(--color-md-surface)]/70 shadow-2xs backdrop-blur-md'
        } ${desktopTitleBar ? DESKTOP_TITLE_BAR_CLASS : ''}`}
      >
        <button
          type="button"
          onClick={onBack}
          title={backLabel}
          aria-label={backLabel}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-card-bg)] text-[var(--color-md-on-surface)] shadow-2xs transition-all active:scale-95"
        >
          <ArrowLeft className="h-4.5 w-4.5 text-[var(--color-md-primary)]" aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1">
          <Title
            className={
              hideTitle
                ? `sr-only ${desktopTitleBar ? 'wide:not-sr-only wide:truncate wide:text-base wide:font-black wide:tracking-tight wide:text-[var(--color-md-on-surface)]' : ''}`
                : `m3-menu-enter font-black tracking-tight text-[var(--color-md-on-surface)] ${onTitleClick ? 'text-sm leading-snug sm:text-base' : 'truncate text-base sm:text-lg'}`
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
            <p className="truncate text-11px font-medium text-[var(--color-md-on-surface-variant)]">{subtitle}</p>
          )}
        </div>

        {actions && <div className="flex shrink-0 items-center gap-0.5">{actions}</div>}
      </div>
    </div>
  );
};
