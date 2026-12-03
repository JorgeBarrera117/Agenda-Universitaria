import { toDateKey } from '../../../shared/utils/calendarDates.ts';
import type { CampusAttachment, CampusEvent, CampusItemKind } from '../types';
import { classifyTitle } from './campusActivities.ts';

/** Actividad del calendario del campus leída con la sesión del estudiante (ya validada en Windows). */
export interface SessionCalendarEvent {
  id: number;
  name: string;
  /** Segundos desde 1970. */
  start: number;
  /** 'due', 'open', 'close'… según el campus. */
  type: string;
  /** Código del curso; '' = personal o del sitio. */
  course: string;
  /** HTML del profesor: se convierte a texto. */
  description: string;
  /** Página de la actividad, ya comprobada que es del mismo campus. */
  url?: string;
}

/** Página de una actividad leída con la sesión: su enunciado (HTML) y sus archivos y enlaces. */
export interface SessionActivityPage {
  url: string;
  html: string;
  links: CampusAttachment[];
}

const KIND_BY_TYPE: Record<string, CampusItemKind> = { due: 'due', open: 'open', close: 'close' };
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Lo convierte en filas iguales a las del `.ics`: Moodle usa como UID «id@dirección del campus», así
 * que la misma actividad no se duplica venga de donde venga.
 */
export function toCampusEvents(
  events: readonly SessionCalendarEvent[],
  uidHost: string,
  htmlToText: (html: string) => string,
  pages: readonly SessionActivityPage[] = []
): CampusEvent[] {
  const byUrl = new Map(pages.map((page) => [page.url, page]));
  return events.map((event) => {
    const page = event.url ? byUrl.get(event.url) : undefined;
    const moment = new Date(event.start * 1000);
    const classified = classifyTitle(event.name);
    return {
      uid: `${event.id}@${uidHost}`,
      course: event.course,
      // El tipo que da el campus vale más que el título; el prefijo se quita igual
      kind: KIND_BY_TYPE[event.type] ?? classified.kind,
      title: classified.title.slice(0, 140),
      date: toDateKey(moment),
      time: `${pad(moment.getHours())}:${pad(moment.getMinutes())}`,
      url: event.url,
      statement: page ? htmlToText(page.html).replace(/\n{3,}/g, '\n\n').trim().slice(0, 20000) || undefined : undefined,
      attachments: page?.links.length ? page.links.slice(0, 40) : undefined,
      description: htmlToText(event.description).replace(/\n{3,}/g, '\n\n').trim().slice(0, 8000),
    };
  });
}
