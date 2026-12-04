import React from 'react';
import { createPortal } from 'react-dom';
import { useBelowFabSlot } from '../hooks/useBelowFabSlot';
import { FAB_BELOW_GAP, FAB_BUTTON_SIZE } from './fabLayout';
import { FLOATING_BUTTON_SHADOW, SOFT_FLOATING_SHADOW } from './floatingStyles';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';

interface FabCapsuleProps {
  /** Cuántos botones de 48 px lleva (alto de la cápsula). */
  items: number;
  /** Lo que va en la cápsula; recibe de qué lado está para que las píldoras crezcan hacia dentro. */
  children: (onRight: boolean) => React.ReactNode;
}

/**
 * Cápsula vertical justo debajo del botón de agregar (que queda suelto, encima): el selector de
 * sección o el botón Compartir de Horario. Tiene el mismo ancho que el botón de agregar (56 px) y
 * lo sigue si el estudiante lo arrastra; mientras lo arrastra, se aparta.
 *
 * En PC aparece al desplazarse, como el botón de agregar.
 *
 * Con el acabado Suave no existe (ADR 021, decisión 50): las secciones y Compartir van en la cabecera
 * de papel, y el único botón flotante es el de agregar. No se monta, así tampoco le reserva espacio.
 */
export const FabCapsule: React.FC<FabCapsuleProps> = (props) => {
  const { settings } = useAppSettings();
  return settings.cardSurfaceStyle === 'soft' ? null : <FabCapsuleBody {...props} />;
};

const FabCapsuleBody: React.FC<FabCapsuleProps> = ({ items, children }) => {
  // 4 px de borde arriba y abajo, 4 px entre botones
  const slot = useBelowFabSlot(8 + items * 48 + (items - 1) * 4);

  return createPortal(
    <div
      className={`fixed z-40 flex flex-col items-center gap-1 rounded-[28px] bg-[var(--color-md-surface-container-high)] p-1 ${FLOATING_BUTTON_SHADOW} soft:bg-[var(--folder-fill)] ${SOFT_FLOATING_SHADOW} transition-opacity duration-200 md:pointer-events-none md:opacity-0 scrolled:md:pointer-events-auto scrolled:md:opacity-100 fab-dragging:pointer-events-none fab-dragging:opacity-0 ${
        slot.onRight ? 'right-4' : 'left-4'
      }`}
      style={{ top: slot.fabTop + FAB_BUTTON_SIZE + FAB_BELOW_GAP }}
    >
      {children(slot.onRight)}
    </div>,
    document.body
  );
};
