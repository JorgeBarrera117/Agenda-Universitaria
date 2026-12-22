import React, { useId } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';

/** Superficie de una subvista de Ajustes: respeta el acabado de tarjetas (solid/glass/bordered). */
export const SettingsCard: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <div
    className={`md-card space-y-4 rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-4 text-[var(--color-md-on-surface)] shadow-2xs sm:rounded-3xl sm:p-5 soft:rounded-[24px] ${className}`}
  >
    {children}
  </div>
);

interface SettingsPaperBlockProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  /** A la derecha del título: un interruptor, una etiqueta con el valor o una acción breve. */
  aside?: React.ReactNode;
  id?: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Bloque de papel de una subvista de Ajustes (ADR 021): cada tema en su propia tarjeta, con un
 * título de ícono redondo, como en «Mi perfil». Respeta el acabado de tarjetas elegido.
 */
export const SettingsPaperBlock: React.FC<SettingsPaperBlockProps> = ({ icon, title, subtitle, aside, id, className = '', children }) => {
  const titleId = useId();
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={`md-card space-y-3 rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-4 text-[var(--color-md-on-surface)] shadow-2xs soft:rounded-[24px] ${className}`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)] [&>svg]:h-[18px] [&>svg]:w-[18px]"
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h3 id={titleId} className="text-base font-bold leading-[21px] text-[var(--color-md-on-surface)]">
            {title}
          </h3>
          {subtitle && <p className="text-13px leading-[18px] text-[var(--color-md-on-surface-variant)]">{subtitle}</p>}
        </div>
        {aside && <div className="flex shrink-0 items-center self-center">{aside}</div>}
      </div>
      {children}
    </section>
  );
};

/** Pila de bloques de papel: con Suave, más aire entre tarjetas. */
export const SettingsStack: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="space-y-3 soft:space-y-4">{children}</div>
);

/** Zona dentro de un bloque (estado del permiso, una fila con interruptor): un velo, sin borde con Suave. */
export const SettingsVeil: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <div
    className={`rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] p-3 soft:rounded-3xl soft:border-transparent soft:bg-[var(--color-md-on-surface)]/[0.05] ${className}`}
  >
    {children}
  </div>
);

interface SettingsSwitchRowProps {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** Fila con interruptor dentro de un bloque: la misma en todas las páginas de Ajustes (ley de similitud). */
export const SettingsSwitchRow: React.FC<SettingsSwitchRowProps> = ({ icon, title, description, checked, onChange, disabled }) => (
  <SettingsVeil className="flex items-center gap-3">
    {icon && (
      <span aria-hidden="true" className="flex shrink-0 text-[var(--color-md-primary)] [&>svg]:h-[18px] [&>svg]:w-[18px]">
        {icon}
      </span>
    )}
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold text-[var(--color-md-on-surface)]">{title}</p>
      {description && <p className="text-xs leading-snug text-[var(--color-md-on-surface-variant)]">{description}</p>}
    </div>
    <M3Switch checked={checked} onChange={onChange} disabled={disabled} label={title} />
  </SettingsVeil>
);

interface SettingsActionTileProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  disabled?: boolean;
}

/**
 * Acción secundaria con su explicación (guardar como…, enviar al teléfono). Neutra a propósito: con el
 * color principal parecía una opción ya elegida. La flecha dice que se toca.
 */
export const SettingsActionTile: React.FC<SettingsActionTileProps> = ({ icon, title, subtitle, onClick, disabled = false }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="group flex min-h-14 w-full items-center gap-3 rounded-2xl border border-[var(--color-md-outline-variant)] px-3 py-2.5 text-left text-[var(--color-md-on-surface)] transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--color-md-on-surface)]/[0.06] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 soft:rounded-3xl soft:border-transparent soft:bg-[var(--color-md-on-surface)]/[0.05] soft:hover:bg-[var(--color-md-on-surface)]/[0.09]"
  >
    <span aria-hidden="true" className="flex shrink-0 text-[var(--color-md-primary)] [&>svg]:h-[18px] [&>svg]:w-[18px]">
      {icon}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold">{title}</span>
      <span className="block text-xs leading-snug text-[var(--color-md-on-surface-variant)]">{subtitle}</span>
    </span>
    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-outline)] transition-transform duration-150 ease-out group-hover:translate-x-0.5" aria-hidden="true" />
  </button>
);

/** Etiqueta de un grupo de opciones dentro de un bloque, con una ayuda opcional debajo. */
export const SettingsFieldLabel: React.FC<{ id?: string; label: string; help?: string }> = ({ id, label, help }) => (
  <div>
    <p id={id} className="text-13px font-bold text-[var(--color-md-on-surface)]">
      {label}
    </p>
    {help && <p className="text-11px leading-snug text-[var(--color-md-on-surface-variant)]">{help}</p>}
  </div>
);

/**
 * Grupo del menú raíz: el título vive dentro de la tarjeta (encabezado interno en color primario),
 * no como píldora flotante sobre el fondo, así se lee igual sobre una foto o en modo Cristal.
 */
export const SettingsGroup: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section
    aria-label={title}
    className="md-card flex flex-col overflow-hidden rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] shadow-2xs sm:rounded-3xl soft:rounded-[24px]"
  >
    <h2 className="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-[var(--color-md-primary)]">{title}</h2>
    {/* Suave (ADR 021): filas como bloques separados por aire, sin divisores, como en las fichas */}
    {/* En PC las filas se reparten el alto: el grupo corto no deja media tarjeta en blanco junto al largo */}
    <div className="flex flex-1 flex-col divide-y divide-[var(--color-md-outline-variant)] soft:space-y-1.5 soft:divide-y-0 soft:px-2 soft:pb-2 soft:pt-1">{children}</div>
  </section>
);

interface SettingsRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  /** Valor actual mostrado como píldora a la derecha. */
  value?: React.ReactNode;
  /** active: algo encendido; attention: algo que pide que lo revises (p. ej. permisos sin activar). */
  valueTone?: 'neutral' | 'active' | 'attention';
  onClick: () => void;
}

/** Fila navegable del menú raíz (ícono tonal · título y resumen · valor · chevron). */
export const SettingsRow: React.FC<SettingsRowProps> = ({ icon, title, subtitle, value, valueTone = 'neutral', onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="group flex min-h-[56px] w-full flex-1 items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 ease-out hover:bg-[var(--color-md-surface-container)] active:bg-[var(--color-md-surface-container-high)] sm:px-4 soft:rounded-3xl soft:bg-[var(--color-md-surface-container)] soft:px-2.5 soft:hover:bg-[var(--color-md-surface-container-high)] sm:soft:px-3"
  >
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-secondary-container)] text-[var(--color-md-primary)] transition-transform duration-150 ease-out group-hover:scale-105 soft:bg-[var(--md-card-surface)] [&>svg]:h-[18px] [&>svg]:w-[18px]">
      {icon}
    </span>
    <span className="min-w-0 flex-1">
      {/* Dos líneas antes de cortar: con el texto grande los títulos no deben quedar a medias */}
      <span className="block line-clamp-2 text-15px font-semibold leading-5 text-[var(--color-md-on-surface)]">{title}</span>
      <span className="block line-clamp-2 text-13px leading-[18px] text-[var(--color-md-on-surface-variant)]">{subtitle}</span>
    </span>
    {/* Píldora solo para estados activos; los valores informativos van como texto junto al chevron */}
    {value !== undefined && (
      <span
        className={`max-w-[40%] shrink-0 truncate text-xs ${
          valueTone === 'active'
            ? 'rounded-full bg-[var(--color-md-primary-container)] px-2 py-0.5 font-semibold text-[var(--color-md-on-primary-container)]'
            : valueTone === 'attention'
              ? 'inline-flex items-center gap-1.5 rounded-full border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] px-2 py-0.5 font-bold text-[var(--color-md-on-surface)]'
              : 'font-medium text-[var(--color-md-on-surface-variant)]'
        }`}
      >
        {/* Punto rojo: el mismo aviso de «pendiente» que las insignias de la barra superior */}
        {valueTone === 'attention' && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-md-badge)]" aria-hidden="true" />}
        {value}
      </span>
    )}
    <ChevronRight
      className="h-4 w-4 shrink-0 text-[var(--color-md-outline)] transition-transform duration-150 ease-out group-hover:translate-x-0.5"
      aria-hidden="true"
    />
  </button>
);

interface M3SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

/** Interruptor M3 (role="switch"): pista primary con pulgar grande al activarse, contorno al desactivarse. */
export const M3Switch: React.FC<M3SwitchProps> = ({ checked, onChange, label, disabled = false }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`hit-44 inline-flex h-8 w-[52px] shrink-0 items-center rounded-full border-2 transition-colors duration-150 ease-out disabled:opacity-40 ${
      checked
        ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary)]'
        : 'border-[var(--color-md-outline)] bg-[var(--color-md-surface-container-high)]'
    }`}
  >
    <span
      aria-hidden="true"
      className={`absolute left-0 flex items-center justify-center rounded-full transition-all duration-150 ease-out ${
        checked
          ? 'h-6 w-6 translate-x-[22px] bg-[var(--color-md-on-primary)] text-[var(--color-md-primary)]'
          : 'h-4 w-4 translate-x-[6px] bg-[var(--color-md-outline)]'
      }`}
    >
      {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
    </span>
  </button>
);

interface ToggleChipProps {
  selected: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
}

/** Opción independiente de Ajustes: la ficha común, dentro de su tarjeta. */
export const ToggleChip: React.FC<ToggleChipProps> = ({ selected, onToggle, icon, label, disabled = false }) => (
  <ChoiceChip on="card" selected={selected} disabled={disabled} onClick={onToggle} icon={<span aria-hidden="true" className="[&_svg]:h-4 [&_svg]:w-4">{icon}</span>}>
    {label}
  </ChoiceChip>
);
