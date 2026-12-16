import React from 'react';
import { Bell, BookOpen, CalendarDays, Check, Clock, ExternalLink, ListChecks, MapPin, StickyNote, Undo2, User, Video } from 'lucide-react';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { agendaEventColor } from '../../agenda/components/agendaVisuals';
import { AGENDA_ALERT_LABEL, AGENDA_TYPE_LABEL } from '../../agenda/types';
import { alertSummary, effectiveDate } from '../../agenda/utils/agendaAlerts';
import { longDayLabel, relativeDayLabel, scheduleWeekday } from '../../agenda/utils/agendaDates';
import { AGENDA_STATUS_CLASS, agendaStatus } from '../../agenda/utils/agendaStatus';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import type { ScheduleSlot } from '../../schedule/types';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { useProfessors } from '../../professors/hooks/useProfessors';
import type { TimeFormat } from '../../settings/types';
import { formatClockTime, formatTimeRange } from '../../../shared/utils/timeFormat';
import { openExternalUrl } from '../../../shared/utils/openExternalUrl';

/** Lo que se tocó en la lista de avisos. */
export type AlertSelection =
  | { kind: 'event'; eventId: string }
  | { kind: 'class'; slotId: string; dateKey: string }
  | { kind: 'summary'; dateKey: string };

interface AlertPreviewProps {
  selection: AlertSelection;
  timeFormat: TimeFormat | undefined;
  /** Abre la ficha completa del evento en la Agenda. */
  onOpenEvent: (eventId: string) => void;
  onOpenSubject: (subjectId: string) => void;
  onOpenSchedule: () => void;
}

const PRIMARY_BUTTON =
  'hit-44 inline-flex h-11 flex-1 basis-40 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--color-md-primary)] px-5 text-sm font-semibold text-[var(--color-md-on-primary)] transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] focus-visible:ring-offset-2';
const SECONDARY_BUTTON =
  'hit-44 inline-flex h-11 flex-1 basis-40 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--color-md-outline-variant)] px-5 text-sm font-semibold text-[var(--color-md-on-surface)] transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)]';

const Row: React.FC<{ icon: React.ReactNode; label: string; children: React.ReactNode }> = ({ icon, label, children }) => (
  <div className="flex items-start gap-3 py-2">
    <span className="mt-0.5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true">
      {icon}
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-xs font-medium text-[var(--color-md-on-surface-variant)]">{label}</p>
      <div className="text-sm text-[var(--color-md-on-surface)] break-words">{children}</div>
    </div>
  </div>
);

const Missing: React.FC<{ what: string }> = ({ what }) => (
  <p className="py-6 text-center text-sm text-[var(--color-md-on-surface-variant)]">{what} ya no existe: se borró o se cambió.</p>
);

const ICON = 'h-[18px] w-[18px]';

/** «Martes 15 de diciembre», con «· Hoy», «· Mañana» o «· Ayer» si corresponde. */
function dayText(dateKey: string, todayKey: string): string {
  const relative = relativeDayLabel(dateKey, todayKey);
  const near = relative === 'Hoy' || relative === 'Mañana' || relative === 'Ayer';
  return `${longDayLabel(dateKey)}${near ? ` · ${relative}` : ''}`;
}

/**
 * Vista previa de un aviso (ADR 044): lo esencial de un evento, una clase o el resumen del día,
 * con un botón para abrir su ficha completa. Se muestra dentro del panel (PC) o de la pantalla
 * de avisos (teléfono); al volver, se regresa a la lista.
 */
export const AlertPreview: React.FC<AlertPreviewProps> = ({ selection, timeFormat, onOpenEvent, onOpenSubject, onOpenSchedule }) => {
  if (selection.kind === 'event') {
    return <EventPreview eventId={selection.eventId} timeFormat={timeFormat} onOpenEvent={onOpenEvent} />;
  }
  if (selection.kind === 'class') {
    return <ClassPreview slotId={selection.slotId} dateKey={selection.dateKey} timeFormat={timeFormat} onOpenSubject={onOpenSubject} onOpenSchedule={onOpenSchedule} />;
  }
  return <DayPreview dateKey={selection.dateKey} timeFormat={timeFormat} onOpenSchedule={onOpenSchedule} />;
};

const EventPreview: React.FC<{ eventId: string; timeFormat: TimeFormat | undefined; onOpenEvent: (id: string) => void }> = ({ eventId, timeFormat, onOpenEvent }) => {
  const { events, updateEvent } = useAgenda();
  const { subjects } = useSubjects();
  const todayKey = useTodayKey();
  const event = events.find((e) => e.id === eventId);
  if (!event) return <Missing what="Este evento" />;

  const subject = event.subjectId ? subjects.find((s) => s.id === event.subjectId) : undefined;
  const color = agendaEventColor(event, subjects);
  const status = agendaStatus(event, todayKey);
  const date = effectiveDate(event, todayKey);
  const alerts = alertSummary(event, AGENDA_ALERT_LABEL);
  const checklist = event.checklist ?? [];
  const doneItems = checklist.filter((item) => item.done).length;
  const isTask = event.type === 'task';

  return (
    <div>
      <div className="flex items-center gap-2 text-xs font-semibold" style={{ color }}>
        <AgendaTypeIcon type={event.type} className="h-4 w-4" />
        <span className="uppercase tracking-wide">{AGENDA_TYPE_LABEL[event.type]}</span>
        <span className={`ml-auto rounded-full px-2 py-0.5 text-11px font-bold normal-case ${AGENDA_STATUS_CLASS[status.tone]}`}>{status.label}</span>
      </div>
      <h3 className={`mt-1.5 text-lg font-bold leading-snug text-[var(--color-md-on-surface)] ${event.done ? 'line-through opacity-70' : ''}`}>{event.title}</h3>

      <div className="mt-2 divide-y divide-[var(--color-md-outline-variant)]/50">
        <Row icon={<CalendarDays className={ICON} />} label="Cuándo">
          {event.endDate && event.endDate !== event.date
            ? `Del ${longDayLabel(event.date).toLowerCase()} al ${longDayLabel(event.endDate).toLowerCase()}`
            : dayText(date, todayKey)}
          {event.time && event.type !== 'holiday' ? `, ${formatClockTime(event.time, timeFormat)}` : ''}
        </Row>
        {subject && (
          <Row icon={<BookOpen className={ICON} />} label="Materia">
            <span className="inline-flex items-center gap-1.5">
              <SubjectBadge icon={subject.icon} color={subject.color} size="xs" />
              {subject.name}
            </span>
          </Row>
        )}
        {event.place && (
          <Row icon={<MapPin className={ICON} />} label="Lugar">
            {event.place}
          </Row>
        )}
        {alerts && (
          <Row icon={<Bell className={ICON} />} label="Avisos">
            {alerts.charAt(0).toUpperCase() + alerts.slice(1)}
          </Row>
        )}
        {checklist.length > 0 && (
          <Row icon={<ListChecks className={ICON} />} label="Subtareas">
            {doneItems} de {checklist.length} hechas
          </Row>
        )}
        {event.notes && (
          <Row icon={<StickyNote className={ICON} />} label="Notas">
            <span className="line-clamp-4 whitespace-pre-line">{event.notes}</span>
          </Row>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {isTask && (
          <button type="button" onClick={() => void updateEvent(event.id, { done: !event.done })} className={SECONDARY_BUTTON}>
            {event.done ? <Undo2 className="h-4 w-4" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
            {event.done ? 'Desmarcar' : 'Marcar como hecha'}
          </button>
        )}
        <button type="button" onClick={() => onOpenEvent(event.id)} className={PRIMARY_BUTTON}>
          Abrir en la Agenda
        </button>
      </div>
    </div>
  );
};

function placeOf(slot: ScheduleSlot): string {
  if (slot.modality === 'virtual') return `Virtual${slot.classroom ? ` (${slot.classroom})` : ''}`;
  return [slot.classroom, slot.building].filter(Boolean).join(' · ') || 'Sin aula asignada';
}

const ClassPreview: React.FC<{
  slotId: string;
  dateKey: string;
  timeFormat: TimeFormat | undefined;
  onOpenSubject: (id: string) => void;
  onOpenSchedule: () => void;
}> = ({ slotId, dateKey, timeFormat, onOpenSubject, onOpenSchedule }) => {
  const { slots } = useSchedule();
  const { subjects } = useSubjects();
  const { professors } = useProfessors();
  const todayKey = useTodayKey();
  const slot = slots.find((s) => s.id === slotId);
  if (!slot) return <Missing what="Esta clase" />;
  const subject = subjects.find((s) => s.id === slot.subjectId);
  const professorId = slot.professorId ?? subject?.professorId;
  const professor = professorId ? professors.find((p) => p.id === professorId) : undefined;

  return (
    <div>
      <div className="flex items-center gap-3">
        <SubjectBadge icon={subject?.icon} color={subject?.color} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">Clase{subject?.code ? ` · ${subject.code}` : ''}</p>
          <h3 className="text-lg font-bold leading-snug text-[var(--color-md-on-surface)]">{subject?.name ?? 'Clase'}</h3>
        </div>
      </div>
      <div className="mt-2 divide-y divide-[var(--color-md-outline-variant)]/50">
        <Row icon={<Clock className={ICON} />} label="Cuándo">
          {dayText(dateKey, todayKey)}, {formatTimeRange(slot.startTime, slot.endTime, timeFormat)}
        </Row>
        <Row icon={slot.modality === 'virtual' ? <Video className={ICON} /> : <MapPin className={ICON} />} label="Dónde">
          {placeOf(slot)}
        </Row>
        {professor && (
          <Row icon={<User className={ICON} />} label="Docente">
            {professor.name}
          </Row>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {slot.modality === 'virtual' && slot.virtualLink ? (
          <button type="button" onClick={() => void openExternalUrl(slot.virtualLink as string)} className={SECONDARY_BUTTON}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Entrar a la clase
          </button>
        ) : (
          <button type="button" onClick={onOpenSchedule} className={SECONDARY_BUTTON}>
            Ver horario
          </button>
        )}
        {subject && (
          <button type="button" onClick={() => onOpenSubject(subject.id)} className={PRIMARY_BUTTON}>
            Ver materia
          </button>
        )}
      </div>
    </div>
  );
};

const DayPreview: React.FC<{ dateKey: string; timeFormat: TimeFormat | undefined; onOpenSchedule: () => void }> = ({ dateKey, timeFormat, onOpenSchedule }) => {
  const { slots } = useSchedule();
  const { subjects } = useSubjects();
  const todayKey = useTodayKey();
  const weekday = scheduleWeekday(dateKey);
  const daySlots = slots.filter((slot) => slot.dayOfWeek === weekday).sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">Resumen del día</p>
      <h3 className="text-lg font-bold leading-snug text-[var(--color-md-on-surface)]">
        {relativeDayLabel(dateKey, todayKey) === 'Hoy' ? 'Hoy' : longDayLabel(dateKey)}: {daySlots.length} {daySlots.length === 1 ? 'clase' : 'clases'}
      </h3>
      {daySlots.length === 0 ? (
        <Missing what="El horario de ese día" />
      ) : (
        <ul className="mt-2 divide-y divide-[var(--color-md-outline-variant)]/50">
          {daySlots.map((slot) => {
            const subject = subjects.find((s) => s.id === slot.subjectId);
            return (
              <li key={slot.id} className="flex items-center gap-3 py-2.5">
                <SubjectBadge icon={subject?.icon} color={subject?.color} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--color-md-on-surface)]">{subject?.name ?? 'Clase'}</p>
                  <p className="truncate text-xs text-[var(--color-md-on-surface-variant)]">
                    {formatTimeRange(slot.startTime, slot.endTime, timeFormat)} · {placeOf(slot)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 flex">
        <button type="button" onClick={onOpenSchedule} className={PRIMARY_BUTTON}>
          Ver horario
        </button>
      </div>
    </div>
  );
};
