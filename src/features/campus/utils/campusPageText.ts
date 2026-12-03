import { comparableName } from '../../../shared/utils/comparableName.ts';
import type { Subject } from '../../subjects/types';
import { classifyTitle, type CampusActivity } from './campusActivities.ts';

/**
 * La página «Próximos eventos» del campus muestra, en cada actividad, el nombre de su materia (el
 * `.ics` solo trae un código). Aquí se lee el texto que el estudiante copió de ella. No se guarda.
 */

/** Última línea de cada actividad: después empieza otra, aunque su título no se conozca. */
const ACTION_LINE = /^(ir a la actividad|(agregar|a[nñ]adir) entrega|intente resolver.*|go to activity|add submission|attempt quiz.*)$/;

const MAX_LINES = 5000;

/** Materia que nombra la línea («CALIDAD DEL SOFTWARE»), también con un código o paralelo al lado. */
function subjectInLine(line: string, subjects: readonly { id: string; name: string }[]): string | undefined {
  const exact = subjects.filter((subject) => subject.name === line);
  if (exact.length) return exact.length === 1 ? exact[0].id : undefined;
  const partial = subjects.filter((subject) => line.length <= subject.name.length + 30 && ` ${line} `.includes(` ${subject.name} `));
  // «Cálculo Integral» antes que «Cálculo»
  const longest = Math.max(...partial.map((subject) => subject.name.length));
  const best = partial.filter((subject) => subject.name.length === longest);
  return best.length === 1 ? best[0].id : undefined;
}

/** Código del curso → materia, solo de los cursos que el texto identifica sin contradicciones. */
export function matchCampusPage(text: string, activities: readonly CampusActivity[], subjects: readonly Subject[]): Map<string, string> {
  // Un título que se repite en varios cursos («Examen») no identifica a ninguno
  const courseByTitle = new Map<string, string | null>();
  for (const { title, course } of activities) {
    if (!course) continue;
    const key = comparableName(title);
    courseByTitle.set(key, courseByTitle.has(key) && courseByTitle.get(key) !== course ? null : course);
  }
  const names = subjects.map((subject) => ({ id: subject.id, name: comparableName(subject.name) })).filter((subject) => subject.name);

  const found = new Map<string, Set<string>>();
  let course: string | null = null;
  let subjectId: string | undefined;
  const closeBlock = () => {
    if (course && subjectId) found.set(course, new Set([...(found.get(course) ?? []), subjectId]));
    course = null;
    subjectId = undefined;
  };
  for (const raw of text.split(/\r\n?|\n/).slice(0, MAX_LINES)) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const { kind, title } = classifyTitle(line);
    const key = comparableName(title.slice(0, 140));
    if (kind !== 'other' || courseByTitle.has(key)) {
      closeBlock();
      course = courseByTitle.get(key) ?? null;
    } else if (ACTION_LINE.test(comparableName(line))) {
      closeBlock();
    } else if (course) {
      // La materia va al final de la actividad, después de la descripción
      subjectId = subjectInLine(comparableName(line), names) ?? subjectId;
    }
  }
  closeBlock();

  return new Map([...found].flatMap(([code, ids]) => (ids.size === 1 ? [[code, [...ids][0]] as const] : [])));
}
