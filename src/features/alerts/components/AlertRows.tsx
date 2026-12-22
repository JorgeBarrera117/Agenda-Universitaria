import React from 'react';
import { CalendarClock, GraduationCap, School, ShieldCheck, Sunrise } from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import type { TimeFormat } from '../../settings/types';
import { AGENDA_TYPE_LABEL } from '../../agenda/types';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { SubjectIcon } from '../../subjects/components/SubjectIcon';
import type { PendingItem, UpcomingAlert } from '../utils/alertCenter';
import { fillWithInk } from '../../../shared/utils/ink';

/** Etiqueta corta de origen y tipo, sobre el título: «HORARIO · CLASE», «AGENDA · FORO». */
function alertLabel(alert: UpcomingAlert): string {
  if (alert.kind === 'class') return 'HORARIO · CLASE';
  if (alert.kind === 'summary') return 'HORARIO · RESUMEN';
  return `AGENDA · ${(alert.eventType ? AGENDA_TYPE_LABEL[alert.eventType] : 'Evento').toUpperCase()}`;
}

/** Etiqueta, título y detalle de una fila. */
const AlertText: React.FC<{ label: string; title: string; detail: string; danger?: boolean }> = ({ label, title, detail, danger }) => (
  <span className="min-w-0 flex-1">
    <span
      className={`mb-0.5 block text-11px font-bold uppercase tracking-wide ${
        danger ? 'text-[var(--color-md-error)]' : 'text-[var(--color-md-on-surface-variant)]'
      }`}
    >
      {label}
    </span>
    <span className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--color-md-on-surface)]">{title}</span>
    <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">{detail}</span>
  </span>
);

/** Fila tocable de un aviso (menú de PC y pantalla del teléfono). */
// Sin flecha «›» al final: en el teléfono le quitaba espacio al título (toda la fila se puede tocar)
const ALERT_ROW_CLASS =
  'flex w-full min-h-[60px] items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] active:bg-[var(--color-md-on-surface)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] cursor-pointer';

/** Un aviso de «Lo que viene»: hora, insignia canónica con el color de la materia/evento, título y detalle. */
export const AlertRow: React.FC<{ alert: UpcomingAlert; timeFormat: TimeFormat | undefined; onOpen: () => void }> = ({ alert, timeFormat, onOpen }) => {
  const label = alertLabel(alert);
  // El tipo ya se lee en la etiqueta. Los títulos especiales, como «Repasa para», se conservan.
  const typeLabel = alert.eventType ? AGENDA_TYPE_LABEL[alert.eventType] : '';
  const title = alert.eventTitle && alert.title === `${typeLabel}: ${alert.eventTitle}` ? alert.eventTitle : alert.title;
  const time = `${String(alert.at.getHours()).padStart(2, '0')}:${String(alert.at.getMinutes()).padStart(2, '0')}`;
  const badgeBg = alert.subject?.color || (alert.kind === 'class' || alert.kind === 'summary' ? 'var(--area-schedule, var(--color-md-primary))' : 'var(--color-md-primary)');
  return (
    <button type="button" onClick={onOpen} className={ALERT_ROW_CLASS}>
      <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-[var(--color-md-on-surface-variant)]">{formatClockTime(time, timeFormat)}</span>
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={fillWithInk(badgeBg)}
      >
        {alert.kind === 'class' ? (
          alert.subject?.icon ? (
            <SubjectIcon icon={alert.subject.icon} className="h-[18px] w-[18px]" />
          ) : (
            <School className="h-[18px] w-[18px]" />
          )
        ) : alert.kind === 'summary' ? (
          <Sunrise className="h-[18px] w-[18px]" />
        ) : alert.eventType ? (
          <AgendaTypeIcon type={alert.eventType} className="h-[18px] w-[18px]" />
        ) : (
          <CalendarClock className="h-[18px] w-[18px]" />
        )}
      </span>
      <AlertText label={label} title={title} detail={alert.body} />
    </button>
  );
};

/** Algo de «Pendiente»: una tarea vencida (aislada en rojo) o un cumpleaños de hoy. */
export const PendingRow: React.FC<{ item: PendingItem; onOpen: () => void }> = ({ item, onOpen }) => {
  const birthday = item.kind === 'birthday';
  return (
    <button type="button" onClick={onOpen} className={ALERT_ROW_CLASS}>
      <span
        aria-hidden="true"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          birthday ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]' : 'bg-[var(--color-md-error)] text-[var(--color-md-on-error)]'
        }`}
      >
        <AgendaTypeIcon type={birthday ? 'birthday' : 'task'} className="h-[18px] w-[18px]" />
      </span>
      <AlertText
        label={birthday ? 'AGENDA · CUMPLEAÑOS' : `VENCIDA · ${AGENDA_TYPE_LABEL.task.toUpperCase()}`}
        title={item.title}
        detail={birthday ? 'Es hoy' : item.detail}
        danger={!birthday}
      />
    </button>
  );
};

/** Novedades del campus sin leer: lleva a su bandeja (ADR 048). */
export const CampusNewsRow: React.FC<{ count: number; onOpen: () => void }> = ({ count, onOpen }) => (
  <button type="button" onClick={onOpen} className={ALERT_ROW_CLASS}>
    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--area-agenda)] text-white">
      <GraduationCap className="h-[18px] w-[18px]" />
    </span>
    <AlertText label="CAMPUS · NOVEDADES" title={count === 1 ? '1 novedad sin leer' : `${count} novedades sin leer`} detail="Toca para ver qué cambió" />
  </button>
);

/** Aviso de que el equipo no dio permiso, con el botón para pedirlo. */
export const PermissionWarning: React.FC<{ onRequest: () => void }> = ({ onRequest }) => (
  <AlertBanner
    tone="error"
    className="font-normal"
    actions={
      <button type="button" onClick={onRequest} className="hit-44 ml-6 mt-1.5 inline-flex min-h-8 cursor-pointer items-center gap-1 font-semibold underline underline-offset-2">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Pedir permiso
      </button>
    }
  >
    <p>Este equipo no dio permiso para mostrar notificaciones, así que no te llegarán.</p>
  </AlertBanner>
);
