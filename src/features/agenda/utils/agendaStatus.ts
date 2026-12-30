import type { AgendaEvent } from '../types';
import { completionWords } from './agendaCompletion';
import { eventCoversDay } from './agendaDates';

export type AgendaStatusTone = 'done' | 'danger' | 'today' | 'past' | 'upcoming';

export interface AgendaStatus {
  label: string;
  tone: AgendaStatusTone;
}

/**
 * Estado de un evento respecto a hoy: completado (Hecha, Rendido, Listo…), Vencida / Pendiente (tareas)
 * o Hoy / Ya pasó / Próximo (lo demás). Así un recordatorio de ayer no parece "pendiente" al verlo en el calendario.
 */
export function agendaStatus(event: AgendaEvent, todayKey: string): AgendaStatus {
  const lastDay = event.endDate && event.endDate > event.date ? event.endDate : event.date;
  const words = completionWords(event.type);
  if (event.done && words) return { label: words.status, tone: 'done' };
  if (event.type === 'task') {
    if (event.date < todayKey) return { label: 'Vencida', tone: 'danger' };
    if (event.date === todayKey) return { label: 'Para hoy', tone: 'today' };
    return { label: 'Pendiente', tone: 'upcoming' };
  }
  if (lastDay < todayKey) return { label: 'Ya pasó', tone: 'past' };
  if (eventCoversDay(event, todayKey)) return { label: 'Hoy', tone: 'today' };
  return { label: 'Próximo', tone: 'upcoming' };
}

/** Franja de un día libre. En oscuro, un rojo suave como en Android: el del error parecía avisar de un problema. */
export const HOLIDAY_BANNER_CLASS =
  'bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)] dark:bg-[color-mix(in_srgb,var(--color-md-error)_22%,var(--md-card-surface))]';

export const AGENDA_STATUS_CLASS: Record<AgendaStatusTone, string> = {
  done: 'bg-[var(--color-md-success-container)] text-[var(--color-md-on-success-container)]',
  danger: 'bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)]',
  today: 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]',
  past: 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface-variant)]',
  upcoming: 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]',
};
