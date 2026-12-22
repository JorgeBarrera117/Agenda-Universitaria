import React, { useId, useState } from 'react';
import { CheckCircle2, ChevronDown, Clock, Coffee, FilePlus2, Laptop, MapPin, Timer, UserRound } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { DAY_NAMES } from '../types';
import type { CampusPulse, NextClassPulse, PulseClass } from '../hooks/useCampusPulse';
import { formatDuration } from '../utils/duration';
import { echoSurface, useWallpaperEcho } from '../../../shared/wallpapers/useWallpaperEcho';
import { WallpaperEchoLayer } from '../../../shared/components/WallpaperEchoLayer';
import { getBoolPref, setBoolPref } from '../../../shared/utils/uiPreferences';

interface CampusPulseBentoProps {
  pulse: CampusPulse;
  onTakeNote?: (subjectId: string) => void;
}

const COLLAPSED_STORAGE_KEY = 'agenda_campus_pulse_collapsed';

function readCollapsed(): boolean {
  return getBoolPref(COLLAPSED_STORAGE_KEY, false);
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function nextClassWhen(next: NextClassPulse, formatTime: (time: string) => string): string {
  if (next.daysAhead === 0) return `Empieza en ${formatDuration(next.minutesUntilStart)}`;
  if (next.daysAhead === 1) return `Mañana ${formatTime(next.slot.startTime)}`;
  return `${DAY_NAMES[next.dayOfWeek]} ${formatTime(next.slot.startTime)}`;
}

/**
 * Hora, lugar y docente como líneas con su ícono, como ScheduleClassDetails de la versión nativa:
 * la hora en negrita junto al lugar y, debajo, el docente. Son datos, no botones.
 */
function ClassDetails({ info }: { info: PulseClass }) {
  const formatter = useTimeFormatter();
  return (
    <ul className="flex flex-col gap-1 text-13px">
      <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 font-bold tabular-nums">
          <Clock className="h-[15px] w-[15px] shrink-0 opacity-80" aria-hidden="true" />
          {formatter.range(info.slot.startTime, info.slot.endTime)}
        </span>
        {(info.isVirtual || info.location) && (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {info.isVirtual ? (
              <Laptop className="h-[15px] w-[15px] shrink-0 opacity-80" aria-hidden="true" />
            ) : (
              <MapPin className="h-[15px] w-[15px] shrink-0 opacity-80" aria-hidden="true" />
            )}
            <span className="max-w-[220px] truncate">
              {info.isVirtual ? `Virtual${info.location ? ` · ${info.location}` : ''}` : info.location}
            </span>
          </span>
        )}
      </li>
      {info.professor && (
        <li className="inline-flex min-w-0 items-center gap-1.5">
          <UserRound className="h-[15px] w-[15px] shrink-0 opacity-80" aria-hidden="true" />
          <span className="truncate">{info.professor.name}</span>
        </li>
      )}
    </ul>
  );
}

/** Ícono de la materia (con su color), nombre y código en texto (sin cápsula). */
function SubjectTitle({ info }: { info: PulseClass }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <SubjectBadge icon={info.subject?.icon} color={info.subject?.color} size="md" />
      <div className="min-w-0">
        <h3 className="line-clamp-2 text-[17px] font-bold leading-tight tracking-tight">{info.subject?.name || 'Clase universitaria'}</h3>
        {info.subject?.code && (
          <p className="truncate font-mono text-xs opacity-90">
            <span className="sr-only">Código: </span>
            {info.subject.code}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Resumen de la jornada: una sola tarjeta compacta y plegable. Arriba, en una línea, cómo va el
 * día (libre, hora libre, en curso o completado, con su avance); debajo, destacada, la clase en
 * curso o la próxima con su acción. Antes eran tres bloques apilados que repetían lo mismo.
 */
export const CampusPulseBento: React.FC<CampusPulseBentoProps> = ({ pulse, onTakeNote }) => {
  const formatter = useTimeFormatter();
  const [isCollapsed, setIsCollapsed] = useState(readCollapsed);
  const contentId = useId();
  const echo = useWallpaperEcho();
  const { currentClass, nextClass, daySummary, isDayFinished, todayDayOfWeek } = pulse;

  // Sin ninguna clase en la semana no hay nada que resumir: el horario muestra su estado vacío.
  if (!currentClass && !nextClass && daySummary.totalToday === 0) return null;

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      setBoolPref(COLLAPSED_STORAGE_KEY, next);
      return next;
    });
  };

  const { totalToday, completedToday, virtualToday } = daySummary;
  const virtualNote = virtualToday > 0 ? ` · ${plural(virtualToday, 'virtual', 'virtuales')}` : '';

  // Una sola línea con el estado del día (reemplaza «Sin clases hoy» + «Tu jornada: Día libre»)
  const status: { icon: React.ReactNode; text: string } = currentClass
    ? {
        icon: (
          <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--color-md-primary)] opacity-60 motion-safe:animate-ping" />
            <span className="relative h-2.5 w-2.5 rounded-full bg-[var(--color-md-primary)]" />
          </span>
        ),
        text: `Clase en curso · ${completedToday} de ${totalToday} completadas${virtualNote}`,
      }
    : totalToday === 0
      ? {
          icon: <Coffee className="h-4 w-4" aria-hidden="true" />,
          text: `${DAY_NAMES[todayDayOfWeek]} libre · Sin clases hoy`,
        }
      : isDayFinished
        ? {
            icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
            text: `Jornada completada · ${plural(totalToday, 'clase', 'clases')}`,
          }
        : {
            icon: <Coffee className="h-4 w-4" aria-hidden="true" />,
            text: `Hora libre · ${completedToday} de ${plural(totalToday, 'clase', 'clases')} hoy${virtualNote}`,
          };

  // Bloque destacado: el de siempre, o el eco del papel tapiz con el acabado Suave (ADR 021)
  const surface = echoSurface(echo, 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]');

  const collapsedSummary = currentClass
    ? `${currentClass.subject?.name || 'Clase'} · faltan ${formatDuration(currentClass.minutesRemaining)}`
    : nextClass
      ? `Próxima: ${nextClass.subject?.name || 'Clase'} · ${nextClassWhen(nextClass, formatter.time)}`
      : null;

  return (
    <section
      aria-label="Resumen de la jornada"
      className="md-card flex flex-col rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-2 text-[var(--color-md-on-surface)] shadow-2xs sm:rounded-3xl sm:p-2.5"
    >
      {/* Línea de estado + plegar/desplegar */}
      <div className="flex items-center gap-2 pl-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[var(--color-md-primary)]">{status.icon}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-13px font-bold">{status.text}</p>
          {isCollapsed && collapsedSummary && (
            <p className="truncate text-11px font-medium text-[var(--color-md-on-surface-variant)]">{collapsedSummary}</p>
          )}
        </div>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!isCollapsed}
          aria-controls={contentId}
          aria-label={isCollapsed ? 'Mostrar resumen de la jornada' : 'Ocultar resumen de la jornada'}
          className="hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--color-md-on-surface)]/[0.06] active:scale-95"
        >
          <ChevronDown className={`h-4 w-4 transition-transform duration-150 ${isCollapsed ? '' : 'rotate-180'}`} aria-hidden="true" />
        </button>
      </div>

      {/* Avance del día: un segmento por clase. Con Suave, un punto por clase bajo el texto: con una
          sola clase, el segmento parecía una línea divisoria */}
      {totalToday > 0 && (
        <div className="flex gap-1 px-2 pb-1.5 pt-0.5 soft:gap-1.5 soft:pb-2 soft:pl-9" aria-hidden="true">
          {Array.from({ length: totalToday }, (_unused, index) => {
            const isDone = index < completedToday;
            const isNow = !isDone && currentClass !== null && index === completedToday;
            return (
              <span
                key={index}
                className={`h-1 flex-1 rounded-full soft:h-2 soft:w-2 soft:flex-none ${
                  isDone
                    ? 'bg-[var(--color-md-primary)]'
                    : isNow
                      ? 'bg-[var(--color-md-primary)] opacity-50 motion-safe:animate-pulse'
                      : 'bg-[var(--color-md-outline-variant)]'
                }`}
              />
            );
          })}
        </div>
      )}

      {!isCollapsed && (currentClass || nextClass) && (
        <div
          id={contentId}
          style={surface.style}
          // En PC la tarjeta mide lo mismo que «Próximos en tu agenda»: el bloque llena el alto, sin dejar un hueco
          className={`relative isolate mt-1 flex min-w-0 flex-1 flex-col justify-between gap-3 overflow-hidden ${
            echo ? 'rounded-3xl p-4 sm:p-4.5' : 'rounded-xl p-3 sm:rounded-2xl sm:p-3.5'
          } ${surface.className}`}
        >
          <WallpaperEchoLayer echo={echo} />
          {currentClass ? (
            <>
              <div className="min-w-0 space-y-2">
                <p className="text-11px font-bold uppercase tracking-wider opacity-80">En curso ahora</p>
                <SubjectTitle info={currentClass} />
                <ClassDetails info={currentClass} />
              </div>
              <div className="space-y-2">
                <div
                  role="progressbar"
                  aria-label="Progreso de la clase"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={currentClass.progressPercent}
                  className={`h-1.5 w-full overflow-hidden rounded-full ${echo ? 'bg-current/25' : 'bg-[var(--color-md-card-bg)]'}`}
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ease-out ${echo ? 'bg-current' : 'bg-[var(--color-md-primary)]'}`}
                    style={{ width: `${currentClass.progressPercent}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {currentClass.progressPercent}% · faltan {formatDuration(currentClass.minutesRemaining)}
                  </span>
                  {/* Tonal: la única acción llena del Horario es «Nueva clase» (auditoría de diseño, hallazgo 04) */}
                  {onTakeNote && (
                    <Button
                      // Sobre la tarjeta tonal, delineado (un tonal se perdería en ella)
                      variant={echo ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => onTakeNote(currentClass.slot.subjectId)}
                      icon={<FilePlus2 className="h-4 w-4" />}
                      aria-label={`Tomar apunte de ${currentClass.subject?.name || 'la clase en curso'}`}
                      className="min-h-10 hit-44"
                    >
                      Tomar apunte
                    </Button>
                  )}
                </div>
              </div>
            </>
          ) : nextClass ? (
            <>
              <div className="min-w-0 space-y-2">
                <p className="text-11px font-bold uppercase tracking-wider opacity-80">Próxima clase</p>
                <SubjectTitle info={nextClass} />
                <ClassDetails info={nextClass} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 py-0.5 text-13px font-semibold">
                  <Timer className="h-[15px] w-[15px]" aria-hidden="true" />
                  {nextClassWhen(nextClass, formatter.time)}
                </span>
              </div>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
};
