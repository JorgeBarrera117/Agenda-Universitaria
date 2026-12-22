import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../shared/db/AppDatabase';
import { restoreSubjectSnapshot, snapshotSubject, subjectRepository } from '../repositories/subjectRepository';
import type { CreateSubjectDTO, Subject, UpdateSubjectDTO } from '../types';

/** Valor mientras llega la primera lectura: así no se confunde «aún no se leyó» con «no hay nada». */
const LOADING: Subject[] = [];

export function useSubjects() {
  const subjects = useLiveQuery(
    () => db.subjects.toArray(),
    [],
    LOADING
  );

  const addSubject = async (dto: CreateSubjectDTO) => {
    return subjectRepository.create(dto);
  };

  const updateSubject = async (id: string, dto: UpdateSubjectDTO) => {
    return subjectRepository.update(id, dto);
  };

  /** Elimina la materia con sus clases y apuntes. Devuelve cómo deshacerlo: vuelve todo con los mismos id. */
  const removeSubject = async (id: string): Promise<(() => Promise<void>) | undefined> => {
    const snapshot = await snapshotSubject(id);
    if (!snapshot) return undefined;
    await subjectRepository.delete(id);
    return () => restoreSubjectSnapshot(snapshot);
  };

  const getSubjectById = (id?: string) => {
    if (!id) return undefined;
    return subjects.find((s) => s.id === id);
  };

  return {
    subjects,
    isLoading: subjects === LOADING,
    addSubject,
    updateSubject,
    removeSubject,
    getSubjectById,
  };
}
