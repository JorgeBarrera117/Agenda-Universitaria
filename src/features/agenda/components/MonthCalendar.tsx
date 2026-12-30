import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CalendarCheck } from 'lucide-react';
import type { AgendaEvent } from '../types';
import { MONTHS_SHORT } from '../../../shared/utils/calendarDates';
import { MONTHS_LONG, addDaysToKey, eventCoversDay, fromDateKey, longDayLabel, monthGrid, scheduleWeekday, toDateKey } from '../utils/agendaDates';

interface MonthCalendarProps {
  year: number;
  month: number;
  todayKey: string;
  selectedKey: string | null;
  events: readonly AgendaEvent[];
  isOpen: boolean;
  /** Con el día a la vista, para que al desplegar se vea su mes. */
  onToggleOpen: (visibleDay: string) => void;
  onChangeMonth: (delta: number) => void;
  onGoToday: () => void;
  onSelectDay: (key: string) => void;
}

const WEEKDAY_HEADERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
/** Nombre corto en cada píldora de la semana plegada (ADR 021, la misma tira que el Horario). */
const WEEKDAY_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const KEYBOARD_HINT_ID = 'agenda-calendar-keys';

type DotTone = 'pending' | 'overdue' | 'done';

/** Punto bajo el número: primario si hay algo pendiente, rojo si está vencido, tenue si ya pasó. */
const DOT_CLASS: Record<DotTone, string> = {
  pending: 'bg-[var(--color-md-primary)]',
  overdue: 'bg-[var(--color-md-error)]',
  done: 'bg-[var(--color-md-outline)] opacity-45',
};

/** Los mismos puntos sobre la píldora del día elegido (fondo del color principal). */
const DOT_ON_SELECTED_CLASS: Record<DotTone, string> = {
  pending: 'bg-[var(--color-md-on-primary)]',
  overdue: 'bg-[#FFB4AB] dark:bg-[#BA1A1A]',
  done: 'bg-[var(--color-md-on-primary)] opacity-45',
};

/** Día libre: el número con fondo rojo suave (forma distinta del punto rojo de «vencida»). */
const HOLIDAY_NUMBER_CLASS =
  'bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)] font-bold dark:bg-[color-mix(in_srgb,var(--color-md-error)_18%,transparent)] dark:text-[var(--color-md-error)]';

/** Botón de icono circular tonal (40×40) para cambiar de mes. */
const NAV_BUTTON_CLASS =
  'hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-on-surface)]/[0.06] text-[var(--color-md-on-surface)] transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/[0.12] active:scale-95';

interface DayCell {
  key: string;
  day: number;
  inMonth: boolean;
}

/** Los 7 días (lunes a domingo) de la semana que contiene `key`. */
function weekOf(key: string): DayCell[] {
  const monday = addDaysToKey(key, 1 - scheduleWeekday(key));
  const anchorMonth = fromDateKey(key).getMonth();
  return Array.from({ length: 7 }, (_, index) => {
    const dayKey = addDaysToKey(monday, index);
    const date = fromDateKey(dayKey);
    return { key: dayKey, day: date.getDate(), inMonth: date.getMonth() === anchorMonth };
  });
}

/** El mismo día un mes antes o después (31 de marzo → 28/29 de febrero). */
function shiftMonthKey(key: string, delta: number): string {
  const date = fromDateKey(key);
  const target = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return toDateKey(target);
}

/**
 * Calendario del mes (empieza en lunes). Bajo cada número, hasta 3 puntos según el estado de lo
 * que hay ese día (pendiente, vencido o hecho), explicados en una leyenda; los días libres llevan el
 * número sobre fondo rojo suave. Hoy lleva un anillo y el día elegido, relleno sólido.
 * Plegado muestra solo la semana del día elegido (o de hoy), con los mismos puntos.
 * Teclado: una sola parada de tabulación; las flechas mueven de día (arriba/abajo, de semana),
 * Inicio/Fin van al lunes/domingo y RePág/AvPág cambian de mes.
 */
export const MonthCalendar: React.FC<MonthCalendarProps> = ({
  year,
  month,
  todayKey,
  selectedKey,
  events,
  isOpen,
  onToggleOpen,
  onChangeMonth,
  onGoToday,
  onSelectDay,
}) => {
  // Plegado: las flechas pasan de semana sin elegir un día. Al elegir uno (o al volver a hoy) manda ese día
  const [weekKey, setWeekKey] = useState<string | null>(null);
  const [seenSelected, setSeenSelected] = useState(selectedKey);
  if (seenSelected !== selectedKey) {
    setSeenSelected(selectedKey);
    setWeekKey(null);
  }
  const anchorKey = weekKey ?? selectedKey ?? todayKey;
  const baseCells = useMemo<DayCell[]>(() => (isOpen ? monthGrid(year, month) : weekOf(anchorKey)), [isOpen, year, month, anchorKey]);

  const cells = useMemo(
    () =>
      baseCells.map((cell) => {
        const dayEvents = events.filter((event) => eventCoversDay(event, cell.key));
        const isHoliday = dayEvents.some((event) => event.type === 'holiday');
        const items = dayEvents.filter((event) => event.type !== 'holiday');
        const toneOf = (event: AgendaEvent): DotTone => {
          if (event.type === 'task' && !event.done && event.date < todayKey) return 'overdue';
          if (event.done || (event.type !== 'task' && (event.endDate ?? event.date) < todayKey)) return 'done';
          return 'pending';
        };
        // Primero lo vencido, luego lo pendiente: con más de 3 cosas, se ve lo importante
        const order: Record<DotTone, number> = { overdue: 0, pending: 1, done: 2 };
        const dots = items
          .map((event) => ({ id: event.id, tone: toneOf(event) }))
          .sort((a, b) => order[a.tone] - order[b.tone])
          .slice(0, 3);
        const hasOverdue = dots.some((dot) => dot.tone === 'overdue');
        return { ...cell, isHoliday, dots, hasOverdue, pending: items.length };
      }),
    [baseCells, events, todayKey]
  );

  // Tabulación itinerante (roving tabindex): un solo día es alcanzable con Tab; el resto, con flechas
  const gridRef = useRef<HTMLDivElement>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const pendingFocusRef = useRef<string | null>(null);
  const keys = cells.map((cell) => cell.key);
  const rovingKey =
    (activeKey && keys.includes(activeKey) && activeKey) ||
    (selectedKey && keys.includes(selectedKey) && selectedKey) ||
    (keys.includes(todayKey) && todayKey) ||
    (cells.find((cell) => cell.inMonth) ?? cells[0])?.key;

  const focusDay = (key: string) => gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${key}"]`)?.focus();

  // Tras cambiar de mes con el teclado, el foco sigue en el día al que se movió
  useEffect(() => {
    const key = pendingFocusRef.current;
    if (!key) return;
    pendingFocusRef.current = null;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${key}"]`)?.focus();
  }, [year, month, weekKey]);

  const moveTo = (target: string) => {
    setActiveKey(target);
    if (keys.includes(target)) {
      focusDay(target);
      return;
    }
    pendingFocusRef.current = target;
    if (!isOpen) {
      setWeekKey(target);
      return;
    }
    onChangeMonth(target < keys[0] ? -1 : 1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, key: string) => {
    const weekday = scheduleWeekday(key);
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDaysToKey(key, -1),
      ArrowRight: () => addDaysToKey(key, 1),
      ArrowUp: () => addDaysToKey(key, -7),
      ArrowDown: () => addDaysToKey(key, 7),
      Home: () => addDaysToKey(key, 1 - weekday),
      End: () => addDaysToKey(key, 7 - weekday),
      PageUp: () => shiftMonthKey(key, -1),
      PageDown: () => shiftMonthKey(key, 1),
    };
    const move = moves[event.key];
    if (!move) return;
    // En la semana plegada, arriba/abajo y cambiar de mes no aplican
    if (!isOpen && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(event.key)) return;
    event.preventDefault();
    const target = move();
    if (isOpen && (event.key === 'PageUp' || event.key === 'PageDown')) {
      setActiveKey(target);
      pendingFocusRef.current = target;
      onChangeMonth(event.key === 'PageUp' ? -1 : 1);
      return;
    }
    moveTo(target);
  };

  const anchorDate = fromDateKey(anchorKey);
  const [titleYear, titleMonth] = isOpen ? [year, month] : [anchorDate.getFullYear(), anchorDate.getMonth()];
  const title = `${MONTHS_LONG[titleMonth]} ${titleYear}`;
  // «Hoy» solo cuando hoy no se ve: el resto del tiempo no hacía nada y cortaba el nombre del mes
  const showToday = isOpen ? !todayKey.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`) : !keys.includes(todayKey);
  const period = isOpen ? 'Mes' : 'Semana';
  const goBy = (delta: number) => (isOpen ? onChangeMonth(delta) : setWeekKey(addDaysToKey(anchorKey, delta * 7)));
  // La leyenda explica solo las marcas que se ven (Occam)
  const has = (tone: DotTone) => cells.some((cell) => cell.dots.some((dot) => dot.tone === tone));
  const legend = { pending: has('pending'), overdue: has('overdue'), done: has('done'), holiday: cells.some((cell) => cell.isHoliday) };

  return (
    <section className="md-card rounded-[24px] border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-2.5 sm:p-3">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onToggleOpen(anchorKey)}
          aria-expanded={isOpen}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-2xl px-1.5 text-left transition-colors hover:bg-[var(--color-md-on-surface)]/5"
        >
          <CalendarDays className="hidden h-5 w-5 shrink-0 text-[var(--color-md-primary)] min-[400px]:block" aria-hidden="true" />
          <span className="truncate text-base font-bold text-[var(--color-md-on-surface)]">
            {showToday ? (
              // En el teléfono, con «Hoy» al lado no cabe el nombre entero
              <>
                <span className="sm:hidden">
                  <span aria-hidden="true" className="capitalize">{MONTHS_SHORT[titleMonth]} {titleYear}</span>
                  <span className="sr-only">{title}</span>
                </span>
                <span className="hidden sm:inline">{title}</span>
              </>
            ) : (
              title
            )}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
          <span className="sr-only">{isOpen ? 'Ver solo esta semana' : 'Ver el mes completo'}</span>
        </button>
        {/* «Hoy» como píldora tonal; las flechas pasan de mes o, plegado, de semana */}
        {showToday && (
            <button
              type="button"
              onClick={() => {
                setWeekKey(null);
                onGoToday();
              }}
              className="inline-flex items-center justify-center gap-1.5 hit-44 h-9 shrink-0 rounded-full bg-[var(--color-md-secondary-container)] px-3.5 text-xs font-bold text-[var(--color-md-on-secondary-container)] transition-[filter,transform] duration-150 hover:brightness-[0.97] active:scale-95"
            ><CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              Hoy
            </button>
        )}
        <button type="button" onClick={() => goBy(-1)} aria-label={`${period} anterior`} className={NAV_BUTTON_CLASS}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => goBy(1)} aria-label={`${period} siguiente`} className={NAV_BUTTON_CLASS}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Plegado, cada píldora ya lleva el nombre del día */}
      {isOpen && (
        <div className="mt-1 grid grid-cols-7" aria-hidden="true">
          {WEEKDAY_HEADERS.map((label, index) => (
            <span key={WEEKDAY_NAMES[index]} className="py-1 text-center text-xs font-bold text-[var(--color-md-on-surface-variant)]">
              {label}
            </span>
          ))}
        </div>
      )}
      <p id={KEYBOARD_HINT_ID} className="sr-only">
        {isOpen
          ? 'Usa las flechas para cambiar de día y RePág o AvPág para cambiar de mes.'
          : 'Usa las flechas izquierda y derecha para cambiar de día.'}
      </p>
      <div
        ref={gridRef}
        className={`grid grid-cols-7 ${isOpen ? '' : 'mt-1.5 gap-1'}`}
        role="group"
        aria-label={isOpen ? title : `Semana del ${longDayLabel(cells[0].key).toLowerCase()}`}
      >
        {cells.map((cell, index) => {
          const isToday = cell.key === todayKey;
          const isSelected = cell.key === selectedKey;
          const numberClass = isSelected
            ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] font-bold'
            : isToday
              ? // Hoy lleva su aro; si además es día libre, también su fondo
                `font-bold ring-[1.5px] ring-inset ring-[var(--color-md-primary)] ${cell.isHoliday ? HOLIDAY_NUMBER_CLASS : 'text-[var(--color-md-primary)]'}`
              : cell.isHoliday
                ? HOLIDAY_NUMBER_CLASS
                : cell.inMonth
                  ? 'text-[var(--color-md-on-surface)]'
                  : 'text-[var(--color-md-on-surface-variant)] opacity-45';
          const label = `${longDayLabel(cell.key)}${cell.isHoliday ? ', día libre' : ''}${
            cell.pending ? `, ${cell.pending} en la agenda` : ''
          }${cell.hasOverdue ? ', con algo vencido' : ''}`;
          // Semana plegada: cada día es una píldora (nombre, número y puntos), como la tira del Horario
          const weekPillClass = isSelected
            ? 'border-transparent bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-xs'
            : cell.isHoliday
              ? `${isToday ? 'border-[var(--color-md-primary)]' : 'border-transparent'} ${HOLIDAY_NUMBER_CLASS}`
              : `bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] ${
                  isToday ? 'border-[var(--color-md-primary)]' : 'border-transparent'
                }`;
          const dots = (
            <span className="flex h-2 items-center gap-[3px]" aria-hidden="true">
              {cell.dots.map((dot) => (
                <span key={dot.id} className={`h-2 w-2 rounded-full ${(isSelected && !isOpen ? DOT_ON_SELECTED_CLASS : DOT_CLASS)[dot.tone]}`} />
              ))}
            </span>
          );
          if (!isOpen) {
            return (
              <button
                key={cell.key}
                type="button"
                data-day={cell.key}
                tabIndex={cell.key === rovingKey ? 0 : -1}
                onClick={() => onSelectDay(cell.key)}
                onFocus={() => setActiveKey(cell.key)}
                onKeyDown={(event) => handleKeyDown(event, cell.key)}
                aria-label={label}
                aria-describedby={KEYBOARD_HINT_ID}
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                className={`flex min-w-0 flex-col items-center gap-1 rounded-2xl border-[1.5px] pb-1.5 pt-2 transition-[background-color,transform] duration-150 active:scale-95 ${weekPillClass}`}
              >
                <span className="text-11px font-semibold leading-none opacity-80">{WEEKDAY_SHORT[index]}</span>
                <span className="text-lg font-black leading-none tabular-nums">{cell.day}</span>
                {dots}
              </button>
            );
          }
          return (
            <button
              key={cell.key}
              type="button"
              data-day={cell.key}
              tabIndex={cell.key === rovingKey ? 0 : -1}
              onClick={() => onSelectDay(cell.key)}
              onFocus={() => setActiveKey(cell.key)}
              onKeyDown={(event) => handleKeyDown(event, cell.key)}
              aria-label={label}
              aria-describedby={KEYBOARD_HINT_ID}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              className="flex h-12 flex-col items-center gap-0.5 rounded-xl pt-0.5 transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/5 active:scale-95"
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-13px ${numberClass}`}>{cell.day}</span>
              {dots}
            </button>
          );
        })}
      </div>

      {/* Leyenda: qué significa cada marca (solo si hay alguna a la vista) */}
      {Object.values(legend).some(Boolean) && (
        <ul className="mt-1.5 flex flex-wrap justify-center gap-x-3 gap-y-1 border-t border-[var(--color-md-outline-variant)]/60 pt-2 text-11px text-[var(--color-md-on-surface-variant)]" aria-hidden="true">
          {legend.pending && (
            <li className="inline-flex items-center gap-1">
              <span className={`h-2 w-2 rounded-full ${DOT_CLASS.pending}`} />
              Pendiente
            </li>
          )}
          {legend.overdue && (
            <li className="inline-flex items-center gap-1">
              <span className={`h-2 w-2 rounded-full ${DOT_CLASS.overdue}`} />
              Vencida
            </li>
          )}
          {legend.done && (
            <li className="inline-flex items-center gap-1">
              <span className={`h-2 w-2 rounded-full ${DOT_CLASS.done}`} />
              Hecha o pasada
            </li>
          )}
          {legend.holiday && (
            <li className="inline-flex items-center gap-1">
              <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${HOLIDAY_NUMBER_CLASS}`}>1</span>
              Día libre
            </li>
          )}
        </ul>
      )}
    </section>
  );
};
