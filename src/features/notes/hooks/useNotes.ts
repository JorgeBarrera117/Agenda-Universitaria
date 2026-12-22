import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../shared/db/AppDatabase';
import { noteRepository } from '../repositories/noteRepository';
import { noteImageRepository } from '../repositories/noteImageRepository';
import { noteAudioRepository } from '../repositories/noteAudioRepository';
import type { CreateNoteDTO, Note, UpdateNoteDTO } from '../types';
import { choiceToSubjectId, subjectIdToChoice } from '../utils/personalNotes';

/** Valor mientras llega la primera lectura: así no se confunde «aún no se leyó» con «no hay nada». */
const LOADING: Note[] = [];

/** Un apunte por id (estable: se puede usar en dependencias de efectos). */
const getNote = (id: string) => noteRepository.getById(id);

export function useNotes(subjectFilterId?: string) {
  const notes = useLiveQuery(
    async () => {
      let queryCollection = db.notes.toCollection();

      // 'all' = todos; 'personal' = los que no tienen materia (subjectId '')
      if (subjectFilterId && subjectFilterId !== 'all') {
        queryCollection = db.notes.where('subjectId').equals(choiceToSubjectId(subjectFilterId));
      }

      const result = await queryCollection.toArray();
      return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    [subjectFilterId],
    LOADING
  );

  const addNote = async (dto: CreateNoteDTO) => {
    return noteRepository.create(dto);
  };

  const updateNote = async (id: string, dto: UpdateNoteDTO) => {
    return noteRepository.update(id, dto);
  };

  /** Elimina el apunte con sus fotos y notas de voz. Devuelve cómo deshacerlo. */
  const removeNote = async (id: string): Promise<(() => Promise<void>) | undefined> => {
    const [note, images, audios] = await Promise.all([
      noteRepository.getById(id),
      noteImageRepository.getByNoteId(id),
      noteAudioRepository.getByNoteId(id),
    ]);
    await noteRepository.delete(id);
    return note && (() => noteRepository.restore(note, images, audios));
  };

  return {
    notes,
    isLoading: notes === LOADING,
    addNote,
    updateNote,
    removeNote,
    getNote,
  };
}

const NO_COUNTS: { total: number; byChoice: ReadonlyMap<string, number> } = { total: 0, byChoice: new Map() };

/** Cuántos apuntes hay en total y por materia, sin depender del filtro ni de la búsqueda. */
export function useNoteCounts() {
  return useLiveQuery(
    async () => {
      const keys = await db.notes.orderBy('subjectId').keys();
      const byChoice = new Map<string, number>();
      keys.forEach((key) => {
        const choice = subjectIdToChoice(String(key));
        byChoice.set(choice, (byChoice.get(choice) ?? 0) + 1);
      });
      return { total: keys.length, byChoice };
    },
    [],
    NO_COUNTS
  );
}
