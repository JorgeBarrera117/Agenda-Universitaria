/**
 * Ortografía del menú del clic derecho de los apuntes.
 *
 * El editor de la PC tiene su propio menú (ADR 016) y eso tapaba el del sistema, que es el que trae las
 * sugerencias del corrector. En la app de Windows, las sugerencias del corrector solo llegan al proceso
 * principal con el clic derecho; este se las pasa al editor (ver `routeContextMenu` en electron/main.cjs).
 * En el navegador no hay forma de pedirlas: ahí Mayús + clic derecho abre el menú del navegador.
 */

export interface TextContextMenuInfo {
  /** La palabra bajo el puntero que el corrector marca, o '' si no hay ninguna. */
  misspelledWord: string;
  /** Hasta cinco palabras para reemplazarla (puede venir vacía). */
  suggestions: string[];
}

/** Marca que pide al proceso principal las sugerencias en lugar de abrir el menú del sistema. */
const OWN_MENU_ATTR = 'data-own-context-menu';

/** ¿El clic derecho trae las sugerencias del corrector? Solo en la app de Windows. */
export function hasSpellingContextMenu(): boolean {
  return typeof window !== 'undefined' && typeof window.electronAPI?.onTextContextMenu === 'function';
}

/**
 * Llamar en el manejador de «contextmenu» del elemento con menú propio, SIN cancelar el evento:
 * así el sistema calcula las sugerencias y llegan a `onTextContextMenu` en vez de abrir su menú.
 */
export function requestSpellingContextMenu(): void {
  document.documentElement.setAttribute(OWN_MENU_ATTR, '');
}

/** Escucha las sugerencias de cada clic derecho pedido. Devuelve la función para dejar de escuchar. */
export function onTextContextMenu(callback: (info: TextContextMenuInfo) => void): () => void {
  const api = typeof window !== 'undefined' ? window.electronAPI : undefined;
  if (!api?.onTextContextMenu) return () => undefined;
  return api.onTextContextMenu(callback);
}

/** Agrega la palabra al diccionario del corrector, para que deje de marcarla. */
export async function addWordToDictionary(word: string): Promise<boolean> {
  const api = typeof window !== 'undefined' ? window.electronAPI : undefined;
  if (!api?.addWordToDictionary) return false;
  try {
    return await api.addWordToDictionary(word);
  } catch {
    return false;
  }
}
