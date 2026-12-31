import React, { useId, useState } from 'react';
import { CheckCircle2, ChevronDown, Clock, Coffee, FilePlus2, Laptop, MapPin, Sun, Timer, UserRound, Video } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { DAY_NAMES } from '../types';
import type { CampusPulse, NextClassPulse, PulseClass } from '../hooks/useCampusPulse';
import { formatDuration } from '../utils/duration';
import { MONTHS_SHORT, fromDateKey } from '../../../shared/utils/calendarDates';
import { classMeeting, type ClassMeeting } from '../utils/classMeeting';
import { ABOVE_STRETCHED_CLASS, STRETCHED_CARD_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { echoSurface, useWallpaperEcho } from '../../../shared/wallpapers/useWallpaperEcho';
import { HEADER_PIECE_CLASS, useInHeaderTools } from '../../../shared/components/headerTools';
import { WallpaperEchoLayer } from '../../../shared/components/WallpaperEchoLayer';
import { getBoolPref, setBoolPref } from '../../../shared/utils/uiPreferences';

interface CampusPulseBentoProps {
  pulse: CampusPulse;
  onTakeNote?: (subjectId: string) => void;
  /** Tocar la clase destacada abre la ficha de su materia, como las demás tarjetas de clase. */
  onOpenSubject?: (subjectId: string) => void;
  onJoin: (meeting: ClassMeeting) => void;
  /**
   * En PC: una sola franja (la clase en curso o la próxima y su acción), para que la semana se vea sin
   * bajar. `onExpandedChange` la despliega y la vuelve a plegar; sin ella, la tarjeta se pliega sola.
   */
  strip?: boolean;
  /** Con `strip`: el resumen completo ya está abierto debajo (cabecera de PC); la flecha lo cierra. */
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}

/** Desde cuántos minutos antes se ofrece entrar a una clase virtual que aún no empieza. */
const JOIN_AHEAD_MINUTES = 15;
/** Cuántas clases posteriores se listan bajo la destacada. */
const FOLLOWING_SHOWN = 2;

const COLLAPSED_STORAGE_KEY = 'agenda_campus_pulse_collapsed';

function readCollapsed(): boolean {
  return getBoolPref(COLLAPSED_STORAGE_KEY, false);
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** Sin `formatTime`, solo el día: para cuando la hora ya se lee al lado. */
function nextClassWhen(next: NextClassPulse, formatTime?: (time: string) => string): string {
  const at = (separator: string) => (formatTime ? `${separator}${formatTime(next.slot.startTime)}` : '');
  if (next.daysAhead === 0) return `Empieza en ${formatDuration(next.minutesUntilStart)}`;
  if (next.daysAhead === 1) return `Mañana${at(' ')}`;
  // Más allá de una semana (vacaciones), con su fecha: el día solo no basta
  if (next.daysAhead > 7) {
    const date = fromDateKey(next.dateKey);
    return `${DAY_NAMES[next.dayOfWeek]} ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}${at(', ')}`;
  }
  // Dentro de siete días es otra vez «martes»: se aclara que no es hoy
  if (next.daysAhead === 7) return `El próximo ${DAY_NAMES[next.dayOfWeek].toLowerCase()}${at(', ')}`;
  return `${DAY_NAMES[next.dayOfWeek]}${at(' ')}`;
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
function SubjectTitle({ info, onOpen }: { info: PulseClass; onOpen?: (subjectId: string) => void }) {
  const name = info.subject?.name || 'Clase universitaria';
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <SubjectBadge icon={info.subject?.icon} color={info.subject?.color} size="md" />
      <div className="min-w-0">
        <h3 className="line-clamp-2 text-[17px] font-bold leading-tight tracking-tight">
          {onOpen ? (
            <button type="button" onClick={() => onOpen(info.slot.subjectId)} className={STRETCHED_CARD_BUTTON_CLASS}>
              {name}
              <span className="sr-only"> · ver ficha de la materia</span>
            </button>
          ) : (
            name
          )}
        </h3>
        {info.subject?.code && (
          <p className="truncate text-xs opacity-90">
            <span className="sr-only">Código: </span>
            {info.subject.code}
          </p>
        )}
      </div>
    </div>
  );
}

/** Lo que sigue ese mismo día, en una línea por clase: se ve el día completo sin bajar al horario. */
function FollowingClasses({ classes }: { classes: readonly PulseClass[] }) {
  const formatter = useTimeFormatter();
  if (classes.length === 0) return null;
  const hidden = classes.length - FOLLOWING_SHOWN;
  return (
    <div className="space-y-1.5 border-t border-current/20 pt-2.5">
      <p className="text-11px font-bold uppercase tracking-wider opacity-80">Después</p>
      <ul className="space-y-1.5">
        {classes.slice(0, FOLLOWING_SHOWN).map((info) => (
          <li key={info.slot.id} className="flex min-w-0 items-center gap-2 text-13px">
            <SubjectBadge icon={info.subject?.icon} color={info.subject?.color} size="sm" />
            <span className="shrink-0 font-bold tabular-nums">{formatter.time(info.slot.startTime)}</span>
            <span className="min-w-0 flex-1 truncate">{info.subject?.name || 'Clase'}</span>
            {info.location && <span className="hidden max-w-[45%] shrink-0 truncate opacity-85 sm:inline">{info.location}</span>}
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="text-xs opacity-85">y {plural(hidden, 'clase más', 'clases más')}</p>}
    </div>
  );
}

/**
 * Resumen de la jornada: una sola tarjeta compacta y plegable. Arriba, en una línea, cómo va el
 * día (libre, hora libre, en curso o completado, con su avance); debajo, destacada, la clase en
 * curso o la próxima con su acción. Antes eran tres bloques apilados que repetían lo mismo.
 */
export const CampusPulseBento: React.FC<CampusPulseBentoProps> = ({ pulse, onTakeNote, onOpenSubject, onJoin, strip = false, expanded = false, onExpandedChange }) => {
  const inHeader = useInHeaderTools();
  const formatter = useTimeFormatter();
  const [ownCollapsed, setIsCollapsed] = useState(readCollapsed);
  const isCollapsed = onExpandedChange ? false : ownCollapsed;
  const contentId = useId();
  const echo = useWallpaperEcho();
  const { currentClass, nextClass, following, daySummary, isDayFinished, todayDayOfWeek, holiday } = pulse;

  // Sin ninguna clase en la semana no hay nada que resumir: el horario muestra su estado vacío.
  if (!currentClass && !nextClass && daySummary.totalToday === 0) return null;

  const toggleCollapsed = () => {
    if (onExpandedChange) {
      onExpandedChange(false);
      return;
    }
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
        text: `En clase · ${completedToday + 1} de ${plural(totalToday, 'clase', 'clases')} de hoy`,
      }
    : holiday
      ? { icon: <Sun className="h-4 w-4" aria-hidden="true" />, text: 'Hoy es día libre' }
      : totalToday === 0
      ? {
          icon: <Coffee className="h-4 w-4" aria-hidden="true" />,
          text:
            nextClass?.daysAhead === 1
              ? `${DAY_NAMES[todayDayOfWeek]} libre · mañana, ${plural(following.length + 1, 'clase', 'clases')}`
              : `${DAY_NAMES[todayDayOfWeek]} libre`,
        }
      : isDayFinished
        ? {
            icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
            text: `Terminaste tus clases de hoy · ${completedToday} de ${totalToday}`,
          }
        : {
            icon: <Coffee className="h-4 w-4" aria-hidden="true" />,
            text: `Hora libre · ${completedToday} de ${plural(totalToday, 'clase', 'clases')} hoy${virtualNote}`,
          };

  // La clase destacada, y su reunión si toca entrar ya (en curso o a punto de empezar)
  const featured = currentClass ?? nextClass;
  const joinNow = currentClass !== null || (nextClass !== null && nextClass.minutesUntilStart <= JOIN_AHEAD_MINUTES);
  const meeting = featured && joinNow ? classMeeting(featured.slot) : null;

  // Bloque destacado: el de siempre, o el eco del papel tapiz con el acabado Suave (ADR 021)
  const surface = echoSurface(echo, 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]');

  const collapsedSummary = currentClass
    ? `${currentClass.subject?.name || 'Clase'} · quedan ${formatDuration(currentClass.minutesRemaining)}`
    : nextClass
      ? `Próxima: ${nextClass.subject?.name || 'Clase'} · ${nextClassWhen(nextClass, formatter.time)}`
      : null;

  if (strip && featured) {
    // En la cabecera de PC (ADR 066): sin papel propio, un velo sobre el color del apartado
    const name = featured.subject?.name || 'Clase universitaria';
    const place = featured.isVirtual ? `Virtual${featured.location ? ` · ${featured.location}` : ''}` : featured.location;
    return (
      <section
        aria-label="Resumen de la jornada"
        style={inHeader ? undefined : surface.style}
        className={inHeader ? `${HEADER_PIECE_CLASS} flex-1` : `relative isolate flex min-h-[68px] items-center gap-3 overflow-hidden rounded-[24px] py-2 pl-3.5 pr-2 shadow-[var(--md-elevation-soft)] ${surface.className}`}
      >
        {!inHeader && <WallpaperEchoLayer echo={echo} />}
        <SubjectBadge icon={featured.subject?.icon} color={featured.subject?.color} size={inHeader ? 'sm' : 'md'} />
        <div className="min-w-0 flex-1">
          <p className={`truncate text-xs font-bold ${inHeader ? 'leading-4 text-[var(--section-ink-muted)]' : 'opacity-85'}`}>
            {currentClass
              ? `En curso · quedan ${formatDuration(currentClass.minutesRemaining)}`
              : nextClass && `${holiday ? 'Hoy es día libre · próxima clase' : 'Próxima clase'} · ${nextClassWhen(nextClass)}`}
            {/* En la cabecera hay menos ancho: la hora va arriba para que quepa junto a cuándo es */}
            {inHeader && ` · ${formatter.range(featured.slot.startTime, featured.slot.endTime)}`}
          </p>
          <p className="flex min-w-0 items-baseline gap-2">
            {onOpenSubject ? (
              <button type="button" onClick={() => onOpenSubject(featured.slot.subjectId)} className={`max-w-full shrink-0 truncate ${inHeader ? 'text-15px' : 'text-base'} font-bold leading-tight ${STRETCHED_CARD_BUTTON_CLASS}`}>
                {name}
                <span className="sr-only"> · ver ficha de la materia</span>
              </button>
            ) : (
              <span className="max-w-full shrink-0 truncate text-base font-bold leading-tight">{name}</span>
            )}
            {/* El nombre manda: si no caben los dos, se recorta la hora y el aula */}
            <span className="min-w-0 truncate text-14px tabular-nums opacity-90">
              {[inHeader ? '' : formatter.range(featured.slot.startTime, featured.slot.endTime), place].filter(Boolean).join(' · ')}
            </span>
          </p>
        </div>
        {meeting ? (
          <Button variant={echo ? 'secondary' : 'primary'} size="sm" onClick={() => onJoin(meeting)} icon={<Video className="h-4 w-4" />} className={`${ABOVE_STRETCHED_CLASS} min-h-10 shrink-0`}>
            {meeting.label}
          </Button>
        ) : (
          currentClass &&
          onTakeNote && (
            <Button
              variant={echo ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => onTakeNote(currentClass.slot.subjectId)}
              icon={<FilePlus2 className="h-4 w-4" />}
              className={`${ABOVE_STRETCHED_CLASS} min-h-10 shrink-0`}
            >
              Tomar apunte
            </Button>
          )
        )}
        {onExpandedChange && (
          <button
            type="button"
            onClick={() => onExpandedChange(!expanded)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Ocultar el resumen completo' : 'Mostrar el resumen completo'}
            title={expanded ? 'Ocultar el resumen completo' : 'Mostrar el resumen completo'}
            className={`${ABOVE_STRETCHED_CLASS} hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-[background-color,transform] duration-150 ease-out hover:bg-current/10 active:scale-95`}
          >
            <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        )}
      </section>
    );
  }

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
                      : 'bg-[var(--color-md-on-surface)]/20'
                }`}
              />
            );
          })}
        </div>
      )}

      {!isCollapsed && featured && (
        <div
          id={contentId}
          style={surface.style}
          // En PC la tarjeta mide lo mismo que «Próximos en tu agenda»: el bloque llena el alto, sin dejar un hueco
          className={`relative isolate mt-1 flex min-w-0 flex-1 flex-col justify-between gap-3 overflow-hidden ${
            echo ? 'rounded-3xl p-4 sm:p-4.5' : 'rounded-xl p-3 sm:rounded-2xl sm:p-3.5'
          } ${surface.className}`}
        >
          <WallpaperEchoLayer echo={echo} />
          {featured && (
            <>
              <div className="min-w-0 space-y-2">
                <p className="text-11px font-bold uppercase tracking-wider opacity-80">{currentClass ? 'En curso ahora' : 'Próxima clase'}</p>
                <SubjectTitle info={featured} onOpen={onOpenSubject} />
                <ClassDetails info={featured} />
              </div>
              <div className="space-y-2.5">
                {currentClass && (
                  <div
                    role="progressbar"
                    aria-label="Avance de la clase"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={currentClass.progressPercent}
                    aria-valuetext={`Quedan ${formatDuration(currentClass.minutesRemaining)}`}
                    className={`h-1.5 w-full overflow-hidden rounded-full ${echo ? 'bg-current/25' : 'bg-[var(--color-md-card-bg)]'}`}
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-700 ease-out ${echo ? 'bg-current' : 'bg-[var(--color-md-primary)]'}`}
                      style={{ width: `${currentClass.progressPercent}%` }}
                    />
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 py-0.5 text-13px font-semibold">
                    <Timer className="h-[15px] w-[15px]" aria-hidden="true" />
                    {currentClass ? `Quedan ${formatDuration(currentClass.minutesRemaining)}` : nextClass && nextClassWhen(nextClass)}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    {/* Tonal: la única acción llena del Horario es «Nueva clase» (auditoría de diseño, hallazgo 04) */}
                    {currentClass && onTakeNote && (
                      <Button
                        // Si hay que entrar a la reunión, eso va primero y el apunte queda delineado
                        variant={echo && !meeting ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => onTakeNote(currentClass.slot.subjectId)}
                        icon={<FilePlus2 className="h-4 w-4" />}
                        aria-label={`Tomar apunte de ${currentClass.subject?.name || 'la clase en curso'}`}
                        className={`${ABOVE_STRETCHED_CLASS} min-h-10 ${meeting ? 'border-current/40 text-current' : ''}`}
                      >
                        Tomar apunte
                      </Button>
                    )}
                    {meeting && (
                      <Button
                        variant={echo ? 'secondary' : 'primary'}
                        size="sm"
                        onClick={() => onJoin(meeting)}
                        icon={<Video className="h-4 w-4" />}
                        className={`${ABOVE_STRETCHED_CLASS} min-h-10`}
                      >
                        {meeting.label}
                      </Button>
                    )}
                  </span>
                </div>
                <FollowingClasses classes={following} />
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};
