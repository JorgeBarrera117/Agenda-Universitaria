import { formatClockTime } from '../../../shared/utils/timeFormat.ts';
import type { TimeFormat } from '../../settings/types';

/** Horario de asesoría que se está armando con el reloj, antes de pasarlo al texto. */
export interface AdvisingDraft {
  days: readonly string[];
  from: string;
  to: string;
}

export const EMPTY_ADVISING_DRAFT: AdvisingDraft = { days: [], from: '14:00', to: '16:00' };

export const ADVISING_DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const;

/** «Lunes», «Lunes y Martes», «Lunes, Miércoles y Viernes». */
function joinDays(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** La hora final no es posterior a la inicial. */
export function isAdvisingRangeInvalid({ from, to }: AdvisingDraft): boolean {
  return Boolean(from && to && to <= from);
}

/** «Martes y Jueves de 14:00 a 16:00», o null si falta algo o las horas no cuadran. */
export function advisingLine(draft: AdvisingDraft, timeFormat: TimeFormat | undefined): string | null {
  if (draft.days.length === 0 || !draft.from || !draft.to || isAdvisingRangeInvalid(draft)) return null;
  return `${joinDays(draft.days)} de ${formatClockTime(draft.from, timeFormat)} a ${formatClockTime(draft.to, timeFormat)}`;
}

/** Suma un renglón al texto de asesorías sin perder lo que ya había. */
export function appendAdvisingLine(notes: string, line: string): string {
  return notes.trim() ? `${notes.trim()}\n${line}` : line;
}
