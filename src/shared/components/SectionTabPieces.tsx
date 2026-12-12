import React, { useRef } from 'react';
import { NOTCH_FILL, NOTCH_GAP, NOTCH_RADIUS, type SectionTabs } from './sectionTabs';

/**
 * Las dos secciones de un apartado como piezas sueltas encajadas en el hueco de la cabecera
 * (SectionHeader con Suave; ADR 021). La activa es del mismo papel que la cabecera,
 * con el punto del color de su área; la otra queda teñida con el suyo.
 *
 * Es el mismo grupo de radio accesible que SegmentedControl: se recorre con las flechas.
 */
export const SectionTabPieces: React.FC<SectionTabs> = ({ value, onChange, options, ariaLabel }) => {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const nextIndex = (index + step + options.length) % options.length;
    onChange(options[nextIndex].value);
    // Cada sección dibuja su propia cabecera: al cambiar, esta se oculta y aparece la de la otra.
    // El foco pasa a la pieza activa de la cabecera que queda a la vista.
    window.requestAnimationFrame(() => {
      const visible = [...document.querySelectorAll<HTMLElement>('[data-section-tab-piece][aria-checked="true"]')].find((el) =>
        el.checkVisibility()
      );
      (visible ?? buttonsRef.current[nextIndex])?.focus();
    });
  };

  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex items-end" style={{ gap: NOTCH_GAP }}>
      {options.map((option, index) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonsRef.current[index] = el;
            }}
            type="button"
            role="radio"
            data-section-tab-piece=""
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            style={{
              borderRadius: NOTCH_RADIUS - NOTCH_GAP,
              backgroundColor: isSelected
                ? NOTCH_FILL
                : option.color
                  ? `color-mix(in srgb, ${option.color} 20%, var(--color-md-surface))`
                  : 'var(--color-md-surface-container-high)',
            }}
            className={`flex h-11 items-center gap-2 px-3 text-sm sm:px-4 font-bold outline-offset-2 transition-[filter,color] duration-200 ease-out [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0 ${
              isSelected
                ? 'text-[var(--color-md-on-surface)]'
                : 'text-[var(--color-md-on-surface-variant)] hover:text-[var(--color-md-on-surface)] hover:brightness-[0.97]'
            }`}
          >
            {/* Punto del color del área, como los estados con punto */}
            {isSelected && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: option.color }} />}
            {option.icon}
            <PieceLabel label={option.label} iconOnlyOnPhone={!isSelected} />
          </button>
        );
      })}
    </div>
  );
};

/**
 * «Materias (3)»: en el teléfono la cuenta se oculta y la pieza que no está activa muestra solo su
 * ícono (el nombre queda para los lectores de pantalla), para que las dos piezas y el título quepan.
 */
const PieceLabel: React.FC<{ label: string; iconOnlyOnPhone: boolean }> = ({ label, iconOnlyOnPhone }) => {
  const match = /^(.*?)(\s\(\d+\))$/.exec(label);
  const visibility = `whitespace-nowrap${iconOnlyOnPhone ? ' sr-only sm:not-sr-only' : ''}`;
  if (!match) return <span className={visibility}>{label}</span>;
  return (
    <span className={visibility}>
      {match[1]}
      <span className="hidden sm:inline">{match[2]}</span>
    </span>
  );
};

/**
 * Pieza suelta informativa para el hueco de la cabecera, en los apartados de una sola sección
 * (Agenda: la fecha de hoy; Estudio: los minutos de la semana). Mismo papel, alto y esquinas que las
 * piezas de sección, con el punto del color del área, para que todas las cabeceras tengan la misma
 * silueta (ADR 021).
 */
export const NotchPiece: React.FC<{ color: string; icon?: React.ReactNode; children: React.ReactNode }> = ({ color, icon, children }) => (
  <span
    style={{ borderRadius: NOTCH_RADIUS - NOTCH_GAP, backgroundColor: NOTCH_FILL }}
    className="flex h-11 items-center gap-2 whitespace-nowrap px-3 text-sm sm:px-4 font-bold text-[var(--section-ink,var(--color-md-on-surface))] [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0 [&>svg]:text-[var(--section-ink,var(--color-md-on-surface-variant))]"
  >
    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
    {icon}
    {children}
  </span>
);
