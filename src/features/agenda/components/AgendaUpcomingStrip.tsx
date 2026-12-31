import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarCheck, Check, ChevronRight, ListChecks } from 'lucide-react';
import type { AgendaEvent } from '../types';
import { useAgenda } from '../hooks/useAgenda';
import { useTodayKey } from '../hooks/useTodayKey';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { completionActionLabel, completionWords, isCompletable } from '../utils/agendaCompletion';
import { agendaOpeningLabel, agendaWhenLabel } from '../utils/agendaCardLabels';
import { AgendaKicker } from './AgendaKicker';
import { AgendaTypeIcon } from './AgendaTypeIcon';
import { useCampusOpens } from '../../campus/hooks/useCampusOpens';
import { agendaEventColor } from './agendaVisuals';
import { fillWithInk } from '../../../shared/utils/ink';
import { HEADER_PIECE_CLASS, useInHeaderTools } from '../../../shared/components/headerTools';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';

interface AgendaUpcomingStripProps {
  onOpenDay: (day: string) => void;
  /** Abre la ficha del evento; sin ella, se abre la Agenda en su día. */
  onOpenEvent?: (eventId: string) => void;
  onOpenAgenda: () => void;
  /** En PC: una franja con lo primero que toca y cuántos hay más, para dejarle sitio a la semana. */
  strip?: boolean;
}

const MAX_ITEMS = 3;
/** Tiempo que se ve el check antes de que la tarea salga de la lista. */
const COMPLETE_FEEDBACK_MS = 350;
/** Rojo de error M3 (claro / oscuro), el mismo que usa la Agenda para lo vencido. */
const ERROR_TEXT = 'text-[var(--color-md-error)]';

/**
 * "Próximos en tu agenda" en Horario: lo urgente sin abrir la Agenda (tareas vencidas primero y
 * luego lo que viene). Las tareas se pueden completar aquí mismo con su casilla; tocar el resto
 * de la fila abre la Agenda en ese día. Con Suave (ADR 021), cada fila es un bloque sobre un velo,
 * la fecha va en píldora y «Vencida» lleva su punto.
 */
export const AgendaUpcomingStrip: React.FC<AgendaUpcomingStripProps> = ({ onOpenDay, onOpenEvent, onOpenAgenda, strip = false }) => {
  const inHeader = useInHeaderTools();
  const { events, setDone } = useAgenda();
  const { subjects } = useSubjects();
  const todayKey = useTodayKey();
  const campusOpens = useCampusOpens();
  const formatter = useTimeFormatter();
  const [toast, setToast] = useState<{ text: string; action: ToastAction } | null>(null);
  const posted = (event: (typeof events)[number]) => agendaOpeningLabel(event, todayKey, formatter.time, campusOpens.get(event.id));
  const [completing, setCompleting] = useState<ReadonlySet<string>>(() => new Set());

  const pending = useMemo(() => {
    const overdue = events.filter((e) => e.type === 'task' && !e.done && e.date < todayKey);
    const coming = events.filter((e) => !e.done && (e.endDate ?? e.date) >= todayKey && !(e.type === 'task' && e.date < todayKey));
    return [...overdue, ...coming];
  }, [events, todayKey]);
  const items = pending.slice(0, MAX_ITEMS);

  // Lo da por completado: primero se ve el check y enseguida se guarda (sale de la lista)
  const complete = ({ id, title, type }: AgendaEvent) => {
    if (completing.has(id)) return;
    setCompleting((prev) => new Set(prev).add(id));
    window.setTimeout(() => {
      void setDone(id, true)
        // Como en la Agenda: un toque equivocado se puede deshacer
        .then(() =>
          setToast({
            text: `${title} ${completionWords(type)?.marked ?? 'marcada como hecha'}.`,
            action: { label: 'Deshacer', onClick: () => void setDone(id, false) },
          })
        )
        .finally(() =>
          setCompleting((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          })
        );
    }, COMPLETE_FEEDBACK_MS);
  };

  if (strip) {
    const first = pending[0];
    const overdue = first?.type === 'task' && first.date < todayKey;
    const others = pending.length - 1;
    return (
      <section
        aria-label="Próximos en tu agenda"
        className={
          inHeader
            ? `${HEADER_PIECE_CLASS} w-[17rem] shrink-0 xl:w-[24rem]`
            : 'md-card flex min-h-[68px] items-center gap-2.5 rounded-[24px] border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] py-2 pl-3.5 pr-2.5 text-[var(--color-md-on-surface)]'
        }
      >
        {first ? (
          <button
            type="button"
            onClick={() => (onOpenEvent ? onOpenEvent(first.id) : onOpenDay(first.date < todayKey ? todayKey : first.date))}
            className={`-my-1 -ml-2 flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-2 py-1 text-left transition-colors duration-150 ${inHeader ? '' : 'hover:bg-[var(--color-md-on-surface)]/5'}`}
          >
            <span
              aria-hidden="true"
              className={`flex shrink-0 items-center justify-center rounded-xl ${inHeader ? 'h-8 w-8' : 'h-9 w-9'}`}
              style={fillWithInk(agendaEventColor(first, subjects))}
            >
              <AgendaTypeIcon type={first.type} className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-bold ${inHeader ? 'text-sm leading-[18px]' : 'text-15px'}`}>{first.title}</span>
              {/* Sobre el color del apartado, el rojo no se lee: lo dice la palabra «Vencida» */}
              <span className={`block truncate font-medium ${inHeader ? 'text-xs leading-4 text-[var(--section-ink-muted)]' : `text-13px ${overdue ? ERROR_TEXT : 'text-[var(--color-md-on-surface-variant)]'}`}`}>
                {overdue ? 'Vencida · ' : ''}
                {agendaWhenLabel(first, todayKey, formatter.time)}
              </span>
            </span>
          </button>
        ) : (
          <p className={`min-w-0 flex-1 truncate text-13px ${inHeader ? 'pl-1 text-[var(--section-ink-muted)]' : 'text-[var(--color-md-on-surface-variant)]'}`}>Nada pendiente en tu agenda.</p>
        )}
        <button
          type="button"
          onClick={onOpenAgenda}
          className={`hit-44 inline-flex h-9 shrink-0 items-center gap-1 rounded-full pl-3.5 pr-3 text-xs font-bold transition-[filter,transform] duration-150 ease-out hover:brightness-[0.97] active:scale-95 ${
            inHeader ? 'bg-[var(--section-ink)] text-[var(--section-fill)]' : 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]'
          }`}
        >
          {others > 0 ? `${others} más` : 'Ver agenda'}
          <span className="sr-only">{others > 0 ? ' en tu agenda' : ''}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>
    );
  }

  return (
    <section className="md-card rounded-[24px] border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] px-3.5 pb-1.5 pt-3">
      <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="nav" onClose={() => setToast(null)} />
      <div className="flex items-center gap-2">
        <CalendarCheck className="h-4.5 w-4.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
        <h3 className="min-w-0 flex-1 text-sm font-bold text-[var(--color-md-on-surface)]">Próximos en tu agenda</h3>
        {/* Botón tonal (no un enlace suelto): misma jerarquía que el resto de acciones */}
        <button
          type="button"
          onClick={onOpenAgenda}
          className="hit-44 group inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[var(--color-md-secondary-container)] pl-3.5 pr-3 text-xs font-bold text-[var(--color-md-on-secondary-container)] transition-[filter,transform,box-shadow] duration-150 ease-out hover:shadow-2xs hover:brightness-[0.97] active:scale-95"
        >
          Ver agenda
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      </div>
      {items.length === 0 ? (
        <p className="py-2.5 text-13px text-[var(--color-md-on-surface-variant)]">
          Nada pendiente. Anota tareas, exámenes o recordatorios en la Agenda y te avisamos a tiempo.
        </p>
      ) : (
        <ul className="mt-1 soft:mt-2 soft:space-y-1.5 soft:pb-1.5">
          {items.map((event) => {
            const overdue = event.type === 'task' && event.date < todayKey;
            const completable = isCompletable(event.type);
            const isCompleting = completing.has(event.id);
            return (
              <li
                key={event.id}
                className="flex items-center gap-1 border-t border-[var(--color-md-outline-variant)]/60 first:border-t-0 soft:rounded-3xl soft:border-t-0 soft:bg-[var(--color-md-on-surface)]/[0.05] soft:pl-1 soft:pr-1"
              >
                {/* Tareas, exámenes, recordatorios…: casilla táctil de 40 px para completarla sin abrir la Agenda */}
                {completable ? (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isCompleting}
                    aria-label={`${completionActionLabel(event.type, false)}: ${event.title}`}
                    onClick={() => complete(event)}
                    className="hit-44 -ml-1.5 flex h-10 w-10 shrink-0 soft:ml-0 items-center justify-center rounded-full transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--color-md-on-surface)]/[0.06] active:scale-95"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors duration-150 ${
                        isCompleting
                          ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                          : overdue
                            ? 'border-[var(--color-md-error)]'
                            : 'border-[var(--color-md-outline)]'
                      }`}
                    >
                      {isCompleting && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                  </button>
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center" aria-hidden="true">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl"
                      style={fillWithInk(agendaEventColor(event, subjects))}
                    >
                      <AgendaTypeIcon type={event.type} className="h-[18px] w-[18px]" />
                    </span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => (onOpenEvent ? onOpenEvent(event.id) : onOpenDay(event.date < todayKey ? todayKey : event.date))}
                  className="flex min-h-[56px] min-w-0 flex-1 items-center gap-2 rounded-xl px-1 py-2 text-left transition-colors hover:bg-[var(--color-md-on-surface)]/5 active:bg-[var(--color-md-on-surface)]/[0.08]"
                >
                  {/* Lo mismo que su tarjeta en la Agenda: tipo y materia con íconos, fecha con rótulo y cuándo llegó */}
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <AgendaKicker
                      event={event}
                      subject={subjects.find((s) => s.id === event.subjectId)}
                      typeIconClassName={completable ? 'shrink-0' : 'hidden'}
                    />
                    <span
                      className={`block truncate text-sm font-bold text-[var(--color-md-on-surface)] ${
                        isCompleting ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {event.title}
                    </span>
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                      {/* Estado vencido: etiqueta en rojo de error, además del borde rojo de la casilla */}
                      {overdue && (
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded bg-[var(--color-md-error)]/10 px-1 py-px text-11px font-bold uppercase tracking-wide soft:rounded-full soft:px-2 ${ERROR_TEXT}`}
                        >
                          Vencida
                        </span>
                      )}
                      {event.checklist && event.checklist.length > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-md-surface-container-high)] px-2 py-0.5 text-11px font-bold text-[var(--color-md-on-surface-variant)]">
                          <ListChecks className="h-3 w-3" aria-hidden="true" />
                          {event.checklist.filter((item) => item.done).length}/{event.checklist.length}
                        </span>
                      )}
                      <span className={`truncate font-medium ${overdue ? ERROR_TEXT : 'text-[var(--color-md-on-surface-variant)]'}`}>
                        {agendaWhenLabel(event, todayKey, formatter.time)}
                      </span>
                    </span>
                    {posted(event) && (
                      <span className="block truncate text-11px text-[var(--color-md-on-surface-variant)] opacity-80">{posted(event)}</span>
                    )}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
