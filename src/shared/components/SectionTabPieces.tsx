import React, { useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { NOTCH_FILL, NOTCH_GAP, NOTCH_RADIUS } from './sectionTabs';
import type { SegmentedOption } from './form/SegmentedControl';

/** Las secciones de un apartado (Materias | Docentes) y cuál está a la vista. */
export interface TabPiecesProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  ariaLabel: string;
}

/**
 * «Materias (3)»: en el teléfono la cuenta se oculta para que las dos piezas y el título quepan. Las dos
 * piezas muestran siempre su nombre: solo con el ícono no se sabía qué era la otra sección.
 */
const PieceLabel: React.FC<{ label: string }> = ({ label }) => {
  const match = /^(.*?)(\s\(\d+\))$/.exec(label);
  const visibility = 'whitespace-nowrap';
  if (!match) return <span className={visibility}>{label}</span>;
  return (
    <span className={visibility}>
      {match[1]}
      <span className="hidden sm:inline">{match[2]}</span>
    </span>
  );
};

/**
 * Dato junto al título de una cabecera (Horario: el clima; Estudio: los minutos de la semana), como
 * HeaderDataPill de la nativa. Es una píldora y no una pieza con forma de pestaña: solo lo que cambia de
 * sección parece una pestaña (ADR 056). `opens`: lleva a su detalle, y lo dice con una flecha.
 */
export const HeaderDataPill: React.FC<{ icon?: React.ReactNode; opens?: boolean; children: React.ReactNode }> = ({ icon, opens = false, children }) => (
  <span className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[color-mix(in_srgb,var(--section-ink,var(--color-md-on-surface))_14%,transparent)] px-3 text-13px font-bold text-[var(--section-ink,var(--color-md-on-surface))] [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0">
    {icon}
    {children}
    {opens && <ChevronRight className="-mr-1 opacity-70" aria-hidden="true" />}
  </span>
);

/**
 * Las dos secciones de un apartado como piezas sueltas encajadas en el hueco de la cabecera
 * (SectionHeader con Suave; ADR 021 y 066). La activa es del mismo papel que la cabecera,
 * con el punto del color de su área; la otra queda teñida con el suyo.
 * Solo en la PC; en el teléfono y la tableta son pestañas (SectionBrowserTabs).
 *
 * Es el mismo grupo de radio accesible que SegmentedControl: se recorre con las flechas.
 */
export const SectionTabPieces = <T extends string>({ value, onChange, options, ariaLabel }: TabPiecesProps<T>) => {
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
            className={`flex h-11 items-center gap-2 px-4 text-sm font-bold outline-offset-2 transition-[filter,color] duration-200 ease-out [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0 ${
              isSelected
                ? 'text-[var(--section-ink,var(--color-md-on-surface))] [&>svg]:text-[var(--section-ink-muted,currentColor)]'
                : 'text-[var(--color-md-on-surface-variant)] hover:text-[var(--color-md-on-surface)] hover:brightness-[0.97]'
            }`}
          >
            {/* Punto del color del área, como los estados con punto */}
            {/* Sobre la cabecera profunda (del mismo color que el área), el punto va en tinta */}
            {isSelected && (
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: `var(--section-ink, ${option.color})` }} />
            )}
            {option.icon}
            <PieceLabel label={option.label} />
          </button>
        );
      })}
    </div>
  );
};

/**
 * Pieza con un dato para el hueco de la cabecera de PC, en los apartados de una sola sección (el clima, los
 * minutos de hoy). Lleva una flecha y no un punto: abre su detalle, no es una pestaña (ADR 066).
 */
export const NotchPiece: React.FC<{ icon?: React.ReactNode; children: React.ReactNode }> = ({ icon, children }) => (
  <span
    style={{ borderRadius: NOTCH_RADIUS - NOTCH_GAP, backgroundColor: NOTCH_FILL }}
    className="flex h-11 items-center gap-2 whitespace-nowrap pl-4 pr-3 text-sm font-bold text-[var(--section-ink,var(--color-md-on-surface))] [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0"
  >
    {icon}
    {children}
    <ChevronRight className="opacity-70" aria-hidden="true" />
  </span>
);

/** Radio de las esquinas de arriba de la pestaña activa (TAB_RADIUS de la nativa). */
const TAB_RADIUS = 16;
/** Esquina curva hacia fuera al pie de la pestaña activa, donde se une con la cabecera. */
const TAB_FOOT = 12;

/** Esquina curva hacia fuera (pie) de la pestaña activa: `side` es el lado de la pestaña. */
const TabFoot: React.FC<{ side: 'left' | 'right' }> = ({ side }) => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute bottom-0"
    style={{
      [side]: -TAB_FOOT,
      width: TAB_FOOT,
      height: TAB_FOOT,
      background: `radial-gradient(circle at ${side === 'left' ? '0 0' : '100% 0'}, transparent ${TAB_FOOT - 0.5}px, ${NOTCH_FILL} ${TAB_FOOT}px)`,
    }}
  />
);

/**
 * Las secciones de un apartado como pestañas de navegador (Materias | Docentes, Apuntes | Archivos),
 * igual que BrowserTabs de la versión nativa. La activa es del mismo papel que la cabecera y se une
 * a ella con pies curvos; su nombre es el título del apartado, que ya no se repite dentro. Las demás
 * quedan detrás, más bajas y teñidas con el color de su área.
 *
 * Es el mismo grupo de radio accesible que SegmentedControl: se recorre con las flechas.
 */
export const SectionBrowserTabs = <T extends string>({ value, onChange, options, ariaLabel }: TabPiecesProps<T>) => {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const nextIndex = (index + step + options.length) % options.length;
    onChange(options[nextIndex].value);
    window.requestAnimationFrame(() => {
      const visible = [...document.querySelectorAll<HTMLElement>('[data-section-tab-piece][aria-checked="true"]')].find((el) =>
        el.checkVisibility()
      );
      (visible ?? buttonsRef.current[nextIndex])?.focus();
    });
  };

  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex min-w-0 items-end gap-1">
      {options.map((option, index) => {
        const isSelected = option.value === value;
        // La primera pestaña va pegada al borde: su lado izquierdo baja recto hacia la cabecera
        const flushLeft = index === 0;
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
            style={
              isSelected
                ? {
                    backgroundColor: NOTCH_FILL,
                    borderTopLeftRadius: TAB_RADIUS,
                    borderTopRightRadius: TAB_RADIUS,
                    marginLeft: flushLeft ? 0 : TAB_FOOT,
                    marginRight: TAB_FOOT,
                  }
                : {
                    backgroundColor: option.color
                      ? `color-mix(in srgb, ${option.color} 22%, var(--color-md-surface))`
                      : 'var(--color-md-surface-container-high)',
                  }
            }
            className={`relative flex min-w-0 items-center gap-2 font-bold outline-offset-2 max-[359px]:[&>svg]:hidden transition-[filter,color] duration-200 ease-out [&>svg]:shrink-0 ${
              isSelected
                ? 'h-12 px-4 text-[17px] text-[var(--section-ink,var(--color-md-on-surface))] [&>svg]:h-[18px] [&>svg]:w-[18px] [&>svg]:text-[var(--section-ink-muted,currentColor)]'
                : 'hit-44 mb-1.5 h-9 rounded-2xl px-3 text-sm font-semibold text-[var(--color-md-on-surface-variant)] hover:text-[var(--color-md-on-surface)] hover:brightness-[0.97] [&>svg]:h-4 [&>svg]:w-4'
            }`}
          >
            {isSelected && !flushLeft && <TabFoot side="left" />}
            {isSelected && <TabFoot side="right" />}
            {isSelected && (
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: `var(--section-ink, ${option.color})` }} />
            )}
            {option.icon}
            <PieceLabel label={option.label} />
          </button>
        );
      })}
    </div>
  );
};
