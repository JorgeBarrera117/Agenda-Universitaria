import React, { useState } from 'react';
import { BookOpenCheck, CalendarCheck, CalendarClock, GraduationCap, School, Sunrise, TriangleAlert } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { formatClockTime, formatTimeRange } from '../../../shared/utils/timeFormat';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { AGENDA_TYPE_LABEL, type AgendaEvent } from '../../agenda/types';
import { completionWords } from '../../agenda/utils/agendaCompletion';
import { longDayLabel, relativeDayLabel } from '../../agenda/utils/agendaDates';
import { describeSlotLocation, isSlotVirtual } from '../../schedule/utils/slotModality';
import { SettingsPaperBlock, SettingsStack } from '../../settings/components/SettingsPrimitives';
import { formatSessions, formatStudyMinutes } from '../../study/utils/studyStats';
import { SubjectIcon } from '../../subjects/components/SubjectIcon';
import { WeatherIcon } from '../../weather/components/WeatherIcon';
import { useDaySummary } from '../hooks/useDaySummary';
import { summaryTitle, type AlertTarget } from '../utils/alertCenter';
import { quietLine, type ClassState } from '../utils/daySummary';
import { AGENDA_BADGE, SCHEDULE_BADGE } from '../utils/alertColors';
import { campusRowDetail } from '../utils/alertLog';
import { AlertRowShell } from './AlertRows';

interface DaySummarySheetProps {
  /** Día que se resume, "YYYY-MM-DD"; null, cerrado. */
  dateKey: string | null;
  onClose: () => void;
  /** Lleva a la ficha de lo que se tocó. */
  onOpenTarget: (target: AlertTarget) => void;
}

/** El resumen de un día: lo que se abre al tocar el aviso «Resumen de hoy» (ADR 054). */
export const DaySummarySheet: React.FC<DaySummarySheetProps> = ({ dateKey, onClose, onOpenTarget }) => {
  const todayKey = useTodayKey();
  // Mientras se cierra, la hoja conserva su contenido
  const [shown, setShown] = useState(dateKey);
  if (dateKey && dateKey !== shown) setShown(dateKey);
  return (
    <Modal isOpen={dateKey !== null} onClose={onClose} title={shown ? summaryTitle(shown, todayKey) : 'Resumen'} titleIcon={<Sunrise />} maxWidth="lg" dismissOnBackdrop>
      {shown && <DaySummaryContent dateKey={shown} todayKey={todayKey} onOpenTarget={onOpenTarget} />}
    </Modal>
  );
};

const CLASS_STATE: Record<Exclude<ClassState, null | 'later'>, string> = { done: 'Terminó', now: 'Ahora', next: 'Sigue' };

const StateChip: React.FC<{ state: ClassState }> = ({ state }) => {
  if (state === null || state === 'later') return null;
  return (
    <span
      className={`shrink-0 self-center rounded-full px-2 py-0.5 text-xs font-semibold ${
        state === 'done'
          ? 'text-[var(--color-md-on-surface-variant)]'
          : 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
      }`}
    >
      {CLASS_STATE[state]}
    </span>
  );
};

const EmptyLine: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-sm text-[var(--color-md-on-surface-variant)]">{children}</p>;

/** Las filas llegan al borde del bloque: su insignia queda alineada con la del título. */
const Rows: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="-mx-2">{children}</div>;

/** Vencidas o novedades que se muestran antes de remitir a su apartado. */
const ROWS_AT_MOST = 4;

const DaySummaryContent: React.FC<{ dateKey: string; todayKey: string; onOpenTarget: (target: AlertTarget) => void }> = ({ dateKey, todayKey, onOpenTarget }) => {
  const { summary, weather, subjects, events, hasCampus, settings, isLoading } = useDaySummary(dateKey);
  if (isLoading) return null;
  const { timeFormat } = settings;
  const { tomorrow } = summary;
  const quiet = quietLine(summary, hasCampus);
  const subjectOf = (event: AgendaEvent | undefined) => subjects.find((subject) => subject.id === event?.subjectId);

  const eventRow = (event: AgendaEvent, detail: string, danger = false) => (
    <AlertRowShell
      key={event.id}
      icon={<AgendaTypeIcon type={event.type} />}
      color={danger ? undefined : (subjectOf(event)?.color ?? AGENDA_BADGE)}
      title={event.title}
      detail={detail}
      extra={[event.done && completionWords(event.type)?.status, subjectOf(event)?.name, event.place].filter(Boolean).join(' · ')}
      subject={subjectOf(event)}
      done={event.done}
      danger={danger}
      onOpen={() => onOpenTarget({ kind: 'event', id: event.id })}
    />
  );
  const typeAndTime = (event: AgendaEvent) => `${AGENDA_TYPE_LABEL[event.type]}${event.time ? ` · ${formatClockTime(event.time, timeFormat)}` : ''}`;

  return (
    <SettingsStack>
      <div className="space-y-2 px-1">
        <p className="text-13px font-semibold text-[var(--color-md-on-surface-variant)]">{longDayLabel(dateKey)}</p>
        <p className="text-lg font-bold leading-snug">{summary.headline}</p>
        {quiet && <EmptyLine>{quiet}</EmptyLine>}
        {weather && (
          <div className="flex items-start gap-3 pt-1">
            <WeatherIcon code={weather.code} className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-md-primary)]" />
            <div className="min-w-0 text-sm leading-snug">
              <p>
                <strong className="font-bold">{weather.temperature} ahora.</strong> {weather.line}
              </p>
              {weather.umbrella && <p className="mt-1 font-semibold">{weather.umbrella}</p>}
            </div>
          </div>
        )}
      </div>

      {/* Un bloque solo cuando tiene algo: lo vacío ya lo dice la línea de arriba */}
      {(summary.classes.length > 0 || (summary.holiday && !summary.nothingPlanned)) && (
      <SettingsPaperBlock icon={<School />} title="Clases">
        {summary.classes.length === 0 ? (
          <EmptyLine>Día libre: {summary.holiday?.title}.</EmptyLine>
        ) : (
          <Rows>
            {summary.classes.map(({ slot, subject, professor, state }) => (
              <AlertRowShell
                key={slot.id}
                icon={subject?.icon ? <SubjectIcon icon={subject.icon} /> : <School />}
                color={subject?.color || SCHEDULE_BADGE}
                title={subject?.name ?? 'Clase'}
                detail={[formatTimeRange(slot.startTime, slot.endTime, timeFormat), describeSlotLocation(slot) ?? (isSlotVirtual(slot) ? 'Virtual' : null)].filter(Boolean).join(' · ')}
                extra={professor?.name}
                aside={<StateChip state={state} />}
                onOpen={subject && (() => onOpenTarget({ kind: 'subject', id: subject.id }))}
              />
            ))}
          </Rows>
        )}
      </SettingsPaperBlock>
      )}

      {summary.agenda.length > 0 && (
        <SettingsPaperBlock icon={<CalendarCheck />} title="Agenda">
          <Rows>{summary.agenda.map((event) => eventRow(event, typeAndTime(event)))}</Rows>
        </SettingsPaperBlock>
      )}

      {summary.overdue.length > 0 && (
        <SettingsPaperBlock icon={<TriangleAlert />} title={summary.overdue.length === 1 ? '1 tarea vencida' : `${summary.overdue.length} tareas vencidas`}>
          <Rows>
            {summary.overdue.slice(0, ROWS_AT_MOST).map((event) => eventRow(event, `Venció ${relativeDayLabel(event.date, todayKey).toLowerCase()}`, true))}
            {summary.overdue.length > ROWS_AT_MOST && (
              <AlertRowShell icon={<CalendarClock />} color={AGENDA_BADGE} title={`Ver las otras ${summary.overdue.length - ROWS_AT_MOST}`} detail="En la Agenda" onOpen={() => onOpenTarget({ kind: 'agenda' })} />
            )}
          </Rows>
        </SettingsPaperBlock>
      )}

      {hasCampus && summary.campus.length > 0 && (
        <SettingsPaperBlock icon={<GraduationCap />} title="Campus">
          <Rows>
            {summary.campus.slice(0, ROWS_AT_MOST).map((news) => {
              // La materia es la de su actividad, como en la campana
              const subject = subjectOf(events.find((event) => event.id === news.eventId));
              return (
                <AlertRowShell
                  key={news.id}
                  icon={<GraduationCap />}
                  color={subject?.color ?? AGENDA_BADGE}
                  title={news.title}
                  detail={campusRowDetail(news, todayKey, timeFormat)}
                  extra={subject?.name}
                  subject={subject}
                  onOpen={() => onOpenTarget({ kind: 'campus' })}
                />
              );
            })}
            {summary.campus.length > ROWS_AT_MOST && (
              <AlertRowShell icon={<GraduationCap />} color={AGENDA_BADGE} title={`Ver las otras ${summary.campus.length - ROWS_AT_MOST}`} detail="En el Campus" onOpen={() => onOpenTarget({ kind: 'campus' })} />
            )}
          </Rows>
        </SettingsPaperBlock>
      )}

      {summary.studySessions > 0 && (
        <SettingsPaperBlock icon={<BookOpenCheck />} title="Estudio">
          <EmptyLine>{`${formatStudyMinutes(summary.studyMinutes)} en ${formatSessions(summary.studySessions)}.`}</EmptyLine>
        </SettingsPaperBlock>
      )}

      {tomorrow && (
        <SettingsPaperBlock
          icon={<CalendarClock />}
          title="Mañana"
          subtitle={
            tomorrow.counts
              ? `${tomorrow.counts}${tomorrow.firstClass ? `. La primera clase, a las ${formatClockTime(tomorrow.firstClass, timeFormat)}` : ''}`
              : tomorrow.holiday
                ? `Día libre: ${tomorrow.holiday.title}`
                : 'Nada por ahora'
          }
        >
          {tomorrow.agenda.length > 0 && <Rows>{tomorrow.agenda.map((event) => eventRow(event, typeAndTime(event)))}</Rows>}
        </SettingsPaperBlock>
      )}
    </SettingsStack>
  );
};
