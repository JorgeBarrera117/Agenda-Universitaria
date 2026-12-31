import React from 'react';
import { Bell, BellOff, BookOpenCheck, CalendarArrowUp, CalendarClock, CalendarDays, CalendarX, Check, Clock, Edit2, ExternalLink, FileText, GraduationCap, Link2, ListChecks, MapPin, Mic, Paperclip, Repeat, Share2, StickyNote, Timer, Trash2, Undo2 } from 'lucide-react';
import { studyTimer } from '../../study/state/studyTimerStore';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { PAGE_HEADER_SECONDARY_BUTTON } from '../../../shared/components/PageHeader';
import {
  DetailAction,
  DetailActions,
  DetailChip,
  DetailHero,
  DetailIconTile,
  DetailFootnote,
  DetailHeading,
  DetailRow,
  DetailRows,
  DetailScreen,
  DetailSection,
} from '../../../shared/components/detail/DetailKit';
import { DetailText } from '../../../shared/components/detail/DetailText';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import { openExternalUrl } from '../../../shared/utils/openExternalUrl';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';
import { useCampusActivity } from '../../campus/hooks/useCampusActivity';
import { isCampusLoginSupported } from '../../campus/services/campusLogin';
import type { TimeFormat } from '../../settings/types';
import { AGENDA_ALERT_LABEL, AGENDA_STUDY_LABEL, AGENDA_TYPE_LABEL, type AgendaEvent } from '../types';
import { alertMoments, cleanDailyReminder, cleanRemindAt, eventAlertLeads } from '../utils/agendaAlerts';
import { canPostpone, completionActionLabel, isCompletable } from '../utils/agendaCompletion';
import { fromDateKey, longDayLabel, relativeDayLabel } from '../utils/agendaDates';
import { AGENDA_STATUS_CLASS, agendaStatus } from '../utils/agendaStatus';
import { agendaAddedDay } from '../utils/agendaCardLabels';
import { agendaEventColor } from './agendaVisuals';
import { useAgendaSounds } from '../hooks/useAgendaSounds';
import { voiceDuration } from '../utils/agendaVoice';
import { useMinuteNow } from '../../../shared/hooks/useMinuteNow';
import { SoundPlayButton } from './SoundPlayButton';
import { AgendaTypeIcon } from './AgendaTypeIcon';
import { SubjectText } from '../../subjects/components/SubjectText';

/**
 * Cuánto falta o cuánto pasó: «Hoy», «Mañana», «Ayer», «en 3 días», «hace 5 días». Va junto a la
 * fecha larga, así que no la repite («Lunes 7 de diciembre · lun 7 dic»).
 */
function distanceLabel(key: string, todayKey: string): string {
  const days = Math.round((fromDateKey(key).getTime() - fromDateKey(todayKey).getTime()) / 86_400_000);
  if (days === 0 || days === 1 || days === -1) return relativeDayLabel(key, todayKey);
  return days > 0 ? `en ${days} días` : `hace ${-days} días`;
}

interface AgendaEventDetailProps {
  event: AgendaEvent;
  subjects: readonly Subject[];
  todayKey: string;
  timeFormat: TimeFormat | undefined;
  notificationsEnabled: boolean;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleDone: () => void;
  /** Pasar a mañana lo pendiente de hoy o vencido. */
  onPostpone: () => void;
  onShare: () => void;
  onOpenSubject?: (subjectId: string) => void;
  /** Marca o desmarca una subtarea. */
  onToggleChecklistItem: (itemId: string) => void;
  /** Si es parte de una repetición: cuál de cuántas, y la última fecha. */
  series?: { index: number; total: number; last: string };
}

const ROW_ICON = 'h-[18px] w-[18px]';

/**
 * Ficha de un evento de la agenda (mismo patrón que materia, catedrático y archivo): identidad con
 * el color de su materia y su estado; «Marcar como hecha», «rendido» o «listo» es la acción principal (en un examen, «Estudiar»).
 */
export const AgendaEventDetail: React.FC<AgendaEventDetailProps> = ({
  event,
  subjects,
  todayKey,
  timeFormat,
  notificationsEnabled,
  onBack,
  onEdit,
  onDelete,
  onToggleDone,
  onPostpone,
  onShare,
  onOpenSubject,
  onToggleChecklistItem,
  series,
}) => {
  const now = useMinuteNow();
  const campusInfo = useCampusActivity(event.id);
  const campus = campusInfo?.activity;
  const { sounds } = useAgendaSounds();
  const sound = event.sound ? sounds.find((item) => item.id === event.sound) : undefined;
  const campusMoment = (moment: { date: string; time?: string }) =>
    `${longDayLabel(moment.date)}${moment.time ? `, ${formatClockTime(moment.time, timeFormat)}` : ''}`;
  const subject = event.subjectId ? subjects.find((s) => s.id === event.subjectId) : undefined;
  const color = agendaEventColor(event, subjects);
  const status = agendaStatus(event, todayKey);
  const completable = isCompletable(event.type);
  const isHoliday = event.type === 'holiday';
  const multiDay = isHoliday && event.endDate && event.endDate > event.date;
  // Todos los avisos en una línea: «1 día antes · el jueves 18 de diciembre, 10:00 · cada día desde 3 días antes, 19:00»
  const leadsText = eventAlertLeads(event).map((lead) => AGENDA_ALERT_LABEL[lead]);
  const dailyReminder = cleanDailyReminder(event.dailyReminder);
  const alertParts = isHoliday
    ? []
    : [
        ...(leadsText.length ? [`${leadsText.join(', ')}${event.time ? '' : ' (desde las 08:00)'}`] : []),
        ...cleanRemindAt(event.remindAt ?? []).map(
          (value) => `el ${longDayLabel(value.slice(0, 10)).toLowerCase()}, ${formatClockTime(value.slice(11), timeFormat)}`
        ),
        ...(dailyReminder
          ? [
              `cada día desde ${dailyReminder.days === 7 ? '1 semana' : dailyReminder.days === 14 ? '2 semanas' : `${dailyReminder.days} días`} antes, ${formatClockTime(dailyReminder.time, timeFormat)}`,
            ]
          : []),
      ];
  const steps = event.checklist ?? [];
  const addedDay = agendaAddedDay(event);
  const stepsDone = steps.filter((item) => item.done).length;

  const dateValue = multiDay
    ? `Del ${longDayLabel(event.date).toLowerCase()} al ${longDayLabel(event.endDate as string).toLowerCase()}`
    : longDayLabel(event.date);
  // «Para hoy» ya lo dice el estado, arriba
  const distance = multiDay || status.tone === 'today' ? null : distanceLabel(event.date, todayKey);

  return (
    <DetailScreen
      title={AGENDA_TYPE_LABEL[event.type]}
      onBack={onBack}
      backLabel="Volver a la agenda"
      actions={
        <>
          <button type="button" onClick={onEdit} className={PAGE_HEADER_SECONDARY_BUTTON}>
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Editar</span>
          </button>
          <M3KebabMenu
            ariaLabel="Más opciones"
            title={event.title}
            subtitle={subject?.name}
            accent={subject?.color}
            items={[
              ...(canPostpone(event, todayKey)
                ? [
                    {
                      id: 'postpone',
                      label: 'Pasar a mañana',
                      icon: <CalendarArrowUp className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
                      onClick: onPostpone,
                    },
                  ]
                : []),
              {
                id: 'share',
                label: 'Compartir',
                icon: <Share2 className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
                onClick: onShare,
              },
              {
                id: 'delete',
                label: 'Eliminar',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                variant: 'destructive' as const,
                onClick: onDelete,
              },
            ]}
          />
        </>
      }
    >
      <DetailHero
        color={color}
        titleId="agenda-detail-title"
        leading={
          <DetailIconTile color={color}>
            <AgendaTypeIcon type={event.type} className="h-7 w-7" />
          </DetailIconTile>
        }
        // El título de la ficha ya dice el tipo
        kicker={<SubjectText text={isHoliday ? 'Sin avisos de clase' : subject?.name ?? 'Personal'} subjects={[subject]} />}
        title={event.title}
        strike={event.done}
        chips={
          <>
            {/* Estado en píldora con punto y la fecha en otra, como en las tarjetas de la lista (ADR 021) */}
            <span className={`inline-flex items-center gap-1.5 rounded-full py-1 pl-2 pr-3 text-xs font-bold ${AGENDA_STATUS_CLASS[status.tone]}`}>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
              {status.label}
            </span>
            {/* «Para hoy» ya lo dice el estado: la fecha no se repite, solo su hora si tiene (Occam) */}
            {status.tone === 'today' ? (
              event.time &&
              !isHoliday && (
                <DetailChip icon={<Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>{formatClockTime(event.time, timeFormat)}</DetailChip>
              )
            ) : (
              <DetailChip icon={<CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>
                {relativeDayLabel(event.date, todayKey)}
                {event.time && !isHoliday ? ` · ${formatClockTime(event.time, timeFormat)}` : ''}
              </DetailChip>
            )}
            {steps.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-md-surface-container)] px-2.5 py-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                {stepsDone}/{steps.length} pasos
              </span>
            )}
          </>
        }
        actions={
          <DetailActions>
            {/* Para un examen pendiente, lo principal es prepararse: estudiar con el modo estudio */}
            {event.type === 'exam' && !event.done && (
              <DetailAction
                variant="primary"
                icon={<Timer className="h-4 w-4" aria-hidden="true" />}
                label="Estudiar"
                onClick={() => studyTimer.open(event.subjectId)}
              />
            )}
            {/* Completar va primero o sola a todo el ancho; en lo que se completa, Compartir queda en ⋮ */}
            {completable && (
              <DetailAction
                variant={event.done ? 'outlined' : event.type === 'exam' ? 'tonal' : 'primary'}
                icon={event.done ? <Undo2 className="h-4 w-4" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                // En un examen pendiente comparte la fila con «Estudiar»: la frase entera no cabe en el teléfono
                label={event.type === 'exam' && !event.done ? 'Rendido' : completionActionLabel(event.type, event.done)}
                ariaLabel={completionActionLabel(event.type, event.done)}
                onClick={onToggleDone}
              />
            )}
            {!completable && <DetailAction icon={<Share2 className="h-4 w-4" aria-hidden="true" />} label="Compartir" onClick={onShare} />}
          </DetailActions>
        }
      />

      <DetailSection icon={<CalendarClock className="h-[18px] w-[18px]" />} title="Cuándo y dónde">
        <DetailRows>
          {/* La fecha y la hora se leen juntas: una sola fila */}
          <DetailRow
            icon={<CalendarDays className={ROW_ICON} />}
            label={multiDay ? 'Días' : event.time && !isHoliday ? 'Fecha y hora' : 'Fecha'}
            value={event.time && !isHoliday ? `${dateValue}, ${formatClockTime(event.time, timeFormat)}` : dateValue}
            detail={distance && distance.charAt(0).toUpperCase() + distance.slice(1)}
          />
          {event.place && <DetailRow icon={<MapPin className={ROW_ICON} />} label="Lugar" value={event.place} />}
          {!isHoliday && (
            <DetailRow
              icon={alertParts.length === 0 ? <BellOff className={ROW_ICON} /> : <Bell className={ROW_ICON} />}
              label={alertParts.length > 1 ? 'Avisos' : 'Aviso'}
              multiline
              value={
                alertParts.length === 0 ? (
                  'Sin aviso'
                ) : (
                  <>
                    {/* Uno por línea: con varios avisos, un solo párrafo cuesta leerlo */}
                    {alertParts.map((part) => (
                      <span key={part} className="block">
                        {part.charAt(0).toUpperCase() + part.slice(1)}
                      </span>
                    ))}
                    {!event.done && alertMoments(event, now).length === 0 && (
                      <span className="block text-14px font-normal text-[var(--color-md-on-surface-variant)]">Ya pasó: no llegará ningún aviso más.</span>
                    )}
                    {!notificationsEnabled && <span className="block text-14px text-[var(--color-md-error)]">Las notificaciones están apagadas en Ajustes.</span>}
                  </>
                )
              }
            />
          )}
          {sound && !isHoliday && (
            <DetailRow
              icon={<Mic className={ROW_ICON} />}
              label="Sonido del aviso"
              value={
                <span className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    Con tu voz · {sound.name} <span className="whitespace-nowrap">· {voiceDuration(sound.durationMs)}</span>
                  </span>
                  <SoundPlayButton soundKey={sound.id} blob={sound.blob} name={sound.name} size="sm" />
                </span>
              }
            />
          )}
          {isHoliday && <DetailRow icon={<BellOff className={ROW_ICON} />} label="Clases" value="Esos días la app no te avisa de tus clases." />}
          {event.type === 'exam' && event.study && event.study.length > 0 && (
            <DetailRow
              icon={<BookOpenCheck className={ROW_ICON} />}
              label="Avisos de repaso"
              value={`${event.study.map((lead) => AGENDA_STUDY_LABEL[lead]).join(', ')} · a las 18:00`}
            />
          )}
          {event.yearly && (
            <DetailRow icon={<Repeat className={ROW_ICON} />} label="Se repite" value={`Cada año, el ${longDayLabel(event.date).replace(/^\S+ /, '')}`} />
          )}
          {series && series.total > 1 && (
            <DetailRow
              icon={<Repeat className={ROW_ICON} />}
              label="Se repite"
              value={`Fecha ${series.index} de ${series.total} · hasta el ${longDayLabel(series.last).toLowerCase()}`}
            />
          )}
          {subject && (
            <DetailRow
              icon={null}
              leading={<SubjectBadge icon={subject.icon} color={subject.color} size="lg" />}
              label="Materia"
              value={subject.name}
              detail={subject.code}
              onClick={onOpenSubject ? () => onOpenSubject(subject.id) : undefined}
            />
          )}
        </DetailRows>
        {addedDay && <DetailFootnote>Añadida el {longDayLabel(addedDay).toLowerCase()}</DetailFootnote>}
      </DetailSection>

      {steps.length > 0 && (
        <DetailSection
          icon={<ListChecks className="h-[18px] w-[18px]" />}
          title="Pasos"
          trailing={<span className="shrink-0 px-1 text-14px font-semibold text-[var(--color-md-on-surface-variant)]">{stepsDone} de {steps.length}</span>}
        >
          {/* Barra de avance */}
          <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-md-surface-container-high)]" aria-hidden="true">
            <div className="h-full rounded-full bg-[var(--color-md-primary)] transition-[width] duration-300" style={{ width: `${(stepsDone / steps.length) * 100}%` }} />
          </div>
          <ul className="space-y-1.5">
            {steps.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={item.done}
                  onClick={() => onToggleChecklistItem(item.id)}
                  className="flex min-h-[52px] w-full items-center gap-3 rounded-[20px] bg-[var(--color-md-surface-container)] px-2.5 py-1.5 text-left font-sans tracking-normal transition-[filter] duration-150 hover:brightness-[0.97]"
                >
                  {/* En el mismo hueco de 40 px que los íconos de los datos */}
                  <span
                    className={`mx-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                      item.done
                        ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                        : 'border-[var(--color-md-on-surface-variant)] text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                  </span>
                  <span
                    className={`min-w-0 flex-1 break-words text-base leading-snug ${
                      item.done ? 'text-[var(--color-md-on-surface-variant)] line-through' : 'text-[var(--color-md-on-surface)]'
                    }`}
                  >
                    {item.text}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </DetailSection>
      )}

      {/* Lo que publicó el profesor: texto plano, separado de las notas del estudiante */}
      {campus && (
        <DetailSection icon={<GraduationCap className="h-[18px] w-[18px]" />} title="Del campus">
          {campus.isGone && (
            <p className="mb-2 flex items-start gap-2 rounded-2xl bg-[var(--color-md-warning-container)] p-3 text-13px text-[var(--color-md-on-warning-container)]">
              <CalendarX className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
              Ya no aparece en el campus. Sigue en tu agenda hasta que tú la elimines.
            </p>
          )}
          <DetailRows>
            {campus.opens && <DetailRow icon={<Clock className={ROW_ICON} />} label="Abre" value={campusMoment(campus.opens)} />}
            {campus.closes && <DetailRow icon={<Clock className={ROW_ICON} />} label="Cierra" value={campusMoment(campus.closes)} />}
            {campus.course && (
              <DetailRow
                icon={<GraduationCap className={ROW_ICON} />}
                label="Curso"
                value={
                  campusInfo?.courseName ?? <span className="break-all">{campus.course}</span>
                }
                detail={campusInfo?.courseName && <span className="break-all">{campus.course}</span>}
              />
            )}
          </DetailRows>
          {/* El enunciado completo (si se trajo con la sesión) incluye la descripción breve del calendario */}
          {(campus.statement || campus.description) && (
            <div className="mt-3">
              <DetailHeading className="px-1" icon={<FileText className="h-[18px] w-[18px]" />} title={campus.statement ? 'Enunciado' : 'Descripción'} />
              <DetailText className="mt-1.5 px-1.5" text={campus.statement || campus.description || ''} />
            </div>
          )}
          {campus.attachments && campus.attachments.length > 0 && (
            <div className="mt-3">
              <DetailHeading className="px-1" icon={<Paperclip className="h-[18px] w-[18px]" />} title="Archivos y enlaces del profesor" />
              <ul className="mt-1.5 space-y-1.5">
                {campus.attachments.map((item) => (
                  <li key={item.url}>
                    <DetailRow
                      icon={item.kind === 'file' ? <Paperclip className={ROW_ICON} /> : <Link2 className={ROW_ICON} />}
                      value={item.name}
                      detail={item.kind === 'file' ? 'Archivo del campus · se abre en el navegador' : new URL(item.url).host}
                      onClick={() => void openExternalUrl(item.url)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!campus.statement && isCampusLoginSupported() && (
            <p className="mt-3 text-xs text-[var(--color-md-on-surface-variant)]">
              El calendario no trae el enunciado completo ni los archivos. Para traerlos, usa «Identificar mis materias» en Ajustes → Campus virtual.
            </p>
          )}
          {campusInfo?.campusUrl && (
            <div className="mt-3 flex">
              <DetailAction
                variant="outlined"
                icon={<ExternalLink className="h-4 w-4" aria-hidden="true" />}
                label={campus.url ? 'Abrir en el campus' : 'Ver ese día en el campus'}
                onClick={() => void openExternalUrl(campusInfo.campusUrl as string)}
              />
            </div>
          )}
        </DetailSection>
      )}

      {event.notes && (
        <DetailSection icon={<StickyNote className="h-[18px] w-[18px]" />} title="Notas">
          <DetailText className="px-1.5 pb-1" text={event.notes} />
        </DetailSection>
      )}
    </DetailScreen>
  );
};
