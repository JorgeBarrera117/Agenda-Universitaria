import React, { memo } from 'react';
import { Bell, CalendarArrowUp, Check, Clock, Edit2, ListChecks, MapPin, Repeat, Share2, Trash2, X } from 'lucide-react';
import { shareHub } from '../../share/state/shareHubStore';
import { Card } from '../../../shared/components/atoms';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { ABOVE_STRETCHED_CLASS, STRETCHED_CARD_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { PANEL_SELECTED_CLASS } from '../../../shared/components/detail/detailPanel';
import type { Subject } from '../../subjects/types';
import { AGENDA_ALERT_LABEL, type AgendaEvent } from '../types';
import { alertMoments, alertSummary } from '../utils/agendaAlerts';
import { canPostpone, completionActionLabel, isCompletable } from '../utils/agendaCompletion';
import { eventCoversDay, fromDateKey, longDayLabel } from '../utils/agendaDates';
import { MONTHS_SHORT, WEEKDAYS_SHORT } from '../../../shared/utils/calendarDates';
import type { CampusOpening } from '../../campus/hooks/useCampusOpens';
import { agendaEventColor } from './agendaVisuals';
import { AGENDA_STATUS_CLASS, agendaStatus } from '../utils/agendaStatus';
import { AgendaTypeIcon } from './AgendaTypeIcon';
import { AgendaKicker } from './AgendaKicker';
import { agendaOpeningLabel, agendaWhenLabel } from '../utils/agendaCardLabels';
import { useMinuteNow } from '../../../shared/hooks/useMinuteNow';
import { fillWithInk } from '../../../shared/utils/ink';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';

interface AgendaEventCardProps {
  event: AgendaEvent;
  subjects: readonly Subject[];
  todayKey: string;
  /** Tocar la tarjeta abre su ficha. */
  onOpen: (event: AgendaEvent) => void;
  onEdit: (event: AgendaEvent) => void;
  onDelete: (event: AgendaEvent) => void;
  onToggleDone: (event: AgendaEvent) => void;
  /** Pasar a mañana lo pendiente de hoy o vencido. */
  onPostpone: (event: AgendaEvent) => void;
  /**
   * Columna de fecha a la izquierda, como una línea de tiempo (ADR 021): `first` muestra la píldora
   * con el día; `repeat` (otro evento del mismo día justo debajo) deja solo el hilo. Sin ella, la
   * fecha va en el texto de la tarjeta.
   */
  dateColumn?: 'first' | 'repeat';
  /** Dentro de la línea de tiempo del día elegido: el día y la hora ya están a la izquierda. */
  inDay?: boolean;
  /** Apertura del campus de este evento: «Publicada» (o «Abre»). */
  opening?: CampusOpening;
  /** Dentro de «Hechas y pasadas»: con el color de su materia y una equis si no se marcó como hecho. */
  inDone?: boolean;
  /** Su ficha está abierta en el panel lateral (PC). */
  selected?: boolean;
}

/** Píldora de la columna de fecha: hoy en el verde profundo de la Agenda, vencida en rojo y el resto en la tarjeta. */
export const DatePill: React.FC<{ dateKey: string; todayKey: string; overdue: boolean; missed?: boolean }> = ({ dateKey, todayKey, overdue, missed }) => {
  const date = fromDateKey(dateKey);
  const isToday = dateKey === todayKey;
  // El mes solo cuando no es el actual («5 / ene»); el año nunca, el texto accesible ya lo dice
  const showMonth = dateKey.slice(0, 7) !== todayKey.slice(0, 7);
  const tone = isToday
    ? 'bg-[var(--area-agenda)] text-[#F6F2EA]'
    : overdue
      ? 'bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)]'
      : 'bg-[var(--md-card-surface)] text-[var(--color-md-on-surface)]';
  return (
    <span
      aria-hidden="true"
      className={`flex w-full flex-col items-center self-start rounded-2xl py-2 shadow-2xs soft:shadow-[var(--md-elevation-soft)] ${tone}`}
    >
      <span className="text-11px font-bold uppercase tracking-wide opacity-75">{isToday ? 'Hoy' : WEEKDAYS_SHORT[date.getDay()]}</span>
      <span className="text-lg font-black leading-tight tabular-nums">{date.getDate()}</span>
      {showMonth && <span className="text-11px font-bold opacity-75">{MONTHS_SHORT[date.getMonth()]}</span>}
      {/* Ya pasó y no se marcó como hecho: una equis bajo la fecha */}
      {missed && (
        <span className="mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)]">
          <X className="h-3 w-3 stroke-[3]" />
        </span>
      )}
    </span>
  );
};

/**
 * Tarjeta de un evento (ADR 039): la superficie de las tarjetas, como Materias; el color de su materia
 * en la píldora del tipo (y en el ícono, donde cabe), cuándo con su reloj y, en las tareas, la casilla
 * para completarlo (tareas, exámenes, recordatorios…). Tocarla abre su ficha.
 */
const AgendaEventCardComponent: React.FC<AgendaEventCardProps> = ({
  event,
  subjects,
  todayKey,
  onOpen,
  onEdit,
  onDelete,
  onToggleDone,
  onPostpone,
  dateColumn,
  inDay = false,
  opening,
  inDone = false,
  selected = false,
}) => {
  const formatter = useTimeFormatter();
  const now = useMinuteNow();
  const subject = event.subjectId ? subjects.find((s) => s.id === event.subjectId) : undefined;
  const color = agendaEventColor(event, subjects);
  const isTask = event.type === 'task';
  const completable = isCompletable(event.type);
  const overdue = isTask && !event.done && event.date < todayKey;
  const status = agendaStatus(event, todayKey);
  const stepsDone = event.checklist?.filter((item) => item.done).length ?? 0;
  // El estado se marca solo cuando no es obvio por el grupo: hecha, vencida o ya pasó
  // (en la lista, las vencidas ya van bajo «Vencidas» y con su fecha en rojo)
  const showStatus = status.tone === 'done' || (status.tone === 'danger' && !dateColumn) || status.tone === 'past';

  // La fecha dice qué es («Entrega: hoy, 23:59») y cuándo llegó: la columna de la izquierda sola no lo decía
  // Dentro del día elegido, el día está en la cabecera y la hora a la izquierda: no se repiten (Occam)
  const isRange = Boolean(event.endDate && event.endDate > event.date);
  const when = inDay && !isRange ? null : agendaWhenLabel(event, todayKey, formatter.time, Boolean(dateColumn));
  const posted = agendaOpeningLabel(event, todayKey, formatter.time, opening);
  // Solo si aún va a sonar: «aviso 1 día antes» en algo de hoy ya no dice nada
  const reminderText = alertMoments(event, now).length > 0 ? alertSummary(event, AGENDA_ALERT_LABEL) : null;

  const card = (
    // content-auto: con cientos de actividades, dibujar también las que no se ven trababa la entrada (ADR 055)
    <Card padding="compact" interactive className={`content-auto [contain-intrinsic-size:auto_118px] flex min-h-[60px] items-start gap-3 ${event.done && !inDone ? '[&>*]:opacity-75' : ''} ${selected ? PANEL_SELECTED_CLASS : ''}`}>
      <div
        className={`h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-2xs ${
          // En el teléfono el ancho es para el título: el ícono ya va en la píldora del tipo
          dateColumn || inDay ? 'hidden sm:flex' : 'flex'
        }`}
        style={fillWithInk(color)}
        aria-hidden="true"
      >
        <AgendaTypeIcon type={event.type} className="h-[18px] w-[18px]" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        {/* Cuando la insignia grande está visible, se oculta el ícono pequeño del kicker para no duplicarlo */}
        <AgendaKicker
          event={event}
          subject={subject}
          chipColor={color}
          typeIconClassName={dateColumn || inDay ? 'shrink-0 sm:hidden' : 'hidden'}
        />
        <h3
          className={`text-sm font-bold leading-snug sm:text-15px ${
            event.done ? 'text-[var(--color-md-on-surface-variant)] line-through' : 'text-[var(--color-md-on-surface)]'
          }`}
        >
          {/* Toda la tarjeta abre su ficha (ver, editar, marcar, compartir, eliminar) */}
          <button type="button" onClick={() => onOpen(event)} className={STRETCHED_CARD_BUTTON_CLASS}>
            {event.title}
            <span className="sr-only"> · {longDayLabel(event.date)} · {status.label} · ver ficha</span>
          </button>
        </h3>
        {(showStatus || (event.checklist?.length ?? 0) > 0 || event.seriesId) && (
          <span className="flex flex-wrap items-center gap-1">
            {showStatus && (
              // Píldora con punto, como los estados de la referencia (ADR 021)
              <span className={`inline-flex items-center gap-1.5 rounded-full py-0.5 pl-1.5 pr-2 text-11px font-bold ${AGENDA_STATUS_CLASS[status.tone]}`}>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
                {status.label}
              </span>
            )}
            {event.checklist && event.checklist.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-md-surface-container-high)] px-2 py-0.5 text-11px font-bold text-[var(--color-md-on-surface-variant)]">
                <ListChecks className="h-3 w-3" aria-hidden="true" />
                <span className="sr-only">Pasos: </span>
                {stepsDone}/{event.checklist.length}
                {/* Lo empezado se ve empezado (Zeigarnik) */}
                {!event.done && (
                  <span aria-hidden="true" className="ml-0.5 h-1.5 w-10 overflow-hidden rounded-full bg-[var(--color-md-on-surface)]/15">
                    <span className="block h-full rounded-full bg-[var(--area-agenda)] transition-[width] duration-300 ease-out dark:bg-[var(--color-md-primary)]" style={{ width: `${(stepsDone / event.checklist.length) * 100}%` }} />
                  </span>
                )}
              </span>
            )}
            {event.seriesId && (
              <span className="inline-flex items-center rounded-full bg-[var(--color-md-surface-container-high)] px-1.5 py-0.5 text-[var(--color-md-on-surface-variant)]" title="Se repite">
                <Repeat className="h-3 w-3" aria-hidden="true" />
                <span className="sr-only">Se repite</span>
              </span>
            )}
          </span>
        )}
        {(when || reminderText) && (
          <p
            className={`flex items-start gap-1 text-xs ${
              overdue && !inDay ? 'font-bold text-[var(--color-md-error)]' : 'font-medium text-[var(--color-md-on-surface-variant)]'
            }`}
          >
            {when ? <Clock className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <Bell className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            <span>
            {when}
            {reminderText && (
              <span className="text-[var(--color-md-on-surface-variant)]">
                {when ? ' · ' : ''}
                {when ? 'aviso' : 'Aviso'} {reminderText}
              </span>
            )}
            </span>
          </p>
        )}
        {posted && <p className="pl-[1.125rem] text-11px text-[var(--color-md-on-surface-variant)] opacity-80">{posted}</p>}
        {event.place && (
          <p className="flex items-center gap-1 text-xs text-[var(--color-md-on-surface-variant)]">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{event.place}</span>
          </p>
        )}
      </div>

      {/* En el teléfono, una columna: las opciones arriba y la casilla debajo. En fila le quitaban al nombre de
          la materia el ancho que necesita */}
      <div className={`-mr-1 -mt-0.5 flex shrink-0 items-center gap-0.5 max-sm:-mb-3 max-sm:-mt-2 max-sm:flex-col-reverse max-sm:items-end max-sm:justify-end max-sm:gap-0 ${ABOVE_STRETCHED_CLASS}`}>
        {completable && (
          <button
            type="button"
            onClick={() => onToggleDone(event)}
            aria-pressed={Boolean(event.done)}
            aria-label={`${completionActionLabel(event.type, event.done)}: ${event.title}`}
            className="hit-44 flex h-11 w-11 items-center justify-center rounded-full transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/5 active:scale-95 max-sm:-mr-1"
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors ${
                event.done
                  ? 'border-[var(--area-agenda)] bg-[var(--area-agenda)] text-[#F6F2EA]'
                  : overdue
                    ? 'border-[var(--color-md-error)] bg-[var(--color-md-error)]/10 text-transparent'
                    : 'border-[var(--color-md-on-surface-variant)] text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
            </span>
          </button>
        )}
        <M3KebabMenu
          title={event.title}
          subtitle={subject?.name}
          accent={subject?.color}
          size="md"
          ariaLabel={`Opciones de «${event.title}»`}
          items={[
            ...(canPostpone(event, todayKey)
              ? [
                  {
                    id: 'postpone',
                    label: 'Pasar a mañana',
                    icon: <CalendarArrowUp className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
                    onClick: () => onPostpone(event),
                  },
                ]
              : []),
            {
              id: 'edit',
              label: 'Editar',
              icon: <Edit2 className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
              onClick: () => onEdit(event),
            },
            {
              id: 'share',
              label: 'Compartir',
              icon: <Share2 className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
              onClick: () => shareHub.openEvent(event),
            },
            {
              id: 'delete',
              label: 'Eliminar',
              icon: <Trash2 className="h-3.5 w-3.5" />,
              variant: 'destructive',
              onClick: () => onDelete(event),
            },
          ]}
        />
      </div>
    </Card>
  );

  if (!dateColumn) return card;
  return (
    <div className="grid grid-cols-[42px_minmax(0,1fr)] gap-2 sm:grid-cols-[52px_minmax(0,1fr)] sm:gap-2.5">
      <div className="flex justify-center">
        {dateColumn === 'first' ? (
          // Unos días libres que ya empezaron van en «Hoy»: su fecha es la de hoy, no la del primer día
          <DatePill dateKey={eventCoversDay(event, todayKey) ? todayKey : event.date} todayKey={todayKey} overdue={overdue} missed={inDone && !event.done} />
        ) : (
          // Mismo día que el evento de arriba: solo el hilo de la línea de tiempo
          <span aria-hidden="true" className="-mt-2.5 w-0.5 rounded-full bg-[var(--md-card-surface)] opacity-80 sm:-mt-3" />
        )}
      </div>
      {card}
    </div>
  );
};

export const AgendaEventCard = memo(AgendaEventCardComponent);
