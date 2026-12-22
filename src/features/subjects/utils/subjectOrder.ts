import type { Subject } from '../types/index.ts';

const byName = (a: Subject, b: Subject) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base', numeric: true });

/** Las materias en curso, por nombre: cada una está siempre en el mismo sitio. */
export function sortActiveSubjects(subjects: readonly Subject[]): Subject[] {
  return subjects.filter((subject) => !subject.isArchived).sort(byName);
}

/** El historial: primero el semestre más reciente («Semestre 2026-II» antes que «Semestre 2026-I»). */
export function sortArchivedSubjects(subjects: readonly Subject[]): Subject[] {
  return subjects
    .filter((subject) => subject.isArchived)
    .sort((a, b) => (b.semester ?? '').localeCompare(a.semester ?? '', 'es', { numeric: true }) || byName(a, b));
}
