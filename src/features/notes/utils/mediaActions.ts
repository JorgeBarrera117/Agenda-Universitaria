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
  ZoomIn,
} from 'lucide-react';
import type { SelectedMedia } from '../hooks/useSelectedMedia';
import type { ToolbarAction, ToolbarGroup } from '../types/editorToolbar';
import { hasTextBeside, toggleTextBeside } from './imageLayout';
import { ImageCenterIcon, ImageLeftIcon, ImageRightIcon, TextBesideIcon } from './imageLayoutIcons';
import { moveSelectedMedia, updateSelectedImage } from './mediaSelection';

/** Grupos de acciones del apartado «Formato de imagen» (o «Formato de nota de voz») para lo que está seleccionado. */
export function buildMediaActions(editor: Editor, media: SelectedMedia, showNotice: (text: string) => void): ToolbarGroup[] {
  const { mediaKind, selectedImage, imageAttrs, canMoveUp, canMoveDown, setEditingImage, isSizeMenuOpen, setIsSizeMenuOpen, setZoomedImage } = media;
  const { selectedShape, setShapePicker } = media;
  const { currentImageClip, setImageAlign, startMoving, copySelectedImage } = media;

  const moveActions: ToolbarAction[] = [
    { id: 'move', label: 'Mover: toca luego el sitio nuevo en el texto', icon: Move, run: startMoving },
    { id: 'up', label: 'Subir un párrafo (Alt + ↑)', icon: ArrowUp, run: () => moveSelectedMedia(editor, -1), disabled: !canMoveUp },
    { id: 'down', label: 'Bajar un párrafo (Alt + ↓)', icon: ArrowDown, run: () => moveSelectedMedia(editor, 1), disabled: !canMoveDown },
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
      label: selectedShape ? 'Editar forma y color' : 'Editar foto (recortar, girar, dibujar, texto)',
      shortLabel: 'Editar',
      icon: selectedShape ? Shapes : Edit2,
      run: () => {
        if (!selectedImage) return;
        setIsSizeMenuOpen(false);
        if (selectedShape) setShapePicker(selectedImage.node);
        else setEditingImage(selectedImage.node);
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
      label: selectedShape ? 'Eliminar forma' : 'Eliminar imagen',
      icon: Trash2,
      run: () => {
        setIsSizeMenuOpen(false);
        editor.chain().focus().deleteSelection().run();
        showNotice(selectedShape ? 'Forma eliminada.' : 'Imagen eliminada.');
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
  return [
    { label: 'Posición', actions: positionActions },
    { label: 'Tamaño', actions: sizeActions },
    moveGroup,
    { label: selectedShape ? 'Forma' : 'Foto', actions: imageActions },
  ];
}
