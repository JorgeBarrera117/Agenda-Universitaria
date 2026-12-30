import React from 'react';
import {
  Archive,
  ArchiveRestore,
  Award,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Clock,
  Edit2,
  FolderOpen,
  GraduationCap,
  Laptop,
  ListChecks,
  MapPin,
  FilePlus2,
  Plus,
  Share2,
  Timer,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { AGENDA_TYPE_LABEL, type AgendaEvent } from '../../agenda/types';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { agendaEventColor } from '../../agenda/components/agendaVisuals';
import { completionActionLabel, completionWords, isCompletable } from '../../agenda/utils/agendaCompletion';
import { longDayLabel, relativeDayLabel } from '../../agenda/utils/agendaDates';

import type { ToastAction } from '../../../shared/components/ContextualToast';
import { useMinuteNow } from '../../../shared/hooks/useMinuteNow';
import type { NotesIntent } from '../../notes/types/notesRequest';
import { nextClassLabel } from '../utils/nextClassLabel';
import { pendingOfSubject } from '../utils/subjectPending';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { PAGE_HEADER_SECONDARY_BUTTON } from '../../../shared/components/PageHeader';
import {
  DetailAction,
  DetailActions,
  DetailChip,
  DetailHero,
  DetailIconTile,
  DetailRow,
  DetailScreen,
  DetailSection,
} from '../../../shared/components/detail/DetailKit';
import { studyTimer } from '../../study/state/studyTimerStore';
import { formatStudyMinutes, useStudyWeekStats } from '../../study/hooks/useStudyStats';
import { ProfessorAvatar } from '../../professors/components/ProfessorAvatar';
import type { Professor } from '../../professors/types';
import { DAY_NAMES, SHORT_DAY_NAMES, type ScheduleSlot } from '../../schedule/types';
import { describeSlotLocation, isSlotVirtual } from '../../schedule/utils/slotModality';
import type { Subject } from '../types';
import { SubjectIcon } from './SubjectIcon';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { scheduleWeekday } from '../../agenda/utils/agendaDates';
import { SubjectWeekStrip } from './SubjectWeekStrip';
import { CHIP_TEXT_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { fillWithInk, inkFor } from '../../../shared/utils/ink';

interface SubjectDetailViewProps {
  subject: Subject;
  professor?: Professor;
  /** Clases de esta materia (la vista las ordena por día y hora). */
  slots: ScheduleSlot[];
  noteCount: number;
  docCount: number;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onShareAgclass: () => void;
  /** Ver sus apuntes o, si aún no tiene, escribir el primero. */
  onNavigateToNotes: (subjectId: string, intent: NotesIntent) => void;
  /** Volver a ponerla en curso (solo las del historial). */
  onUnarchive?: () => void;
  /** Abrir un pendiente en la Agenda. */
  onOpenEvent?: (event: AgendaEvent) => void;
  /** Aviso breve, con «Deshacer» si se puede. */
  onNotify?: (text: string, action?: ToastAction) => void;
  onNavigateToDocs: (subject: Subject) => void;
  onSelectProfessor?: (professor: Professor) => void;
  /** Editar una clase del horario (abre el formulario de esa clase). */
  onEditSlot?: (slot: ScheduleSlot) => void;
  /** Agregar clases de esta materia al horario (con la materia ya elegida). */
  onAddSlot?: () => void;
  /** Quitar una clase del horario (el padre pide confirmación). */
  onDeleteSlot?: (slot: ScheduleSlot) => void;
}

const minutesOf = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** "4 h", "1 h 30 min", "45 min". */
function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/**
 * Ficha técnica de una asignatura a pantalla completa (consulta): datos, horario semanal,
 * catedrático y accesos a sus apuntes y archivos. Editar abre el formulario de siempre; el botón
 * atrás de Android (o el gesto) vuelve al catálogo.
 */
export const SubjectDetailView: React.FC<SubjectDetailViewProps> = ({
  subject,
  professor,
  slots,
  noteCount,
  docCount,
  onBack,
  onEdit,
  onDelete,
  onShareAgclass,
  onNavigateToNotes,
  onNavigateToDocs,
  onSelectProfessor,
  onEditSlot,
  onAddSlot,
  onDeleteSlot,
  onUnarchive,
  onOpenEvent,
  onNotify,
}) => {
  const timeFormatter = useTimeFormatter();
  const todayKey = useTodayKey();
  const todayWeekday = scheduleWeekday(todayKey);
  const { events, setDone } = useAgenda();
  const pendingEvents = pendingOfSubject(events, subject.id, todayKey);
  const now = useMinuteNow();
  // «Próxima clase: lun 08:00» o «En clase ahora, hasta las 10:00» → rótulo y valor de su fila
  const nextClassParts = (subject.isArchived ? null : nextClassLabel(slots, now, timeFormatter.time, events))?.match(/^(.+?)(?:: |, )(.+)$/);
  const nextClass = nextClassParts && { label: nextClassParts[1], value: nextClassParts[2].charAt(0).toUpperCase() + nextClassParts[2].slice(1) };
  const virtualDefault = isSlotVirtual({ classroom: subject.classroomDefault });

  // Al completarlo desaparece de la lista: el aviso dice qué pasó y deja volver atrás
  const complete = async (event: AgendaEvent) => {
    await setDone(event.id, true);
    onNotify?.(`${event.title}: ${completionWords(event.type)?.marked ?? 'completado'}.`, {
      label: 'Deshacer',
      onClick: () => void setDone(event.id, false),
    });
  };
  const sortedSlots = [...slots].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));
  const weeklyMinutes = sortedSlots.reduce((sum, slot) => sum + Math.max(0, minutesOf(slot.endTime) - minutesOf(slot.startTime)), 0);
  const hasCredits = subject.credits !== undefined && subject.credits > 0;
  const studyStats = useStudyWeekStats();
  const studiedThisWeek = studyStats.bySubject.find((row) => row.subjectId === subject.id)?.minutes ?? 0;

  return (
    <DetailScreen
      title="Materia"
      subtitle={subject.isArchived ? 'Archivada' : undefined}
      onBack={onBack}
      backLabel="Volver a materias"
      actions={
        <>
          <button type="button" onClick={onEdit} className={PAGE_HEADER_SECONDARY_BUTTON}>
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Editar</span>
          </button>
          <M3KebabMenu
            ariaLabel="Más opciones de la materia"
            title={subject.name}
            subtitle={professor?.name ?? 'Materia'}
            accent={subject.color}
            items={[
              ...(subject.isArchived && onUnarchive
                ? [
                    {
                      id: 'unarchive',
                      label: 'Mover a en curso',
                      icon: <ArchiveRestore className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
                      onClick: onUnarchive,
                    },
                  ]
                : []),
              {
                id: 'share',
                label: 'Compartir materia',
                icon: <Share2 className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
                onClick: onShareAgclass,
              },
              {
                id: 'delete',
                label: 'Eliminar materia',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                variant: 'destructive' as const,
                onClick: onDelete,
              },
            ]}
          />
        </>
      }
    >
      {/* Identidad con su color; lo que más se hace desde aquí es ir a sus apuntes y archivos */}
      <DetailHero
        color={subject.color}
        titleId="subject-detail-name"
        leading={
          <DetailIconTile color={subject.color}>
            <SubjectIcon icon={subject.icon} className="h-8 w-8" />
          </DetailIconTile>
        }
        kicker={subject.code}
        title={subject.name}
        chips={(subject.isArchived || hasCredits || studiedThisWeek > 0) && (
          <>
            {subject.isArchived && (
              <DetailChip tone="tonal" icon={<Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>
                Archivada{subject.semester ? ` · ${subject.semester}` : ''}
              </DetailChip>
            )}
            {hasCredits && (
              <DetailChip tone="tonal" icon={<Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>
                {subject.credits} {subject.credits === 1 ? 'crédito' : 'créditos'}
              </DetailChip>
            )}
            {studiedThisWeek > 0 && (
              <DetailChip tone="tonal" icon={<Timer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>
                {formatStudyMinutes(studiedThisWeek)} de estudio esta semana
              </DetailChip>
            )}
          </>
        )}
        actions={
          <DetailActions>
            <DetailAction
              variant="primary"
              icon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />}
              // Sin apuntes, «Apuntes (0)» llevaba a una lista vacía: mejor escribir el primero
              label={noteCount > 0 ? `Apuntes (${noteCount})` : 'Tomar apunte'}
              ariaLabel={noteCount > 0 ? `Apuntes de la materia: ${noteCount}` : `Tomar apunte de ${subject.name}`}
              onClick={() => onNavigateToNotes(subject.id, noteCount > 0 ? 'browse' : 'compose')}
            />
            <DetailAction
              icon={<FolderOpen className="h-4 w-4" aria-hidden="true" />}
              label={docCount > 0 ? `Archivos (${docCount})` : 'Archivos'}
              ariaLabel={`Archivos de la materia: ${docCount}`}
              onClick={() => onNavigateToDocs(subject)}
            />
            <DetailAction
              icon={<Timer className="h-4 w-4" aria-hidden="true" />}
              label="Estudiar"
              ariaLabel={`Estudiar ${subject.name} con el modo estudio`}
              onClick={() => studyTimer.open(subject.id)}
            />
          </DetailActions>
        }
      >
        {nextClass && (
          <DetailRow
            leading={
              <span className="flex h-10 w-10 items-center justify-center rounded-full" style={fillWithInk(subject.color)}>
                <Clock className="h-[18px] w-[18px]" />
              </span>
            }
            label={nextClass.label}
            value={nextClass.value}
          />
        )}
        {subject.classroomDefault && (
          <DetailRow
            icon={virtualDefault ? <Laptop className="h-[18px] w-[18px]" /> : <MapPin className="h-[18px] w-[18px]" />}
            label={virtualDefault ? 'Clases virtuales' : 'Aula habitual'}
            value={subject.classroomDefault}
          />
        )}
      </DetailHero>

      {/* Primero lo que tiene fecha límite; el horario cambia poco (posición serial, Zeigarnik) */}
      {pendingEvents.length > 0 && (
        <DetailSection
          icon={<CalendarClock className="h-[18px] w-[18px]" />}
          title="Pendiente"
          trailing={
            <span className="shrink-0 px-1 text-14px font-semibold text-[var(--color-md-on-surface-variant)]">
              {pendingEvents.length}
            </span>
          }
        >
          <ul className="space-y-1.5">
            {pendingEvents.map((ev) => {
              const overdue = ev.type === 'task' && ev.date < todayKey;
              const badgeColor = agendaEventColor(ev, [subject]);
              const badgeInk = inkFor(badgeColor);
              const steps = ev.checklist ?? [];
              const stepsDone = steps.filter((step) => step.done).length;
              return (
                <li
                  key={ev.id}
                  className="flex min-h-[60px] items-center gap-1 rounded-[20px] bg-[var(--color-md-surface-container)] px-2 py-1.5"
                >
                  {isCompletable(ev.type) ? (
                    <button
                      type="button"
                      onClick={() => void complete(ev)}
                      aria-label={`${completionActionLabel(ev.type, false)}: ${ev.title}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-[var(--color-md-on-surface)]/8 active:scale-95"
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 ${
                          overdue ? 'border-[var(--color-md-error)] bg-[var(--color-md-error)]/12' : 'border-[var(--color-md-outline)] bg-transparent'
                        }`}
                      />
                    </button>
                  ) : (
                    <span
                      className="mx-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: badgeColor, color: badgeInk }}
                      aria-hidden="true"
                    >
                      <AgendaTypeIcon type={ev.type} className="h-[18px] w-[18px]" />
                    </span>
                  )}

                  {/* Tocar la fila abre su ficha en la Agenda; al volver se regresa aquí */}
                  <button
                    type="button"
                    disabled={!onOpenEvent}
                    onClick={() => onOpenEvent?.(ev)}
                    aria-label={`Ver ${ev.title}, ${AGENDA_TYPE_LABEL[ev.type].toLowerCase()}, ${longDayLabel(ev.date)}`}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-1.5 py-0.5 text-left font-sans tracking-normal transition-colors hover:bg-[var(--color-md-on-surface)]/[0.05]"
                  >
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="line-clamp-2 break-words text-base font-semibold leading-snug text-[var(--color-md-on-surface)]">{ev.title}</span>
                    {/* Un renglón: qué es y para cuándo; el rojo y «Vencida» solo si ya pasó */}
                    <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-14px leading-snug text-[var(--color-md-on-surface-variant)]">
                      <span className={`${overdue ? 'font-semibold text-[var(--color-md-error)]' : ''}`}>
                        {overdue ? 'Vencida' : AGENDA_TYPE_LABEL[ev.type]} · {relativeDayLabel(ev.date, todayKey)}
                        {ev.time ? ` · ${timeFormatter.time(ev.time)}` : ''}
                      </span>
                      {steps.length > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-md-surface-container-high)] px-1.5 py-0.5 text-11px font-bold">
                          <ListChecks className="h-3 w-3" aria-hidden="true" />
                          {stepsDone}/{steps.length}
                        </span>
                      )}
                    </span>
                  </span>
                  {onOpenEvent && <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </DetailSection>
      )}

      {/* Horario semanal */}
      <DetailSection
        icon={<CalendarDays className="h-[18px] w-[18px]" />}
        title="Horario semanal"
        trailing={
          <span className="flex items-center">
            {onAddSlot && sortedSlots.length > 0 && (
              <button
                type="button"
                onClick={onAddSlot}
                aria-label="Agregar clases de esta materia"
                className={`${CHIP_TEXT_BUTTON_CLASS} -my-2 -mr-2`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Agregar
              </button>
            )}
          </span>
        }
      >
        {sortedSlots.length === 0 ? (
          <div className="space-y-3">
            <p className="px-1 text-14px text-[var(--color-md-on-surface-variant)]">
              Esta materia todavía no tiene clases en el horario.
            </p>
            {onAddSlot && (
              <button
                type="button"
                onClick={onAddSlot}
                className="hit-44 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-md-secondary-container)] px-4 text-sm font-medium text-[var(--color-md-on-secondary-container)] transition-colors hover:brightness-95"
              >
                <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
                Programar clases
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* La semana de la materia, la misma tira de su tarjeta en Materias (ADR 021) */}
            <div className="max-w-sm space-y-2">
              <SubjectWeekStrip slots={sortedSlots} color={subject.color} todayWeekday={todayWeekday} />
              <p className="px-1 text-14px font-medium text-[var(--color-md-on-surface-variant)]">
                {sortedSlots.length} {sortedSlots.length === 1 ? 'clase' : 'clases'} · {formatDuration(weeklyMinutes)} por semana
              </p>
            </div>
          <ul className="space-y-1.5">
            {sortedSlots.map((slot) => {
              const virtual = isSlotVirtual(slot);
              const location = describeSlotLocation(slot);
              const isToday = slot.dayOfWeek === todayWeekday;
              const duration = Math.max(0, minutesOf(slot.endTime) - minutesOf(slot.startTime));
              return (
                <li key={slot.id} className="flex items-center gap-1">
                  {/* Fila sin líneas divisorias: la píldora con el día a la izquierda (hoy, en el color
                      principal) y la hora y el aula al lado. Tocarla abre la edición; el menú ⋮, editar o eliminar */}
                  <button
                    type="button"
                    onClick={() => onEditSlot?.(slot)}
                    disabled={!onEditSlot}
                    aria-label={`Editar la clase del ${DAY_NAMES[slot.dayOfWeek].toLowerCase()}, ${timeFormatter.range(slot.startTime, slot.endTime, ' a ')}`}
                    className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-[20px] bg-[var(--color-md-surface-container)] px-2.5 py-2 text-left font-sans tracking-normal transition-[filter] duration-150 hover:brightness-[0.97] disabled:pointer-events-none"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        isToday
                          ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                          : 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                      }`}
                    >
                      <span className="text-13px font-bold leading-none">{SHORT_DAY_NAMES[slot.dayOfWeek]}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-13px leading-snug text-[var(--color-md-on-surface-variant)]">
                        {DAY_NAMES[slot.dayOfWeek]}
                        {isToday && ' · hoy'} · {formatDuration(duration)}
                      </span>
                      <span className="block text-base font-semibold leading-snug tabular-nums text-[var(--color-md-on-surface)]">
                        {timeFormatter.range(slot.startTime, slot.endTime)}
                      </span>
                      <span className="flex min-w-0 items-center gap-1.5 text-14px leading-snug text-[var(--color-md-on-surface-variant)]">
                        {virtual ? (
                          <Laptop className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                        ) : (
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                        )}
                        <span className="min-w-0 break-words">
                          {virtual ? `Virtual${location ? ` · ${location}` : ''}` : (location ?? 'Presencial · sin aula indicada')}
                        </span>
                      </span>
                    </span>
                    {onEditSlot && !onDeleteSlot && (
                      <Edit2 className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                    )}
                  </button>
                  {onDeleteSlot && (
                    <M3KebabMenu
                      size="sm"
                      ariaLabel={`Opciones de la clase del ${DAY_NAMES[slot.dayOfWeek].toLowerCase()}`}
                      items={[
                        ...(onEditSlot
                          ? [
                              {
                                id: 'edit',
                                label: 'Editar clase',
                                icon: <Edit2 className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
                                onClick: () => onEditSlot(slot),
                              },
                            ]
                          : []),
                        {
                          id: 'delete',
                          label: 'Eliminar clase',
                          icon: <Trash2 className="h-3.5 w-3.5" />,
                          variant: 'destructive' as const,
                          onClick: () => onDeleteSlot(slot),
                        },
                      ]}
                    />
                  )}
                </li>
              );
            })}
          </ul>
          </div>
        )}
      </DetailSection>

      {/* Catedrático titular */}
      <DetailSection icon={<GraduationCap className="h-[18px] w-[18px]" />} title="Docente">
        {professor ? (
          <DetailRow
            icon={null}
            leading={<ProfessorAvatar name={professor.name} icon={professor.icon} color={professor.color} size="row" shape="circle" />}
            value={professor.name}
            detail={professor.office || professor.email || professor.phone || 'Ver ficha de contacto'}
            onClick={onSelectProfessor ? () => onSelectProfessor(professor) : undefined}
          />
        ) : (
          <div className="space-y-3">
            <p className="px-1 text-14px text-[var(--color-md-on-surface-variant)]">Sin docente asignado.</p>
            <button
              type="button"
              onClick={onEdit}
              className="hit-44 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-md-secondary-container)] px-4 text-sm font-medium text-[var(--color-md-on-secondary-container)] transition-colors hover:brightness-95"
            >
              <UserPlus className="h-[18px] w-[18px]" aria-hidden="true" />
              Asignar docente
            </button>
          </div>
        )}
      </DetailSection>
    </DetailScreen>
  );
};
