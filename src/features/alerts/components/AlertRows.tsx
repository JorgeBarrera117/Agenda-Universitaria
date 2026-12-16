import React from 'react';
import { AlertTriangle, CalendarClock, School, ShieldCheck, Sunrise } from 'lucide-react';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import type { TimeFormat } from '../../settings/types';
import { AGENDA_TYPE_LABEL } from '../../agenda/types';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import type { PendingItem, UpcomingAlert } from '../utils/alertCenter';

/** Etiqueta corta de origen y tipo, sobre el título: «Horario · Clase», «Agenda · Foro». */
function alertLabel(alert: UpcomingAlert): string {
  if (alert.kind === 'class') return 'Horario · Clase';
  if (alert.kind === 'summary') return 'Horario · Resumen';
  return `Agenda · ${alert.eventType ? AGENDA_TYPE_LABEL[alert.eventType] : 'Evento'}`;
}

/** Etiqueta, título y detalle de una fila. */
const AlertText: React.FC<{ label: string; title: string; detail: string }> = ({ label, title, detail }) => (
  <span className="min-w-0 flex-1">
    <span className="mb-0.5 block text-xs font-semibold text-[var(--color-md-on-surface-variant)]">{label}</span>
    <span className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--color-md-on-surface)]">{title}</span>
    <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">{detail}</span>
  </span>
);

/** Fila tocable de un aviso (menú de PC y pantalla del teléfono). */
// Sin flecha «›» al final: en el teléfono le quitaba espacio al título (toda la fila se puede tocar)
const ALERT_ROW_CLASS =
  'flex w-full min-h-[52px] items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] active:bg-[var(--color-md-on-surface)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] cursor-pointer';

/** Un aviso de «Lo que viene»: hora, ícono con el color de la materia, título y detalle. */
export const AlertRow: React.FC<{ alert: UpcomingAlert; timeFormat: TimeFormat | undefined; onOpen: () => void }> = ({ alert, timeFormat, onOpen }) => {
  const label = alertLabel(alert);
  // El tipo ya se lee en la etiqueta. Los títulos especiales, como «Repasa para», se conservan.
  const typeLabel = alert.eventType ? AGENDA_TYPE_LABEL[alert.eventType] : '';
  const title = alert.eventTitle && alert.title === `${typeLabel}: ${alert.eventTitle}` ? alert.eventTitle : alert.title;
  const time = `${String(alert.at.getHours()).padStart(2, '0')}:${String(alert.at.getMinutes()).padStart(2, '0')}`;
  return (
    <button type="button" onClick={onOpen} className={ALERT_ROW_CLASS}>
      <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-[var(--color-md-on-surface-variant)]">{formatClockTime(time, timeFormat)}</span>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]"
        style={alert.subject?.color ? { backgroundColor: `${alert.subject.color}26`, color: alert.subject.color } : undefined}
      >
        {alert.kind === 'class' ? (
          <School className="h-4 w-4" />
        ) : alert.kind === 'summary' ? (
          <Sunrise className="h-4 w-4" />
        ) : alert.eventType ? (
          <AgendaTypeIcon type={alert.eventType} className="h-4 w-4" />
        ) : (
          <CalendarClock className="h-4 w-4" />
        )}
      </span>
      <AlertText label={label} title={title} detail={alert.body} />
    </button>
  );
};

/** Algo de «Pendiente»: una tarea vencida o un cumpleaños de hoy. */
export const PendingRow: React.FC<{ item: PendingItem; onOpen: () => void }> = ({ item, onOpen }) => {
  const birthday = item.kind === 'birthday';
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
        <AgendaTypeIcon type={birthday ? 'birthday' : 'task'} className="h-4 w-4" />
      </span>
      <AlertText label={`Agenda · ${AGENDA_TYPE_LABEL[birthday ? 'birthday' : 'task']}`} title={item.title} detail={birthday ? 'Es hoy' : item.detail} />
    </button>
  );
};

/** Aviso de que el equipo no dio permiso, con el botón para pedirlo. */
export const PermissionWarning: React.FC<{ onRequest: () => void }> = ({ onRequest }) => (
  <div className="flex items-start gap-2 rounded-xl bg-[#FFDAD6] p-2.5 text-xs text-[#410002] dark:bg-[#93000A] dark:text-[#FFDAD6]">
    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
    <div className="min-w-0 flex-1">
      <p>Este equipo no dio permiso para mostrar notificaciones, así que no te llegarán.</p>
      <button type="button" onClick={onRequest} className="mt-1.5 inline-flex cursor-pointer items-center gap-1 font-semibold underline underline-offset-2">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Pedir permiso
      </button>
    </div>
  </div>
);
