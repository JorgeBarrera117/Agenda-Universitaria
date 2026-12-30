import type { StudySession } from '../types/index.ts';

export interface StudySubjectStats {
  /** '' = sin materia. */
  subjectId: string;
  minutes: number;
  /** Sesiones de concentración guardadas (terminadas o cortadas a mitad). */
  sessions: number;
}

export interface StudyWeekStats {
  /** Minutos estudiados esta semana (de lunes a hoy). */
  totalMinutes: number;
  /** Por materia, de más a menos minutos. */
  bySubject: StudySubjectStats[];
  sessions: number;
  /** Minutos de cada día, de lunes (0) a domingo (6). */
  byDay: number[];
}

/** Lunes de esta semana a las 00:00 (hora local), en ISO. */
export function startOfWeekIso(now = new Date()): string {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday.toISOString();
}

/** "2 h 30 min", "45 min", "0 min". */
export function formatStudyMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Lo mismo en muy poco sitio, sobre la columna de un día: «25′», «1h», «1h15». */
export function compactStudyMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}′`;
  return rest === 0 ? `${hours}h` : `${hours}h${String(rest).padStart(2, '0')}`;
}

/** "1 sesión", "3 sesiones". */
export function formatSessions(count: number): string {
  return `${count} ${count === 1 ? 'sesión' : 'sesiones'}`;
}

/**
 * Materia de una sesión, o '' si no tiene o si la suya ya se eliminó: así lo estudiado sin materia sale
 * junto y no en varios renglones iguales. Sin `known` (aún cargando) se respeta lo guardado.
 */
export function studySubjectOf(session: StudySession, known?: ReadonlySet<string>): string {
  const id = session.subjectId ?? '';
  return known && !known.has(id) ? '' : id;
}

export function summarizeWeek(sessions: readonly StudySession[], known?: ReadonlySet<string>): StudyWeekStats {
  const bySubject = new Map<string, StudySubjectStats>();
  const byDay = [0, 0, 0, 0, 0, 0, 0];
  let totalMinutes = 0;
  for (const session of sessions) {
    totalMinutes += session.minutes;
    const key = studySubjectOf(session, known);
    const row = bySubject.get(key) ?? { subjectId: key, minutes: 0, sessions: 0 };
    row.minutes += session.minutes;
    row.sessions += 1;
    bySubject.set(key, row);
    // Día de la semana local, con el lunes como 0
    byDay[(new Date(session.startedAt).getDay() + 6) % 7] += session.minutes;
  }
  return { totalMinutes, sessions: sessions.length, byDay, bySubject: [...bySubject.values()].sort((a, b) => b.minutes - a.minutes) };
}

/** Hora local «HH:MM» de una fecha. */
export const clockOf = (date: Date): string => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

/** Minutos que se pueden anotar a mano en una sesión (los mismos que acepta el asistente de IA). */
export const SESSION_MINUTES = { min: 1, max: 600 } as const;

/** Por qué no se puede guardar una sesión escrita a mano, o null. */
export function sessionProblem(start: Date, minutes: number, now: Date): string | null {
  if (Number.isNaN(start.getTime())) return 'Elige el día y la hora en que empezaste.';
  if (start.getTime() > now.getTime()) return 'Esa hora aún no llega. Elige cuándo empezaste.';
  // Un minuto de margen: «25 min, terminé ahora» no debe fallar por los segundos
  if (start.getTime() + minutes * 60_000 > now.getTime() + 60_000) return 'Terminaría después de ahora. Cambia la hora o los minutos.';
  return null;
}

/** Otra sesión ya anotada en ese rato, para avisar (no lo impide). */
export function overlappingSession(sessions: readonly StudySession[], start: Date, minutes: number, ownId?: string): StudySession | undefined {
  const from = start.getTime();
  const to = from + minutes * 60_000;
  return sessions.find((s) => {
    const other = new Date(s.startedAt).getTime();
    return s.id !== ownId && other < to && other + s.minutes * 60_000 > from;
  });
}

/** Siguiente valor al tocar − o +: de `step` en `step` (25 → 30; 27 → 30), sin salir de los límites. */
export function stepValue(value: number, direction: 1 | -1, step: number, min: number, max: number): number {
  const next = direction === 1 ? (Math.floor(value / step) + 1) * step : (Math.ceil(value / step) - 1) * step;
  return Math.min(max, Math.max(min, next));
}

/** El aviso al terminar una fase: qué acabó y qué sigue. `breakMin` es lo que dura el descanso que toca. */
export function phaseEndText(finished: 'focus' | 'break', wasLongBreak: boolean, nextRunning: boolean, breakMin: number): string {
  if (finished === 'focus') {
    return nextRunning ? `¡Sesión terminada! Descansa ${breakMin} min: levántate y toma agua.` : `¡Sesión terminada! Te toca un descanso de ${breakMin} min.`;
  }
  if (wasLongBreak) return nextRunning ? 'Terminó el descanso largo. Empezó un ciclo nuevo.' : 'Terminó el descanso largo. ¿Empiezas otro ciclo?';
  return nextRunning ? 'Terminó el descanso. Empezó la siguiente sesión.' : 'Terminó el descanso. ¿Empiezas la siguiente sesión?';
}

/** Lo que se dice al cortar una sesión o reiniciar el ciclo. */
export function cutMessage(title: string, savedMinutes: number | null): string {
  return savedMinutes === null ? title : `${title} Se guardaron ${formatStudyMinutes(savedMinutes)}.`;
}
