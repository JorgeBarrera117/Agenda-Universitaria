import type { Editor } from '@tiptap/react';
import {
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  Copy,
  Edit2,
  Move,
  Scaling,
  Scissors,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import type { SelectedMedia } from '../hooks/useSelectedMedia';
import type { ToolbarAction } from '../types/editorToolbar';
import { moveSelectedMedia } from './mediaSelection';

/** Acciones del apartado «Formato de imagen» (o «Formato de nota de voz») para lo que está seleccionado. */
export function buildMediaActions(editor: Editor, media: SelectedMedia, showNotice: (text: string) => void): ToolbarAction[] {
  const { mediaKind, selectedImage, imageAttrs, canMoveUp, canMoveDown, setEditingImage, isSizeMenuOpen, setIsSizeMenuOpen, setZoomedImage } = media;
  const { currentImageClip, setImageAlign, startMoving, copySelectedImage } = media;

  const moveActions: ToolbarAction[] = [
    { id: 'move', label: 'Mover a otro sitio del texto', icon: Move, run: startMoving },
    { id: 'up', label: 'Subir un bloque', icon: ArrowUp, run: () => moveSelectedMedia(editor, -1), disabled: !canMoveUp },
    { id: 'down', label: 'Bajar un bloque', icon: ArrowDown, run: () => moveSelectedMedia(editor, 1), disabled: !canMoveDown },
  ];

  const imageActions: ToolbarAction[] = [
    {
      id: 'edit',
      label: 'Editar foto (recortar, girar, dibujar, texto)',
      icon: Edit2,
      run: () => {
        if (!selectedImage) return;
        setIsSizeMenuOpen(false);
        setEditingImage(selectedImage.node);
      },
    },
    ...moveActions,
    {
      id: 'size',
      label: 'Tamaño de la imagen',
      icon: Scaling,
      run: () => setIsSizeMenuOpen((open) => !open),
      isActive: isSizeMenuOpen,
    },
    {
      id: 'align-left',
      label: 'A la izquierda, con el texto al lado',
      icon: AlignHorizontalJustifyStart,
      run: () => setImageAlign('left'),
      isActive: imageAttrs?.align === 'left',
    },
    {
      id: 'align-center',
      label: 'Centrada, sola en su línea',
      icon: AlignHorizontalJustifyCenter,
      run: () => setImageAlign('center'),
      isActive: imageAttrs?.align === 'center',
    },
    {
      id: 'align-right',
      label: 'A la derecha, con el texto al lado',
      icon: AlignHorizontalJustifyEnd,
      run: () => setImageAlign('right'),
      isActive: imageAttrs?.align === 'right',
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
      label: 'Eliminar imagen',
      icon: Trash2,
      run: () => {
        setIsSizeMenuOpen(false);
        editor.chain().focus().deleteSelection().run();
        showNotice('Imagen eliminada.');
      },
    },
  ];

  const voiceNoteActions: ToolbarAction[] = [
    ...moveActions,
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

  return mediaKind === 'image' ? imageActions : voiceNoteActions;
}
