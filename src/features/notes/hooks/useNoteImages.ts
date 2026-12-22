import { useLiveQuery } from 'dexie-react-hooks';
import { noteImageRepository } from '../repositories/noteImageRepository';

export function useNoteImages(noteId?: string) {
  const images = useLiveQuery(
    async () => (noteId ? noteImageRepository.getByNoteId(noteId) : []),
    [noteId]
  );

  const addImage = async (file: File) => {
    if (!noteId) throw new Error('Se requiere un ID de apunte para vincular la imagen.');
    return noteImageRepository.addFromFile(noteId, file);
  };

  /** Elimina la foto. Devuelve cómo deshacerlo. */
  const removeImage = async (id: string): Promise<(() => Promise<void>) | undefined> => {
    const image = await noteImageRepository.getById(id);
    await noteImageRepository.delete(id);
    return image && (() => noteImageRepository.restore(image));
  };

  return {
    images: images ?? [],
    isLoading: images === undefined,
    addImage,
    removeImage,
  };
}

/** Cuántas fotos adjuntas tiene cada apunte (por su id), para el indicador de las tarjetas. */
export function useNoteImageCounts(): Record<string, number> | undefined {
  return useLiveQuery(async () => {
    try {
      return await noteImageRepository.countByNote();
    } catch (err) {
      console.warn('Error al consultar conteo de imágenes:', err);
      return {};
    }
  }, []);
}
