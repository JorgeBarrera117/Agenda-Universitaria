import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../shared/db/AppDatabase';
import { subjectRepository } from '../repositories/subjectRepository';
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

  const removeSubject = async (id: string) => {
    return subjectRepository.delete(id);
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
