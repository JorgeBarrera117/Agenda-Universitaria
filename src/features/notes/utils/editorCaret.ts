import { NodeSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

/**
 * Márgenes que el cursor debe guardar al desplazarse: arriba la cabecera fija del editor (~80 px)
 * y abajo la barra de formato con su pie (~100 px) más un respiro para leer lo que se escribe.
 */
const CARET_SCROLL_MARGIN = { top: 96, bottom: 185, left: 0, right: 0 };
/** PC: alto de la barra de estado inferior más aire, para que el cursor no quede debajo. */
const DESKTOP_STATUS_BAR_SPACE = 64;

/**
 * Lleva el cursor a la franja visible: debajo del encabezado fijo y encima de la barra de formato
 * (que puede estar sobre el teclado). Usa coordenadas de pantalla, así sirve también con la hoja a
 * escala (zoom CSS), donde el desplazamiento de ProseMirror y el del sistema se pasaban de largo.
 */
export function revealCaretInBand(view: EditorView, toolbar: HTMLElement | null): void {
  let caret: { top: number; bottom: number };
  try {
    caret = view.coordsAtPos(view.state.selection.head);
  } catch {
    return;
  }
  const viewport = window.visualViewport;
  const visibleTop = viewport ? viewport.offsetTop : 0;
  const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
  const toolbarRect = toolbar?.getBoundingClientRect();
  // PC: la cinta está arriba (acoplada bajo la barra de título) y abajo queda la barra de estado
  const toolbarOnTop = Boolean(toolbarRect && toolbarRect.bottom < (visibleTop + visibleBottom) / 2);
  const bandTop = toolbarOnTop && toolbarRect ? toolbarRect.bottom + 16 : visibleTop + CARET_SCROLL_MARGIN.top;
  const toolbarTop = toolbarRect ? toolbarRect.top : visibleBottom - CARET_SCROLL_MARGIN.bottom;
  const bandBottom = toolbarOnTop ? visibleBottom - DESKTOP_STATUS_BAR_SPACE : Math.min(visibleBottom, toolbarTop) - 24;
  // Pantalla demasiado baja para una franja útil: no se pelea con el sistema
  if (bandBottom - bandTop < 40) return;
  // Una foto o nota de voz seleccionada: si ya se ve un buen trozo, la página no se mueve; si no, su comienzo
  const { selection } = view.state;
  if (selection instanceof NodeSelection) {
    const dom = view.nodeDOM(selection.from);
    if (dom instanceof HTMLElement) {
      const rect = dom.getBoundingClientRect();
      const visible = Math.min(rect.bottom, bandBottom) - Math.max(rect.top, bandTop);
      if (visible < Math.min(rect.height, 96)) window.scrollBy({ top: rect.top - bandTop - 64 });
      return;
    }
  }
  if (caret.bottom > bandBottom) window.scrollBy({ top: caret.bottom - bandBottom });
  else if (caret.top < bandTop) window.scrollBy({ top: caret.top - bandTop });
}
