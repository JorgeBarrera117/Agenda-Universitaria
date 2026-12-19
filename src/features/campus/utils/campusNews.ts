import type { CampusEvent, CampusMoment, CampusMomentField, CampusNews } from '../types';
import { groupActivities, type CampusActivity } from './campusActivities.ts';

/**
 * Novedades del campus (ADR 048): qué apareció, qué cambió de fecha y qué se retiró entre dos lecturas.
 * Solo funciones puras; el repositorio las usa dentro de la transacción que guarda lo recibido.
 */

/** Una novedad todavía sin guardar. */
export type CampusNewsDraft = Omit<CampusNews, 'id' | 'at' | 'readAt'>;

/** Las novedades se borran solas pasado este tiempo: es una bandeja, no un historial. */
export const CAMPUS_NEWS_DAYS = 60;

/**
 * Qué se puede decir de lo que falta en el calendario recibido:
 * - `rolling`: el enlace con «recientes y próximos». Su ventana solo avanza, así que algo que ya vino y
 *   aún no pasa tiene que seguir viniendo.
 * - `range`: un archivo u otro periodo. Solo se sabe entre la primera y la última fecha que trajo.
 * - `none`: no es el mismo calendario de la vez anterior, o es la primera: no se puede comparar.
 */
export type CampusGoneScope = 'rolling' | 'range' | 'none';

export interface CampusDiffInput {
  /** Lo guardado antes de esta lectura. */
  before: readonly CampusEvent[];
  /** Lo guardado después, ya con su evento de la agenda. */
  after: readonly CampusEvent[];
  /** UID que vinieron en esta lectura. */
  received: ReadonlySet<string>;
  goneScope: CampusGoneScope;
  now: CampusMoment;
  ignoredCourses: ReadonlySet<string>;
  /** ¿Su evento sigue en la agenda? Lo que el estudiante borró no vuelve como novedad. */
  isInAgenda: (eventId: string) => boolean;
}

export interface CampusDiff {
  news: CampusNewsDraft[];
  /** UID de lo que se retiró del campus. */
  goneUids: Set<string>;
}

const sameMoment = (a: CampusMoment | undefined, b: CampusMoment | undefined) => a?.date === b?.date && a?.time === b?.time;

/** Todavía no pasa. Sin hora, cuenta todo el día. */
function isAhead(moment: CampusMoment, now: CampusMoment): boolean {
  if (moment.date !== now.date) return moment.date > now.date;
  return (moment.time ?? '24:00') > (now.time ?? '00:00');
}

/** Qué fecha de la actividad cambió, empezando por la que se ve en la agenda. */
export function campusDateChange(before: CampusActivity, after: CampusActivity): CampusNews['change'] {
  if (!after.opens && !after.closes) {
    const from = { date: before.date, time: before.time };
    const to = { date: after.date, time: after.time };
    return sameMoment(from, to) ? undefined : { field: 'date', from, to };
  }
  // Examen en un solo día: en la agenda va a la hora en que abre. Si no, en el cierre, que es el límite
  const sameDay = after.opens && after.closes && after.opens.date === after.closes.date;
  const fields: Extract<CampusMomentField, 'opens' | 'closes'>[] = sameDay ? ['opens', 'closes'] : ['closes', 'opens'];
  for (const field of fields) {
    const from = before[field];
    const to = after[field];
    // Conocer tarde la apertura no cambia nada para el estudiante; conocer el cierre, sí
    if (!to || sameMoment(from, to) || (!from && field === 'opens')) continue;
    return { field, from, to };
  }
  return undefined;
}

/** Compara lo guardado antes y después de una lectura del campus. */
export function diffCampus({ before, after, received, goneScope, now, ignoredCourses, isInAgenda }: CampusDiffInput): CampusDiff {
  const rows = new Map(after.map((row) => [row.uid, row]));
  const previousRows = new Map(before.map((row) => [row.uid, row]));
  const previousOf = new Map(groupActivities(before).flatMap((activity) => activity.uids.map((uid) => [uid, activity] as const)));

  const receivedRows = [...received].flatMap((uid) => rows.get(uid) ?? []);
  const dates = receivedRows.map((row) => row.date).sort();
  const courses = new Set(receivedRows.map((row) => row.course));
  /** ¿Tendría que haber venido? Un calendario vacío no dice nada: puede ser un fallo del campus. */
  const shouldCome = (activity: CampusActivity) => {
    if (goneScope === 'none' || dates.length === 0 || !isAhead(activity, now)) return false;
    if (goneScope === 'rolling') return true;
    return courses.has(activity.course) && activity.date >= dates[0] && activity.date <= dates[dates.length - 1];
  };

  const news: CampusNewsDraft[] = [];
  const goneUids = new Set<string>();
  for (const activity of groupActivities(after)) {
    const wasInCalendar = activity.uids.some((uid) => previousRows.get(uid)?.inCalendar);
    const isGone = wasInCalendar && !activity.uids.some((uid) => received.has(uid)) && shouldCome(activity);
    if (isGone) activity.uids.forEach((uid) => goneUids.add(uid));

    // Sin evento en la agenda no hay adónde llevar al estudiante: curso ignorado o actividad que borró
    if (ignoredCourses.has(activity.course) || !activity.eventId || !isInAgenda(activity.eventId)) continue;
    const draft = {
      eventId: activity.eventId,
      course: activity.course,
      title: activity.title,
      type: activity.type,
      moment: { date: activity.date, time: activity.time },
    };
    if (isGone) {
      news.push({ ...draft, kind: 'gone' });
      continue;
    }
    if (!activity.uids.some((uid) => received.has(uid))) continue;
    const previous = activity.uids.map((uid) => previousOf.get(uid)).find(Boolean);
    if (!previous) {
      // Lo que llega cuando ya pasó no es novedad
      if (activity.date >= now.date) news.push({ ...draft, kind: 'new' });
      continue;
    }
    const change = campusDateChange(previous, activity);
    const matters = change && (isAhead(change.to, now) || (change.from && isAhead(change.from, now)));
    if (previous.isGone) news.push({ ...draft, kind: 'back', change: matters ? change : undefined });
    else if (matters) news.push({ ...draft, kind: 'moved', change });
  }
  return { news, goneUids };
}

/** Deja en cada fila si vino en esta lectura (`inCalendar`), para poder comparar en la siguiente. */
export function withCalendarPresence(
  row: CampusEvent,
  received: ReadonlySet<string>,
  goneUids: ReadonlySet<string>,
  goneScope: CampusGoneScope
): CampusEvent {
  if (received.has(row.uid)) return row.inCalendar === true ? row : { ...row, inCalendar: true };
  if (goneUids.has(row.uid)) return { ...row, inCalendar: false };
  // Con otro calendario no se sabe si lo de antes también tendría que venir en este
  if (goneScope === 'none' && row.inCalendar) return { ...row, inCalendar: undefined };
  return row;
}

/**
 * Junta una novedad con las que el estudiante aún no leyó de la misma actividad, para que la bandeja
 * diga cómo está ahora y no cada paso: dos cambios de fecha son uno solo, y uno que se deshace, ninguno.
 */
export function mergeCampusNews(unread: readonly CampusNews[], draft: CampusNewsDraft): { remove: string[]; update?: CampusNews; add?: CampusNewsDraft } {
  if (draft.kind === 'gone') return { remove: unread.map((item) => item.id), add: draft };
  if (draft.kind === 'back') {
    const gone = unread.filter((item) => item.kind === 'gone').map((item) => item.id);
    if (gone.length === 0) return { remove: [], add: draft };
    // Nunca supo que se había retirado: solo importa si volvió con otra fecha
    return { remove: gone, add: draft.change ? { ...draft, kind: 'moved' } : undefined };
  }
  const fresh = unread.find((item) => item.kind === 'new' || item.kind === 'back');
  if (fresh) return { remove: [], update: { ...fresh, title: draft.title, type: draft.type, moment: draft.moment } };
  const { change } = draft;
  const same = change && unread.find((item) => item.kind === 'moved' && item.change?.field === change.field);
  if (!same?.change || !change) return { remove: [], add: draft };
  if (sameMoment(same.change.from, change.to)) return { remove: [same.id] };
  return { remove: [same.id], add: { ...draft, change: { ...change, from: same.change.from } } };
}

/** Periodos del enlace cuya ventana solo avanza (ver `CampusGoneScope`). */
const ROLLING_PRESET = 'recentupcoming';

/** Cómo se puede comparar esta lectura con la anterior. `link`: solo con el enlace, nunca se guarda aparte. */
export function campusGoneScope(
  previous: { source?: 'link' | 'file'; link?: string },
  current: { source: 'link' | 'file'; link?: string }
): CampusGoneScope {
  if (previous.source !== current.source) return 'none';
  if (current.source === 'file') return 'range';
  if (!current.link || previous.link !== current.link) return 'none';
  return new URL(current.link).searchParams.get('preset_time') === ROLLING_PRESET ? 'rolling' : 'range';
}
