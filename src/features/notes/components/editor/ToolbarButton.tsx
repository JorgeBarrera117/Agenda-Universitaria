import React from 'react';
import { ChevronDown } from 'lucide-react';
import type { ToolbarAction } from '../../types/editorToolbar';
import { tipProps } from '../../utils/optionHelp';

type ToolbarButtonProps = Omit<ToolbarAction, 'id' | 'run' | 'menuActions' | 'menuOnly'> & {
  onClick: () => void;
  /** Para qué sirve, en una frase: sale en la ayuda (PC) y la lee el lector de pantalla. */
  help?: string;
  /** Tocar el botón apagado dice por qué lo está. Sin esto, no responde. */
  onExplain?: (reason: string) => void;
  /** Botones del grupo fijo (cámara, galería, micrófono): color del contenedor tonal. */
  tonal?: boolean;
  /** Muestra el texto junto al ícono (apartados con pocas opciones: Vista, Archivo). */
  showLabel?: boolean;
  /** PC: botón para la cinta de dos filas: 32 px, o 28 en una ventana mediana. */
  compact?: boolean;
  /** Con rótulo, el corto (`shortLabel`) aunque el botón no sea compacto. */
  preferShort?: boolean;
  /** Teléfono: el nombre va debajo del ícono, en pequeño: caben el doble de opciones a la vista. */
  stacked?: boolean;
};

/** PC: desde qué ancho de ventana sale el nombre. Los que solo ayudan esperan a que sobre sitio. */
const LABEL_FROM = {
  always: { room: 'gap-2 min-[1100px]:w-auto min-[1100px]:px-3', text: 'hidden min-[1100px]:inline' },
  wide: { room: 'min-[1200px]:w-8 min-[1310px]:w-auto min-[1310px]:gap-1.5 min-[1310px]:px-2', text: 'hidden min-[1310px]:inline' },
  widest: { room: 'min-[1200px]:w-8 min-[1430px]:w-auto min-[1430px]:gap-1.5 min-[1430px]:px-2', text: 'hidden min-[1430px]:inline' },
};

/** Botón de la barra de formato: ícono solo, o con texto en la cinta de la PC. */
export const ToolbarButton: React.FC<ToolbarButtonProps> = ({ label, shortLabel, labeled = false, icon: Icon, onClick, isActive, disabled = false, offReason, help, onExplain, danger = false, tonal = false, indicatorColor, indicatorHex, menuTrigger, showLabel: showLabelProp = false, compact = false, preferShort = false, stacked = false }) => {
  const isToggle = isActive !== undefined;
  const showLabel = showLabelProp || labeled !== false;
  const explains = disabled && offReason !== undefined && onExplain !== undefined;
  const { room: labelRoom, text: labelShown } = LABEL_FROM[showLabelProp || typeof labeled === 'boolean' ? 'always' : labeled];
  return (
    <button
      type="button"
      // Evita que el botón robe el foco: la selección y el teclado del móvil se mantienen
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => (explains ? onExplain(offReason) : onClick())}
      // Con un motivo que contar sigue respondiendo al ratón y al dedo, aunque esté apagado
      disabled={disabled && !explains}
      aria-disabled={explains || undefined}
      aria-description={offReason ?? help}
      aria-label={label}
      aria-pressed={isToggle && !menuTrigger ? isActive : undefined}
      aria-haspopup={menuTrigger ? 'menu' : undefined}
      aria-expanded={menuTrigger ? isActive : undefined}
      data-menu-trigger={menuTrigger ? 'true' : undefined}
      {...tipProps(label, help, offReason)}
      className={`relative flex shrink-0 items-center justify-center transition-all ${compact ? 'h-7 rounded-md min-[1200px]:h-8' : 'h-[38px] rounded-xl'} ${showLabel && stacked ? 'min-w-[50px] flex-col gap-0.5 px-1.5 text-11px font-semibold leading-none' : showLabel ? (compact ? `w-7 text-xs font-bold ${labelRoom}` : 'gap-2 px-3 text-xs font-bold') : compact ? 'w-7 min-[1200px]:w-8' : 'w-[38px]'} duration-150 ease-out active:scale-95 disabled:pointer-events-none disabled:opacity-40 aria-disabled:opacity-40 ${
        isActive
          ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
          : tonal
            ? 'text-[var(--color-md-on-secondary-container)] hover:bg-black/5 dark:hover:bg-white/10'
            : danger
              ? 'text-[var(--color-md-error)] hover:bg-[var(--color-md-surface-container-high)]'
              : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
      }`}
    >
      <Icon className={compact ? 'h-4 w-4 min-[1200px]:h-[18px] min-[1200px]:w-[18px]' : 'h-[18px] w-[18px]'} aria-hidden="true" />
      {/* El rótulo corto es para la cinta compacta de la PC; en el teléfono se lee el nombre completo */}
      {showLabel && <span className={`whitespace-nowrap ${compact ? labelShown : ''}`}>{(compact || preferShort) && shortLabel ? shortLabel : label}</span>}
      {/* Con nombre, se ve que abre un menú */}
      {showLabel && menuTrigger && !stacked && <ChevronDown className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-150 ${compact ? labelShown : ''} ${isActive ? 'rotate-180' : ''}`} aria-hidden="true" />}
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
