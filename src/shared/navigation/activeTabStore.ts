import { useSyncExternalStore } from 'react';
import type { SectionId } from './sections';

/**
 * Pestaña visible, fuera del estado de React (ADR 021, decisión 58).
 *
 * Antes cada vista recibía `isActive` como prop: al cambiar de pestaña se volvían a dibujar enteras la
 * que entraba y la que salía (45–125 ms en PC, varias veces más en un teléfono), aunque solo el botón
 * flotante, el botón Atrás y el reloj de Estudio dependen de ello. Ahora App avisa aquí y solo esas
 * piezas se suscriben (useSyncExternalStore): el resto de la vista no se toca al cambiar.
 */
let current: SectionId = 'schedule';
const listeners = new Set<() => void>();

/** Lo llama App antes de pintar (useLayoutEffect), así las suscripciones cambian en el mismo cuadro. */
export function setVisibleTab(tab: SectionId): void {
  if (tab === current) return;
  current = tab;
  listeners.forEach((listener) => listener());
}

export function getVisibleTab(): SectionId {
  return current;
}

export function subscribeVisibleTab(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** ¿Se ve esta pestaña? Solo vuelve a dibujar a quien lo usa cuando la respuesta cambia. */
export function useIsTabVisible(tab: SectionId): boolean {
  return useSyncExternalStore(subscribeVisibleTab, () => current === tab);
}
