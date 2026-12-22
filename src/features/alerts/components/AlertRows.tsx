import React from 'react';
import { CalendarArrowUp, CalendarClock, Check, GraduationCap, School, Sunrise } from 'lucide-react';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import type { AppSettings } from '../../settings/types';
import { AGENDA_TYPE_LABEL } from '../../agenda/types';
import type { AgendaEvent } from '../../agenda/types';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { completionWords } from '../../agenda/utils/agendaCompletion';
import { SubjectIcon } from '../../subjects/components/SubjectIcon';
import { alertRowText, type PendingItem, type UpcomingAlert } from '../utils/alertCenter';
import { fillWithInk } from '../../../shared/utils/ink';

/** Título y hasta dos líneas de datos de una fila. El título va primero: es lo que se busca al recorrer la lista. */
const AlertText: React.FC<{ title: string; detail: string; extra?: string; danger?: boolean }> = ({ title, detail, extra, danger }) => (
  <span className="min-w-0 flex-1">
    <span className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--color-md-on-surface)]">{title}</span>
    {detail && (
      <span className={`line-clamp-2 text-xs leading-snug ${danger ? 'font-semibold text-[var(--color-md-error)]' : 'text-[var(--color-md-on-surface-variant)]'}`}>{detail}</span>
    )}
    {extra && <span className="line-clamp-2 text-xs leading-snug text-[var(--color-md-on-surface-variant)]">{extra}</span>}
  </span>
);

/** Fila tocable de un aviso (menú de PC y pantalla del teléfono). */
// Sin flecha «›» al final: en el teléfono le quitaba espacio al título (toda la fila se puede tocar)
const ALERT_ROW_CLASS =
  'flex w-full min-h-[56px] items-start gap-2.5 rounded-2xl px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] active:bg-[var(--color-md-on-surface)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] cursor-pointer';

const BADGE_CLASS = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl [&>svg]:h-[18px] [&>svg]:w-[18px]';

const alertIcon = (alert: UpcomingAlert): React.ReactNode => {
  if (alert.kind === 'class') return alert.subject?.icon ? <SubjectIcon icon={alert.subject.icon} /> : <School />;
  if (alert.kind === 'summary') return <Sunrise />;
  return alert.eventType ? <AgendaTypeIcon type={alert.eventType} /> : <CalendarClock />;
};

/** Un aviso de «Lo que viene»: la hora en que avisa, la insignia de la materia o del tipo y de qué trata. */
export const AlertRow: React.FC<{ alert: UpcomingAlert; settings: AppSettings; todayKey: string; onOpen: () => void }> = ({ alert, settings, todayKey, onOpen }) => {
  const { title, detail, extra } = alertRowText(alert, todayKey, settings);
  const time = `${String(alert.at.getHours()).padStart(2, '0')}:${String(alert.at.getMinutes()).padStart(2, '0')}`;
  const [clock, ...suffix] = formatClockTime(time, settings.timeFormat).split(' ');
  // Las clases y el resumen son del Horario; lo de la agenda sin materia, de la Agenda
  const badge = alert.subject?.color || (alert.kind === 'agenda' ? 'var(--area-agenda, var(--color-md-primary))' : 'var(--area-schedule, var(--color-md-primary))');
  return (
    <button type="button" onClick={onOpen} className={ALERT_ROW_CLASS}>
      <span className="w-10 shrink-0 pt-0.5 text-right text-xs font-bold leading-snug tabular-nums text-[var(--color-md-on-surface)]">
        {clock}
        {suffix.length > 0 && <span className="block whitespace-nowrap font-medium text-[var(--color-md-on-surface-variant)]">{suffix.join(' ')}</span>}
      </span>
      <span aria-hidden="true" className={BADGE_CLASS} style={fillWithInk(badge)}>
        {alertIcon(alert)}
      </span>
      <AlertText title={title} detail={detail} extra={extra} />
    </button>
  );
};

const PENDING_ACTION_CLASS =
  'hit-44 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--color-md-on-surface)]/[0.07] px-3 text-13px font-semibold text-[var(--color-md-on-surface)] transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/[0.12] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)]';

interface PendingRowProps {
  item: PendingItem;
  onOpen: () => void;
  onComplete: (event: AgendaEvent) => void;
  onPostpone: (event: AgendaEvent) => void;
}

/** Algo de «Pendiente»: un cumpleaños de hoy o una tarea vencida, que se resuelve ahí mismo (Zeigarnik). */
export const PendingRow: React.FC<PendingRowProps> = ({ item, onOpen, onComplete, onPostpone }) => {
  const birthday = item.kind === 'birthday';
  const { event } = item;
  const doneLabel = completionWords(event.type)?.status ?? 'Hecha';
  return (
    <div>
      <button type="button" onClick={onOpen} className={ALERT_ROW_CLASS}>
        <span
          aria-hidden="true"
          className={`${BADGE_CLASS} ${birthday ? '' : 'bg-[var(--color-md-error)] text-[var(--color-md-on-error)]'}`}
          style={birthday ? fillWithInk('var(--area-agenda, var(--color-md-primary))') : undefined}
        >
          <AgendaTypeIcon type={event.type} />
        </span>
        <AlertText title={item.title} detail={birthday ? `${AGENDA_TYPE_LABEL.birthday}: hoy` : item.detail} danger={!birthday} />
      </button>
      {!birthday && (
        <div className="flex flex-wrap gap-2 pb-2 pl-14 pr-2">
          <button type="button" onClick={() => onComplete(event)} aria-label={`${doneLabel}: ${event.title}`} className={PENDING_ACTION_CLASS}>
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            {doneLabel}
          </button>
          <button type="button" onClick={() => onPostpone(event)} aria-label={`Pasar a mañana: ${event.title}`} className={PENDING_ACTION_CLASS}>
            <CalendarArrowUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            Pasar a mañana
          </button>
        </div>
      )}
    </div>
  );
};

/** Novedades del campus sin leer: lleva a su bandeja (ADR 048). */
export const CampusNewsRow: React.FC<{ count: number; onOpen: () => void }> = ({ count, onOpen }) => (
  <button type="button" onClick={onOpen} className={ALERT_ROW_CLASS}>
    <span aria-hidden="true" className={BADGE_CLASS} style={fillWithInk('var(--area-agenda, var(--color-md-primary))')}>
      <GraduationCap />
    </span>
    <AlertText title={count === 1 ? '1 novedad sin leer' : `${count} novedades sin leer`} detail="Actividades nuevas, retiradas o con otra fecha" />
  </button>
);
