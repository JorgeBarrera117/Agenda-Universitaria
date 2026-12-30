import type { Editor } from '@tiptap/react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  Copy,
  Edit2,
  Move,
  Scaling,
  Scissors,
  Shapes,
  Trash2,
  Workflow,
  ZoomIn,
} from 'lucide-react';
import type { SelectedMedia } from '../hooks/useSelectedMedia';
import type { ToolbarAction, ToolbarGroup } from '../types/editorToolbar';
import { hasTextBeside, toggleTextBeside } from './imageLayout';
import { ImageCenterIcon, ImageLeftIcon, ImageRightIcon, TextBesideIcon } from './imageLayoutIcons';
import { offWhen } from './optionHelp';
import { moveSelectedMedia, updateSelectedImage } from './mediaSelection';

/** Grupos de acciones del apartado «Formato de imagen» (o «Formato de nota de voz») para lo que está seleccionado. */
export function buildMediaActions(editor: Editor, media: SelectedMedia, showNotice: (text: string) => void): ToolbarGroup[] {
  const { mediaKind, selectedImage, imageAttrs, canMoveUp, canMoveDown, setEditingImage, isSizeMenuOpen, setIsSizeMenuOpen, setZoomedImage } = media;
  const { selectedShape, isDiagram, openDrawing } = media;
  const drawingName = isDiagram ? 'diagrama' : 'forma';
  const isDrawing = isDiagram || Boolean(selectedShape);
  const { currentImageClip, setImageAlign, startMoving, copySelectedImage } = media;

  const moveActions: ToolbarAction[] = [
    { id: 'move', label: 'Mover: toca luego el sitio nuevo en el texto', icon: Move, run: startMoving },
    { id: 'up', label: 'Subir un párrafo (Alt + ↑)', icon: ArrowUp, run: () => moveSelectedMedia(editor, -1), ...offWhen(!canMoveUp, 'Ya está al principio del apunte.') },
    { id: 'down', label: 'Bajar un párrafo (Alt + ↓)', icon: ArrowDown, run: () => moveSelectedMedia(editor, 1), ...offWhen(!canMoveDown, 'Ya está al final del apunte.') },
  ];

  const positionActions: ToolbarAction[] = [
    { id: 'align-left', label: 'A la izquierda', icon: ImageLeftIcon, run: () => setImageAlign('left'), isActive: imageAttrs?.align === 'left' },
    { id: 'align-center', label: 'Al centro', icon: ImageCenterIcon, run: () => setImageAlign('center'), isActive: imageAttrs?.align === 'center' },
    { id: 'align-right', label: 'A la derecha', icon: ImageRightIcon, run: () => setImageAlign('right'), isActive: imageAttrs?.align === 'right' },
    {
      id: 'beside',
      label: 'Texto al lado de la foto',
      shortLabel: 'Texto al lado',
      icon: TextBesideIcon,
      run: () => {
        if (imageAttrs) updateSelectedImage(editor, { ...toggleTextBeside(imageAttrs) });
      },
      isActive: imageAttrs ? hasTextBeside(imageAttrs) : false,
    },
  ];
  const sizeActions: ToolbarAction[] = [
    {
      id: 'size',
      label: 'Tamaño de la imagen',
      shortLabel: imageAttrs?.width ? `${imageAttrs.width} %` : 'Original',
      icon: Scaling,
      run: () => setIsSizeMenuOpen((open) => !open),
      isActive: isSizeMenuOpen,
    },
  ];
  const imageActions: ToolbarAction[] = [
    {
      id: 'edit',
      label: isDiagram ? 'Editar diagrama' : selectedShape ? 'Editar forma y color' : 'Editar foto (recortar, girar, dibujar, texto)',
      shortLabel: 'Editar',
      icon: isDiagram ? Workflow : selectedShape ? Shapes : Edit2,
      run: () => {
        if (!selectedImage) return;
        setIsSizeMenuOpen(false);
        if (!openDrawing(selectedImage.node)) setEditingImage(selectedImage.node);
      },
    },
    {
      id: 'zoom',
      label: 'Ampliar imagen',
      icon: ZoomIn,
      run: () => {
        const clip = currentImageClip();
        if (clip) setZoomedImage({ src: clip.src, alt: clip.alt || 'Foto del apunte' });
      },
    },
    { id: 'copy', label: 'Copiar imagen', icon: Copy, run: () => void copySelectedImage(false) },
    { id: 'cut', label: 'Cortar imagen', icon: Scissors, run: () => void copySelectedImage(true) },
    {
      id: 'delete',
      label: isDrawing ? `Eliminar ${drawingName}` : 'Eliminar imagen',
      icon: Trash2,
      danger: true,
      run: () => {
        setIsSizeMenuOpen(false);
        editor.chain().focus().deleteSelection().run();
        showNotice(isDiagram ? 'Diagrama eliminado.' : selectedShape ? 'Forma eliminada.' : 'Imagen eliminada.');
      },
    },
  ];

  const voiceNoteActions: ToolbarAction[] = [
    {
      id: 'remove',
      label: 'Quitar del texto (la grabación queda en «Notas de voz»)',
      icon: ArrowDownToLine,
      run: () => {
        editor.chain().focus().deleteSelection().run();
        showNotice('Nota de voz quitada del texto: sigue en «Notas de voz», encima del apunte.');
      },
    },
  ];

  const moveGroup: ToolbarGroup = { label: 'Mover', actions: moveActions };
  if (mediaKind !== 'image') return [moveGroup, { label: 'Nota de voz', actions: voiceNoteActions }];
  const imageGroup: ToolbarGroup = { label: isDiagram ? 'Diagrama' : selectedShape ? 'Forma' : 'Foto', actions: imageActions };
  const layoutGroups: ToolbarGroup[] = [{ label: 'Posición', actions: positionActions }, { label: 'Tamaño', actions: sizeActions }, moveGroup];
  // De un diagrama lo primero es volver a abrirlo
  return isDiagram ? [imageGroup, ...layoutGroups] : [...layoutGroups, imageGroup];
}
