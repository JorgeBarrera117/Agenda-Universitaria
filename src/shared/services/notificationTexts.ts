import type { ScheduleSlot } from '../../features/schedule/types';
import type { Subject } from '../../features/subjects/types';
import type { AppSettings } from '../../features/settings/types';
import { formatClockTime, formatTimeRange } from '../utils/timeFormat.ts';

/**
 * Textos de los avisos de clase y del resumen del día. Solo funciones puras: las usan el servicio de
 * notificaciones (lo que suena) y el panel de avisos de la campana (lo que se ve), así dicen lo mismo.
 */

/** Minutos de anticipación del aviso «antes de la clase» (Ajustes → Notificaciones). */
export function leadMinutes(settings: Pick<AppSettings, 'reminderLeadMinutes'>): number {
  return settings.reminderLeadMinutes ?? 15;
}

/** Ids de los resúmenes del día: por encima de los de las clases (máx. 999 992), uno por día. */
const DAILY_SUMMARY_ID_BASE = 1_000_000;

/** Resumen del día: un aviso por cada día con clases, a la hora elegida (Android y escritorio). */
export function buildDailySummaries(
  slots: ScheduleSlot[],
  subjects: Subject[],
  settings: AppSettings
): { id: number; weekday: number; hour: number; minute: number; title: string; body: string }[] {
  if (!settings.dailySummaryEnabled) return [];
  const [hour, minute] = (settings.dailySummaryTime || '07:00').split(':').map(Number);
  const summaries = [];
  for (let day = 1; day <= 7; day++) {
    const daySlots = slots.filter((slot) => slot.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (daySlots.length === 0) continue;
    const items = daySlots.map((slot) => {
      const name = subjects.find((s) => s.id === slot.subjectId)?.name || 'Clase';
      return `${formatClockTime(slot.startTime, settings.timeFormat)} ${name}`;
    });
    const shown = items.slice(0, 4).join(' · ');
    const rest = items.length > 4 ? ` y ${items.length - 4} más` : '';
    summaries.push({
      id: DAILY_SUMMARY_ID_BASE + day,
      weekday: day,
      hour,
      minute,
      title: `Hoy tienes ${daySlots.length} ${daySlots.length === 1 ? 'clase' : 'clases'}`,
      body: `${shown}${rest}`,
    });
  }
  return summaries;
}

/** Textos comunes de los recordatorios de una clase (Android y escritorio). */
export function describeSlot(slot: ScheduleSlot, subjects: Subject[], settings: AppSettings) {
  const subject = subjects.find((s) => s.id === slot.subjectId);
  const subjectName = subject?.name || 'Clase';
  const codeTag = subject?.code ? `[${subject.code}] ` : '';
  const locationText =
    slot.modality === 'virtual'
      ? `Modalidad Virtual (${slot.classroom || 'En Línea'})`
      : `Aula: ${slot.classroom || 'Sin asignar'}${slot.building ? ` • ${slot.building}` : ''}`;
  return {
    subject,
    before: {
      title: `En ${leadMinutes(settings)} min: ${subjectName}`,
      body: `${codeTag}Tu clase comienza a las ${formatClockTime(slot.startTime, settings.timeFormat)}. ${locationText}`,
    },
    start: {
      title: `¡Comienza la clase de ${subjectName}!`,
      body: `${codeTag}Horario: ${formatTimeRange(slot.startTime, slot.endTime, settings.timeFormat, ' a ')}. ${locationText}`,
    },
  };
}

