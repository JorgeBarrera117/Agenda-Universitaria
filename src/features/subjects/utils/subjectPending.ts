import type { AgendaEvent } from '../../agenda/types/index.ts';

/**
 * Lo pendiente de una materia, de lo más próximo a lo más lejano. Una tarea sigue pendiente aunque haya
 * vencido; lo demás (exámenes, recordatorios…) deja de estarlo cuando pasa su fecha.
 */
export function pendingOfSubject(events: readonly AgendaEvent[], subjectId: string, todayKey: string): AgendaEvent[] {
  return events
    .filter((event) => {
      if (event.subjectId !== subjectId || event.done) return false;
      if (event.type === 'task') return true;
      const lastDay = event.endDate && event.endDate > event.date ? event.endDate : event.date;
      return lastDay >= todayKey;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
}
