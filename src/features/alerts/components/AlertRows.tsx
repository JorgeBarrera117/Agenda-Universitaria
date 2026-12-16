import React from 'react';
import { AlertTriangle, CalendarClock, Clock, Gift, Sun } from 'lucide-react';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import type { TimeFormat } from '../../settings/types';
import type { PendingItem, UpcomingAlert } from '../utils/alertCenter';

const KIND_ICON = { class: Clock, summary: Sun, agenda: CalendarClock } as const;

/** Fila tocable de un aviso (menú de PC y pantalla del teléfono). */
// Sin flecha «›» al final: en el teléfono le quitaba espacio al título (toda la fila se puede tocar)
const ALERT_ROW_CLASS =
  'flex w-full min-h-[52px] items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] active:bg-[var(--color-md-on-surface)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] cursor-pointer';

/** Un aviso de «Lo que viene»: hora, ícono con el color de la materia, título y detalle. */
export const AlertRow: React.FC<{ alert: UpcomingAlert; timeFormat: TimeFormat | undefined; onOpen: () => void }> = ({ alert, timeFormat, onOpen }) => {
  const Icon = KIND_ICON[alert.kind];
  const time = `${String(alert.at.getHours()).padStart(2, '0')}:${String(alert.at.getMinutes()).padStart(2, '0')}`;
  return (
    <button type="button" onClick={onOpen} className={ALERT_ROW_CLASS}>
      <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-[var(--color-md-on-surface-variant)]">{formatClockTime(time, timeFormat)}</span>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]"
        style={alert.subject?.color ? { backgroundColor: `${alert.subject.color}26`, color: alert.subject.color } : undefined}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--color-md-on-surface)]">{alert.title}</span>
        <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">{alert.body}</span>
      </span>
    </button>
  );
};

/** Algo de «Pendiente»: una tarea vencida o un cumpleaños de hoy. */
export const PendingRow: React.FC<{ item: PendingItem; onOpen: () => void }> = ({ item, onOpen }) => {
  const birthday = item.kind === 'birthday';
  const Icon = birthday ? Gift : AlertTriangle;
  return (
    <button type="button" onClick={onOpen} className={ALERT_ROW_CLASS}>
      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          birthday
            ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'bg-[#FFDAD6] text-[#410002] dark:bg-[#93000A] dark:text-[#FFDAD6]'
        }`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--color-md-on-surface)]">{item.title}</span>
        <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">{birthday ? 'Cumpleaños: es hoy' : item.detail}</span>
      </span>
    </button>
  );
};

/** Aviso de que el equipo no dio permiso, con el botón para pedirlo. */
export const PermissionWarning: React.FC<{ onRequest: () => void }> = ({ onRequest }) => (
  <div className="flex items-start gap-2 rounded-xl bg-[#FFDAD6] p-2.5 text-xs text-[#410002] dark:bg-[#93000A] dark:text-[#FFDAD6]">
    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
    <div className="min-w-0 flex-1">
      <p>Este equipo no dio permiso para mostrar notificaciones, así que no te llegarán.</p>
      <button type="button" onClick={onRequest} className="mt-1.5 cursor-pointer font-semibold underline underline-offset-2">
        Pedir permiso
      </button>
    </div>
  </div>
);
