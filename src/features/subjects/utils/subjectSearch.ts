import type { Subject } from '../types';
import { comparableName } from '../../../shared/utils/comparableName.ts';

/** ¿La materia tiene todas las palabras buscadas? Mira su nombre, código, aula, semestre y docente. */
export function subjectMatches(subject: Pick<Subject, 'name' | 'code' | 'classroomDefault' | 'semester'>, query: string, professorName = ''): boolean {
  const words = comparableName(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const text = comparableName([subject.name, subject.code, subject.classroomDefault, subject.semester, professorName].filter(Boolean).join(' '));
  return words.every((word) => text.includes(word));
}
