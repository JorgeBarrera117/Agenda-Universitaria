import React from 'react';
import { Plus, Sun } from 'lucide-react';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { ABOVE_STRETCHED_CLASS, STRETCHED_CARD_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { DAY_NAMES, SHORT_DAY_NAMES, type DayOfWeek } from '../types';
import { formatDuration } from '../utils/duration';
import { minutesOf } from '../utils/slotPlanning';
import { hoursRange } from '../utils/hoursGrid';
import { classMenuItems, type ClassCardActions, type ClassCardInfo } from './classCard';
import { SubjectText } from '../../subjects/components/SubjectText';

/** Alto de una hora: con esto, de 8 a 15 h cabe en una portátil de 768 px sin bajar. */
const HOUR_PX = 50;
/** Desde cuántos minutos libres se escribe cuánto dura el hueco. */
const LABELED_GAP_MINUTES = 60;

interface WeekHoursViewProps {
  days: readonly DayOfWeek[];
  today: DayOfWeek;
  /** Hora actual «HH:MM»: la línea de ahora. */
  nowTime: string;
  dayOfMonth: (day: DayOfWeek) => number;
  /** Motivo del día libre de esa fecha, si lo es. */
  holidayOf: (day: DayOfWeek) => string | undefined;
  classesOf: (day: DayOfWeek) => ClassCardInfo[];
  actions: ClassCardActions;
  /** Tocar un rato libre: nueva clase ese día a esa hora. */
  onCreateAt: (day: DayOfWeek, startTime?: string) => void;
}

/**
 * La semana por horas (ADR 056): cada clase ocupa su lugar y su duración, así los ratos libres y los
 * choques de horario se ven de un vistazo. Solo en tableta y PC: en el teléfono no caben los días.
 */
export const WeekHoursView: React.FC<WeekHoursViewProps> = ({ days, today, nowTime, dayOfMonth, holidayOf, classesOf, actions, onCreateAt }) => {
  const formatter = useTimeFormatter();
  const week = days.map((day) => ({ day, classes: classesOf(day) }));
  const { from, to } = hoursRange(week.flatMap(({ classes }) => classes.map(({ slot }) => slot)));
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const topOf = (minutes: number) => ((minutes - from * 60) / 60) * HOUR_PX;
  const now = minutesOf(nowTime);
  const showNow = now >= from * 60 && now <= to * 60;
  const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
  const columns = { gridTemplateColumns: `60px repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <section
      aria-label="Semana por horas"
      className="md-card overflow-hidden rounded-[24px] border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-2 text-[var(--color-md-on-surface)] shadow-2xs soft:border-transparent soft:shadow-[var(--md-elevation-soft)]"
    >
      <div className="grid gap-x-1.5 pb-2" style={columns}>
        <span />
        {week.map(({ day }) => (
          <header key={day} className="flex min-w-0 items-center justify-between gap-1">
            <h3 className="flex min-w-0 items-center gap-2">
              <span
                className={`flex h-9 min-w-9 items-center justify-center rounded-xl px-1.5 text-base font-black tabular-nums ${
                  day === today ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]' : 'bg-[var(--color-md-surface-container)]'
                }`}
              >
                {dayOfMonth(day)}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-bold">
                  <span className="hidden xl:inline">{day === today ? `Hoy, ${DAY_NAMES[day].toLowerCase()}` : DAY_NAMES[day]}</span>
                  <span className="xl:hidden">{SHORT_DAY_NAMES[day]}</span>
                </span>
                {holidayOf(day) && (
                  <span title={holidayOf(day)} className="flex items-center gap-1 text-xs font-semibold text-[var(--color-md-error)]">
                    <Sun className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">Día libre</span>
                  </span>
                )}
              </span>
            </h3>
            <button
              type="button"
              onClick={() => onCreateAt(day)}
              aria-label={`Agregar clase el ${DAY_NAMES[day].toLowerCase()}`}
              title={`Agregar clase el ${DAY_NAMES[day].toLowerCase()}`}
              className="hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-md-primary)] transition-colors duration-150 hover:bg-[var(--color-md-primary)]/10"
            >
              <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </header>
        ))}
      </div>

      <div className="grid gap-x-1.5" style={columns}>
        <div aria-hidden="true" className="relative" style={{ height: hours.length * HOUR_PX }}>
          {hours.map((hour, index) => (
            <span
              key={hour}
              // La primera queda debajo de su línea: encima se cortaría con el borde
              className={`absolute right-1.5 text-xs tabular-nums text-[var(--color-md-on-surface-variant)] ${index === 0 ? '' : '-translate-y-1/2'}`}
              style={{ top: index * HOUR_PX }}
            >
              {formatter.time(hourLabel(hour))}
            </span>
          ))}
        </div>

        {week.map(({ day, classes }) => (
          <div
            key={day}
            role="list"
            aria-label={`${DAY_NAMES[day]}: ${holidayOf(day) ? `día libre, ${holidayOf(day)}` : classes.length === 0 ? 'libre' : `${classes.length} ${classes.length === 1 ? 'clase' : 'clases'}`}`}
            className={`relative overflow-hidden rounded-2xl ${day === today ? 'bg-[var(--color-md-primary)]/[0.07]' : 'bg-[var(--color-md-on-surface)]/[0.035]'}`}
            style={{ height: hours.length * HOUR_PX }}
          >
            {/* Cada hora libre se puede tocar con el ratón; con el teclado está el «+» del día */}
            {hours.map((hour, index) => (
              <button
                key={hour}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => onCreateAt(day, hourLabel(hour))}
                className={`group/hour absolute inset-x-0 flex items-start justify-center pt-1 hover:bg-[var(--color-md-primary)]/[0.08] ${
                  index === 0 ? '' : 'border-t border-[var(--color-md-outline-variant)]/50'
                }`}
                style={{ top: index * HOUR_PX, height: HOUR_PX }}
              >
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-md-primary)] opacity-0 group-hover/hour:opacity-100">
                  <Plus className="h-3.5 w-3.5" />
                  {formatter.time(hourLabel(hour))}
                </span>
              </button>
            ))}

            {classes.map((info) => {
              const start = minutesOf(info.slot.startTime);
              const gapStart = info.previousEnd ? minutesOf(info.previousEnd) : null;
              return (
                <React.Fragment key={info.slot.id}>
                  {gapStart !== null && info.freeBefore >= LABELED_GAP_MINUTES && (
                    <p
                      className="pointer-events-none absolute inset-x-0 flex items-center justify-center text-xs font-medium text-[var(--color-md-on-surface-variant)]"
                      style={{ top: topOf(gapStart), height: topOf(start) - topOf(gapStart) }}
                    >
                      <span className="rounded-full bg-[var(--md-card-surface)] px-2 py-0.5">{formatDuration(info.freeBefore)} libre</span>
                    </p>
                  )}
                  <HourBlock info={info} actions={actions} top={topOf(start)} height={topOf(minutesOf(info.slot.endTime)) - topOf(start)} />
                </React.Fragment>
              );
            })}

            {day === today && showNow && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-[var(--color-md-error)]" style={{ top: topOf(now) }}>
                <span className="absolute -top-[3px] left-0 h-2 w-2 rounded-full bg-[var(--color-md-error)]" />
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};

/** Una clase en su lugar: el nombre siempre; la hora y el aula, si caben en su duración. */
const HourBlock: React.FC<{ info: ClassCardInfo; actions: ClassCardActions; top: number; height: number }> = ({ info, actions, top, height }) => {
  const formatter = useTimeFormatter();
  const { slot, subject, isVirtual, state } = info;
  const name = subject?.name || 'Materia';
  const color = subject?.color ?? 'var(--color-md-primary)';
  const range = formatter.range(slot.startTime, slot.endTime);
  const place = isVirtual ? 'Virtual' : slot.classroom;

  return (
    <article
      role="listitem"
      data-context-host
      title={[name, range, place].filter(Boolean).join(' · ')}
      style={{
        top: top + 1,
        height: Math.max(24, height - 2),
        backgroundColor: `color-mix(in srgb, ${color} 24%, var(--color-md-card-bg))`,
      }}
      className={`group absolute inset-x-1 z-10 flex gap-2 overflow-hidden rounded-xl pl-1.5 pr-0.5 transition-[filter] duration-150 hover:brightness-[0.97] ${height >= 44 ? 'py-1.5' : 'py-0.5'} ${
        // En un día libre se ve el horario de siempre, apagado: no hay que ir
        state === 'off' ? 'opacity-50 saturate-50' : state === 'now' ? 'ring-[1.5px] ring-inset ring-[var(--color-md-primary)]' : ''
      }`}
    >
      <span aria-hidden="true" className="w-1 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <div className="min-w-0 flex-1 overflow-hidden">
        <h4 className={`text-14px font-bold leading-tight [overflow-wrap:anywhere] ${height >= 88 ? 'line-clamp-2' : 'line-clamp-1'}`}>
          {actions.onOpenSubject ? (
            <button type="button" onClick={() => actions.onOpenSubject?.(slot.subjectId)} className={STRETCHED_CARD_BUTTON_CLASS}>
              <SubjectText text={name} subjects={[subject]} />
              <span className="sr-only"> · {range} · ver ficha de la materia</span>
            </button>
          ) : (
            <SubjectText text={name} subjects={[subject]} />
          )}
        </h4>
        {height >= 44 && <p className="truncate text-13px tabular-nums">{range}</p>}
        {height >= 70 && place && <p className="truncate text-13px text-[var(--color-md-on-surface-variant)]">{place}</p>}
      </div>
      {/* Aparece al pasar el ratón o con el teclado; el clic derecho abre el mismo menú */}
      <M3KebabMenu
        title={name}
        subtitle={range}
        accent={subject?.color}
        className={`${ABOVE_STRETCHED_CLASS} self-start opacity-0 transition-opacity duration-150 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100`}
        ariaLabel={`Opciones de ${name}, ${range}`}
        items={classMenuItems(info, actions, true)}
      />
    </article>
  );
};
