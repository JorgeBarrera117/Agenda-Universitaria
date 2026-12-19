import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../shared/db/AppDatabase';
import { professorRepository } from '../repositories/professorRepository';
import type { CreateProfessorDTO, Professor, UpdateProfessorDTO } from '../types';

/** Valor mientras llega la primera lectura: así no se confunde «aún no se leyó» con «no hay nada». */
const LOADING: Professor[] = [];

export function useProfessors() {
  const professors = useLiveQuery(
    () => db.professors.toArray(),
    [],
    LOADING
  );

  const addProfessor = async (dto: CreateProfessorDTO) => {
    return professorRepository.create(dto);
  };

  const updateProfessor = async (id: string, dto: UpdateProfessorDTO) => {
    return professorRepository.update(id, dto);
  };

  const removeProfessor = async (id: string) => {
    return professorRepository.delete(id);
  };

  const getProfessorById = (id?: string) => {
    if (!id || !professors) return undefined;
    return professors.find((p) => p.id === id);
  };

  return {
    professors,
    isLoading: professors === LOADING,
    addProfessor,
    updateProfessor,
    removeProfessor,
    getProfessorById,
  };
}
