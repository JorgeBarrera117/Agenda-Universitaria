import { useSyncExternalStore } from 'react';

/*
 * Hueco del botón de crear dentro del menú inferior (como la versión nativa): el menú registra aquí su
 * elemento y el DraggableFAB del apartado visible se dibuja dentro en vez de flotar. Un almacén
 * pequeño (useSyncExternalStore) porque el menú se desmonta y vuelve a montar al abrir y cerrar
 * formularios, y el botón tiene que seguir al hueco nuevo.
 */
let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();

/** Ref de callback del hueco en el menú inferior. */
export function registerNavActionSlot(element: HTMLElement | null): void {
  if (slot === element) return;
  slot = element;
  listeners.forEach((listener) => listener());
}

/** El menú inferior solo se ve en el teléfono (md:hidden): en pantallas anchas el botón sigue flotando. */
const PHONE_QUERY = '(max-width: 767.98px)';

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener('change', listener);
  return () => {
    listeners.delete(listener);
    query.removeEventListener('change', listener);
  };
}

/** El hueco del menú inferior, o null si el menú no está (pantallas anchas, formularios…). */
export function useNavActionSlot(): HTMLElement | null {
  return useSyncExternalStore(
    subscribe,
    () => (slot && window.matchMedia(PHONE_QUERY).matches ? slot : null),
    () => null
  );
}
