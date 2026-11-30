import { useEffect, useState } from 'react';
import { FAB_BELOW_GAP, FAB_DOCK_EVENT, fabDockedPosition, fabViewportWidth, readFabDock, setFabBottomReserve, type DockPosition } from '../components/fabLayout';

export interface BelowFabSlot {
  /** Borde superior del botón de agregar en reposo (px desde arriba). */
  fabTop: number;
  /** El botón de agregar está a la derecha (lo que va debajo se alinea a ese lado). */
  onRight: boolean;
}

/**
 * Posición del botón de agregar en reposo, para la cápsula que flota debajo (FabCapsule). Reserva
 * `height` px (más la separación) para que el botón no baje encima, y sigue su posición si el
 * estudiante lo arrastra.
 */
export function useBelowFabSlot(height: number): BelowFabSlot {
  const reserve = height + FAB_BELOW_GAP;
  const [dock, setDock] = useState<DockPosition>(readFabDock);
  const [viewport, setViewport] = useState(() => ({ width: fabViewportWidth(), height: window.innerHeight }));

  useEffect(() => {
    const onResize = () => setViewport({ width: fabViewportWidth(), height: window.innerHeight });
    const onDock = (event: Event) => setDock((event as CustomEvent<DockPosition>).detail ?? readFabDock());
    window.addEventListener('resize', onResize);
    window.addEventListener(FAB_DOCK_EVENT, onDock);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener(FAB_DOCK_EVENT, onDock);
    };
  }, []);

  // El botón de agregar deja este espacio libre mientras la cápsula se muestra
  useEffect(() => {
    setFabBottomReserve(reserve);
    return () => setFabBottomReserve(0);
  }, [reserve]);

  const fab = fabDockedPosition(dock, viewport.width, viewport.height, reserve);
  return { fabTop: fab.y, onRight: dock.side === 'right' };
}
