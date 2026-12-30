import type { EditorView } from '@tiptap/pm/view';
import { contentBox, dropEdgeAt } from './blockDrag.ts';
import { imageFilesFrom } from './editorMedia.ts';

// Fuera de la función: el editor rehace sus manejadores en cada cambio, y solo hay un arrastre a la vez
let indicator: HTMLDivElement | null = null;

function clear(): void {
  indicator?.remove();
  indicator = null;
  document.documentElement.classList.remove('note-file-dragging');
}

/**
 * Fotos que se arrastran al apunte desde fuera (una carpeta de la PC, el explorador): una línea marca
 * entre qué bloques quedarán, igual que al mover una foto del apunte. Antes entraban justo donde caía el
 * puntero y partían el párrafo en dos.
 */
export function fileDropHandlers(insert: (view: EditorView, files: File[], pos: number | undefined) => void) {
  const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

  return {
    dragover: (view: EditorView, event: DragEvent) => {
      if (!view.editable || !hasFiles(event)) return false;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      const edge = dropEdgeAt(view, event.clientY);
      if (!edge) return true;
      if (!indicator) {
        indicator = document.createElement('div');
        indicator.className = 'note-drop-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        document.body.append(indicator);
        document.documentElement.classList.add('note-file-dragging');
      }
      const box = contentBox(view.dom);
      indicator.style.top = `${edge.y}px`;
      indicator.style.left = `${box.left}px`;
      indicator.style.width = `${box.width}px`;
      return true;
    },
    dragleave: (view: EditorView, event: DragEvent) => {
      // Pasar de un párrafo a otro también avisa «dragleave»: solo cuenta salir de la hoja
      if (!(event.relatedTarget instanceof Node) || !view.dom.contains(event.relatedTarget)) clear();
      return false;
    },
    drop: (view: EditorView, event: DragEvent) => {
      clear();
      if (!view.editable || !hasFiles(event)) return false;
      // Aunque no sean fotos: si no, el navegador abre el archivo y se sale del apunte
      event.preventDefault();
      const files = imageFilesFrom(event.dataTransfer);
      if (files.length > 0) insert(view, files, dropEdgeAt(view, event.clientY)?.pos);
      return true;
    },
  };
}
