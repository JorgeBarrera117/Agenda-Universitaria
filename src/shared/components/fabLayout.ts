/**
 * Posición del botón flotante de agregar (DraggableFAB) compartida con lo que flota a su lado:
 * el selector Materias | Docentes y Apuntes | Archivos del teléfono va justo debajo y lo sigue
 * si el estudiante lo arrastra a la izquierda o más arriba.
 */

export interface DockPosition {
  side: 'left' | 'right';
  /** 0 a 1 respecto al alto de la ventana. */
  yRatio: number;
}

/** v2: la v1 pudo guardar la altura reservada de Materias y Biblioteca; se vuelve a la posición de fábrica. */
export const FAB_STORAGE_KEY = 'agenda_fab_dock_v2';
export const FAB_DOCK_EVENT = 'agenda_fab_dock_updated';
export const FAB_BUTTON_SIZE = 56;
export const FAB_EDGE_OFFSET = 16;
/** Debajo de la barra superior. */
export const FAB_SAFE_TOP = 72;
/** Margen inferior en el teléfono: sobre la barra de navegación. */
const PHONE_BOTTOM_MARGIN = 144;

export const DEFAULT_FAB_DOCK: DockPosition = { side: 'right', yRatio: 0.78 };

export function readFabDock(): DockPosition {
  try {
    const stored = localStorage.getItem(FAB_STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        ((parsed as DockPosition).side === 'left' || (parsed as DockPosition).side === 'right') &&
        typeof (parsed as DockPosition).yRatio === 'number'
      ) {
        return parsed as DockPosition;
      }
    }
  } catch {
    // Sin almacenamiento: posición por defecto
  }
  return DEFAULT_FAB_DOCK;
}

/** Separación entre el botón de agregar y lo que flota debajo. */
export const FAB_BELOW_GAP = 12;
/** Alto del selector de sección (cápsula con dos círculos de 48 px y 4 px de relleno). */
export const FAB_SWITCHER_HEIGHT = 4 + 48 + 4 + 48 + 4;
/**
 * Espacio que el botón de agregar deja siempre libre debajo, haya o no algo flotando ahí. Antes
 * solo lo reservaban Materias y Biblioteca y el botón cambiaba de altura al cambiar de pestaña:
 * el pulgar iba al mismo sitio y ya no estaba. Ahora ocupa la misma altura en todas las secciones.
 */
export const FAB_BELOW_RESERVE = FAB_SWITCHER_HEIGHT + FAB_BELOW_GAP;

/** Borde inferior más bajo para el botón (y en px desde arriba). */
export function fabSafeBottom(vh: number, vw: number, reserve: number): number {
  const bottomMargin = vw >= 768 ? FAB_BUTTON_SIZE + 24 + reserve : PHONE_BOTTOM_MARGIN + reserve;
  return Math.max(FAB_SAFE_TOP + FAB_BUTTON_SIZE, vh - bottomMargin);
}

/** Posición en reposo del botón (esquina superior izquierda, en px). */
export function fabDockedPosition(dock: DockPosition, vw: number, vh: number, reserve: number): { x: number; y: number } {
  const x = dock.side === 'left' ? FAB_EDGE_OFFSET : Math.max(FAB_EDGE_OFFSET, vw - FAB_BUTTON_SIZE - FAB_EDGE_OFFSET);
  const y = Math.min(Math.max(dock.yRatio * vh, FAB_SAFE_TOP), fabSafeBottom(vh, vw, reserve));
  return { x, y };
}

/**
 * Ancho útil para colocar los flotantes: sin la barra de desplazamiento de la PC (innerWidth la
 * incluye y el botón de agregar quedaba más a la derecha que los de abajo, que usan right de CSS).
 * En el teléfono la barra no ocupa sitio y ambos valen lo mismo.
 */
export function fabViewportWidth(): number {
  return document.documentElement.clientWidth || window.innerWidth;
}
