import type { RefObject } from 'react';
import { useEditor } from '@tiptap/react';
import { GapCursor } from '@tiptap/pm/gapcursor';
import { NodeSelection, Selection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { Capacitor } from '@capacitor/core';
import { readImageFromSystemClipboard } from '../../../shared/utils/imageClipboard';
import type { MovingMedia } from './useMoveMode';
import type { FormulaEdit } from '../types/editorToolbar';
import { revealCaretInBand } from '../utils/editorCaret';
import { dropEdgeAt } from '../utils/blockDrag';
import { findNodePos, moveBlockNodeInView } from '../utils/editorInsert';
import { imageFilesFrom, mediaKindOf, pasteLooksLikeImage } from '../utils/editorMedia';
import { fileDropHandlers } from '../utils/fileDrop';
import { noteEditorExtensions } from '../utils/noteEditorExtensions';

interface NoteTiptapEditorOptions {
  content: string;
  /** Lector de la app de Android: el mismo apunte, sin poder escribir. */
  readOnly?: boolean;
  onChange: (html: string) => void;
  placeholder: string;
  onImageError?: (message: string) => void;
  insertImageFiles: (view: EditorView, files: File[], pos?: number) => Promise<void>;
  /** La barra de formato: el cursor se mantiene por encima (o por debajo, en la PC). */
  toolbarRef: RefObject<HTMLDivElement | null>;
  /** Modo «Mover»: la foto o la nota de voz que espera su sitio nuevo. */
  movingRef: RefObject<MovingMedia | null>;
  onMoveFinished: () => void;
  showNotice: (text: string) => void;
  onEditFormula: (formula: FormulaEdit) => void;
}

/** Crea el editor TipTap del apunte: extensiones, pegar y arrastrar fotos, y el toque del modo «Mover». */
export function useNoteTiptapEditor({
  content,
  readOnly = false,
  onChange,
  placeholder,
  onImageError,
  insertImageFiles,
  toolbarRef,
  movingRef,
  onMoveFinished,
  showNotice,
  onEditFormula,
}: NoteTiptapEditorOptions) {
  return useEditor({
    // Re-render en cada transacción para que los estados activos de la barra sigan al cursor
    shouldRerenderOnTransaction: true,
    extensions: noteEditorExtensions({ placeholder, onEditFormula, readOnly }),
    editable: !readOnly,
    content,
    onCreate: ({ editor }) => {
      // Si el apunte empieza con una foto, ProseMirror la abre seleccionada: el cursor va al lado
      const { selection, tr } = editor.state;
      if (!(selection instanceof NodeSelection) || !mediaKindOf(selection.node)) return;
      const caret = selection.$from.depth === 0 ? new GapCursor(selection.$from) : Selection.findFrom(selection.$to, 1, true);
      if (caret) editor.view.dispatch(tr.setSelection(caret));
    },
    onUpdate: ({ editor }) => {
      if (!readOnly) onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        // pb-44: espacio al final para que la última línea pueda subir por encima de la barra fija
        class:
          `min-h-full flex-1 w-full py-2 px-0.5 sm:px-1 focus:outline-none text-[var(--color-md-on-surface)] text-15px sm:text-base leading-relaxed max-w-none ${readOnly ? '' : 'pb-44'}`,
        'aria-readonly': String(readOnly),
        'aria-label': 'Contenido del apunte',
      },
      // El cursor se considera "a la vista" solo si no queda bajo la cabecera fija (arriba) ni
      // bajo la barra de formato (abajo); al escribir, el editor desplaza para respetarlo
      // El cursor se mantiene entre el encabezado y la barra de formato con medidas de pantalla:
      // el cálculo propio de ProseMirror se pasaba de largo con la hoja a escala (zoom)
      handleScrollToSelection: (view) => {
        revealCaretInBand(view, toolbarRef.current);
        return true;
      },
      // Sin handleDOMEvents.click: tocar una foto la selecciona para editarla; el zoom es un botón.
      // En modo «Mover», el toque elige el sitio nuevo de la foto o la nota de voz.
      handleClick: (view, _pos, event) => {
        const moving = movingRef.current;
        if (!moving) return false;
        const from = findNodePos(view.state.doc, moving.node);
        const dom = from < 0 ? null : view.nodeDOM(from);
        const edge = dropEdgeAt(view, event.clientY, dom instanceof HTMLElement ? dom : null);
        const result = edge ? moveBlockNodeInView(view, moving.node, edge.pos) : 'missing';
        // Tocar el propio elemento no lo mueve: se sigue esperando el sitio nuevo
        if (result === 'inside') return true;
        onMoveFinished();
        if (result === 'missing') showNotice('No se encontró el elemento a mover.');
        return true;
      },
      handlePaste: (view, event) => {
        const files = imageFilesFrom(event.clipboardData);
        // En Android el archivo que arma el WebView puede llegar vacío o dañado: se lee la imagen
        // real del portapapeles con el puente nativo y el del evento queda como respaldo
        if (Capacitor.isNativePlatform() && pasteLooksLikeImage(event.clipboardData)) {
          event.preventDefault();
          void (async () => {
            let native: File | null = null;
            try {
              native = await readImageFromSystemClipboard();
            } catch (err) {
              console.warn('Lectura nativa del portapapeles:', err);
            }
            if (native) await insertImageFiles(view, [native]);
            else if (files.length > 0) await insertImageFiles(view, files);
            else onImageError?.('No hay ninguna imagen en el portapapeles.');
          })();
          return true;
        }
        if (files.length === 0) return false;
        event.preventDefault();
        void insertImageFiles(view, files);
        return true;
      },
      // Fotos que llegan de fuera; las del apunte se mueven en NoteImage (blockDrag)
      handleDOMEvents: fileDropHandlers((view, files, pos) => void insertImageFiles(view, files, pos)),
    },
  });
}
