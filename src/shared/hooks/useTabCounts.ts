import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/AppDatabase';
import { useTodayKey } from '../../features/agenda/hooks/useTodayKey';
import { documentRepository } from '../../features/subjects/repositories/documentRepository';

export interface TabCounts {
  subjectCount: number;
  professorsCount: number;
  notesCount: number;
  documentsCount: number;
  /** Agenda: tareas vencidas más lo pendiente de hoy (insignia roja). */
  agendaDueCount: number;
}

/**
 * Contadores para los badges de Navbar y BottomNav. Usa count() del motor de IndexedDB (las
 * materias se filtran para excluir las archivadas: son pocas y livianas), así que
 * no hidrata objetos de dominio ni blobs. Cada consulta devuelve un número primitivo: editar un
 * apunte vuelve a contar, pero si la cifra no cambia React descarta la actualización y el layout
 * no se re-renderiza.
 */
export function useTabCounts(): TabCounts {
  const subjectCount = useLiveQuery(() => db.subjects.filter((subject) => !subject.isArchived).count(), [], 0);
  const professorsCount = useLiveQuery(() => db.professors.count(), [], 0);
  const notesCount = useLiveQuery(() => db.notes.count(), [], 0);
  const documentsCount = useLiveQuery(() => documentRepository.queryCount(), [], 0);
  const todayKey = useTodayKey();
  const agendaDueCount = useLiveQuery(
    () =>
      db.agendaEvents
        .where('date')
        .belowOrEqual(todayKey)
        .filter((e) => !e.done && e.type !== 'holiday' && (e.date === todayKey || e.type === 'task'))
        .count(),
    [todayKey],
    0
  );

  return { subjectCount, professorsCount, notesCount, documentsCount, agendaDueCount };
}
