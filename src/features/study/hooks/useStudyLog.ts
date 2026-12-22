import { useLiveQuery } from 'dexie-react-hooks';
import { studyRepository } from '../repositories/studyRepository';
import type { StudySession } from '../types';

const NONE: StudySession[] = [];

type Undo = () => Promise<void>;

/**
 * Todas las sesiones del Registro de estudio, en vivo y de la más reciente a la más antigua. Agregar,
 * editar y eliminar devuelven cómo deshacerlo (componente → hook → repositorio → Dexie).
 */
export function useStudyLog() {
  const sessions = useLiveQuery(() => studyRepository.all(), [], NONE);
  return {
    sessions,
    addSession: async (session: Omit<StudySession, 'id'>): Promise<Undo> => {
      const saved = await studyRepository.add(session);
      return () => studyRepository.delete(saved.id);
    },
    updateSession: async (before: StudySession, changes: Omit<StudySession, 'id'>): Promise<Undo> => {
      await studyRepository.restore({ ...changes, id: before.id });
      return () => studyRepository.restore(before);
    },
    deleteSession: async (session: StudySession): Promise<Undo> => {
      await studyRepository.delete(session.id);
      return () => studyRepository.restore(session);
    },
  };
}
