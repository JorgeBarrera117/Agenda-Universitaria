import type { Subject } from '../../subjects/types';
import { sameCourseName } from './courseMatching.ts';

/** Curso en que el estudiante está matriculado, leído con su sesión del campus. Fechas en segundos (0 = sin fecha). */
export interface EnrolledCourse {
  name: string;
  code: string;
  startDate: number;
  endDate: number;
}

export function isCurrentCourse(course: EnrolledCourse, nowSeconds: number): boolean {
  return course.startDate <= nowSeconds && (course.endDate === 0 || course.endDate >= nowSeconds);
}

/**
 * Código → materia de los cursos que se llaman igual que una materia. Si hay varios con el mismo
 * nombre (p. ej. de otro semestre) gana el que ya aparece en el calendario, luego el que está en
 * curso y luego el más reciente; con empate no se empareja.
 */
export function matchEnrolledCourses(
  courses: readonly EnrolledCourse[],
  subjects: readonly Subject[],
  calendarCodes: ReadonlySet<string>,
  nowSeconds: number
): Map<string, string> {
  const rank = (course: EnrolledCourse) => [Number(calendarCodes.has(course.code)), Number(isCurrentCourse(course, nowSeconds)), course.startDate];
  const compare = (a: EnrolledCourse, b: EnrolledCourse) => {
    const [left, right] = [rank(a), rank(b)];
    const index = left.findIndex((value, i) => value !== right[i]);
    return index < 0 ? 0 : right[index] - left[index];
  };

  const result = new Map<string, string>();
  const repeated = new Set<string>();
  for (const subject of subjects) {
    const same = courses.filter((course) => sameCourseName(course.name, subject.name)).sort(compare);
    if (same.length === 0 || (same.length > 1 && compare(same[0], same[1]) === 0)) continue;
    // Dos materias con el mismo nombre: no se sabe cuál es
    if (result.has(same[0].code)) repeated.add(same[0].code);
    else result.set(same[0].code, subject.id);
  }
  repeated.forEach((code) => result.delete(code));
  return result;
}
