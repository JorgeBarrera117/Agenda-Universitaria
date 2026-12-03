import { fromDateKey } from '../../../shared/utils/calendarDates.ts';
import { comparableName } from '../../../shared/utils/comparableName.ts';
import type { ScheduleSlot } from '../../schedule/types';
import type { Subject } from '../../subjects/types';
import type { CampusActivity } from './campusActivities';

export interface CourseSuggestion {
  subjectId: string;
  /** Por qué se sugiere, para mostrarlo al estudiante. */
  reason: string;
  /** Lo dice el nombre del curso en el campus: vale más que las demás pistas. */
  certain?: boolean;
}

/** Solo letras y números separados por un espacio, con un espacio a cada lado (para buscar palabras enteras). */
const asWords = (value: string) => ` ${comparableName(value).replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** ¿Es el mismo nombre? También si el campus añade detrás un código o paralelo («CÁLCULO - MAT-1», «Cálculo (G2)»). */
export function sameCourseName(campusName: string, subjectName: string): boolean {
  const subject = asWords(subjectName);
  if (!subject.trim()) return false;
  return asWords(campusName) === subject || asWords(campusName.split(/\s+[-–—|]\s+|\s*[([:]/)[0]) === subject;
}

/** Único elemento de la lista, o undefined si hay varios o ninguno. */
const only = <T>(items: readonly T[]): T | undefined => (items.length === 1 ? items[0] : undefined);

/** Palabras con significado del nombre, recortadas para que «aplicación» y «aplicaciones» cuenten igual. */
const STOP_WORDS = new Set(['del', 'los', 'las', 'para', 'con', 'por', 'una', 'the', 'and', 'for', 'iii', 'vii']);
const stems = (value: string) =>
  new Set(asWords(value).trim().split(' ').filter((word) => word.length >= 3 && !STOP_WORDS.has(word)).map((word) => word.slice(0, 6)));

/** Parte del nombre de la materia que aparece en el texto; 0 si coincide menos de dos palabras. */
function nameCoverage(name: string, text: ReadonlySet<string>): number {
  const own = [...stems(name)];
  const hits = own.filter((word) => text.has(word)).length;
  return hits >= 2 ? hits / own.length : 0;
}

const MIN_COVERAGE = 0.75;

/** ¿Cae dentro de una clase? (examen que abre y cierra el mismo día) */
function isDuringClass(activity: CampusActivity, slot: ScheduleSlot): boolean {
  const { opens, closes } = activity;
  if (!opens?.time || !closes?.time || opens.date !== closes.date) return false;
  const weekday = fromDateKey(opens.date).getDay() || 7; // domingo = 7, como ScheduleSlot.dayOfWeek
  return slot.dayOfWeek === weekday && opens.time >= slot.startTime && closes.time <= slot.endTime;
}

/**
 * Sugiere la materia de un curso del campus. Muchos campus solo mandan un código interno, así que
 * es una ayuda: el estudiante siempre confirma. Con empate o sin pistas no sugiere nada.
 */
export function suggestSubject(
  course: string,
  activities: readonly CampusActivity[],
  subjects: readonly Subject[],
  slots: readonly ScheduleSlot[],
  campusName = ''
): CourseSuggestion | null {
  if (!course.trim()) return null;
  const named = only(subjects.filter((subject) => sameCourseName(campusName, subject.name)));
  if (named) return { subjectId: named.id, reason: 'Se llama igual en el campus', certain: true };

  const text = asWords(`${campusName} ${course}`);
  const includes = (value: string | undefined) => Boolean(value && asWords(value).trim() && text.includes(asWords(value)));

  // Un código de horario puede ser el del paralelo y repetirse en varias materias: solo vale si es único
  const sameCode = subjects.filter((subject) => includes(subject.code));
  const byCode = only(sameCode);
  if (byCode) return { subjectId: byCode.id, reason: 'Tiene el mismo código' };

  const byName = only((sameCode.length ? sameCode : subjects).filter((subject) => includes(subject.name)));
  if (byName) return { subjectId: byName.id, reason: 'Tiene el mismo nombre' };

  const exams = activities.filter((activity) => activity.course === course && activity.type === 'exam');
  const active = new Set(subjects.map((subject) => subject.id));
  const inClass = new Set(
    exams.flatMap((exam) => slots.filter((slot) => active.has(slot.subjectId) && isDuringClass(exam, slot)).map((slot) => slot.subjectId))
  );
  const bySchedule = only([...inClass]);
  if (bySchedule) return { subjectId: bySchedule, reason: 'Un examen cae en su horario de clase' };

  const words = stems([campusName, ...activities.filter((activity) => activity.course === course).map((activity) => `${activity.title} ${activity.description}`)].join(' '));
  const scores = subjects.map((subject) => ({ id: subject.id, score: nameCoverage(subject.name, words) })).filter(({ score }) => score >= MIN_COVERAGE);
  const best = Math.max(...scores.map(({ score }) => score));
  const byText = only(scores.filter(({ score }) => score === best));
  return byText ? { subjectId: byText.id, reason: 'Su nombre o sus actividades mencionan la materia' } : null;
}
