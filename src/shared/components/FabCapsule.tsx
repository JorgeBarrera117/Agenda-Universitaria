import React from 'react';
import { createPortal } from 'react-dom';
import { useBelowFabSlot } from '../hooks/useBelowFabSlot';
import { FLOATING_BUTTON_SHADOW } from './floatingStyles';

interface FabCapsuleProps {
  /** Lo que va bajo el botón de agregar; recibe de qué lado está para que las píldoras crezcan hacia dentro. */
  children: (onRight: boolean) => React.ReactNode;
}

/**
 * Cápsula vertical que une el botón de agregar de la sección (DraggableFAB, que se dibuja encima)
 * con lo que flota debajo: el selector de sección o el botón Compartir de Horario. La cápsula deja
 * arriba un hueco del tamaño del botón de agregar y lo envuelve con 4 px de borde; sigue su
 * posición si el estudiante lo arrastra y se oculta mientras lo arrastra.
 *
 * En PC aparece al desplazarse, como el botón de agregar. Entre 640 y 768 px el botón de agregar
 * se oculta arriba de la página (la cabecera tiene el suyo) y el hueco se cierra.
 */
export const FabCapsule: React.FC<FabCapsuleProps> = ({ children }) => {
  const slot = useBelowFabSlot();

  return createPortal(
    <div
      className={`fixed z-[39] flex flex-col items-center gap-1 rounded-[28px] bg-[var(--color-md-surface-container-highest)] p-1 ${FLOATING_BUTTON_SHADOW} transition-opacity duration-200 md:pointer-events-none md:opacity-0 scrolled:md:pointer-events-auto scrolled:md:opacity-100 fab-dragging:pointer-events-none fab-dragging:opacity-0 ${
        slot.onRight ? 'right-3' : 'left-3'
      }`}
      style={{ top: slot.fabTop - 4 }}
    >
      {/* Hueco del botón de agregar (56 px) */}
      <div aria-hidden="true" className="h-14 w-14 shrink-0 sm:h-0 scrolled:sm:h-14" />
      {children(slot.onRight)}
    </div>,
    document.body
  );
};

/**
 * Clases de un botón de 48 px dentro de la cápsula. Extendido, crece hacia fuera de la cápsula
 * con su nombre (la sección en la que estás, o la acción que vas a abrir).
 */
export function capsuleButtonClass(onRight: boolean, extended: boolean): string {
  return `absolute top-0 ${onRight ? 'right-0' : 'left-0'} flex h-12 items-center justify-center gap-2 rounded-full text-sm font-bold text-white transition-[padding,filter] duration-200 ease-out hover:brightness-110 active:scale-95 [&>svg]:h-5 [&>svg]:w-5 [&>svg]:shrink-0 ${
    extended ? `px-4 ring-2 ring-inset ring-white/90 ${FLOATING_BUTTON_SHADOW}` : 'w-12'
  }`;
}
