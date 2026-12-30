import type { AgendaEvent } from '../types';
import type { CampusOpening } from '../../campus/hooks/useCampusOpens';
import { relativeDayLabel } from './agendaDates.ts';
import { toDateKey } from '../../../shared/utils/calendarDates.ts';

/** Qué es la fecha de cada tipo, para rotularla en la tarjeta. */
const AGENDA_DATE_LABEL: Record<AgendaEvent['type'], string> = {
  task: 'Entrega',
  forum: 'Entrega',
  exam: 'Examen',
  lesson: 'Lección',
  birthday: 'Cumpleaños',
  reminder: 'Fecha',
  holiday: 'Día libre',
};

/** «hoy», «mañana» o «lun 14 dic», para ir detrás de un rótulo. */
function dayWord(key: string, todayKey: string): string {
  const label = relativeDayLabel(key, todayKey);
  return label.charAt(0).toLowerCase() + label.slice(1);
}

/** Cómo escribe las horas el estudiante (12 o 24 h): `useTimeFormatter().time`. */
type FormatTime = (time: string) => string;

/**
 * La fecha con lo que es: «Entrega: hoy, 23:59» o «Del lun 14 dic al vie 18 dic». Con `dateShown` la fecha ya
 * está a la izquierda de la tarjeta y no se repite: quedan «mañana» o «ayer», que ayudan más que un número,
 * y la hora. Null si no queda nada que decir.
 */
export function agendaWhenLabel(event: AgendaEvent, todayKey: string, formatTime: FormatTime): string;
export function agendaWhenLabel(event: AgendaEvent, todayKey: string, formatTime: FormatTime, dateShown: boolean): string | null;
export function agendaWhenLabel(event: AgendaEvent, todayKey: string, formatTime: FormatTime, dateShown = false): string | null {
  if (event.type === 'holiday' && event.endDate && event.endDate > event.date) {
    return `Del ${dayWord(event.date, todayKey)} al ${dayWord(event.endDate, todayKey)}`;
  }
  const day = dayWord(event.date, todayKey);
  const parts = [!dateShown || day === 'mañana' || day === 'ayer' ? day : null, event.time ? formatTime(event.time) : null].filter(Boolean);
  return parts.length > 0 ? `${AGENDA_DATE_LABEL[event.type]}: ${parts.join(', ')}` : null;
}

/** La apertura en el campus («Publicada: ayer» o «Abre: mañana»); null si no vino del campus. */
export function agendaOpeningLabel(todayKey: string, formatTime: FormatTime, opening?: CampusOpening): string | null {
  if (!opening) return null;
  return `${opening.date > todayKey ? 'Abre' : 'Publicada'}: ${dayWord(opening.date, todayKey)}${opening.time ? `, ${formatTime(opening.time)}` : ''}`;
}

/** Qué día se anotó, para su ficha (en las tarjetas no ayuda a decidir nada); null si no se sabe. */
export function agendaAddedDay(event: AgendaEvent): string | null {
  const added = new Date(event.createdAt);
  return Number.isNaN(added.getTime()) ? null : toDateKey(added);
}
