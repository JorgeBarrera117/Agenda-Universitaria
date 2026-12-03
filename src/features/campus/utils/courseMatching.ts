import { fromDateKey } from '../../../shared/utils/calendarDates.ts';
import { comparableName } from '../../../shared/utils/comparableName.ts';
import type { ScheduleSlot } from '../../schedule/types';
import type { Subject } from '../../subjects/types';
import type { CampusActivity } from './campusActivities';

export interface CourseSuggestion {
  subjectId: string;
  /** Por qué se sugiere, para mostrarlo al estudiante. */
  reason: string;
}

/** Solo letras y números separados por un espacio, con un espacio a cada lado (para buscar palabras enteras). */
const asWords = (value: string) => ` ${comparableName(value).replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** Único elemento de la lista, o undefined si hay varios o ninguno. */
const only = <T>(items: readonly T[]): T | undefined => (items.length === 1 ? items[0] : undefined);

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
  slots: readonly ScheduleSlot[]
): CourseSuggestion | null {
  const text = asWords(course);
  if (!text.trim()) return null;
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
  return bySchedule ? { subjectId: bySchedule, reason: 'Un examen cae en su horario de clase' } : null;
}
