import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toDateKey } from '../../../shared/utils/calendarDates';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import type { ScheduleSlot } from '../../schedule/types';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import type { Subject } from '../../subjects/types';
import { campusRepository } from '../repositories/campusRepository';
import { downloadCampusCalendar, readCampusFile } from '../services/campusDownload';
import { updateCampusBackgroundWatch } from '../services/campusBackgroundWatch';
import { htmlToText, readEnrolledCourses } from '../services/campusLogin';
import { IGNORE_COURSE, type CampusCourse, type CampusCourseChoice, type CampusEvent, type CampusSource } from '../types';
import { groupActivities, toCampusEvent, type CampusActivity } from '../utils/campusActivities';
import { suggestSubject, type CourseSuggestion } from '../utils/courseMatching';
import { toCampusEvents } from '../utils/campusHistory';
import { isCurrentCourse, matchEnrolledCourses } from '../utils/enrolledCourses';
import { IcsFormatError, parseIcs } from '../utils/icsParser';

/** Un curso del campus listo para mostrar en la tabla de asociaciones. */
export interface CampusCourseRow {
  code: string;
  /** Nombre en el campus, si se identificó con la sesión del estudiante. */
  name?: string;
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
  /** Ya pasaron: se agregan sin avisos y, si son tareas, como hechas. */
  past: number;
  /** Hay cursos que el estudiante todavía no ha revisado. */
  hasNewCourses: boolean;
}

/** Curso cuyo nombre en el campus no es el de la materia que tiene elegida. */
export interface CampusConflict {
  code: string;
  campusName: string;
  currentName: string;
  subjectId: string;
  subjectName: string;
}

/** Resultado de «Identificar mis materias». */
export interface CampusIdentifyResult {
  matched: number;
  already: number;
  /** Cursos cuyo nombre en el campus no es el de la materia que eligió el estudiante (no se cambian). */
  different: number;
  /** Esos cursos: el nombre en el campus, la materia elegida y la que corresponde por nombre. */
  conflicts: CampusConflict[];
  /** Materias en curso sin un curso que se llame igual. */
  missing: string[];
  /** Actividades del semestre que se agregaron a la agenda. */
  history: number;
  /** Actividades con enunciado guardado. */
  statements: number;
}

const MAX_SAMPLES = 3;

function buildCourseRows(
  activities: readonly CampusActivity[],
  courses: readonly CampusCourse[],
  subjects: readonly Subject[],
  slots: readonly ScheduleSlot[]
): CampusCourseRow[] {
  const known = new Map(courses.map((course) => [course.code, course]));
  const withActivities = new Set(activities.map((activity) => activity.course));
  const codes = new Set([...withActivities, ...known.keys()].filter(Boolean));
  const taken = new Set(courses.map((course) => course.subjectId));
  const inProgress = subjects.filter((subject) => !subject.isArchived);
  return [...codes]
    .map((code) => {
      const own = activities.filter((activity) => activity.course === code);
      const course = known.get(code);
      const exists = subjects.some((subject) => subject.id === course?.subjectId);
      return {
        code,
        name: course?.name,
        activities: own,
        // Primero las que traen texto propio: «Examen» se repite en todas las materias
        samples: [...new Set([...own].sort((a, b) => Number(b.type !== 'exam') - Number(a.type !== 'exam')).map((activity) => activity.title))].slice(0, MAX_SAMPLES),
        choice: course?.ignored ? IGNORE_COURSE : exists ? (course?.subjectId ?? '') : '',
        lastSubjectId: subjects.some((subject) => subject.id === course?.lastSubjectId) ? course?.lastSubjectId : undefined,
        suggestion: suggestSubject(code, activities, inProgress, slots, course?.name),
      };
    })
    // Un curso del que solo se sabe el nombre se muestra si podría ser una materia que aún no tiene curso
    .filter((row) => withActivities.has(row.code) || row.choice || (row.suggestion && !taken.has(row.suggestion.subjectId)))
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
    const received = new Set((await campusRepository.getEvents()).map((event) => event.course));
    // Saber solo el nombre de un curso no cuenta como haberlo revisado
    const reviewed = new Set(stored.filter((course) => course.subjectId || course.ignored || received.has(course.code)).map((course) => course.code));
    return {
      source,
      url,
      events,
      activities: activities.length,
      past: activities.filter((activity) => activity.date < todayKey).length,
      hasNewCourses: activities.some((activity) => activity.course && !reviewed.has(activity.course)),
    };
  };

  /** Pide los cursos al campus con la sesión del estudiante y empareja los que se llaman igual que una materia. */
  const identify = async (address: string, pending: readonly CampusEvent[]): Promise<CampusIdentifyResult | null> => {
    // Las actividades ya conocidas de este campus (Moodle usa «id@dirección» como UID) para leer su enunciado
    const host = address.replace(/^https:\/\//, '');
    const known = [...(await campusRepository.getEvents()), ...pending];
    const eventIds = known.flatMap((event) => {
      const [id, at] = event.uid.split('@');
      return at === host && /^\d+$/.test(id) ? [Number(id)] : [];
    });
    const session = await readEnrolledCourses(address, eventIds);
    if (!session) return null;
    const { courses: enrolled } = session;
    const now = Math.floor(Date.now() / 1000);
    const inProgress = subjects.filter((subject) => !subject.isArchived);
    const calendarCodes = new Set([...(await campusRepository.getEvents()), ...pending].map((event) => event.course));
    const matches = matchEnrolledCourses(enrolled, inProgress, calendarCodes, now);
    const stored = new Map((await campusRepository.getCourses()).map((course) => [course.code, course]));
    const relevant = enrolled.filter((course) => matches.has(course.code) || calendarCodes.has(course.code) || stored.has(course.code) || isCurrentCourse(course, now));
    await campusRepository.saveCourseNames(new Map(relevant.map((course) => [course.code, course.name])));

    const result: CampusIdentifyResult = { matched: 0, already: 0, different: 0, conflicts: [], missing: [], history: 0, statements: 0 };
    for (const [code, subjectId] of matches) {
      const course = stored.get(code);
      const hasSubject = subjects.some((subject) => subject.id === course?.subjectId);
      if (course?.subjectId === subjectId) result.already += 1;
      // Lo elegido a mano manda: la tarjeta del curso ofrece corregirlo
      else if (hasSubject || course?.ignored) {
        result.different += 1;
        result.conflicts.push({
          code,
          campusName: enrolled.find((item) => item.code === code)?.name ?? code,
          currentName: course?.ignored ? 'Ignorado' : (subjects.find((subject) => subject.id === course?.subjectId)?.name ?? ''),
          subjectId,
          subjectName: subjects.find((subject) => subject.id === subjectId)?.name ?? '',
        });
      }
      else {
        await campusRepository.setCourse(code, subjectId, true, toDateKey(new Date()));
        result.matched += 1;
      }
    }
    const found = new Set(matches.values());
    result.missing = inProgress.filter((subject) => !found.has(subject.id)).map((subject) => subject.name);

    // Todo el semestre: solo de los cursos que importan (no los de semestres anteriores)
    const wanted = new Set([...relevant.map((course) => course.code), ...calendarCodes]);
    const history = toCampusEvents(
      session.events.filter((event) => !event.course || wanted.has(event.course)),
      session.uidHost,
      htmlToText,
      session.pages
    );
    if (history.length) {
      const { created } = await campusRepository.importHistory(history, toDateKey(new Date()));
      result.history = created;
      result.statements = history.filter((event) => event.statement || event.attachments).length;
    }
    return result;
  };

  return {
    loaded: data !== undefined,
    connection: data?.connection,
    courses,
    subjects,
    previewLink: async (url: string) => preview(await downloadCampusCalendar(url), 'link', url),
    previewFile: async (file: File) => preview(await readCampusFile(file), 'file'),
    importPreview: async (calendar: CampusPreview, choices: ReadonlyMap<string, CampusCourseChoice>) => {
      const result = await campusRepository.importEvents(calendar.events, choices, calendar.source, toDateKey(new Date()), calendar.url);
      if (calendar.url) await campusRepository.saveLink(calendar.url);
      void updateCampusBackgroundWatch();
      return result;
    },
    /** Tabla de cursos de un calendario que aún no se importa. */
    coursesOf: (calendar: CampusPreview) => buildCourseRows(groupActivities(calendar.events), data?.courses ?? [], subjects, slots),
    identify,
    removeLink: async () => {
      await campusRepository.removeLink();
      await updateCampusBackgroundWatch();
    },
    setCourse: (code: string, choice: CampusCourseChoice, moveImported: boolean) =>
      campusRepository.setCourse(code, choice, moveImported, toDateKey(new Date())),
  };
}
