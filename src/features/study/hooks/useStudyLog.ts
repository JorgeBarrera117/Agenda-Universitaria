import { useLiveQuery } from 'dexie-react-hooks';
import { studyRepository } from '../repositories/studyRepository';
import type { StudySession } from '../types';

const NONE: StudySession[] = [];

/**
 * Todas las sesiones del Registro de estudio, en vivo y de la más reciente a la más antigua. Borrar
 * una y deshacerlo pasa por el repositorio (componente → hook → repositorio → Dexie).
 */
export function useStudyLog() {
  const sessions = useLiveQuery(() => studyRepository.all(), [], NONE);
  return {
    sessions,
    deleteSession: (id: string) => studyRepository.delete(id),
    restoreSession: (session: StudySession) => studyRepository.restore(session),
  };
}
