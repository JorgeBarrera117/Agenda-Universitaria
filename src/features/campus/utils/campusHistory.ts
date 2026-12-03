import { toDateKey } from '../../../shared/utils/calendarDates.ts';
import type { CampusEvent, CampusItemKind } from '../types';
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

const KIND_BY_TYPE: Record<string, CampusItemKind> = { due: 'due', open: 'open', close: 'close' };
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Lo convierte en filas iguales a las del `.ics`: Moodle usa como UID «id@dirección del campus», así
 * que la misma actividad no se duplica venga de donde venga.
 */
export function toCampusEvents(events: readonly SessionCalendarEvent[], uidHost: string, htmlToText: (html: string) => string): CampusEvent[] {
  return events.map((event) => {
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
      description: htmlToText(event.description).replace(/\n{3,}/g, '\n\n').trim().slice(0, 8000),
    };
  });
}
