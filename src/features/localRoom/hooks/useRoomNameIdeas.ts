import { useMemo } from 'react';
import { useMinuteNow } from '../../../shared/hooks/useMinuteNow';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { minutesOf } from '../../schedule/utils/slotPlanning';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { roomNameIdeas } from '../utils/roomText';

/** Materias de hoy que siguen o están por empezar, para nombrar la sala con un toque. */
export function useRoomNameIdeas(): string[] {
  const now = useMinuteNow();
  const { slots } = useSchedule();
  const { subjects } = useSubjects();
  return useMemo(() => {
    const names = new Map(subjects.filter((subject) => !subject.isArchived).map((subject) => [subject.id, subject.name]));
    const weekday = now.getDay() || 7;
    const today = slots.flatMap((slot) => {
      const name = names.get(slot.subjectId);
      return name && slot.dayOfWeek === weekday ? [{ name, start: minutesOf(slot.startTime), end: minutesOf(slot.endTime) }] : [];
    });
    return roomNameIdeas(today, now.getHours() * 60 + now.getMinutes());
  }, [now, slots, subjects]);
}
