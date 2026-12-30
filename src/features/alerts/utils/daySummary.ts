import type { AgendaEvent } from '../../agenda/types';
import type { CampusNews } from '../../campus/types';
import type { Professor } from '../../professors/types';
import type { ScheduleSlot } from '../../schedule/types';
import type { StudySession } from '../../study/types';
import type { Subject } from '../../subjects/types';
import { addDaysToKey, holidayOn, scheduleWeekday, toDateKey } from '../../agenda/utils/agendaDates.ts';
import { isCompletable } from '../../agenda/utils/agendaCompletion.ts';
import { agendaOfDay, dayCounts } from '../../../shared/services/notificationTexts.ts';

/**
 * El resumen de un día (ADR 054): junta en un sitio las clases, la agenda, lo vencido, el campus, el
 * estudio y lo que viene mañana. Función pura: recibe los datos y la hora.
 */

/** Cómo va una clase de hoy; null en otro día. */
export type ClassState = 'done' | 'now' | 'next' | 'later' | null;

export interface SummaryClass {
  slot: ScheduleSlot;
  subject?: Subject;
  professor?: Professor;
  state: ClassState;
}

export interface DaySummary {
  isToday: boolean;
  /** Lo esencial en una frase: qué queda hoy, o cómo fue ese día. */
  headline: string;
  /** El titular ya dice que no hay clases ni actividades, o que es día libre. */
  nothingPlanned: boolean;
  holiday?: AgendaEvent;
  classes: SummaryClass[];
  agenda: AgendaEvent[];
  /** Tareas vencidas sin hacer (solo hoy). */
  overdue: AgendaEvent[];
  campus: CampusNews[];
  studyMinutes: number;
  studySessions: number;
  /** Lo de mañana (solo hoy). */
  tomorrow?: { counts: string; firstClass?: string; holiday?: AgendaEvent; agenda: AgendaEvent[] };
}

export interface DaySummaryData {
  slots: readonly ScheduleSlot[];
  subjects: readonly Subject[];
  professors: readonly Professor[];
  events: readonly AgendaEvent[];
  news: readonly CampusNews[];
  sessions: readonly StudySession[];
}

const clock = (date: Date): string => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

function classesOn(slots: readonly ScheduleSlot[], events: readonly AgendaEvent[], dateKey: string): ScheduleSlot[] {
  if (holidayOn(events, dateKey)) return [];
  return slots.filter((slot) => slot.dayOfWeek === scheduleWeekday(dateKey)).sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/** ¿Falta por hacer? Lo que no se completa (un cumpleaños) no queda pendiente. */
const isPending = (event: AgendaEvent): boolean => isCompletable(event.type) && !event.done;

/**
 * Lo que no tuvo nada ese día, en una sola línea («Sin clases ni estudio hoy.»), en vez de un recuadro
 * vacío por cada cosa (ADR 056). No repite lo que ya dijo el titular; null, si no falta nada por decir.
 */
export function quietLine(summary: DaySummary, hasCampus: boolean): string | null {
  const quiet = [
    !summary.nothingPlanned && !summary.holiday && summary.classes.length === 0 && 'clases',
    !summary.nothingPlanned && summary.agenda.length === 0 && 'actividades',
    hasCampus && summary.campus.length === 0 && 'novedades del campus',
    summary.studySessions === 0 && 'estudio',
  ].filter((item): item is string => typeof item === 'string');
  if (quiet.length === 0) return null;
  const last = quiet[quiet.length - 1];
  const list = quiet.length === 1 ? last : `${quiet.slice(0, -1).join(', ')} ni ${last}`;
  return `Sin ${list} ${summary.isToday ? 'hoy' : 'ese día'}.`;
}

export function buildDaySummary(data: DaySummaryData, dateKey: string, now: Date): DaySummary {
  const { slots, subjects, professors, events } = data;
  const todayKey = toDateKey(now);
  const isToday = dateKey === todayKey;
  const time = clock(now);
  const holiday = holidayOn(events, dateKey);
  const agenda = agendaOfDay(events, dateKey);

  let nextFound = false;
  const classes = classesOn(slots, events, dateKey).map<SummaryClass>((slot) => {
    let state: ClassState = null;
    if (isToday) {
      if (slot.endTime <= time) state = 'done';
      else if (slot.startTime <= time) state = 'now';
      else state = nextFound ? 'later' : 'next';
      if (state === 'next') nextFound = true;
    }
    const subject = subjects.find((item) => item.id === slot.subjectId);
    const professorId = slot.professorId || subject?.professorId;
    return { slot, subject, professor: professors.find((item) => item.id === professorId), state };
  });

  let headline: string;
  const counts = dayCounts(classes.length, agenda);
  if (isToday) {
    const classesLeft = classes.filter((item) => item.state !== 'done').length;
    const left = dayCounts(classesLeft, agenda.filter(isPending));
    if (left) headline = `Te ${/^1 [^,]+$/.test(left) && !left.includes(' y ') ? 'queda' : 'quedan'} ${left}.`;
    else if (holiday) headline = `Día libre: ${holiday.title}.`;
    else headline = counts ? 'Ya terminaste todo lo de hoy.' : 'Hoy no tienes clases ni actividades.';
  } else if (holiday && !counts) headline = `Fue día libre: ${holiday.title}.`;
  else headline = counts ? `Hubo ${counts}.` : 'No hubo clases ni actividades.';

  const sessions = data.sessions.filter((session) => toDateKey(new Date(session.startedAt)) === dateKey);
  const tomorrowKey = addDaysToKey(dateKey, 1);
  const tomorrowClasses = classesOn(slots, events, tomorrowKey);
  const tomorrowAgenda = agendaOfDay(events, tomorrowKey).filter((event) => !event.done);

  return {
    isToday,
    headline,
    nothingPlanned: !counts,
    holiday,
    classes,
    agenda,
    overdue: isToday ? events.filter((event) => event.type === 'task' && !event.done && event.date < todayKey).sort((a, b) => b.date.localeCompare(a.date)) : [],
    campus: data.news.filter((item) => toDateKey(new Date(item.at)) === dateKey),
    studyMinutes: sessions.reduce((sum, session) => sum + session.minutes, 0),
    studySessions: sessions.length,
    tomorrow: isToday
      ? { counts: dayCounts(tomorrowClasses.length, tomorrowAgenda), firstClass: tomorrowClasses[0]?.startTime, holiday: holidayOn(events, tomorrowKey), agenda: tomorrowAgenda }
      : undefined,
  };
}
