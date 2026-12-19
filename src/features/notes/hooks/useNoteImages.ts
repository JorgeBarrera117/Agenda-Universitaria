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

  const removeImage = async (id: string) => {
    return noteImageRepository.delete(id);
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
