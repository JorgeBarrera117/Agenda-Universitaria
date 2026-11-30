import { useEffect, useState } from 'react';
import { FAB_BELOW_RESERVE, FAB_DOCK_EVENT, fabDockedPosition, fabViewportWidth, readFabDock, type DockPosition } from '../components/fabLayout';

export interface BelowFabSlot {
  /** Borde superior del botón de agregar en reposo (px desde arriba). */
  fabTop: number;
  /** El botón de agregar está a la derecha (lo que va debajo se alinea a ese lado). */
  onRight: boolean;
}

/**
 * Posición del botón de agregar en reposo, para la cápsula que lo une con lo que flota debajo
 * (FabCapsule). El botón siempre deja libre FAB_BELOW_RESERVE debajo y esto sigue su posición si
 * el estudiante lo arrastra.
 */
export function useBelowFabSlot(): BelowFabSlot {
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

  const fab = fabDockedPosition(dock, viewport.width, viewport.height, FAB_BELOW_RESERVE);
  return { fabTop: fab.y, onRight: dock.side === 'right' };
}
