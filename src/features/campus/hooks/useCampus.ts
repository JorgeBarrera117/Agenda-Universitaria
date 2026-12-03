import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toDateKey } from '../../../shared/utils/calendarDates';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import type { ScheduleSlot } from '../../schedule/types';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import type { Subject } from '../../subjects/types';
import { campusRepository } from '../repositories/campusRepository';
import { downloadCampusCalendar, readCampusFile } from '../services/campusDownload';
import { IGNORE_COURSE, type CampusCourse, type CampusCourseChoice, type CampusEvent, type CampusSource } from '../types';
import { groupActivities, toCampusEvent, type CampusActivity } from '../utils/campusActivities';
import { suggestSubject, type CourseSuggestion } from '../utils/courseMatching';
import { IcsFormatError, parseIcs } from '../utils/icsParser';

/** Un curso del campus listo para mostrar en la tabla de asociaciones. */
export interface CampusCourseRow {
  code: string;
  /** Actividades conocidas; ninguna = código puesto por adelantado. */
  activities: CampusActivity[];
  /** Títulos de ejemplo, para reconocer el curso (el campus puede mandar solo un código). */
  samples: string[];
  choice: CampusCourseChoice;
  /** Materia donde quedó lo ya importado, aunque ahora se ignore o esté por asociar. */
  lastSubjectId?: string;
  suggestion: CourseSuggestion | null;
}

/** Calendario leído y todavía sin guardar: el estudiante lo revisa antes de importar. */
export interface CampusPreview {
  source: CampusSource;
  /** Solo si llegó por enlace: se guarda al confirmar. */
  url?: string;
  events: CampusEvent[];
  activities: number;
  /** Ya pasaron: sirven para conocer el curso, pero no se llevan a la agenda. */
  past: number;
  courses: CampusCourseRow[];
  /** Hay cursos que el estudiante todavía no ha revisado. */
  hasNewCourses: boolean;
}

const MAX_SAMPLES = 3;

function buildCourseRows(
  activities: readonly CampusActivity[],
  courses: readonly CampusCourse[],
  subjects: readonly Subject[],
  slots: readonly ScheduleSlot[]
): CampusCourseRow[] {
  const known = new Map(courses.map((course) => [course.code, course]));
  const codes = new Set([...activities.map((activity) => activity.course), ...known.keys()].filter(Boolean));
  const inProgress = subjects.filter((subject) => !subject.isArchived);
  return [...codes]
    .map((code) => {
      const own = activities.filter((activity) => activity.course === code);
      const course = known.get(code);
      const exists = subjects.some((subject) => subject.id === course?.subjectId);
      return {
        code,
        activities: own,
        // Primero las que traen texto propio: «Examen» se repite en todas las materias
        samples: [...new Set([...own].sort((a, b) => Number(b.type !== 'exam') - Number(a.type !== 'exam')).map((activity) => activity.title))].slice(0, MAX_SAMPLES),
        choice: course?.ignored ? IGNORE_COURSE : exists ? (course?.subjectId ?? '') : '',
        lastSubjectId: subjects.some((subject) => subject.id === course?.lastSubjectId) ? course?.lastSubjectId : undefined,
        suggestion: suggestSubject(code, activities, inProgress, slots),
      };
    })
    .sort((a, b) => b.activities.length - a.activities.length || a.code.localeCompare(b.code));
}

/** Campus virtual: conexión, cursos y la importación (leer → revisar → guardar). */
export function useCampus() {
  const { subjects } = useSubjects();
  const { slots } = useSchedule();
  const data = useLiveQuery(async () => {
    const [connection, courses, events] = await Promise.all([
      campusRepository.getConnection(),
      campusRepository.getCourses(),
      campusRepository.getEvents(),
    ]);
    return { connection, courses, events };
  }, []);

  const courses = useMemo(
    () => (data ? buildCourseRows(groupActivities(data.events), data.courses, subjects, slots) : []),
    [data, subjects, slots]
  );

  const preview = async (text: string, source: CampusSource, url?: string): Promise<CampusPreview> => {
    let events: CampusEvent[];
    try {
      events = parseIcs(text).map(toCampusEvent);
    } catch (error) {
      if (error instanceof IcsFormatError) throw new Error('Ese archivo no es un calendario del campus (.ics). Descárgalo otra vez.', { cause: error });
      throw error;
    }
    const todayKey = toDateKey(new Date());
    const activities = groupActivities(events);
    const stored = await campusRepository.getCourses();
    const codes = new Set(stored.map((course) => course.code));
    return {
      source,
      url,
      events,
      activities: activities.length,
      past: activities.filter((activity) => activity.date < todayKey).length,
      courses: buildCourseRows(activities, stored, subjects, slots),
      hasNewCourses: activities.some((activity) => activity.course && !codes.has(activity.course)),
    };
  };

  return {
    loaded: data !== undefined,
    connection: data?.connection,
    courses,
    subjects,
    previewLink: async (url: string) => preview(await downloadCampusCalendar(url), 'link', url),
    previewFile: async (file: File) => preview(await readCampusFile(file), 'file'),
    importPreview: async (calendar: CampusPreview, choices: ReadonlyMap<string, CampusCourseChoice>) => {
      const result = await campusRepository.importEvents(calendar.events, choices, calendar.source, toDateKey(new Date()));
      if (calendar.url) await campusRepository.saveLink(calendar.url);
      return result;
    },
    removeLink: () => campusRepository.removeLink(),
    setCourse: (code: string, choice: CampusCourseChoice, moveImported: boolean) =>
      campusRepository.setCourse(code, choice, moveImported, toDateKey(new Date())),
  };
}
