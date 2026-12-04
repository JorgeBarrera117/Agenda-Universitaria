import React, { useRef } from 'react';
import { FabCapsule } from './FabCapsule';
import { areaStyle, capsuleButtonClass, CAPSULE_ICON_CLASS } from './floatingStyles';

export interface FloatingSectionOption<T extends string> {
  value: T;
  label: string;
  icon: React.ReactNode;
  /** Color propio del área (no depende del tema elegido): así se distingue sobre cualquier fondo. */
  color: string;
}

interface FloatingSectionSwitcherProps<T extends string> {
  value: T;
  options: readonly FloatingSectionOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
}

/**
 * Selector de sección (Materias | Docentes, Apuntes | Archivos) justo debajo del botón de agregar,
 * del mismo lado. En el teléfono siempre; en PC al bajar (arriba ya está el selector de la cabecera).
 *
 * Va en una cápsula bajo el botón de agregar (FabCapsule), que queda suelto encima. Cada área
 * conserva su color sólido; la elegida sale de la cápsula con
 * su nombre (así se sabe dónde estás) y la otra muestra solo el ícono.
 */
export const FloatingSectionSwitcher = <T extends string>({ value, options, onChange, ariaLabel }: FloatingSectionSwitcherProps<T>) => {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    buttonsRef.current[next]?.focus();
  };

  return (
    <FabCapsule items={options.length}>
      {(onRight) => (
        <div role="radiogroup" aria-label={ariaLabel} className="flex flex-col gap-1">
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <div key={option.value} className="relative h-12 w-12">
                <button
                  ref={(el) => {
                    buttonsRef.current[index] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={option.label}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => onChange(option.value)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  style={areaStyle(option.color)}
                  className={capsuleButtonClass(onRight, selected)}
                >
                  <span className={CAPSULE_ICON_CLASS}>{option.icon}</span>
                  {selected && (
                    <span className="whitespace-nowrap" aria-hidden="true">
                      {option.label}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </FabCapsule>
  );
};
