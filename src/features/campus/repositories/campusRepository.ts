import { db } from '../../../shared/db/AppDatabase';
import { AGENDA_DEFAULT_LEAD, type AgendaEvent } from '../../agenda/types';
import { IGNORE_COURSE, type CampusConnection, type CampusCourse, type CampusCourseChoice, type CampusEvent, type CampusNews, type CampusSource } from '../types';
import { activityEventId, groupActivities, type CampusActivity } from '../utils/campusActivities';
import { CAMPUS_NEWS_DAYS, campusGoneScope, diffCampus, mergeCampusNews, withCalendarPresence, type CampusGoneScope } from '../utils/campusNews';

export interface CampusImportResult {
  created: number;
  updated: number;
  /** Lo creado que aún no pasó (para avisar de actividades nuevas). */
  createdEvents: { id: string; title: string }[];
  /** Novedades que cambiaron de fecha o se retiraron (lo nuevo ya está en createdEvents). */
  changes: number;
}

export interface ICampusRepository {
  getConnection(): Promise<CampusConnection | undefined>;
  getCourses(): Promise<CampusCourse[]>;
  getEvents(): Promise<CampusEvent[]>;
  hasEvents(): Promise<boolean>;
  getCourse(code: string): Promise<CampusCourse | undefined>;
  /** Lo recibido que formó un evento de la agenda (vacío si no vino del campus). */
  getEventsOf(eventId: string): Promise<CampusEvent[]>;
  /** Guarda el enlace en este equipo (es un secreto: no sale en copias ni transferencias). */
  saveLink(url: string): Promise<void>;
  /** Borra el enlace; lo importado se conserva. */
  removeLink(): Promise<void>;
  /** Anota que la actualización sola con ese enlace falló; la próxima correcta lo borra. */
  markFailed(url: string): Promise<void>;
  /** «Más tarde» en la campana, hasta esa fecha (ISO). */
  hideReminder(until: string): Promise<void>;
  /**
   * Guarda lo recibido y lo lleva a la agenda, todo o nada. Importar otra vez no duplica; lo que el
   * estudiante cambió o borró se respeta. Anota las novedades en la bandeja (ADR 048), salvo la primera
   * vez. `link`: el enlace usado, para saber si es el mismo calendario de la vez anterior.
   */
  importEvents(
    incoming: readonly CampusEvent[],
    choices: ReadonlyMap<string, CampusCourseChoice>,
    source: CampusSource,
    todayKey: string,
    link?: string
  ): Promise<CampusImportResult>;
  /** Bandeja de novedades, de la más reciente a la más antigua. */
  getNews(): Promise<CampusNews[]>;
  setNewsRead(ids: readonly string[], read: boolean): Promise<void>;
  /** Recuerda el nombre de cada curso en el campus, sin cambiar lo elegido. */
  saveCourseNames(names: ReadonlyMap<string, string>): Promise<void>;
  /** Guarda lo leído con la sesión del campus (actividades del semestre) sin cambiar la conexión. */
  importHistory(incoming: readonly CampusEvent[], todayKey: string): Promise<CampusImportResult>;
  /** Asocia un curso. `moveImported`: pasa a la materia nueva lo importado que seguía en la anterior. */
  setCourse(code: string, choice: CampusCourseChoice, moveImported: boolean, todayKey: string): Promise<void>;
}

const CAMPUS_TABLES = () => [db.campusEvents, db.campusCourses, db.campusConnection, db.campusNews, db.agendaEvents, db.subjects];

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
    inCalendar: previous?.inCalendar,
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
  const result: CampusImportResult = { created: 0, updated: 0, createdEvents: [], changes: 0 };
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

/**
 * Compara lo guardado con lo que acaba de llegar, marca lo que sigue en el calendario y anota las
 * novedades. Se llama dentro de la transacción, después de `reconcile`. Devuelve cuántos cambios anotó.
 */
async function recordNews(
  rows: Map<string, CampusEvent>,
  stored: readonly CampusEvent[],
  received: ReadonlySet<string>,
  todayKey: string,
  reading: { goneScope: CampusGoneScope; isFirst: boolean; fromCalendar: boolean }
): Promise<number> {
  const now = new Date();
  const eventIds = [...rows.values()].flatMap((row) => row.eventId ?? []);
  const inAgenda = new Set((await db.agendaEvents.where('id').anyOf(eventIds).primaryKeys()) as string[]);
  const ignoredCourses = new Set((await db.campusCourses.toArray()).filter((course) => course.ignored).map((course) => course.code));
  const { news: found, goneUids } = diffCampus({
    before: stored,
    after: [...rows.values()],
    received,
    goneScope: reading.goneScope,
    now: { date: todayKey, time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` },
    ignoredCourses,
    isInAgenda: (eventId) => inAgenda.has(eventId),
  });
  if (reading.fromCalendar) {
    for (const [uid, row] of rows) rows.set(uid, withCalendarPresence(row, received, goneUids, reading.goneScope));
  }
  // La primera vez todo sería «nuevo»: es el punto de partida, no una novedad
  if (reading.isFirst) return 0;
  // «Identificar mis materias» ya le dice cuántas agregó: ahí solo son novedad las fechas que cambiaron
  const news = reading.fromCalendar ? found : found.filter((item) => item.kind !== 'new');

  const at = now.toISOString();
  for (const draft of news) {
    const unread = (await db.campusNews.where('eventId').equals(draft.eventId).toArray()).filter((item) => !item.readAt);
    const { remove, update, add } = mergeCampusNews(unread, draft);
    if (remove.length) await db.campusNews.bulkDelete(remove);
    if (update) await db.campusNews.put({ ...update, at });
    if (add) await db.campusNews.add({ ...add, id: crypto.randomUUID(), at });
  }
  const oldest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - CAMPUS_NEWS_DAYS);
  await db.campusNews.where('at').below(oldest.toISOString()).delete();
  return news.filter((item) => item.kind !== 'new').length;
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

  async hasEvents(): Promise<boolean> {
    return (await db.campusEvents.count()) > 0;
  }

  async getEventsOf(eventId: string): Promise<CampusEvent[]> {
    return db.campusEvents.where('eventId').equals(eventId).toArray();
  }

  async saveLink(url: string): Promise<void> {
    await db.transaction('rw', db.campusConnection, async () => {
      const current = await db.campusConnection.get('connection');
      await db.campusConnection.put({ ...current, id: 'connection', url, lastErrorAt: undefined, reminderHiddenUntil: undefined });
    });
  }

  async removeLink(): Promise<void> {
    await db.transaction('rw', db.campusConnection, async () => {
      const current = await db.campusConnection.get('connection');
      if (current) await db.campusConnection.put({ ...current, url: undefined, lastErrorAt: undefined });
    });
  }

  async markFailed(url: string): Promise<void> {
    await db.transaction('rw', db.campusConnection, async () => {
      const current = await db.campusConnection.get('connection');
      // El enlace pudo cambiar o quitarse durante la descarga
      if (current?.url === url) await db.campusConnection.put({ ...current, lastErrorAt: new Date().toISOString() });
    });
  }

  async hideReminder(until: string): Promise<void> {
    await db.transaction('rw', db.campusConnection, async () => {
      const current = await db.campusConnection.get('connection');
      await db.campusConnection.put({ ...current, id: 'connection', reminderHiddenUntil: until });
    });
  }

  async importEvents(
    incoming: readonly CampusEvent[],
    choices: ReadonlyMap<string, CampusCourseChoice>,
    source: CampusSource,
    todayKey: string,
    link?: string
  ): Promise<CampusImportResult> {
    return db.transaction('rw', CAMPUS_TABLES(), async () => {
      for (const [code, choice] of choices) if (code) await db.campusCourses.put(toCourse(code, choice, await db.campusCourses.get(code)));
      const stored = await db.campusEvents.toArray();
      const rows = new Map(stored.map((row) => [row.uid, row]));
      for (const event of incoming) rows.set(event.uid, keepSessionFields(event, rows.get(event.uid)));
      const received = new Set(incoming.map((event) => event.uid));
      const result = await reconcile(rows, stored, (activity) => activity.uids.some((uid) => received.has(uid)), todayKey);
      const connection = await db.campusConnection.get('connection');
      // Sin lectura anterior en este equipo (o tras restaurar una copia sin campus) no hay con qué comparar
      const isFirst = !connection?.lastImportAt || stored.length === 0;
      const goneScope = isFirst ? 'none' : campusGoneScope({ source: connection?.lastSource, link: connection?.url }, { source, link });
      result.changes = await recordNews(rows, stored, received, todayKey, { goneScope, isFirst, fromCalendar: true });
      await db.campusEvents.bulkPut([...rows.values()]);
      await db.campusConnection.put({ ...connection, id: 'connection', lastImportAt: new Date().toISOString(), lastSource: source, lastErrorAt: undefined });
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
      const connection = await db.campusConnection.get('connection');
      const isFirst = !connection?.lastImportAt || stored.length === 0;
      // La sesión trae otros meses que el calendario: lo que falte aquí no dice nada
      result.changes = await recordNews(rows, stored, received, todayKey, { goneScope: 'none', isFirst, fromCalendar: false });
      await db.campusEvents.bulkPut([...rows.values()]);
      return result;
    });
  }

  async getNews(): Promise<CampusNews[]> {
    return db.campusNews.orderBy('at').reverse().toArray();
  }

  async setNewsRead(ids: readonly string[], read: boolean): Promise<void> {
    await db.campusNews
      .where('id')
      .anyOf([...ids])
      .modify({ readAt: read ? new Date().toISOString() : undefined });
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
      // Un curso ignorado no da novedades: tampoco quedan las que ya había
      if (next.ignored) await db.campusNews.where('course').equals(code).delete();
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
