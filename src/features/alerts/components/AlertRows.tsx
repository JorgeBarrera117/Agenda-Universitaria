import React from 'react';
import { CalendarArrowUp, CalendarClock, Check, GraduationCap, School, Sunrise } from 'lucide-react';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import type { AppSettings } from '../../settings/types';
import type { AgendaEvent } from '../../agenda/types';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { completionWords } from '../../agenda/utils/agendaCompletion';
import { SubjectIcon } from '../../subjects/components/SubjectIcon';
import { alertRowText, type PendingItem, type UpcomingAlert } from '../utils/alertCenter';
import { campusRowDetail, type InboxRow } from '../utils/alertLog';
import { AGENDA_BADGE, SCHEDULE_BADGE } from '../utils/alertColors';
import { fillWithInk } from '../../../shared/utils/ink';
import { SubjectText } from '../../subjects/components/SubjectText';
import type { Subject } from '../../subjects/types';

const ROW_CLASS = 'flex w-full min-h-[56px] items-start gap-2.5 rounded-2xl px-2.5 py-2 text-left';
// Sin flecha «›» al final: en el teléfono le quitaba espacio al título (toda la fila se puede tocar)
const ROW_BUTTON_CLASS =
  'transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] active:bg-[var(--color-md-on-surface)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] cursor-pointer';

interface AlertRowShellProps {
  /** Columna de la hora; sin ella, la insignia va primero. */
  time?: string;
  timeFormat?: AppSettings['timeFormat'];
  icon: React.ReactNode;
  /** Color de la materia o del área; sin él, el de error (vencidas). */
  color?: string;
  title: string;
  detail?: string;
  extra?: string;
  /** La materia que nombran los datos: sale con su ícono. */
  subject?: Subject;
  danger?: boolean;
  /** Tachado: ya se hizo. */
  done?: boolean;
  /** Llegó después de la última vez que se abrió la campana. */
  isNew?: boolean;
  /** A la derecha: «Ahora», «Terminó». */
  aside?: React.ReactNode;
  /** Sin él, la fila solo se lee. */
  onOpen?: () => void;
}

/** La fila de la campana y del resumen del día: hora, insignia, título y hasta dos líneas de datos. */
export const AlertRowShell: React.FC<AlertRowShellProps> = ({ time, timeFormat, icon, color, title, detail, extra, subject, danger, done, isNew, aside, onOpen }) => {
  const [clock, ...suffix] = time ? formatClockTime(time, timeFormat).split(' ') : [];
  const content = (
    <>
      {time !== undefined && (
        <span className="w-10 shrink-0 pt-0.5 text-right text-xs font-bold leading-snug tabular-nums text-[var(--color-md-on-surface)]">
          {clock}
          {suffix.length > 0 && <span className="block whitespace-nowrap font-medium text-[var(--color-md-on-surface-variant)]">{suffix.join(' ')}</span>}
        </span>
      )}
      <span
        aria-hidden="true"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl [&>svg]:h-[18px] [&>svg]:w-[18px] ${color ? '' : 'bg-[var(--color-md-error)] text-[var(--color-md-on-error)]'}`}
        style={color ? fillWithInk(color) : undefined}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`line-clamp-2 text-sm font-semibold leading-snug ${done ? 'text-[var(--color-md-on-surface-variant)] line-through' : 'text-[var(--color-md-on-surface)]'}`}>
          {title}
          {isNew && <span className="sr-only"> (nuevo)</span>}
        </span>
        {detail && (
          <span className={`line-clamp-2 text-xs leading-snug ${danger ? 'font-semibold text-[var(--color-md-error)]' : 'text-[var(--color-md-on-surface-variant)]'}`}>
            <SubjectText text={detail} subjects={[subject]} />
          </span>
        )}
        {extra && (
          <span className="line-clamp-2 text-xs leading-snug text-[var(--color-md-on-surface-variant)]">
            <SubjectText text={extra} subjects={[subject]} />
          </span>
        )}
      </span>
      {aside}
      {isNew && <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--color-md-badge)]" />}
    </>
  );
  if (!onOpen) return <div className={ROW_CLASS}>{content}</div>;
  return (
    <button type="button" onClick={onOpen} className={`${ROW_CLASS} ${ROW_BUTTON_CLASS}`}>
      {content}
    </button>
  );
};

const alertIcon = (alert: UpcomingAlert): React.ReactNode => {
  if (alert.kind === 'class') return alert.subject?.icon ? <SubjectIcon icon={alert.subject.icon} /> : <School />;
  if (alert.kind === 'summary') return <Sunrise />;
  return alert.eventType ? <AgendaTypeIcon type={alert.eventType} /> : <CalendarClock />;
};

interface InboxRowViewProps {
  row: InboxRow;
  settings: AppSettings;
  todayKey: string;
  isNew: boolean;
  onOpen: () => void;
}

/** Un aviso que llegó: la hora en que llegó, la insignia de la materia o del tipo y de qué trata. */
export const InboxRowView: React.FC<InboxRowViewProps> = ({ row, settings, todayKey, isNew, onOpen }) => {
  const time = `${String(row.at.getHours()).padStart(2, '0')}:${String(row.at.getMinutes()).padStart(2, '0')}`;
  const shared = { time, timeFormat: settings.timeFormat, isNew };
  if (row.type === 'campusMany')
    return <AlertRowShell {...shared} icon={<GraduationCap />} color={AGENDA_BADGE} title={`${row.count} novedades del campus`} detail="Actividades nuevas, retiradas o con otra fecha" onOpen={onOpen} />;
  if (row.type === 'campus')
    return (
      <AlertRowShell
        {...shared}
        icon={<GraduationCap />}
        color={row.subject?.color ?? AGENDA_BADGE}
        title={row.news.title}
        detail={campusRowDetail(row.news, todayKey, settings.timeFormat)}
        extra={row.subject?.name ?? 'Campus virtual'}
        subject={row.subject}
        onOpen={onOpen}
      />
    );
  const { alert, done, gone } = row;
  const { title, detail, extra } = alertRowText(alert, todayKey, settings);
  const status = gone ? (alert.kind === 'class' ? 'Ya no está en tus materias' : 'Ya no está en tu agenda') : done && alert.eventType ? completionWords(alert.eventType)?.status : undefined;
  return (
    <AlertRowShell
      {...shared}
      icon={alertIcon(alert)}
      // Las clases y el resumen son del Horario; lo de la agenda sin materia, de la Agenda
      color={alert.subject?.color || (alert.kind === 'agenda' ? AGENDA_BADGE : SCHEDULE_BADGE)}
      title={title}
      detail={detail}
      extra={[status, extra].filter(Boolean).join(' · ')}
      subject={alert.subject}
      done={done}
      onOpen={gone ? undefined : onOpen}
    />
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
      <AlertRowShell
        icon={<AgendaTypeIcon type={event.type} />}
        color={birthday ? AGENDA_BADGE : undefined}
        title={item.title}
        detail={birthday ? 'Cumpleaños: hoy' : item.detail}
        subject={item.subject}
        danger={!birthday}
        onOpen={onOpen}
      />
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
