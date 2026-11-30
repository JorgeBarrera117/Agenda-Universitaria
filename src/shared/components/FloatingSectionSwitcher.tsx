import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useBelowFabSlot } from '../hooks/useBelowFabSlot';
import { FLOATING_BUTTON_SHADOW, hideOnScrollDownClass } from './floatingStyles';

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
 * Es una cápsula vertical con dos círculos unidos: se lee como «elige uno» y no se confunde con un
 * botón de acción suelto (como Compartir en Horario). Cada área conserva su color sólido; la elegida
 * lleva un aro blanco. Ya no se extiende con su nombre: la cabecera dice dónde estás y así no tapa
 * los botones de las tarjetas.
 */
export const FloatingSectionSwitcher = <T extends string>({ value, options, onChange, ariaLabel }: FloatingSectionSwitcherProps<T>) => {
  const slot = useBelowFabSlot();
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    buttonsRef.current[next]?.focus();
  };

  return createPortal(
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`transition-[opacity,translate] duration-200 ease-out motion-reduce:transition-none md:pointer-events-none md:opacity-0 scrolled:md:pointer-events-auto scrolled:md:opacity-100 fixed z-40 flex flex-col gap-1 rounded-full bg-[var(--color-md-surface-container-highest)] p-1 ${FLOATING_BUTTON_SHADOW} ${slot.onRight ? 'right-4' : 'left-4'} ${hideOnScrollDownClass(slot.onRight)}`}
      style={{ top: slot.top }}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonsRef.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            title={option.label}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            style={{ backgroundColor: option.color }}
            className={`flex h-12 w-12 items-center justify-center rounded-full text-white transition-[box-shadow,filter] duration-200 ease-out hover:brightness-110 active:scale-95 ${
              selected ? 'ring-[3px] ring-inset ring-white' : ''
            }`}
          >
            {option.icon}
          </button>
        );
      })}
    </div>,
    document.body
  );
};
