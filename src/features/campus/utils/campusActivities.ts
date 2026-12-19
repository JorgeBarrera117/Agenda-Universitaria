import { comparableName } from '../../../shared/utils/comparableName.ts';
import type { AgendaEventType } from '../../agenda/types';
import type { CampusAttachment, CampusEvent, CampusItemKind } from '../types';
import type { IcsEvent } from './icsParser';

/** Prefijos y sufijos con que Moodle anuncia cada cosa (español e inglés). */
const TITLE_PATTERNS: readonly { kind: CampusItemKind; pattern: RegExp }[] = [
  { kind: 'due', pattern: /^Vencimiento de\s+(.+)$/i },
  { kind: 'open', pattern: /^Se abre\s+(.+)$/i },
  { kind: 'close', pattern: /^Se cierra\s+(.+)$/i },
  { kind: 'due', pattern: /^(.+)\s+is due$/i },
  { kind: 'open', pattern: /^(.+)\s+opens$/i },
  { kind: 'close', pattern: /^(.+)\s+closes$/i },
];

/** «Se abre Examen» → cuestionario que abre, «Examen». Si no se reconoce, queda el título tal cual. */
export function classifyTitle(summary: string): { kind: CampusItemKind; title: string } {
  for (const { kind, pattern } of TITLE_PATTERNS) {
    const title = pattern.exec(summary)?.[1].trim();
    if (title) return { kind, title };
  }
  return { kind: 'other', title: summary };
}

export function toCampusEvent(event: IcsEvent): CampusEvent {
  const { kind, title } = classifyTitle(event.summary);
  return {
    uid: event.uid,
    course: event.categories,
    kind,
    title: title.slice(0, 140),
    date: event.date,
    time: event.time,
    description: event.description,
  };
}

/** Lo que se lleva a la agenda: uno o dos eventos del campus (apertura y cierre del mismo examen). */
export interface CampusActivity {
  uids: string[];
  course: string;
  type: Exclude<AgendaEventType, 'holiday'>;
  title: string;
  date: string;
  time?: string;
  opens?: { date: string; time?: string };
  closes?: { date: string; time?: string };
  description: string;
  url?: string;
  statement?: string;
  attachments?: CampusAttachment[];
  /** Evento de la agenda ya creado, si lo hay. */
  eventId?: string;
  /** Dejó de venir en el calendario aunque su fecha no ha pasado. */
  isGone?: boolean;
}

const TYPE_BY_KIND: Record<CampusItemKind, CampusActivity['type']> = { due: 'task', open: 'exam', close: 'exam', other: 'reminder' };

const ACTIVITY_MODULE = /\/mod\/(lesson|forum)\//i;
const COURSE_UNIT_PREFIX = /^(?:[usw]\s*\d+\s+)+/;
const ACTIVITY_TITLES: readonly { type: CampusActivity['type']; pattern: RegExp }[] = [
  { type: 'lesson', pattern: /^(?:lecciones?|leccion|lesson)\b/ },
  { type: 'forum', pattern: /^(?:foros?|forum)\b/ },
  { type: 'birthday', pattern: /^(?:cumpleanos|birthday)\b/ },
];

/**
 * Lecciones, foros y cumpleaños: por el enlace de Moodle (`/mod/lesson/`, `/mod/forum/`) o por el
 * título («U2 S4 Foro de discusión»). Lo demás sale de la fase (entrega, apertura o cierre).
 * Misma regla que `campusAgendaType` de la versión nativa.
 */
export function campusAgendaType(title: string, url?: string): CampusActivity['type'] | undefined {
  const module = url ? ACTIVITY_MODULE.exec(url)?.[1].toLowerCase() : undefined;
  if (module === 'lesson' || module === 'forum') return module;
  const name = comparableName(title).replace(COURSE_UNIT_PREFIX, '');
  return ACTIVITY_TITLES.find(({ pattern }) => pattern.test(name))?.type;
}

function toActivity(rows: readonly CampusEvent[]): CampusActivity {
  const open = rows.find((row) => row.kind === 'open');
  const close = rows.find((row) => row.kind === 'close');
  // Mismo día: cuenta la hora en que abre. Días distintos: cuenta el cierre, que es el límite.
  const main = (open && close ? (open.date === close.date ? open : close) : (close ?? open)) ?? rows[0];
  return {
    uids: rows.map((row) => row.uid),
    course: main.course,
    type: rows.map((row) => campusAgendaType(row.title, row.url)).find(Boolean) ?? TYPE_BY_KIND[main.kind],
    title: main.title,
    date: main.date,
    time: main.time,
    opens: open && { date: open.date, time: open.time },
    closes: close && { date: close.date, time: close.time },
    description: rows.map((row) => row.description).find(Boolean) ?? '',
    url: rows.map((row) => row.url).find(Boolean),
    statement: rows.map((row) => row.statement).find(Boolean),
    attachments: rows.map((row) => row.attachments).find((list) => list && list.length > 0),
    eventId: rows.find((row) => row.eventId)?.eventId,
    isGone: rows.some((row) => row.inCalendar === false) && !rows.some((row) => row.inCalendar) ? true : undefined,
  };
}

/**
 * Junta la apertura y el cierre de un mismo examen: mismo curso, mismo título y exactamente uno de
 * cada uno. Los que ya comparten evento de la agenda siguen juntos aunque el profesor cambie algo.
 */
export function groupActivities(rows: readonly CampusEvent[]): CampusActivity[] {
  const groups: CampusEvent[][] = [];
  const byEvent = new Map<string, CampusEvent[]>();
  const loose: CampusEvent[] = [];
  for (const row of rows) {
    if (!row.eventId) loose.push(row);
    else if (byEvent.has(row.eventId)) byEvent.get(row.eventId)?.push(row);
    else byEvent.set(row.eventId, [row]);
  }

  // Un grupo completo (o que no es de examen) ya está; uno a medias puede encontrar su pareja
  const candidates: CampusEvent[][] = loose.map((row) => [row]);
  for (const group of byEvent.values()) {
    if (group.length === 1 && (group[0].kind === 'open' || group[0].kind === 'close')) candidates.push(group);
    else groups.push(group);
  }

  const pairs = new Map<string, CampusEvent[]>();
  for (const [row] of candidates) {
    if (row.kind !== 'open' && row.kind !== 'close') {
      groups.push([row]);
      continue;
    }
    const key = `${row.course}\u0000${comparableName(row.title)}`;
    pairs.set(key, [...(pairs.get(key) ?? []), row]);
  }
  for (const pair of pairs.values()) {
    const matches = pair.length === 2 && pair[0].kind !== pair[1].kind && !(pair[0].eventId && pair[1].eventId);
    if (matches) groups.push(pair);
    else pair.forEach((row) => groups.push([row]));
  }
  return groups.map(toActivity);
}

/**
 * Id del evento de la agenda, siempre el mismo para la misma actividad: importar otra vez, también
 * después de restaurar una copia, no la duplica. Sale del cierre (o de lo único que haya).
 */
export function activityEventId(activity: CampusActivity, rows: ReadonlyMap<string, CampusEvent>): string {
  const anchor = activity.uids.find((uid) => rows.get(uid)?.kind === 'close') ?? activity.uids[0];
  return `campus-${anchor}`;
}
