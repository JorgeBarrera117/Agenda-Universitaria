import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Editor } from '@tiptap/react';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { Capacitor } from '@capacitor/core';
import { copyImageToSystemClipboard, readImageFromSystemClipboard } from '../../../shared/utils/imageClipboard';
import { EDIT_DRAWING_EVENT, type NoteImageAttrs } from '../extensions/NoteImage';
import type { DiagramImage } from '../utils/diagramImage';
import { parseDiagram } from '../utils/diagramModel';
import { placeImage, type ImageAlign } from '../utils/imageLayout';
import { findNodePos, placeBlockNode } from '../utils/editorInsert';
import { parseShape, type ShapeImage } from '../utils/noteShapes';
import { copyNoticeText, insertImageInView, mediaKindOf, type ImageClip } from '../utils/editorMedia';
import { placeCursorAfterImage, updateSelectedImage } from '../utils/mediaSelection';
import type { MovingMedia } from './useMoveMode';

interface SelectedMediaOptions {
  editor: Editor | null;
  insertImageFiles: (view: EditorView, files: File[], pos?: number) => Promise<void>;
  startMove: (media: MovingMedia) => void;
  showNotice: (text: string) => void;
}

/** La foto o la nota de voz seleccionada en el apunte y lo que se puede hacer con ella. */
export function useSelectedMedia({ editor, insertImageFiles, startMove, showNotice }: SelectedMediaOptions) {
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt?: string } | null>(null);
  const [imageClip, setImageClip] = useState<ImageClip | null>(null);
  // Foto abierta en el editor de fotos (la instancia del nodo permite encontrarla al guardar)
  const [editingImage, setEditingImage] = useState<PMNode | null>(null);
  // Forma nueva, o la del apunte que se está cambiando
  const [shapePicker, setShapePicker] = useState<'new' | PMNode | null>(null);
  // Diagrama nuevo, o el del apunte que se está cambiando
  const [diagramEdit, setDiagramEdit] = useState<'new' | PMNode | null>(null);
  const [isSizeMenuOpen, setIsSizeMenuOpen] = useState(false);
  const sizeMenuRef = useRef<HTMLDivElement>(null);

  // Menú de tamaño de la foto: se cierra al tocar fuera o con Escape
  useEffect(() => {
    if (!isSizeMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (sizeMenuRef.current?.contains(target) || target?.closest('[aria-label="Tamaño de la imagen"]')) return;
      setIsSizeMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsSizeMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isSizeMenuOpen]);

  /** Abre el editor que corresponde a la imagen: el de diagramas, el de formas o ninguno (false). */
  const openDrawing = useCallback((node: PMNode): boolean => {
    if (parseDiagram(node.attrs.diagram)) setDiagramEdit(node);
    else if (parseShape(node.attrs.shape)) setShapePicker(node);
    else return false;
    return true;
  }, []);

  // El lápiz de la barrita que sale sobre una forma o un diagrama
  useEffect(() => {
    if (!editor) return;
    const { dom } = editor.view;
    const onEdit = () => {
      const { selection } = editor.state;
      if (selection instanceof NodeSelection) openDrawing(selection.node);
    };
    dom.addEventListener(EDIT_DRAWING_EVENT, onEdit);
    return () => dom.removeEventListener(EDIT_DRAWING_EVENT, onEdit);
  }, [editor, openDrawing]);

  // Inserta la imagen comprimida exactamente en la posición del cursor
  const handleImageInsert = async (e: ChangeEvent<HTMLInputElement>) => {
    // De la galería pueden llegar varias a la vez: van una debajo de otra, en el orden elegido
    const files = Array.from(e.target.files ?? []);
    if (!editor || files.length === 0) return;

    try {
      await insertImageFiles(editor.view, files);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  // Foto o nota de voz seleccionada (NodeSelection) y si tiene bloques vecinos para moverla
  const state = editor?.state;
  const selection = state?.selection;
  const selectedMedia = selection instanceof NodeSelection && mediaKindOf(selection.node) ? selection : null;
  const mediaKind = selectedMedia ? mediaKindOf(selectedMedia.node) : null;
  const selectedImage = mediaKind === 'image' ? selectedMedia : null;
  const imageAttrs = selectedImage ? (selectedImage.node.attrs as NoteImageAttrs) : null;
  const selectedShape = parseShape(imageAttrs?.shape);
  const isDiagram = Boolean(imageAttrs?.diagram);
  const mediaPos = state && selectedMedia ? state.doc.resolve(selectedMedia.from) : null;
  const mediaIndex = mediaPos?.index() ?? 0;
  const mediaParent = mediaPos?.parent ?? null;
  const canMoveUp = Boolean(selectedMedia) && mediaIndex > 0;
  const canMoveDown = Boolean(mediaParent) && mediaIndex < (mediaParent?.childCount ?? 0) - 1;

  const currentImageClip = (): ImageClip | null => {
    if (!imageAttrs) return null;
    return { src: imageAttrs.src, alt: imageAttrs.alt ?? undefined };
  };

  const setImageAlign = (align: ImageAlign) => {
    if (!editor || !imageAttrs) return;
    // Al pasar a un lado se reduce (si era grande) para que el texto quepa al lado
    updateSelectedImage(editor, { ...placeImage(imageAttrs, { align }) });
  };

  const startMoving = () => {
    if (!selectedMedia || !mediaKind) return;
    setIsSizeMenuOpen(false);
    startMove({ node: selectedMedia.node, kind: mediaKind });
  };

  /** Guarda la foto editada en el mismo sitio, con su tamaño y posición. */
  const saveEditedImage = (dataUrl: string) => {
    const target = editingImage;
    setEditingImage(null);
    if (!editor || !target) return;
    const { state, view } = editor;
    const pos = findNodePos(state.doc, target);
    if (pos < 0) {
      showNotice('La foto ya no está en el apunte.');
      return;
    }
    const tr = state.tr.setNodeMarkup(pos, undefined, { ...target.attrs, src: dataUrl });
    tr.setSelection(NodeSelection.create(tr.doc, pos));
    view.dispatch(tr);
    showNotice('Foto editada.');
  };

  const saveShape = (attrs: ShapeImage) => {
    const target = shapePicker;
    setShapePicker(null);
    if (target) placeDrawing(target, attrs, 45);
  };

  const saveDiagram = ({ width, ...attrs }: DiagramImage) => {
    const target = diagramEdit;
    setDiagramEdit(null);
    if (target) placeDrawing(target, attrs, width);
  };

  /** Pone el dibujo nuevo en el cursor, o cambia el que se estaba editando; queda seleccionado. */
  const placeDrawing = (target: 'new' | PMNode, attrs: ShapeImage | Omit<DiagramImage, 'width'>, width: number) => {
    if (!editor) return;
    const { state, view } = editor;
    const tr = state.tr;
    let pos: number;
    if (target === 'new') pos = placeBlockNode(tr, state.schema.nodes.image.create({ ...attrs, width }));
    else {
      pos = findNodePos(state.doc, target);
      if (pos >= 0) tr.setNodeMarkup(pos, undefined, { ...target.attrs, ...attrs });
    }
    if (pos >= 0) view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)).scrollIntoView());
  };

  /**
   * Copiar/cortar: la foto va al portapapeles del sistema (WhatsApp, otras apps) y además a un
   * búfer interno para "Pegar imagen" dentro del editor. El aviso dice la verdad sobre dónde quedó.
   */
  const copySelectedImage = async (removeAfter: boolean) => {
    const clip = currentImageClip();
    if (!editor || !clip) return;
    setImageClip(clip);
    const verb = removeAfter ? 'cortada' : 'copiada';
    // La copia arranca dentro del toque (en la web lo exige el navegador) y la foto se borra ya:
    // si se borrara tras el await, un toque en otro sitio cambiaría la selección y se borraría
    // otro contenido
    const systemCopy = copyImageToSystemClipboard(clip.src);
    if (removeAfter) editor.chain().focus().deleteSelection().run();
    showNotice('Copiando imagen…');
    showNotice(copyNoticeText(verb, await systemCopy));
  };

  const deselectMedia = () => {
    if (!editor) return;
    setIsSizeMenuOpen(false);
    placeCursorAfterImage(editor);
  };

  const pasteImage = async () => {
    if (!editor) return;
    if (Capacitor.isNativePlatform()) {
      try {
        const file = await readImageFromSystemClipboard();
        if (file) {
          await insertImageFiles(editor.view, [file]);
          return;
        }
      } catch (err) {
        console.warn('No se pudo leer el portapapeles del teléfono:', err);
      }
    }
    if (imageClip) {
      insertImageInView(editor.view, imageClip.src, imageClip.alt ?? 'Imagen');
      return;
    }
    showNotice('No hay ninguna imagen en el portapapeles. Copia una foto primero.');
  };

  return {
    selectedMedia,
    mediaKind,
    selectedImage,
    imageAttrs,
    canMoveUp,
    canMoveDown,
    zoomedImage,
    setZoomedImage,
    imageClip,
    setImageClip,
    editingImage,
    setEditingImage,
    selectedShape,
    shapePicker,
    setShapePicker,
    saveShape,
    isDiagram,
    diagramEdit,
    setDiagramEdit,
    saveDiagram,
    openDrawing,
    isSizeMenuOpen,
    setIsSizeMenuOpen,
    sizeMenuRef,
    handleImageInsert,
    currentImageClip,
    setImageAlign,
    startMoving,
    saveEditedImage,
    copySelectedImage,
    deselectMedia,
    pasteImage,
  };
}

export type SelectedMedia = ReturnType<typeof useSelectedMedia>;
