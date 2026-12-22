import type { AgendaEvent } from '../types';
import type { CampusOpening } from '../../campus/hooks/useCampusOpens';
import { relativeDayLabel } from './agendaDates';
import { toDateKey } from '../../../shared/utils/calendarDates';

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

/** La fecha con lo que es: «Entrega: hoy, 23:59» o «Del lun 14 dic al vie 18 dic». */
export function agendaWhenLabel(event: AgendaEvent, todayKey: string, formatTime: FormatTime): string {
  if (event.type === 'holiday' && event.endDate && event.endDate > event.date) {
    return `Del ${dayWord(event.date, todayKey)} al ${dayWord(event.endDate, todayKey)}`;
  }
  return `${AGENDA_DATE_LABEL[event.type]}: ${dayWord(event.date, todayKey)}${event.time ? `, ${formatTime(event.time)}` : ''}`;
}

/** Cuándo llegó: la apertura del campus («Publicada» o «Abre») o el día en que se anotó («Añadida»). */
export function agendaPostedLabel(event: AgendaEvent, todayKey: string, formatTime: FormatTime, opening?: CampusOpening): string | null {
  if (opening) {
    return `${opening.date > todayKey ? 'Abre' : 'Publicada'}: ${dayWord(opening.date, todayKey)}${opening.time ? `, ${formatTime(opening.time)}` : ''}`;
  }
  const added = new Date(event.createdAt);
  return Number.isNaN(added.getTime()) ? null : `Añadida: ${dayWord(toDateKey(added), todayKey)}`;
}
