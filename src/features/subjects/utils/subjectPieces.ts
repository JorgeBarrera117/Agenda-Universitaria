import type { Subject } from '../types';

/** Cómo separa la app los datos de un renglón: «Tarea · Cálculo · Aula 3». */
export const FACT_SEPARATOR = ' · ';

export interface SubjectPiece<T> {
  text: string;
  /** La materia que nombra este trozo, si nombra una. */
  subject?: T;
}

/**
 * El renglón partido por los nombres de las materias que lleva (como subjectPieces de la versión nativa).
 * Se compara el dato entero, así «Cálculo» no se confunde con «Cálculo II».
 */
export function subjectPieces<T extends Pick<Subject, 'name'>>(text: string, subjects: readonly (T | undefined)[]): SubjectPiece<T>[] {
  const left = subjects.filter((subject): subject is T => Boolean(subject));
  return text.split(FACT_SEPARATOR).map((piece) => {
    const index = left.findIndex((subject) => subject.name === piece);
    return index < 0 ? { text: piece } : { text: piece, subject: left.splice(index, 1)[0] };
  });
}
