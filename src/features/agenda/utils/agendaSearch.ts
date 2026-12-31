import type { AgendaEvent } from '../types';
import { comparableName } from '../../../shared/utils/comparableName.ts';

/**
 * ¿El evento tiene todas las palabras buscadas? Mira su título, notas, lugar, materia y tipo, sin importar
 * tildes, mayúsculas ni el orden: «parcial calculo» encuentra «Cálculo: Parcial 2».
 */
export function agendaEventMatches(event: Pick<AgendaEvent, 'title' | 'notes' | 'place'>, query: string, subjectName = '', typeLabel = ''): boolean {
  const words = comparableName(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const text = comparableName([event.title, event.notes, event.place, subjectName, typeLabel].filter(Boolean).join(' '));
  return words.every((word) => text.includes(word));
}
