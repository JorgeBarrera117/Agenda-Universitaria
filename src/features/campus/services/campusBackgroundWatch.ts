import { Capacitor } from '@capacitor/core';
import { db } from '../../../shared/db/AppDatabase';
import { CampusSync } from '../../../shared/plugins/campusSync';
import { readStoredSettings } from '../../settings/hooks/useAppSettings';
import { campusRepository } from '../repositories/campusRepository';

/**
 * Android: mantiene al día la revisión del campus con la app cerrada (fase 4 del ADR 019). Le
 * pasa el enlace, lo ya importado (para no avisar de nuevo), los cursos ignorados y el nombre de
 * cada materia. Sin enlace, la quita y borra lo guardado en el teléfono.
 */
export async function updateCampusBackgroundWatch(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;
  try {
    const connection = await campusRepository.getConnection();
    if (!connection?.url) {
      await CampusSync.configure({ url: null });
      return;
    }
    const [events, courses, subjects] = await Promise.all([campusRepository.getEvents(), campusRepository.getCourses(), db.subjects.toArray()]);
    const subjectName = new Map(subjects.map((subject) => [subject.id, subject.name]));
    const courseNames: Record<string, string> = {};
    for (const course of courses) {
      const name = course.subjectId ? subjectName.get(course.subjectId) : undefined;
      if (name) courseNames[course.code] = name;
    }
    await CampusSync.configure({
      url: connection.url,
      knownUids: events.map((event) => event.uid),
      ignoredCourses: courses.filter((course) => course.ignored).map((course) => course.code),
      courseNames,
      notify: readStoredSettings().notificationsEnabled !== false,
    });
  } catch {
    // Si falla, la app sigue actualizando el campus al abrirse
  }
}

/** El estudiante tocó el aviso de una actividad nueva: su evento en la agenda tras importarla. */
export async function campusEventIdOfUid(uid: string): Promise<string | undefined> {
  return (await db.campusEvents.get(uid))?.eventId;
}
