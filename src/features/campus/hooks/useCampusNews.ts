import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { agendaRepository } from '../../agenda/repositories/agendaRepository';
import type { AgendaEvent } from '../../agenda/types';
import { toDateKey } from '../../../shared/utils/calendarDates';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import type { Subject } from '../../subjects/types';
import { campusRepository } from '../repositories/campusRepository';
import type { CampusConnection, CampusNews } from '../types';

export interface CampusNewsItem {
  news: CampusNews;
  /** Su evento de la agenda; sin él, el estudiante lo eliminó. */
  event?: AgendaEvent;
  subject?: Subject;
  /** Nombre del curso en el campus, cuando no tiene materia. */
  courseName?: string;
  /** Es lo último que se sabe de esa actividad (las anteriores quedan como historia). */
  isLatest: boolean;
}

export interface CampusNewsDay {
  dateKey: string;
  items: CampusNewsItem[];
}

export interface CampusNewsInbox {
  loaded: boolean;
  connection?: CampusConnection;
  /** Hay actividades del campus guardadas (aunque este equipo no haya leído el calendario). */
  hasActivities: boolean;
  items: CampusNewsItem[];
  /** Cursos con actividades que no son de ninguna materia todavía. */
  unmatchedCourses: number;
  markRead: (ids: readonly string[], read?: boolean) => Promise<void>;
}

/** La bandeja del campus: cada novedad con su evento de la agenda y su materia. */
export function useCampusNews(): CampusNewsInbox {
  const { subjects } = useSubjects();
  const data = useLiveQuery(async () => {
    const [connection, news, courses, campusEvents, events] = await Promise.all([
      campusRepository.getConnection(),
      campusRepository.getNews(),
      campusRepository.getCourses(),
      campusRepository.getEvents(),
      agendaRepository.getAll(),
    ]);
    return { connection, hasActivities: campusEvents.length > 0, news, courses, events, codes: new Set(campusEvents.map((event) => event.course).filter(Boolean)) };
  }, []);

  const items = useMemo(() => {
    const eventOf = new Map((data?.events ?? []).map((event) => [event.id, event]));
    const subjectOf = new Map(subjects.map((subject) => [subject.id, subject]));
    const courseOf = new Map((data?.courses ?? []).map((course) => [course.code, course]));
    const seen = new Set<string>();
    return (data?.news ?? []).map((news): CampusNewsItem => {
      const event = eventOf.get(news.eventId);
      const course = courseOf.get(news.course);
      const isLatest = !seen.has(news.eventId);
      seen.add(news.eventId);
      // La materia del evento manda: el estudiante pudo cambiarla solo en esa actividad
      return { news, event, subject: subjectOf.get((event ? event.subjectId : course?.subjectId) ?? ''), courseName: course?.name, isLatest };
    });
  }, [data, subjects]);

  const unmatchedCourses = useMemo(() => {
    const known = new Set(subjects.map((subject) => subject.id));
    const settled = new Set((data?.courses ?? []).filter((course) => course.ignored || known.has(course.subjectId ?? '')).map((course) => course.code));
    return [...(data?.codes ?? [])].filter((code) => !settled.has(code)).length;
  }, [data, subjects]);

  return {
    loaded: data !== undefined,
    hasActivities: data?.hasActivities ?? false,
    connection: data?.connection,
    items,
    unmatchedCourses,
    markRead: (ids, read = true) => campusRepository.setNewsRead(ids, read),
  };
}

/** Agrupa por el día en que se detectó cada novedad, del más reciente al más antiguo. */
export function groupNewsByDay(items: readonly CampusNewsItem[]): CampusNewsDay[] {
  const days: CampusNewsDay[] = [];
  for (const item of items) {
    const dateKey = toDateKey(new Date(item.news.at));
    const last = days[days.length - 1];
    if (last?.dateKey === dateKey) last.items.push(item);
    else days.push({ dateKey, items: [item] });
  }
  return days;
}
