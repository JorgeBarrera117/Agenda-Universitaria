import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import {
  AlertCircle,
  ArrowLeft,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardPlus,
  FilterX,
  History,
  List,
  Plus,
  Sun,
} from 'lucide-react';
import { AgendaTypeIcon } from './AgendaTypeIcon';
import { useCampusOpens } from '../../campus/hooks/useCampusOpens';
import { useAgenda } from '../hooks/useAgenda';
import { useTodayKey } from '../hooks/useTodayKey';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { getStringPref, setBoolPref } from '../../../shared/utils/uiPreferences';
import { AGENDA_TYPE_LABEL, type AgendaEvent, type AgendaEventType, type AgendaRepeat, type CreateAgendaEventDTO } from '../types';
import { completionWords, isCompletable } from '../utils/agendaCompletion';
import { addDaysToKey, eventCoversDay, fromDateKey, holidayOn, longDayLabel, scheduleWeekday } from '../utils/agendaDates';
import { HOLIDAY_BANNER_CLASS } from '../utils/agendaStatus';
import { MonthCalendar } from './MonthCalendar';
import { AgendaEventCard, DatePill } from './AgendaEventCard';
import { AgendaWeekCard } from './AgendaWeekCard';
import { AgendaEventForm } from './AgendaEventForm';
import { AgendaEventDetail } from './AgendaEventDetail';
import { shareHub } from '../../share/state/shareHubStore';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { ErrorBoundary } from '../../../shared/components/ErrorBoundary';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { SectionHeader } from '../../../shared/components/SectionHeader';
import { CHIP_ROW_CLASS, SECTION_SPLIT_CLASS } from '../../../shared/styles/surfaces';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { formatTimeRange } from '../../../shared/utils/timeFormat';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';
import type { ScheduleSlot } from '../../schedule/types';
import { WEEKDAYS_SHORT } from '../../../shared/utils/calendarDates';
import { EmptyState } from '../../../shared/components/EmptyState';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { DetailPanelContext, DETAIL_PANEL_QUERY } from '../../../shared/components/detail/detailPanel';
import { NotchPiece } from '../../../shared/components/SectionTabPieces';
import { useSectionTabs } from '../../../shared/components/sectionTabs';
import { ListToolbar } from '../../../shared/components/ListToolbar';
import { SearchField } from '../../../shared/components/SearchField';
import { useWideHeader } from '../../../shared/components/headerTools';
import { agendaEventMatches } from '../utils/agendaSearch';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';

/** Pedido desde otra pestaña (p. ej. "Próximos" en Horario): abrir la agenda en un día. */
export interface AgendaFocusRequest {
  /** Día a mostrar en el calendario. */
  day?: string;
  /** Evento cuya ficha abrir (al tocar su aviso o en «Próximos» del Horario). */
  eventId?: string;
  /** Abrir el formulario de uno nuevo para hoy, con el título ya escrito si se conoce (buscador general). */
  create?: { title?: string };
  /** Al cerrar esa ficha, volver al Horario (se abrió desde allí). */
  backToSchedule?: boolean;
  nonce: number;
}

interface AgendaViewProps {
  focusRequest?: AgendaFocusRequest | null;
  /** Tocar una clase del día abre la ficha de su materia (al volver, regresa a la Agenda). */
  onOpenSubjectDetail?: (subjectId: string) => void;
  onEditorActiveChange?: (isActive: boolean) => void;
  /** Vuelve a la pestaña Horario (la ficha se abrió desde «Próximos en tu agenda»). */
  onBackToSchedule?: () => void;
}

type Filter = 'all' | AgendaEventType;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: 'task', label: 'Tareas' },
  { value: 'exam', label: 'Exámenes' },
  { value: 'reminder', label: 'Recordatorios' },
  { value: 'lesson', label: 'Lecciones' },
  { value: 'forum', label: 'Foros' },
  { value: 'birthday', label: 'Cumpleaños' },
  { value: 'holiday', label: 'Días libres' },
];

/** Con qué empezar una agenda vacía: lo que más se anota (Pareto); lo demás, en el formulario. */
const STARTER_TYPES: readonly AgendaEventType[] = ['task', 'exam', 'reminder'];

const TONAL_BUTTON_CLASS =
  'hit-44 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-secondary-container)] px-3.5 text-xs font-bold text-[var(--color-md-on-secondary-container)] transition-[filter,transform] duration-150 hover:brightness-[0.97] active:scale-95';

/** «Sin clases», «1 clase» o «3 clases»: un cero no dice nada (como «Libre» en el Horario). */
const classCountLabel = (count: number): string => (count === 0 ? 'Sin clases' : `${count} ${count === 1 ? 'clase' : 'clases'}`);
const agendaCountLabel = (count: number): string => (count === 0 ? 'nada en la agenda' : `${count} en la agenda`);

const CALENDAR_OPEN_KEY = 'agenda_calendar_open_v1';

/**
 * Si el estudiante ya eligió, se respeta. Si no: abierto en PC (columna propia) y plegado a una
 * semana en el teléfono, donde el mes completo empujaba lo pendiente fuera de la primera pantalla.
 */
function readCalendarOpen(): boolean {
  const stored = getStringPref(CALENDAR_OPEN_KEY);
  if (stored !== null) return stored !== '0';
  return typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 1024px)').matches;
}

/** Un elemento de la línea de tiempo del día elegido: una clase del horario o un evento. */
type DayTimelineItem =
  | { kind: 'class'; key: string; time: string; slot: ScheduleSlot; subject: Subject | undefined }
  | { kind: 'event'; key: string; time: string; event: AgendaEvent };

interface Group {
  key: string;
  label: string;
  danger?: boolean;
  events: AgendaEvent[];
}

/**
 * Agenda: calendario del mes plegable, filtros por tipo y la lista agrupada por cuándo
 * (Vencidas, Hoy, Mañana, Próximos 7 días, Más adelante). Al tocar un día se ven sus clases (del
 * horario) y lo que tiene en la agenda.
 */
/** Una clase del horario dentro de la Agenda (ClassRow de la versión nativa): toca para abrir la materia. */
const AgendaClassRow: React.FC<{ subject?: Subject; time: string; classroom?: string; onOpen?: () => void }> = ({ subject, time, classroom, onOpen }) => (
  <button
    type="button"
    disabled={!onOpen}
    onClick={onOpen}
    className="flex w-full items-center gap-2.5 rounded-2xl bg-[var(--color-md-surface-container)] p-2.5 text-left transition-transform duration-150 active:scale-[0.98] disabled:active:scale-100"
  >
    <SubjectBadge icon={subject?.icon} color={subject?.color ?? '#00639B'} size="md" />
    <span className="min-w-0 flex-1">
      <span className="block text-11px font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">Clase</span>
      <span className="block truncate text-15px font-semibold text-[var(--color-md-on-surface)]">{subject?.name ?? 'Clase'}</span>
      <span className="block text-13px text-[var(--color-md-on-surface-variant)]">
        {time}
        {classroom ? ` · ${classroom}` : ''}
      </span>
    </span>
  </button>
);

export const AgendaView: React.FC<AgendaViewProps> = ({ focusRequest, onOpenSubjectDetail, onEditorActiveChange, onBackToSchedule }) => {
  const { events, isLoading, addEvent, addSeries, updateEvent, setDone, setChecklist, removeEvent, removeSeries, restoreEvents } = useAgenda();
  const { subjects } = useSubjects();
  const { slots } = useSchedule();
  const { settings } = useAppSettings();
  const todayKey = useTodayKey();

  const [visibleMonth, setVisibleMonth] = useState(() => {
    const today = fromDateKey(todayKey);
    return { year: today.getFullYear(), month: today.getMonth() };
  });
  const [isCalendarOpen, setIsCalendarOpen] = useState(readCalendarOpen);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  // Buscar en la agenda: solo en la cabecera de PC. Con un día abierto, se ve ese día entero
  const wideHeader = useWideHeader();
  const [search, setSearch] = useState('');
  const hasSectionTabs = useSectionTabs() !== null;
  // La búsqueda queda fija si, con ella, el calendario de al lado sigue cabiendo entero
  const isTall = useMediaQuery('(min-height: 760px)');
  const [showDone, setShowDone] = useState(false);
  const [formState, setFormState] = useState<{ event?: AgendaEvent; type?: AgendaEventType; title?: string; defaultDate: string } | null>(null);
  // Ficha abierta (id): se lee de la lista en vivo para que refleje "hecha" y los cambios al editar
  const [detailId, setDetailId] = useState<string | null>(null);
  const campusOpens = useCampusOpens();
  const [toDelete, setToDelete] = useState<AgendaEvent | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string; action?: ToastAction } | null>(null);
  const showToast = useCallback(
    (text: string, action?: ToastAction) => setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text, action })),
    []
  );

  // Pedido de otra pestaña: se atiende durante el render al cambiar el nonce (sin efectos)
  const [seenFocusNonce, setSeenFocusNonce] = useState<number | null>(null);
  const [detailBackToSchedule, setDetailBackToSchedule] = useState(false);
  if (focusRequest && focusRequest.nonce !== seenFocusNonce) {
    setSeenFocusNonce(focusRequest.nonce);
    setDetailBackToSchedule(Boolean(focusRequest.eventId && focusRequest.backToSchedule));
    if (focusRequest.day) {
      setSelectedDay(focusRequest.day);
      const date = fromDateKey(focusRequest.day);
      setVisibleMonth({ year: date.getFullYear(), month: date.getMonth() });
      setFilter('all');
    }
    // Desde un aviso: la ficha del evento (si ya no existe, se queda en la lista)
    if (focusRequest.eventId) {
      setFormState(null);
      setDetailId(focusRequest.eventId);
    }
    if (focusRequest.create) {
      setDetailId(null);
      setFormState({ defaultDate: todayKey, title: focusRequest.create.title });
    }
  }

  const detailEvent = detailId ? events.find((e) => e.id === detailId) : undefined;
  // PC: la ficha va en un panel a la derecha, en el lugar del calendario, y la lista sigue a la vista
  const hasPanel = useMediaQuery(DETAIL_PANEL_QUERY);
  // Formulario o ficha a pantalla completa: se ocultan la barra y los botones flotantes
  const isFullScreen = formState !== null || (detailEvent !== undefined && !hasPanel);
  useEffect(() => {
    onEditorActiveChange?.(isFullScreen);
    return () => onEditorActiveChange?.(false);
  }, [isFullScreen, onEditorActiveChange]);

  const toggleCalendar = (visibleDay: string) => {
    // Al desplegar, el mes que se ve es el de la semana que estaba a la vista
    if (!isCalendarOpen) {
      const anchor = fromDateKey(visibleDay);
      setVisibleMonth({ year: anchor.getFullYear(), month: anchor.getMonth() });
    }
    setIsCalendarOpen((open) => {
      setBoolPref(CALENDAR_OPEN_KEY, !open);
      return !open;
    });
  };

  const changeMonth = (delta: number) =>
    setVisibleMonth(({ year, month }) => {
      const next = new Date(year, month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });

  const goToday = () => {
    const today = fromDateKey(todayKey);
    setVisibleMonth({ year: today.getFullYear(), month: today.getMonth() });
    setSelectedDay(todayKey);
  };

  const selectDay = (key: string) => setSelectedDay((current) => (current === key ? null : key));

  // Solo los tipos que tienen algo (y el elegido): ocho filtros, la mitad vacíos, hacían elegir de más (Hick)
  const visibleFilters = useMemo(() => {
    const present = new Set(events.map((e) => e.type));
    return FILTERS.filter(({ value }) => value === 'all' || value === filter || present.has(value));
  }, [events, filter]);

  const query = wideHeader && !selectedDay ? search.trim() : '';
  const filtered = useMemo(() => {
    const ofType = filter === 'all' ? events : events.filter((e) => e.type === filter);
    if (!query) return ofType;
    const names = new Map(subjects.map((s) => [s.id, s.name]));
    return ofType.filter((e) => agendaEventMatches(e, query, e.subjectId ? names.get(e.subjectId) : undefined, AGENDA_TYPE_LABEL[e.type]));
  }, [events, filter, query, subjects]);

  // Resumen de la cabecera: cuánto queda, no qué es la Agenda (Occam)
  const agendaSummary = useMemo(() => {
    if (events.length === 0) return 'Tareas, exámenes, recordatorios y días libres, con tus clases de cada día.';
    const open = events.filter((e) => !e.done && (e.endDate ?? e.date) >= todayKey);
    const tasks = events.filter((e) => e.type === 'task' && !e.done).length;
    const exams = open.filter((e) => e.type === 'exam').length;
    const others = open.filter((e) => e.type !== 'task' && e.type !== 'exam').length;
    const parts = [
      tasks > 0 ? `${tasks} ${tasks === 1 ? 'tarea pendiente' : 'tareas pendientes'}` : '',
      exams > 0 ? `${exams} ${exams === 1 ? 'examen' : 'exámenes'}` : '',
      others > 0 ? `${others} ${others === 1 ? 'evento' : 'eventos'} más` : '',
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : 'Todo al día: no tienes nada pendiente.';
  }, [events, todayKey]);

  const { groups, doneCount, doneEvents } = useMemo(() => {
    // Hechas y pasadas: lo completado y lo que ya pasó (un examen o recordatorio de días atrás).
    // No desaparecen: se ven con "Mostrar hechas y pasadas" y al tocar su día en el calendario
    const doneList = filtered
      .filter((e) => e.done || (e.type !== 'task' && (e.endDate ?? e.date) < todayKey))
      .sort((a, b) => b.date.localeCompare(a.date));
    if (selectedDay) {
      const dayEvents = filtered.filter((e) => eventCoversDay(e, selectedDay));
      return {
        groups: dayEvents.length ? [{ key: 'day', label: 'En tu agenda', events: dayEvents }] : [],
        doneCount: 0,
        doneEvents: [],
      };
    }
    if (filter === 'holiday') {
      const upcoming = filtered.filter((e) => (e.endDate ?? e.date) >= todayKey);
      const past = filtered.filter((e) => (e.endDate ?? e.date) < todayKey).reverse();
      const result: Group[] = [];
      if (upcoming.length) result.push({ key: 'next', label: 'Próximos días libres', events: upcoming });
      if (past.length) result.push({ key: 'past', label: 'Ya pasaron', events: past });
      return { groups: result, doneCount: 0, doneEvents: [] };
    }
    const tomorrow = addDaysToKey(todayKey, 1);
    const weekEnd = addDaysToKey(todayKey, 7);
    // Pendiente = no hecho y no pasado (una tarea vencida sigue pendiente)
    const pending = filtered.filter((e) => !e.done && (e.type === 'task' || (e.endDate ?? e.date) >= todayKey));
    const result: Group[] = [
      { key: 'overdue', label: 'Vencidas', danger: true, events: pending.filter((e) => e.type === 'task' && e.date < todayKey) },
      { key: 'today', label: 'Hoy', events: pending.filter((e) => eventCoversDay(e, todayKey) && !(e.type === 'task' && e.date < todayKey)) },
      { key: 'tomorrow', label: 'Mañana', events: pending.filter((e) => e.date === tomorrow) },
      { key: 'week', label: 'Próximos 7 días', events: pending.filter((e) => e.date > tomorrow && e.date <= weekEnd) },
      { key: 'later', label: 'Más adelante', events: pending.filter((e) => e.date > weekEnd) },
    ];
    // Las hechas y pasadas van aparte, dentro del acordeón (abierto o cerrado)
    return { groups: result.filter((g) => g.events.length > 0), doneCount: doneList.length, doneEvents: doneList };
  }, [filtered, selectedDay, filter, todayKey]);

  const selectedHoliday = selectedDay ? holidayOn(events, selectedDay) : undefined;
  const selectedClasses = useMemo(() => {
    if (!selectedDay || selectedHoliday) return [];
    const weekday = scheduleWeekday(selectedDay);
    return slots
      .filter((slot) => slot.dayOfWeek === weekday)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .map((slot) => ({ slot, subject: subjects.find((s) => s.id === slot.subjectId) }));
  }, [selectedDay, selectedHoliday, slots, subjects]);

  // Lista general: hoy siempre arriba, con las clases del horario (DaySection de la versión nativa)
  const todayHoliday = holidayOn(events, todayKey);
  const todayClasses = useMemo(() => {
    if (selectedDay || filter === 'holiday' || todayHoliday || query) return [];
    const weekday = scheduleWeekday(todayKey);
    return slots
      .filter((slot) => slot.dayOfWeek === weekday)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .map((slot) => ({ slot, subject: subjects.find((s) => s.id === slot.subjectId) }));
  }, [selectedDay, filter, todayHoliday, query, todayKey, slots, subjects]);
  const todayEvents = groups.find((g) => g.key === 'today')?.events ?? [];
  const showToday = !selectedDay && filter !== 'holiday' && (todayClasses.length > 0 || todayEvents.length > 0);
  const todayTimeline: DayTimelineItem[] = [
    ...todayClasses.map(({ slot, subject }): DayTimelineItem => ({ kind: 'class', key: `c-${slot.id}`, time: slot.startTime, slot, subject })),
    ...todayEvents.map((event): DayTimelineItem => ({ kind: 'event', key: `e-${event.id}`, time: event.time ?? '', event })),
  ].sort((a, b) => a.time.localeCompare(b.time));
  const otherGroups = showToday ? groups.filter((g) => g.key !== 'today') : groups;

  const pendingToday = events.filter(
    (e) => !e.done && e.type !== 'holiday' && ((e.type === 'task' && e.date < todayKey) || e.date === todayKey)
  ).length;
  const hasOverdue = events.some((e) => e.type === 'task' && !e.done && e.date < todayKey);

  const selectedDayEvents = selectedDay ? (groups[0]?.events ?? []) : [];
  // Día elegido como línea de tiempo (ADR 021): clases y eventos juntos, por hora. Primero lo que
  // no tiene hora (días libres, tareas para el día), luego en orden
  const selectedTimeline: DayTimelineItem[] = [
    ...selectedClasses.map(({ slot, subject }): DayTimelineItem => ({ kind: 'class', key: `c-${slot.id}`, time: slot.startTime, slot, subject })),
    ...selectedDayEvents.map((event): DayTimelineItem => ({ kind: 'event', key: `e-${event.id}`, time: event.time ?? '', event })),
  ].sort((a, b) => a.time.localeCompare(b.time));
  const selectedDaySummary = selectedDay
    ? [
        selectedDay === todayKey ? 'Hoy' : null,
        selectedHoliday ? 'Día libre' : classCountLabel(selectedClasses.length),
        agendaCountLabel(selectedDayEvents.length),
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  // Chip «para hoy o vencidas»: vuelve a la lista general y baja hasta Vencidas (o Hoy)
  const [scrollRequest, setScrollRequest] = useState<{ group: string; nonce: number } | null>(null);
  const focusPending = () => {
    setSelectedDay(null);
    setFilter('all');
    setScrollRequest((prev) => ({ group: hasOverdue ? 'overdue' : 'today', nonce: (prev?.nonce ?? 0) + 1 }));
  };
  useEffect(() => {
    if (!scrollRequest) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`agenda-group-${scrollRequest.group}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [scrollRequest]);

  const openCreate = useCallback(
    // Con un filtro puesto se empieza por ese tipo: es lo que se está mirando (Tesler)
    (date?: string, type?: AgendaEventType) =>
      setFormState({ defaultDate: date ?? selectedDay ?? todayKey, type: type ?? (filter === 'all' ? undefined : filter) }),
    [setFormState, selectedDay, todayKey, filter]
  );
  // Elegida desde la lista: al cerrar su ficha se queda aquí, aunque la anterior viniera de otro apartado
  const openEvent = useCallback((id: string) => {
    setDetailId(id);
    setDetailBackToSchedule(false);
  }, []);
  const openEdit = useCallback((event: AgendaEvent) => setFormState({ event, defaultDate: event.date }), [setFormState]);
  const toggleDone = useCallback(
    (event: AgendaEvent) => {
      void setDone(event.id, !event.done).then(() => {
        // Un toque equivocado no lo pierde: sale de la lista, pero se puede deshacer
        if (event.done) return;
        // Al cerrar lo último que había para hoy, se dice: es el final que se recuerda (pico-final)
        const dueToday = (e: AgendaEvent) => isCompletable(e.type) && !e.done && e.date <= todayKey;
        const wasLast = dueToday(event) && !events.some((e) => e.id !== event.id && dueToday(e) && (e.type === 'task' || e.date === todayKey));
        showToast(`${event.title} ${completionWords(event.type)?.marked ?? 'marcada como hecha'}.${wasLast ? ' ¡Terminaste todo lo de hoy!' : ''}`, { label: 'Deshacer', onClick: () => void setDone(event.id, false) });
      });
    },
    [events, setDone, showToast, todayKey]
  );

  const postpone = useCallback(
    (event: AgendaEvent) => {
      const tomorrow = addDaysToKey(todayKey, 1);
      void updateEvent(event.id, { date: tomorrow }).then(() =>
        showToast(`${event.title} pasó a mañana.`, {
          label: 'Deshacer',
          onClick: () => void updateEvent(event.id, { date: event.date }),
        })
      );
    },
    [updateEvent, showToast, todayKey]
  );

  const handleSubmit = async (data: CreateAgendaEventDTO, repeat?: AgendaRepeat) => {
    const editing = formState?.event;
    let created = 1;
    if (editing) await updateEvent(editing.id, data);
    else if (repeat) created = await addSeries(data, repeat);
    else await addEvent(data);
    setFormState(null);
    setSelectedDay(data.date);
    const date = fromDateKey(data.date);
    setVisibleMonth({ year: date.getFullYear(), month: date.getMonth() });
    showToast(
      editing
        ? 'Cambios guardados.'
        : created > 1
          ? `${data.title} se guardó en ${created} fechas.`
          : `${data.title} se guardó en la agenda.`
    );
  };

  // Cuántos eventos tiene la serie del que se va a eliminar (para ofrecer borrar toda la serie)
  const toDeleteSeriesCount = toDelete?.seriesId ? events.filter((e) => e.seriesId === toDelete.seriesId).length : 0;

  const confirmDelete = async (wholeSeries = false) => {
    if (!toDelete) return;
    if (wholeSeries && toDelete.seriesId) {
      const previous = events.filter((e) => e.seriesId === toDelete.seriesId);
      const removed = await removeSeries(toDelete.seriesId);
      showToast(`Se eliminaron ${removed} fechas de ${toDelete.title}.`, { label: 'Deshacer', onClick: () => void restoreEvents(previous) });
      if (detailId && events.some((e) => e.id === detailId && e.seriesId === toDelete.seriesId)) setDetailId(null);
    } else {
      await removeEvent(toDelete.id);
      showToast(`${toDelete.title} se eliminó.`, { label: 'Deshacer', onClick: () => void restoreEvents([toDelete]) });
      if (detailId === toDelete.id) setDetailId(null);
    }
    setToDelete(null);
  };

  const toggleChecklistItem = (event: AgendaEvent, itemId: string) => {
    const checklist = (event.checklist ?? []).map((item) => (item.id === itemId ? { ...item, done: !item.done } : item));
    void setChecklist(event.id, checklist);
  };

  const shareEvent = (event: AgendaEvent) => {
    shareHub.openEvent(event);
  };

  if (formState) {
    return (
      <div className="w-full pb-8">
        <ErrorBoundary fallbackTitle="Error al abrir el formulario de la agenda" onReset={() => setFormState(null)}>
          <AgendaEventForm
            initialData={formState.event}
            defaultType={formState.type}
            defaultTitle={formState.title}
            slots={slots}
            events={events}
            todayKey={todayKey}
            defaultDate={formState.defaultDate}
            subjects={subjects}
            notificationsEnabled={settings.notificationsEnabled}
            onSubmit={handleSubmit}
            onCancel={() => setFormState(null)}
          />
        </ErrorBoundary>
      </div>
    );
  }

  const deleteModal = (
    <ConfirmDialog
      isOpen={toDelete !== null}
      title="¿Eliminar de la agenda?"
      confirmLabel={toDeleteSeriesCount > 1 ? 'Solo esta' : 'Eliminar'}
      onConfirm={() => confirmDelete()}
      onCancel={() => setToDelete(null)}
      secondaryAction={toDeleteSeriesCount > 1 ? { label: `Eliminar las ${toDeleteSeriesCount} fechas`, onClick: () => confirmDelete(true) } : undefined}
    >
      {toDeleteSeriesCount > 1
        ? <><strong>{toDelete?.title}</strong> se repite en {toDeleteSeriesCount} fechas. Puedes eliminar solo la del {longDayLabel(toDelete?.date ?? todayKey).toLowerCase()} o todas, con sus avisos.</>
        : <>Se eliminará <strong>{toDelete?.title}</strong>{toDelete ? `, del ${longDayLabel(toDelete.date).toLowerCase()}` : ''}, con sus avisos.</>}
    </ConfirmDialog>
  );

  const detailView = detailEvent && (
    <AgendaEventDetail
      key={detailEvent.id}
      event={detailEvent}
      subjects={subjects}
      todayKey={todayKey}
      timeFormat={settings.timeFormat}
      notificationsEnabled={settings.notificationsEnabled}
      onBack={() => {
        setDetailId(null);
        // Abierta desde «Próximos en tu agenda»: Atrás vuelve al Horario, donde estaba
        if (detailBackToSchedule) {
          setDetailBackToSchedule(false);
          onBackToSchedule?.();
        }
      }}
      onEdit={() => openEdit(detailEvent)}
      onDelete={() => setToDelete(detailEvent)}
      onToggleDone={() => toggleDone(detailEvent)}
      onPostpone={() => postpone(detailEvent)}
      onShare={() => void shareEvent(detailEvent)}
      onOpenSubject={onOpenSubjectDetail}
      onToggleChecklistItem={(itemId) => toggleChecklistItem(detailEvent, itemId)}
      series={
        detailEvent.seriesId
          ? (() => {
              const dates = events.filter((e) => e.seriesId === detailEvent.seriesId).map((e) => e.date).sort();
              return { index: dates.indexOf(detailEvent.date) + 1, total: dates.length, last: dates[dates.length - 1] };
            })()
          : undefined
      }
    />
  );

  if (detailView && !hasPanel) {
    return (
      <div className="w-full">
        <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="compact" onClose={() => setToast(null)} />
        {detailView}
        {deleteModal}
      </div>
    );
  }

  // Filtros por tipo: en la PC, dentro de la cabecera (ADR 066); en el teléfono, sobre la lista
  const typeChips = visibleFilters.length > 2 && (
    <ScrollRow
      className={CHIP_ROW_CLASS}
      role="group"
      aria-label="Filtrar por tipo"
    >
      {visibleFilters.map((option) => (
        <ChoiceChip
          key={option.value}
          selected={filter === option.value}
          onClick={() => setFilter(option.value)}
          // Cada tipo con el ícono de sus tarjetas; «Todo», una lista
          icon={
            option.value === 'all' ? (
              <List className="h-4 w-4" aria-hidden="true" />
            ) : (
              <AgendaTypeIcon type={option.value} className="h-4 w-4" />
            )
          }
        >
          {option.label}
        </ChoiceChip>
      ))}
    </ScrollRow>
  );
  const doneOpen = showDone || query !== '';
  const pendingLabel = `Ver ${pendingToday} ${pendingToday === 1 ? 'pendiente' : 'pendientes'} para hoy o vencidos`;

  return (
    <div className="glass-legible w-full space-y-3.5">
      <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="nav" onClose={() => setToast(null)} />

      {/* Cabecera común (ADR 020): lo pendiente de hoy junto al título y una sola acción rellena,
          «Nuevo en la agenda», en el color de Agenda (el mismo de su botón flotante) */}
      <SectionHeader
        areaColor={AREA_COLOR.agenda}
        title="Agenda"
        // En la PC sin campus, lo pendiente encaja en el hueco, como el clima y los minutos; si no hay nada, lleva a hoy
        notch={
          <button
            type="button"
            onClick={pendingToday > 0 ? focusPending : goToday}
            aria-label={pendingToday > 0 ? pendingLabel : 'Ver el día de hoy'}
            className="rounded-2xl transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[0.98]"
          >
            {pendingToday > 0 ? (
              <NotchPiece>
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--color-md-error-container)] px-1.5 text-xs tabular-nums text-[var(--color-md-on-error-container)]">{pendingToday}</span>
                para hoy o vencidas
              </NotchPiece>
            ) : (
              <NotchPiece icon={<CalendarCheck aria-hidden="true" />}>Ver hoy</NotchPiece>
            )}
          </button>
        }
        badge={
          pendingToday > 0 && !(wideHeader && !hasSectionTabs) ? (
            // Chip de acceso rápido: lleva a lo vencido o de hoy sin buscar día por día
            <button
              type="button"
              onClick={focusPending}
              aria-label={pendingLabel}
              className="hit-44 inline-flex h-8 items-center gap-1 rounded-full max-sm:ml-auto bg-[var(--color-md-error-container)] pl-2 pr-1.5 text-xs font-bold text-[var(--color-md-on-error-container)] shadow-2xs transition-[filter,transform] duration-150 ease-out hover:brightness-95 active:scale-95"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {pendingToday} para hoy o vencidas
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          ) : undefined
        }
        subtitle={agendaSummary}
        primary={{
          label: 'Nuevo en la agenda',
          icon: <ClipboardPlus aria-hidden="true" />,
          onClick: () => openCreate(),
          color: AREA_COLOR.agenda,
        }}
        pinTools={isTall}
        tools={
          wideHeader && events.length > 0 ? (
            <ListToolbar
              search={
                <SearchField
                  value={selectedDay ? '' : search}
                  results={filtered.length}
                  onChange={(value) => {
                    // Se busca en toda la agenda, no solo en el día abierto
                    if (selectedDay) setSelectedDay(null);
                    setSearch(value);
                  }}
                  placeholder="Buscar en la agenda"
                  ariaLabel="Buscar en la agenda por título, materia, lugar o notas"
                />
              }
              filters={typeChips}
            />
          ) : undefined
        }
      />

      {/* Teléfono: calendario y, debajo, el día elegido o la lista. PC: día o lista | calendario, con la
          columna lateral a la derecha como en Horario y Estudio */}
      <div className={`${SECTION_SPLIT_CLASS} lg:items-start`}>
        {/* «Esta semana» encima del calendario: arriba en el teléfono y fija a la derecha en la PC */}
        {detailView && (
          <div className="lg:order-2 lg:h-full">
            <DetailPanelContext.Provider value={{ returns: detailBackToSchedule }}>{detailView}</DetailPanelContext.Provider>
          </div>
        )}
        <div className={`space-y-3.5 lg:sticky lg:top-[calc(6rem+var(--pinned-tools,0px))] lg:order-2 ${detailView ? 'hidden' : ''}`}>
          <AgendaWeekCard events={events} todayKey={todayKey} onOpenEvent={openEvent} />
          <MonthCalendar
            year={visibleMonth.year}
            month={visibleMonth.month}
            todayKey={todayKey}
            selectedKey={selectedDay}
            events={events}
            isOpen={isCalendarOpen}
            onToggleOpen={toggleCalendar}
            onChangeMonth={changeMonth}
            onGoToday={goToday}
            onSelectDay={selectDay}
          />
        </div>

        <div className="min-w-0 space-y-3.5 lg:order-1">
          {!wideHeader && typeChips}

          {selectedDay ? (
            /* Día elegido: un solo bloque con sus clases y lo que tiene en la agenda */
            <section
              aria-label={longDayLabel(selectedDay)}
              className="md-card space-y-3 rounded-[24px] border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-2.5 sm:p-3.5"
            >
              <header className="flex items-center gap-1.5">
                {/* Volver discreto a la vista general (en vez de «× Cerrar») */}
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  aria-label="Volver a todos los pendientes"
                  title="Volver a todos los pendientes"
                  className="hit-44 -ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-primary)] transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-primary)]/10 active:scale-95"
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                {/* Píldora con fecha, como en la tira y en la vista Semana del Horario */}
                <span
                  aria-hidden="true"
                  className={`flex h-12 w-11 shrink-0 flex-col items-center justify-center rounded-2xl ${
                    selectedDay === todayKey
                      ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                      : 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)]'
                  }`}
                >
                  <span className="text-11px font-bold uppercase tracking-wide opacity-75">
                    {WEEKDAYS_SHORT[fromDateKey(selectedDay).getDay()]}
                  </span>
                  <span className="text-lg font-black leading-tight tabular-nums">{fromDateKey(selectedDay).getDate()}</span>
                </span>
                <div className="min-w-0 flex-1 pl-1">
                  <h3 className="truncate text-base font-bold text-[var(--color-md-on-surface)]">{longDayLabel(selectedDay)}</h3>
                  <p className="truncate text-xs text-[var(--color-md-on-surface-variant)]">{selectedDaySummary}</p>
                </div>
              </header>

              {selectedHoliday && (
                <p className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-13px ${HOLIDAY_BANNER_CLASS}`}>
                  <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {selectedHoliday.title}: ese día no te avisamos de tus clases.
                </p>
              )}

              {selectedTimeline.length > 0 && (
                <ol className="space-y-2.5" aria-label="Tu día en orden">
                  {selectedTimeline.map((item) => (
                    <li key={item.key} className="grid grid-cols-[38px_minmax(0,1fr)] gap-1.5 sm:grid-cols-[52px_minmax(0,1fr)] sm:gap-2.5">
                      {/* Columna de hora: la del inicio de la clase o del evento; sin hora, «Todo el día» */}
                      <span className="pt-3 text-center text-11px font-bold leading-tight tabular-nums text-[var(--color-md-on-surface-variant)]">
                        {item.time ? formatClockTime(item.time, settings.timeFormat) : 'Todo el día'}
                      </span>
                      {item.kind === 'class' ? (
                        // Toda la fila abre la ficha de la materia, como en el Horario
                        <AgendaClassRow
                          subject={item.subject}
                          time={formatTimeRange(item.slot.startTime, item.slot.endTime, settings.timeFormat)}
                          classroom={item.slot.classroom}
                          onOpen={item.subject && onOpenSubjectDetail ? () => onOpenSubjectDetail(item.subject!.id) : undefined}
                        />
                      ) : (
                        <AgendaEventCard
                          event={item.event}
                          selected={item.event.id === detailId}
                          subjects={subjects}
                          todayKey={todayKey}
                          onOpen={(e) => openEvent(e.id)}
                          onEdit={openEdit}
                          onDelete={setToDelete}
                          onToggleDone={toggleDone}
                          onPostpone={postpone}
                          opening={campusOpens.get(item.event.id)}
                          inDay
                        />
                      )}
                    </li>
                  ))}
                </ol>
              )}

              {selectedDayEvents.length === 0 && (
                /* Vacío: una línea y un solo botón compacto (el FAB sigue para todo lo demás) */
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-md-outline-variant)]/60 pt-3">
                  <p className="text-13px text-[var(--color-md-on-surface-variant)]">
                    {filter === 'all' ? 'Nada en la agenda este día.' : 'Nada con este filtro este día.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreate(selectedDay)}
                    className={TONAL_BUTTON_CLASS}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Añadir a este día
                  </button>
                </div>
              )}
            </section>
          ) : isLoading ? null : groups.length === 0 && !showToday ? (
            <EmptyState
              icon={<CalendarCheck />}
              title={events.length === 0 ? 'Tu agenda está vacía' : query ? 'Nada pendiente con esa búsqueda' : filter === 'all' ? 'Nada pendiente por ahora' : 'Nada pendiente con este filtro'}
              description={
                events.length === 0
                  ? '¿Qué tienes que recordar primero? Te avisamos a tiempo.'
                  : query
                    ? `No hay pendientes con «${query}»${filter === 'all' ? '' : ' de ese tipo'}.${doneCount > 0 ? ' Mira abajo, en lo hecho y pasado.' : ' Prueba con el título, la materia o el lugar.'}`
                  : filter === 'all'
                    ? 'Lo que anotes aparecerá aquí, ordenado por fecha.'
                    : 'Quita el filtro para ver el resto de tu agenda.'
              }
              action={
                events.length === 0 ? (
                  // Se empieza por el tipo: un toque menos que abrir el formulario y elegirlo (Hick)
                  <div className="flex flex-wrap justify-center gap-2">
                    {STARTER_TYPES.map((type) => (
                      <button key={type} type="button" onClick={() => openCreate(undefined, type)} className={TONAL_BUTTON_CLASS}>
                        <AgendaTypeIcon type={type} className="h-4 w-4" />
                        {AGENDA_TYPE_LABEL[type]}
                      </button>
                    ))}
                  </div>
                ) : query ? (
                  <button type="button" onClick={() => setSearch('')} className={TONAL_BUTTON_CLASS}>
                    <FilterX className="h-4 w-4" aria-hidden="true" />
                    Quitar la búsqueda
                  </button>
                ) : filter === 'all' ? (
                  <button type="button" onClick={() => openCreate()} className={TONAL_BUTTON_CLASS}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Añadir a la agenda
                  </button>
                ) : (
                  <button type="button" onClick={() => setFilter('all')} className={TONAL_BUTTON_CLASS}>
                    <FilterX className="h-4 w-4" aria-hidden="true" />
                    Ver todo
                  </button>
                )
              }
            />
          ) : (
            <>
            {showToday && (
              <section id="agenda-group-today" className="scroll-mt-[calc(6rem+var(--pinned-tools,0px))] space-y-2.5" aria-label="Hoy">
                {/* Cabecera del día, como la nativa: «Hoy, domingo 13 de diciembre» y el resumen */}
                <div className="md-card flex items-center gap-2.5 rounded-3xl bg-[var(--md-card-surface)] px-3 py-2 shadow-2xs soft:shadow-[var(--md-elevation-soft)]">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]" aria-hidden="true">
                    <CalendarDays className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-15px font-bold text-[var(--color-md-on-surface)]">Hoy, {longDayLabel(todayKey).replace(/^./, (c) => c.toLowerCase())}</h3>
                    <p className="truncate text-xs text-[var(--color-md-on-surface-variant)]">
                      {todayHoliday ? 'Día libre' : classCountLabel(todayClasses.length)} · {agendaCountLabel(todayEvents.length)}
                    </p>
                  </div>
                </div>
                <ol className="space-y-2.5" aria-label="Hoy en orden">
                  {todayTimeline.map((item, index) => (
                    <li key={item.key}>
                      {item.kind === 'class' ? (
                        <div className="grid grid-cols-[42px_minmax(0,1fr)] gap-2 sm:grid-cols-[52px_minmax(0,1fr)] sm:gap-2.5">
                          <div className="flex justify-center">
                            {index === 0 ? (
                              <DatePill dateKey={todayKey} todayKey={todayKey} overdue={false} />
                            ) : (
                              <span aria-hidden="true" className="-mt-2.5 w-0.5 rounded-full bg-[var(--md-card-surface)] opacity-80 sm:-mt-3" />
                            )}
                          </div>
                          <AgendaClassRow
                            subject={item.subject}
                            time={formatTimeRange(item.slot.startTime, item.slot.endTime, settings.timeFormat)}
                            classroom={item.slot.classroom}
                            onOpen={item.subject && onOpenSubjectDetail ? () => onOpenSubjectDetail(item.subject!.id) : undefined}
                          />
                        </div>
                      ) : (
                        <AgendaEventCard
                          event={item.event}
                          selected={item.event.id === detailId}
                          subjects={subjects}
                          todayKey={todayKey}
                          onOpen={(e) => openEvent(e.id)}
                          onEdit={openEdit}
                          onDelete={setToDelete}
                          onToggleDone={toggleDone}
                          onPostpone={postpone}
                          opening={campusOpens.get(item.event.id)}
                          dateColumn={index === 0 ? 'first' : 'repeat'}
                        />
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {otherGroups.map((group) => (
              <section key={group.key} id={`agenda-group-${group.key}`} className="scroll-mt-[calc(6rem+var(--pinned-tools,0px))] space-y-2.5" aria-label={group.label}>
                {/* Chip con fondo propio: sobre el papel tapiz y con cualquier paleta se lee igual */}
                <h3>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-13px font-bold shadow-2xs ${
                      group.danger
                        ? 'bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)]'
                        : 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)]'
                    }`}
                  >
                    {group.label}
                    <span className="rounded-full bg-black/10 px-1.5 text-11px dark:bg-white/15">{group.events.length}</span>
                  </span>
                </h3>
                {/* Una sola columna en todos los tamaños, como línea de tiempo: la fecha a la izquierda,
                    una vez por día (ADR 021) */}
                <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                  {group.events.map((event, index) => (
                    <AgendaEventCard
                      key={event.id}
                      event={event}
                      selected={event.id === detailId}
                      subjects={subjects}
                      todayKey={todayKey}
                      onOpen={(e) => openEvent(e.id)}
                      onEdit={openEdit}
                      onDelete={setToDelete}
                      onToggleDone={toggleDone}
                          onPostpone={postpone}
                      opening={campusOpens.get(event.id)}
                      dateColumn={index > 0 && group.events[index - 1].date === event.date ? 'repeat' : 'first'}
                    />
                  ))}
                </div>
              </section>
            ))}
            </>
          )}

          {!selectedDay && filter !== 'holiday' && doneCount > 0 && (
            /* Acordeón: la cabecera (tarjeta opaca, se lee sobre cualquier fondo) muestra u oculta las
               tarjetas de hechas y pasadas, justo debajo */
            <section aria-label="Hechas y pasadas" className="space-y-2.5">
              <button
                type="button"
                onClick={() => setShowDone((v) => !v)}
                aria-expanded={doneOpen}
                aria-controls="agenda-done-list"
                className="md-card flex w-full items-center gap-3 rounded-[24px] border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] px-3.5 py-3 text-left shadow-xs transition-transform duration-150 active:scale-[0.98]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-surface-container-high)] text-[var(--color-md-primary)]" aria-hidden="true">
                  <History className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-15px font-semibold text-[var(--color-md-on-surface)]">Hechas y pasadas</span>
                  <span className="block text-xs text-[var(--color-md-on-surface-variant)]">
                    {doneOpen ? (query ? 'También coinciden con tu búsqueda' : 'Toca para ocultarlas') : `${doneCount} ${doneCount === 1 ? 'elemento' : 'elementos'} · toca para verlos`}
                  </span>
                </span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-[var(--color-md-on-surface-variant)] transition-transform duration-200 ${doneOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <div
                id="agenda-done-list"
                className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${doneOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
              >
                <div className="min-h-0 overflow-hidden" inert={!doneOpen}>
                  <div className="grid grid-cols-1 gap-2.5 pb-1 sm:gap-3">
                    {doneEvents.map((event, index) => (
                      <AgendaEventCard
                        key={event.id}
                        event={event}
                        selected={event.id === detailId}
                        subjects={subjects}
                        todayKey={todayKey}
                        onOpen={(e) => openEvent(e.id)}
                        onEdit={openEdit}
                        onDelete={setToDelete}
                        onToggleDone={toggleDone}
                          onPostpone={postpone}
                        opening={campusOpens.get(event.id)}
                        inDone
                        dateColumn={index > 0 && doneEvents[index - 1].date === event.date ? 'repeat' : 'first'}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {deleteModal}

      <WhenTabVisible tab="agenda">
      <DraggableFAB colorScheme="agenda" onClick={() => openCreate()} label="Nuevo en la agenda" icon={<ClipboardPlus className="h-6 w-6 stroke-[2.2]" />} />
      </WhenTabVisible>
    </div>
  );
};
