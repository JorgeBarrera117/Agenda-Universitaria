import type { AgendaEvent } from '../../agenda/types';
import type { CampusMoment, CampusNews, CampusNewsKind } from '../types';

/** Textos de la bandeja del campus (ADR 048). Funciones puras: reciben cómo se escribe una fecha. */

export const CAMPUS_NEWS_LABEL: Record<CampusNewsKind, string> = {
  new: 'Nueva',
  moved: 'Cambió de fecha',
  gone: 'Retirada',
  back: 'Volvió al campus',
};

const FIELD_LABEL = { date: 'Fecha', opens: 'Abre', closes: 'Cierra' } as const;

export interface CampusNewsLine {
  label: string;
  /** Fecha anterior, tachada. */
  from?: string;
  to: string;
}

/** La línea de la fecha: «Cierra: vie 5 dic → lun 8 dic». */
export function campusNewsLine(news: CampusNews, format: (moment: CampusMoment) => string): CampusNewsLine {
  if (news.kind === 'moved' && news.change) {
    const { field, from, to } = news.change;
    return { label: FIELD_LABEL[field], from: from && format(from), to: format(to) };
  }
  if (news.kind === 'gone') return { label: 'Era', to: format(news.moment) };
  return { label: news.type === 'task' ? 'Entrega' : 'Fecha', to: format(news.moment) };
}

/** Lo que conviene saber de su evento en la agenda; null si no hay nada que aclarar. */
export function campusNewsNote(
  news: CampusNews,
  /** Es lo último que se sabe de esa actividad. */
  isLatest: boolean,
  event: Pick<AgendaEvent, 'date' | 'time'> | undefined,
  format: (moment: CampusMoment) => string
): string | null {
  if (!event) return 'La eliminaste de tu agenda.';
  if (!isLatest) return null;
  if (news.kind === 'gone') return 'Sigue en tu agenda hasta que tú la elimines.';
  // Una fecha que el estudiante cambió a mano no se toca al actualizar
  if (news.kind === 'moved' && (event.date !== news.moment.date || event.time !== news.moment.time)) {
    return `En tu agenda sigue el ${format(event)}, la fecha que tú pusiste.`;
  }
  return null;
}
