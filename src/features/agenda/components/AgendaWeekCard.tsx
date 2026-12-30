import React, { useMemo } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { AgendaTypeIcon } from './AgendaTypeIcon';
import { echoSurface, useWallpaperEcho } from '../../../shared/wallpapers/useWallpaperEcho';
import { WallpaperEchoLayer } from '../../../shared/components/WallpaperEchoLayer';
import type { AgendaEvent } from '../types';
import { addDaysToKey, relativeDayLabel, scheduleWeekday } from '../utils/agendaDates';

interface AgendaWeekCardProps {
  events: readonly AgendaEvent[];
  todayKey: string;
  /** Tocar el examen que viene abre su ficha. */
  onOpenEvent: (eventId: string) => void;
}

/**
 * «Esta semana» (ADR 021): cuántas tareas de la semana (lunes a domingo) van hechas y cuántos
 * exámenes vienen, con su barra de avance. Con el acabado Suave repite el papel tapiz, como la
 * tarjeta del día del Horario. Si la semana no tiene tareas ni exámenes no se muestra.
 */
export const AgendaWeekCard: React.FC<AgendaWeekCardProps> = ({ events, todayKey, onOpenEvent }) => {
  const echo = useWallpaperEcho();

  const week = useMemo(() => {
    const monday = addDaysToKey(todayKey, 1 - scheduleWeekday(todayKey));
    const sunday = addDaysToKey(monday, 6);
    const inWeek = (e: AgendaEvent) => e.date >= monday && e.date <= sunday;
    const tasks = events.filter((e) => e.type === 'task' && inWeek(e));
    const exams = events
      .filter((e) => e.type === 'exam' && !e.done && inWeek(e) && e.date >= todayKey)
      .sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`));
    return {
      total: tasks.length,
      done: tasks.filter((e) => e.done).length,
      exams,
    };
  }, [events, todayKey]);

  if (week.total === 0 && week.exams.length === 0) return null;

  const surface = echoSurface(echo, 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]');
  const percent = week.total > 0 ? Math.round((week.done / week.total) * 100) : 0;
  const nextExam = week.exams[0];
  // «Examen · Cálculo · mañana» o «3 exámenes · el siguiente, vie 12 dic»
  const nextExamDay = nextExam ? relativeDayLabel(nextExam.date, todayKey).toLowerCase() : '';
  const examLine = !nextExam
    ? null
    : week.exams.length === 1
      ? `Examen · ${nextExam.title} · ${nextExamDay}`
      : `${week.exams.length} exámenes · el siguiente, ${nextExamDay}`;

  return (
    <section
      aria-label="Esta semana"
      style={surface.style}
      className={`relative isolate overflow-hidden rounded-[24px] px-4 py-2.5 shadow-[var(--md-elevation-soft)] ${surface.className}`}
    >
      <WallpaperEchoLayer echo={echo} />
      {/* Una sola línea: la lista de pendientes es lo primero que se busca, el avance acompaña */}
      <div className="flex min-h-7 items-center gap-3">
        <p className="shrink-0 text-13px font-bold">
          Esta semana
          {week.total > 0 && (
            <span className="ml-2 tabular-nums">
              <span className="text-base font-black">{week.done}</span> de {week.total}
              <span className="sr-only">{week.total === 1 ? ' tarea hecha' : ' tareas hechas'}</span>
            </span>
          )}
        </p>
        {week.total > 0 ? (
          <>
            <div
              role="progressbar"
              aria-label="Tareas de la semana hechas"
              aria-valuemin={0}
              aria-valuemax={week.total}
              aria-valuenow={week.done}
              aria-valuetext={`${week.done} de ${week.total}`}
              className={`h-1.5 min-w-8 flex-1 overflow-hidden rounded-full ${echo ? 'bg-current/25' : 'bg-[var(--color-md-card-bg)]'}`}
            >
              <div
                className={`h-full rounded-full transition-[width] duration-700 ease-out ${echo ? 'bg-current' : 'bg-[var(--color-md-primary)]'}`}
                style={{ width: `${percent}%` }}
              />
            </div>
            {/* Lo que falta, a la derecha: cerca de la meta anima a terminar; al llegar, el cierre se nota */}
            <span className="inline-flex shrink-0 items-center gap-1.5 text-13px font-bold">
              {week.done === week.total ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ¡Al día!
                </>
              ) : week.total - week.done === 1 ? (
                'Solo falta 1'
              ) : (
                `Faltan ${week.total - week.done}`
              )}
            </span>
          </>
        ) : (
          <p className="text-13px font-medium opacity-90">Sin tareas</p>
        )}
      </div>

      {examLine && (
        <button
          type="button"
          onClick={() => onOpenEvent(nextExam.id)}
          className="hit-44 -mx-2 -mb-1 mt-0.5 flex min-h-9 w-[calc(100%+1rem)] items-center gap-1.5 rounded-2xl px-2 text-left text-13px font-bold transition-[background-color,transform] duration-150 ease-out hover:bg-current/10 active:scale-[0.98]"
        >
          <AgendaTypeIcon type="exam" className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{examLine}</span>
          <ChevronRight className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />
        </button>
      )}
    </section>
  );
};
