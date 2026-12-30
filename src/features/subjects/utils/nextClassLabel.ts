import { addDaysToKey, fromDateKey, holidayOn, scheduleWeekday, toDateKey } from '../../agenda/utils/agendaDates.ts';
import type { AgendaEvent } from '../../agenda/types';
import { MONTHS_SHORT } from '../../../shared/utils/calendarDates.ts';

/** Lo mínimo de una clase del horario para calcular la próxima. */
interface SlotTime {
  dayOfWeek: number; // 1 = lunes … 7 = domingo
  startTime: string; // «HH:mm»
  endTime: string;
}

const DAY_SHORT = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

const minutesOf = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Hasta dónde se busca: unas vacaciones largas pueden durar semanas. */
const HORIZON_DAYS = 60;

/**
 * «Próxima clase: hoy 18:30», «Próxima clase: mié 08:00», «Próxima clase: lun 11 ene, 08:00» si es de otra
 * semana, o «En clase ahora, hasta las 10:00». Se salta los días libres de la agenda. La hora, en el formato
 * elegido en Ajustes. Sin clases, null.
 */
export function nextClassLabel(
  slots: readonly SlotTime[],
  now: Date = new Date(),
  formatTime: (time: string) => string = (time) => time,
  events: readonly AgendaEvent[] = []
): string | null {
  const todayKey = toDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  for (let ahead = 0; slots.length > 0 && ahead <= HORIZON_DAYS; ahead += 1) {
    const key = addDaysToKey(todayKey, ahead);
    if (holidayOn(events, key)) continue;
    const weekday = scheduleWeekday(key);
    const next = slots
      .filter((slot) => slot.dayOfWeek === weekday && (ahead > 0 || minutesOf(slot.endTime) > nowMinutes))
      .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
    if (!next) continue;
    if (ahead === 0 && minutesOf(next.startTime) <= nowMinutes) return `En clase ahora, hasta las ${formatTime(next.endTime)}`;
    const date = fromDateKey(key);
    const when =
      ahead === 0 ? 'hoy' : ahead === 1 ? 'mañana' : ahead <= 7 ? DAY_SHORT[weekday - 1] : `${DAY_SHORT[weekday - 1]} ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]},`;
    return `Próxima clase: ${when} ${formatTime(next.startTime)}`;
  }
  return null;
}
