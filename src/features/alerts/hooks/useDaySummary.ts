import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { fromDateKey } from '../../agenda/utils/agendaDates';
import { useCampusInbox } from '../../campus/hooks/useCampusInbox';
import { campusRepository } from '../../campus/repositories/campusRepository';
import type { CampusNews } from '../../campus/types';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { studyRepository } from '../../study/repositories/studyRepository';
import type { StudySession } from '../../study/types';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { forReminders, useWeather } from '../../weather/state/weatherStore';
import { daySummaryWeather, degrees, forecastDay } from '../../weather/utils/weather';
import { buildDaySummary } from '../utils/daySummary';

const NO_NEWS: CampusNews[] = [];
const NO_SESSIONS: StudySession[] = [];

/** Los datos del resumen de un día, en vivo: se actualiza cada minuto mientras está abierto. */
export function useDaySummary(dateKey: string) {
  const { slots, isLoading: slotsLoading } = useSchedule();
  const { subjects } = useSubjects();
  const { professors } = useProfessors();
  const { events, isLoading: eventsLoading } = useAgenda();
  const { settings } = useAppSettings();
  const { hasCampus } = useCampusInbox();
  const weatherState = useWeather();
  const news = useLiveQuery(() => campusRepository.getNews(), [], NO_NEWS);
  const sessions = useLiveQuery(() => studyRepository.since(fromDateKey(dateKey).toISOString()), [dateKey], NO_SESSIONS);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const summary = useMemo(
    () => buildDaySummary({ slots, subjects, professors, events, news, sessions }, dateKey, now),
    [slots, subjects, professors, events, news, sessions, dateKey, now]
  );

  const weather = useMemo(() => {
    const current = forReminders(weatherState);
    const day = current && forecastDay(current.forecast, dateKey);
    // De un día pasado no se guarda el clima que hizo
    if (!current || !day || !summary.isToday) return null;
    // En un día libre nadie va a clase: sin paraguas
    const { line, umbrella } = daySummaryWeather(summary.holiday ? [] : slots, subjects, dateKey, current.forecast, true, settings.timeFormat);
    return { code: current.forecast.currentCode, temperature: degrees(current.forecast.currentTempC), line: line?.replace(/^Clima: /, '') ?? '', umbrella };
  }, [weatherState, slots, subjects, dateKey, settings.timeFormat, summary.isToday, summary.holiday]);

  return { summary, weather, subjects, events, hasCampus, settings, isLoading: slotsLoading || eventsLoading };
}
