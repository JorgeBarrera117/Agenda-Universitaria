import React from 'react';
import type { ToolbarAction } from '../../types/editorToolbar';

type ToolbarButtonProps = Omit<ToolbarAction, 'id' | 'run'> & {
  onClick: () => void;
  /** Botones del grupo fijo (cámara, galería, micrófono): color del contenedor tonal. */
  tonal?: boolean;
  /** Muestra el texto junto al ícono (apartados con pocas opciones: Vista, Archivo). */
  showLabel?: boolean;
  /** PC: botón de 32 px para la cinta de dos filas. */
  compact?: boolean;
  /** Con rótulo, el corto (`shortLabel`) aunque el botón no sea compacto. */
  preferShort?: boolean;
  /** Teléfono: el nombre va debajo del ícono, en pequeño: caben el doble de opciones a la vista. */
  stacked?: boolean;
};

/** Botón de la barra de formato: ícono solo, o con texto en la cinta de la PC. */
export const ToolbarButton: React.FC<ToolbarButtonProps> = ({ label, shortLabel, labeled = false, icon: Icon, onClick, isActive, disabled, tonal = false, indicatorColor, indicatorHex, menuTrigger, showLabel: showLabelProp = false, compact = false, preferShort = false, stacked = false }) => {
  const isToggle = isActive !== undefined;
  const showLabel = showLabelProp || labeled;
  return (
    <button
      type="button"
      // Evita que el botón robe el foco: la selección y el teclado del móvil se mantienen
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={isToggle && !menuTrigger ? isActive : undefined}
      aria-haspopup={menuTrigger ? 'menu' : undefined}
      aria-expanded={menuTrigger ? isActive : undefined}
      data-menu-trigger={menuTrigger ? 'true' : undefined}
      title={label}
      className={`relative flex shrink-0 items-center justify-center transition-all ${compact ? 'h-7 rounded-md' : 'h-[38px] rounded-xl'} ${showLabel && stacked ? 'min-w-[50px] flex-col gap-0.5 px-1.5 text-11px font-semibold leading-none' : showLabel ? (compact ? 'w-7 gap-2 text-xs font-bold min-[1100px]:w-auto min-[1100px]:px-3' : 'gap-2 px-3 text-xs font-bold') : compact ? 'w-7' : 'w-[38px]'} duration-150 ease-out active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${
        isActive
          ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
          : tonal
            ? 'text-[var(--color-md-on-secondary-container)] hover:bg-black/5 dark:hover:bg-white/10'
            : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
      }`}
    >
      <Icon className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} aria-hidden="true" />
      {/* El rótulo corto es para la cinta compacta de la PC; en el teléfono se lee el nombre completo */}
      {showLabel && <span className={`whitespace-nowrap ${compact ? 'hidden min-[1100px]:inline' : ''}`}>{(compact || preferShort) && shortLabel ? shortLabel : label}</span>}
      {indicatorColor && (
        <span
          data-color={indicatorColor}
          className="note-hl-swatch absolute bottom-1 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full ring-1 ring-black/10 dark:ring-white/15"
          aria-hidden="true"
        />
      )}
      {indicatorHex && (
        <span
          style={{ backgroundColor: indicatorHex }}
          className="absolute bottom-1 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full ring-1 ring-black/10 dark:ring-white/15"
          aria-hidden="true"
        />
      )}
    </button>
  );
};
