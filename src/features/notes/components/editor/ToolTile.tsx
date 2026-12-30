import React from 'react';
import type { ToolbarAction } from '../../types/editorToolbar';

interface ToolTileProps {
  icon: ToolbarAction['icon'];
  name: string;
  /** Nombre completo para el lector de pantalla, si el que se ve es el corto. */
  label?: string;
  help?: string;
  isActive?: boolean;
  /** Se anuncia como botón que se queda puesto (las opciones normales; no las que abren un menú). */
  toggle?: boolean;
  danger?: boolean;
  disabled?: boolean;
  offReason?: string;
  /** Tocar una opción apagada dice por qué lo está. */
  onExplain?: (reason: string) => void;
  onClick: () => void;
  children?: React.ReactNode;
}

/** Opción con el ícono arriba y el nombre debajo: la del panel de opciones y los menús de «Tabla». */
export const ToolTile: React.FC<ToolTileProps> = ({ icon: Icon, name, label, help, isActive, toggle = true, danger = false, disabled = false, offReason, onExplain, onClick, children }) => {
  const explains = disabled && offReason !== undefined && onExplain !== undefined;
  return (
    <button
      type="button"
      disabled={disabled && !explains}
      aria-disabled={explains || undefined}
      aria-pressed={toggle ? isActive : undefined}
      aria-label={label}
      aria-description={offReason ?? help}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => (explains ? onExplain(offReason) : onClick())}
      className={`relative flex min-h-[66px] flex-col items-center gap-1 rounded-2xl px-0.5 pb-1.5 pt-2.5 text-center transition-colors active:scale-95 disabled:opacity-40 aria-disabled:opacity-40 ${
        isActive
          ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
          : `${danger ? 'text-[var(--color-md-error)]' : 'text-[var(--color-md-on-surface)]'} hover:bg-[var(--color-md-surface-container)]`
      }`}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="line-clamp-2 text-11px font-medium leading-tight">{name}</span>
      {children}
    </button>
  );
};
