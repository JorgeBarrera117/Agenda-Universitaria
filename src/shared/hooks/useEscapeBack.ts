import { useEffect } from 'react';
import { backButtonManager } from '../services/backButtonManager';

/** Pantallas y paneles con flecha de volver (PageHeader, DetailPanel): donde Escape significa «atrás». */
const PAGE_SELECTOR = '[data-page-back]';
/** Lo que se abre encima y atiende su propio Escape. */
const OVERLAY_SELECTOR = '[role="dialog"][aria-modal="true"], [role="menu"], [role="listbox"]';

const isShown = (element: Element) => element.checkVisibility();

/** Un diálogo, menú o lista abiertos. La Sala Local es un diálogo, pero también una pantalla con su flecha. */
const hasOverlay = () =>
  [...document.querySelectorAll(OVERLAY_SELECTOR)].some((element) => isShown(element) && !element.querySelector(PAGE_SELECTOR));

/** Donde Escape ya significa otra cosa: el texto de un apunte o un buscador con algo escrito. */
const ownsEscape = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || (target instanceof HTMLInputElement && target.type === 'search' && target.value !== ''));

/**
 * PC: Escape hace lo mismo que la flecha de volver en cualquier ficha, formulario, Ajustes o panel. Usa la
 * misma pila que el botón Atrás de Android, así que una pantalla nueva con PageHeader ya lo tiene.
 */
export function useEscapeBack() {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat || ownsEscape(event.target)) return;
      // Se mira antes de que nadie lo atienda: después, el diálogo que se cierra ya no estaría
      if (hasOverlay()) return;
      // Y se actúa al final, por si otro lo atendió (preventDefault)
      window.setTimeout(() => {
        if (event.defaultPrevented) return;
        if ([...document.querySelectorAll(PAGE_SELECTOR)].some(isShown)) void backButtonManager.handleBackPress();
      });
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);
}
