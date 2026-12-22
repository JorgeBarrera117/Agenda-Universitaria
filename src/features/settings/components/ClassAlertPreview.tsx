import React from 'react';
import { describeSlot } from '../../../shared/services/notificationTexts';
import { scheduleWeekday } from '../../agenda/utils/agendaDates';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import type { ScheduleSlot } from '../../schedule/types';
import type { Subject } from '../../subjects/types';
import type { AppSettings } from '../types';

interface ClassAlertPreviewProps {
  settings: AppSettings;
  slots: ScheduleSlot[];
  subjects: Subject[];
}

/** Sin horario todavía, un ejemplo con la misma forma. */
const SAMPLE_SUBJECT = { id: 'ejemplo', name: 'Cálculo' } as Subject;
const SAMPLE_SLOT = { id: 'ejemplo', subjectId: 'ejemplo', dayOfWeek: 1, startTime: '08:00', endTime: '10:00', classroom: 'Aula 204' } as ScheduleSlot;

/**
 * «Así te avisará»: el mismo texto que llegará, con una clase propia. Se ve el efecto de cada opción al
 * cambiarla, sin esperar a la próxima clase (reconocer en vez de imaginar).
 */
export const ClassAlertPreview: React.FC<ClassAlertPreviewProps> = ({ settings, slots, subjects }) => {
  const today = scheduleWeekday(useTodayKey());
  const next = [...slots].sort((a, b) => ((a.dayOfWeek - today + 7) % 7) - ((b.dayOfWeek - today + 7) % 7) || a.startTime.localeCompare(b.startTime))[0];
  const texts = describeSlot(next ?? SAMPLE_SLOT, next ? subjects : [SAMPLE_SUBJECT], settings);
  const { title, body } = settings.notify15MinBefore ? texts.before : texts.start;
  return (
    <figure className="space-y-1.5">
      <figcaption className="px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Así te avisará</figcaption>
      <div className="flex items-start gap-3 rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-3 shadow-2xs soft:rounded-3xl">
        <img src="./app-icon-claro.svg" alt="" className="h-9 w-9 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-snug text-[var(--color-md-on-surface)]">{title}</p>
          <p className="text-xs leading-snug text-[var(--color-md-on-surface-variant)]">{body}</p>
        </div>
      </div>
    </figure>
  );
};
