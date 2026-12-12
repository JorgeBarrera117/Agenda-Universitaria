import { db } from '../../../shared/db/AppDatabase';
import { AGENDA_DEFAULT_LEAD, type AgendaEvent } from '../../agenda/types';
import { IGNORE_COURSE, type CampusConnection, type CampusCourse, type CampusCourseChoice, type CampusEvent, type CampusSource } from '../types';
import { activityEventId, groupActivities, type CampusActivity } from '../utils/campusActivities';

export interface CampusImportResult {
  created: number;
  updated: number;
  /** Lo creado que aún no pasó (para avisar de actividades nuevas). */
  createdEvents: { id: string; title: string }[];
}

export interface ICampusRepository {
  getConnection(): Promise<CampusConnection | undefined>;
  getCourses(): Promise<CampusCourse[]>;
  getEvents(): Promise<CampusEvent[]>;
  getCourse(code: string): Promise<CampusCourse | undefined>;
  /** Lo recibido que formó un evento de la agenda (vacío si no vino del campus). */
  getEventsOf(eventId: string): Promise<CampusEvent[]>;
  /** Guarda el enlace en este equipo (es un secreto: no sale en copias ni transferencias). */
  saveLink(url: string): Promise<void>;
  /** Borra el enlace; lo importado se conserva. */
  removeLink(): Promise<void>;
  /**
   * Guarda lo recibido y lo lleva a la agenda, todo o nada. Importar otra vez no duplica; lo que el
   * estudiante cambió o borró se respeta. Lo que ya pasó no se crea (aparecería como vencido).
   */
  importEvents(incoming: readonly CampusEvent[], choices: ReadonlyMap<string, CampusCourseChoice>, source: CampusSource, todayKey: string): Promise<CampusImportResult>;
  /** Recuerda el nombre de cada curso en el campus, sin cambiar lo elegido. */
  saveCourseNames(names: ReadonlyMap<string, string>): Promise<void>;
  /** Guarda lo leído con la sesión del campus (actividades del semestre) sin cambiar la conexión. */
  importHistory(incoming: readonly CampusEvent[], todayKey: string): Promise<CampusImportResult>;
  /** Asocia un curso. `moveImported`: pasa a la materia nueva lo importado que seguía en la anterior. */
  setCourse(code: string, choice: CampusCourseChoice, moveImported: boolean, todayKey: string): Promise<void>;
}

const CAMPUS_TABLES = () => [db.campusEvents, db.campusCourses, db.campusConnection, db.agendaEvents, db.subjects];

function toCourse(code: string, choice: CampusCourseChoice, previous: CampusCourse | undefined): CampusCourse {
  const course: CampusCourse = { code, name: previous?.name, lastSubjectId: previous?.subjectId ?? previous?.lastSubjectId, updatedAt: new Date().toISOString() };
  if (choice === IGNORE_COURSE) return { ...course, ignored: true };
  return choice ? { ...course, subjectId: choice, lastSubjectId: choice } : course;
}

/** Lo recibido ahora, sin perder lo que solo da la sesión del campus ni el evento de la agenda. */
function keepSessionFields(event: CampusEvent, previous: CampusEvent | undefined): CampusEvent {
  return {
    ...event,
    eventId: previous?.eventId,
    url: event.url ?? previous?.url,
    statement: event.statement ?? previous?.statement,
    attachments: event.attachments ?? previous?.attachments,
  };
}

function newAgendaEvent(id: string, activity: CampusActivity, subjectId: string | undefined, todayKey: string): AgendaEvent {
  const now = new Date().toISOString();
  // Lo que ya pasó se ve en el calendario sin avisos; una tarea pasada cuenta como hecha (no se sabe si se
  // entregó: el estudiante la desmarca si no)
  const isPast = activity.date < todayKey;
  return {
    id,
    type: activity.type,
    title: activity.title,
    date: activity.date,
    time: activity.time,
    subjectId,
    remind: isPast ? 'none' : AGENDA_DEFAULT_LEAD[activity.type],
    done: activity.type === 'task' ? isPast : undefined,
    createdAt: now,
    updatedAt: now,
  };
}

/** Cambios del campus que se aplican: solo en los campos que el estudiante dejó como llegaron. */
function campusChanges(event: AgendaEvent, previous: CampusActivity, next: CampusActivity): Partial<AgendaEvent> | null {
  const changes: Partial<AgendaEvent> = {};
  // El campus ahora distingue lecciones y foros: se corrige el tipo si el estudiante no lo cambió
  if (next.type !== previous.type && event.type === previous.type && ['lesson', 'forum', 'birthday'].includes(next.type)) {
    changes.type = next.type;
  }
  if (next.title !== previous.title && event.title === previous.title) changes.title = next.title;
  const moved = next.date !== previous.date || next.time !== previous.time;
  if (moved && event.type !== 'holiday' && event.date === previous.date && event.time === previous.time) {
    changes.date = next.date;
    changes.time = next.time;
  }
  return Object.keys(changes).length ? changes : null;
}

/** Lleva a la agenda las filas que cumplan `isAffected`. Se llama dentro de una transacción. */
async function reconcile(
  rows: Map<string, CampusEvent>,
  previousRows: readonly CampusEvent[],
  isAffected: (activity: CampusActivity) => boolean,
  todayKey: string
): Promise<CampusImportResult> {
  const result: CampusImportResult = { created: 0, updated: 0, createdEvents: [] };
  const courses = new Map((await db.campusCourses.toArray()).map((course) => [course.code, course]));
  const subjectIds = new Set((await db.subjects.toCollection().primaryKeys()) as string[]);
  const previous = new Map(groupActivities(previousRows).flatMap((activity) => (activity.eventId ? [[activity.eventId, activity] as const] : [])));

  for (const activity of groupActivities([...rows.values()])) {
    if (!isAffected(activity)) continue;
    const eventId = activity.eventId ?? activityEventId(activity, rows);
    const event = await db.agendaEvents.get(eventId);
    if (event) {
      const before = previous.get(eventId);
      const changes = before && campusChanges(event, before, activity);
      if (changes) {
        await db.agendaEvents.update(eventId, { ...changes, updatedAt: new Date().toISOString() });
        result.updated += 1;
      }
    } else if (!activity.eventId) {
      const course = courses.get(activity.course);
      if (course?.ignored) continue;
      const subjectId = course?.subjectId && subjectIds.has(course.subjectId) ? course.subjectId : undefined;
      await db.agendaEvents.add(newAgendaEvent(eventId, activity, subjectId, todayKey));
      result.created += 1;
      if (activity.date >= todayKey) result.createdEvents.push({ id: eventId, title: activity.title });
    }
    // También cuando el estudiante lo borró: la marca evita que vuelva a aparecer
    for (const uid of activity.uids) {
      const row = rows.get(uid);
      if (row && row.eventId !== eventId) rows.set(uid, { ...row, eventId });
    }
  }
  return result;
}

export class DexieCampusRepository implements ICampusRepository {
  async getConnection(): Promise<CampusConnection | undefined> {
    return db.campusConnection.get('connection');
  }

  async getCourses(): Promise<CampusCourse[]> {
    return db.campusCourses.toArray();
  }

  async getCourse(code: string): Promise<CampusCourse | undefined> {
    return db.campusCourses.get(code);
  }

  async getEvents(): Promise<CampusEvent[]> {
    return db.campusEvents.toArray();
  }

  async getEventsOf(eventId: string): Promise<CampusEvent[]> {
    return db.campusEvents.where('eventId').equals(eventId).toArray();
  }

  async saveLink(url: string): Promise<void> {
    await db.transaction('rw', db.campusConnection, async () => {
      const current = await db.campusConnection.get('connection');
      await db.campusConnection.put({ ...current, id: 'connection', url });
    });
  }

  async removeLink(): Promise<void> {
    await db.transaction('rw', db.campusConnection, async () => {
      const current = await db.campusConnection.get('connection');
      if (current) await db.campusConnection.put({ ...current, url: undefined });
    });
  }

  async importEvents(
    incoming: readonly CampusEvent[],
    choices: ReadonlyMap<string, CampusCourseChoice>,
    source: CampusSource,
    todayKey: string
  ): Promise<CampusImportResult> {
    return db.transaction('rw', CAMPUS_TABLES(), async () => {
      for (const [code, choice] of choices) if (code) await db.campusCourses.put(toCourse(code, choice, await db.campusCourses.get(code)));
      const stored = await db.campusEvents.toArray();
      const rows = new Map(stored.map((row) => [row.uid, row]));
      for (const event of incoming) rows.set(event.uid, keepSessionFields(event, rows.get(event.uid)));
      const received = new Set(incoming.map((event) => event.uid));
      const result = await reconcile(rows, stored, (activity) => activity.uids.some((uid) => received.has(uid)), todayKey);
      await db.campusEvents.bulkPut([...rows.values()]);
      const connection = await db.campusConnection.get('connection');
      await db.campusConnection.put({ ...connection, id: 'connection', lastImportAt: new Date().toISOString(), lastSource: source });
      return result;
    });
  }

  async importHistory(incoming: readonly CampusEvent[], todayKey: string): Promise<CampusImportResult> {
    return db.transaction('rw', CAMPUS_TABLES(), async () => {
      const stored = await db.campusEvents.toArray();
      const rows = new Map(stored.map((row) => [row.uid, row]));
      for (const event of incoming) rows.set(event.uid, keepSessionFields(event, rows.get(event.uid)));
      const received = new Set(incoming.map((event) => event.uid));
      const result = await reconcile(rows, stored, (activity) => activity.uids.some((uid) => received.has(uid)), todayKey);
      await db.campusEvents.bulkPut([...rows.values()]);
      return result;
    });
  }

  async saveCourseNames(names: ReadonlyMap<string, string>): Promise<void> {
    await db.transaction('rw', db.campusCourses, async () => {
      for (const [code, name] of names) {
        const current = await db.campusCourses.get(code);
        await db.campusCourses.put({ ...(current ?? { code }), name, updatedAt: new Date().toISOString() });
      }
    });
  }

  async setCourse(code: string, choice: CampusCourseChoice, moveImported: boolean, todayKey: string): Promise<void> {
    if (!code) return;
    await db.transaction('rw', CAMPUS_TABLES(), async () => {
      const previous = await db.campusCourses.get(code);
      const next = toCourse(code, choice, previous);
      const stored = await db.campusEvents.toArray();
      const own = stored.filter((row) => row.course === code);
      // Un código puesto por adelantado y sin actividades se quita del todo (si el campus dio su nombre, se recuerda)
      if (!choice && own.length === 0 && !previous?.name) {
        await db.campusCourses.delete(code);
        return;
      }
      await db.campusCourses.put(next);
      if (next.subjectId && moveImported) {
        const eventIds = own.flatMap((row) => (row.eventId ? [row.eventId] : []));
        await db.agendaEvents
          .where('id')
          .anyOf(eventIds)
          .filter((event) => event.type !== 'holiday' && (!event.subjectId || event.subjectId === previous?.lastSubjectId))
          .modify({ subjectId: next.subjectId, updatedAt: new Date().toISOString() });
      }
      // Si el curso se ignoraba, ahora sí se llevan sus actividades
      const rows = new Map(stored.map((row) => [row.uid, row]));
      await reconcile(rows, stored, (activity) => activity.course === code, todayKey);
      await db.campusEvents.bulkPut([...rows.values()]);
    });
  }
}

export const campusRepository = new DexieCampusRepository();
