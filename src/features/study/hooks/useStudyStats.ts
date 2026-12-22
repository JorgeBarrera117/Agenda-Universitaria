import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { fromDateKey } from '../../../shared/utils/calendarDates';
import { studyRepository } from '../repositories/studyRepository';
import type { StudySession } from '../types';
import { startOfWeekIso, summarizeWeek, type StudyWeekStats } from '../utils/studyStats';

export { formatSessions, formatStudyMinutes } from '../utils/studyStats';

const NONE: StudySession[] = [];

/** Lo estudiado esta semana, en vivo: se actualiza al terminar cada sesión y al empezar otra semana. */
export function useStudyWeekStats(): StudyWeekStats {
  const from = startOfWeekIso(fromDateKey(useTodayKey()));
  const { subjects, isLoading } = useSubjects();
  const sessions = useLiveQuery(() => studyRepository.since(from), [from], NONE);
  return useMemo(() => summarizeWeek(sessions, isLoading ? undefined : new Set(subjects.map((s) => s.id))), [sessions, subjects, isLoading]);
}
