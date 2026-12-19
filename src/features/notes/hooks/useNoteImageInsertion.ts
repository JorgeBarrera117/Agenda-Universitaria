import { useCallback, useRef, useState } from 'react';
import type { EditorView } from '@tiptap/pm/view';
import { blobToDataUrl } from '../../../shared/utils/imageClipboard';
import { compressImage } from '../utils/imageCompression';
import { insertImageInView } from '../utils/editorMedia';

/** Fotos que entran al apunte: por la cámara, la galería, al pegar o al arrastrar. */
export function useNoteImageInsertion(onImageError?: (message: string) => void) {
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  /**
   * Comprime e inserta fotos que llegan como archivo (pegar, arrastrar o el botón "Pegar imagen").
   * TipTap solo sabe pegar imágenes que vienen como HTML; las del portapapeles de Android llegan
   * como archivo y antes se ignoraban.
   */
  const insertImageFiles = async (view: EditorView, files: File[], pos?: number) => {
    setIsProcessingImage(true);
    try {
      for (const [index, file] of files.entries()) {
        try {
          const { blob } = await compressImage(file);
          insertImageInView(view, await blobToDataUrl(blob), file.name || 'Imagen pegada', index === 0 ? pos : undefined);
        } catch (err: unknown) {
          // El tipo y el tamaño de lo recibido permiten diagnosticar el fallo desde una captura
          const reason = err instanceof Error ? err.message : String(err);
          const kb = Math.max(1, Math.round(file.size / 1024));
          onImageError?.(`No se pudo insertar la imagen: ${reason} (${file.type || 'sin tipo'}, ${kb} KB).`);
        }
      }
    } finally {
      setIsProcessingImage(false);
    }
  };

  const openCamera = useCallback(() => cameraInputRef.current?.click(), []);
  const openGallery = useCallback(() => galleryInputRef.current?.click(), []);

  return { isProcessingImage, insertImageFiles, cameraInputRef, galleryInputRef, openCamera, openGallery };
}
