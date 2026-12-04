import React, { useRef } from 'react';
import type { SegmentedOption } from './form/SegmentedControl';

interface FolderTabsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  /** Cada pestaña con el color de su área (`color`): tiñe la pestaña de atrás y el punto de la activa. */
  options: SegmentedOption<T>[];
  ariaLabel: string;
}

/**
 * Papel de la pestaña activa: el mismo de la cabecera de la sección cuando lleva pestañas
 * (--folder-fill en index.css). La pestaña y sus dos esquinas curvas lo repiten para fundirse con ella.
 */
const HEADER_FILL = 'var(--folder-fill)';
/** Radio de las esquinas curvas hacia fuera, donde la pestaña se une a la cabecera. */
const JOIN = 12;

/**
 * Pestañas de carpeta para los apartados con dos secciones (Materias | Docentes, Apuntes | Archivos),
 * con el acabado Suave en tableta y PC (ADR 021). La activa sale de la cabecera de la sección, que
 * va justo debajo: tiene su mismo fondo y se une a ella con esquinas curvas hacia fuera, como la
 * pestaña de una carpeta. Las demás quedan detrás, más bajas y teñidas con el color de su área, como
 * las carpetas del fondo.
 *
 * Es el mismo grupo de radio accesible que SegmentedControl: se recorre con las flechas.
 */
export const FolderTabs = <T extends string>({ value, onChange, options, ariaLabel }: FolderTabsProps<T>) => {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const nextIndex = (index + step + options.length) % options.length;
    onChange(options[nextIndex].value);
    buttonsRef.current[nextIndex]?.focus();
  };

  return (
    // pl-6: la primera pestaña empieza después de la esquina redondeada de la cabecera (16 px)
    <div role="radiogroup" aria-label={ariaLabel} className="flex items-end gap-3 pl-6">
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
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            style={{
              backgroundColor: isSelected
                ? HEADER_FILL
                : option.color
                  ? `color-mix(in srgb, ${option.color} 22%, var(--color-md-surface))`
                  : 'var(--color-md-surface-container-high)',
            }}
            className={`relative flex items-center gap-2 rounded-t-[16px] px-5 text-sm font-bold outline-offset-2 transition-[height,filter] duration-200 ease-out [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0 ${
              isSelected
                ? 'z-[1] h-11 text-[var(--color-md-on-surface)]'
                : 'h-9 text-[var(--color-md-on-surface-variant)] hover:h-10 hover:text-[var(--color-md-on-surface)] hover:brightness-[0.98]'
            }`}
          >
            {isSelected && (
              <>
                {/* Esquinas curvas hacia fuera: unen la pestaña con la cabecera de debajo */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0"
                  style={{
                    left: -JOIN,
                    width: JOIN,
                    height: JOIN,
                    background: `radial-gradient(circle at 0 0, transparent ${JOIN - 0.5}px, ${HEADER_FILL} ${JOIN}px)`,
                  }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0"
                  style={{
                    right: -JOIN,
                    width: JOIN,
                    height: JOIN,
                    background: `radial-gradient(circle at 100% 0, transparent ${JOIN - 0.5}px, ${HEADER_FILL} ${JOIN}px)`,
                  }}
                />
                {/* Punto del color del área, como los estados con punto */}
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: option.color }} />
              </>
            )}
            {option.icon}
            <span className="whitespace-nowrap">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
};
