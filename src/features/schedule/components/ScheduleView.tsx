import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import { WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import type { NotesIntent } from '../../notes/types/notesRequest';
import { Calendar, CalendarPlus, CalendarRange, LayoutGrid, List, Plus, Share2, Sun } from 'lucide-react';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { useSchedule } from '../hooks/useSchedule';
import { useCampusPulse } from '../hooks/useCampusPulse';
import { CampusPulseBento } from './CampusPulseBento';
import { FreeGap } from './ClassCardParts';
import type { ClassCardActions, ClassCardInfo, ClassState } from './classCard';
import { DayClassCard } from './DayClassCard';
import { WeekClassCard } from './WeekClassCard';
import { WeekHoursView } from './WeekHoursView';
import { blockAt } from '../utils/hoursGrid';
import { SeasonalGreeting } from '../../../shared/seasons/SeasonalGreeting';
import { describeSlotLocation, isSlotVirtual, meetingPlatform } from '../utils/slotModality';
import { classMeeting } from '../utils/classMeeting';
import { formatDuration } from '../utils/duration';
import { minutesOf, weeklyMinutes } from '../utils/slotPlanning';
import { addDaysToKey, holidayOn } from '../../agenda/utils/agendaDates';
import { HOLIDAY_BANNER_CLASS } from '../../agenda/utils/agendaStatus';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { openExternalUrl } from '../../../shared/utils/openExternalUrl';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import { getBoolPref, getStringPref, setBoolPref, setStringPref } from '../../../shared/utils/uiPreferences';
import { getDisplayedDays, resolveVisibleDay } from '../utils/visibleDays';
import type { Subject } from '../../subjects/types';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { ScheduleSlotForm } from './ScheduleSlotForm';
import { DeleteSlotDialog } from './DeleteSlotDialog';
import { ErrorBoundary } from '../../../shared/components/ErrorBoundary';
import { FabCapsule } from '../../../shared/components/FabCapsule';
import { AREA_COLOR, areaStyle, capsuleButtonClass, CAPSULE_ICON_CLASS } from '../../../shared/components/floatingStyles';
import { shareHub } from '../../share/state/shareHubStore';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { SectionHeader, SECTION_SECONDARY_BUTTON } from '../../../shared/components/SectionHeader';
import { WeatherDayBadge } from '../../weather/components/WeatherDayBadge';
import { useWideHeader } from '../../../shared/components/headerTools';
import { WeatherNowPiece } from '../../weather/components/WeatherNowPiece';
import { WeatherPage } from '../../weather/components/WeatherPage';
import { SegmentedControl } from '../../../shared/components/form/SegmentedControl';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { Button } from '../../../shared/components/atoms';
import {
  DAY_NAMES,
  SHORT_DAY_NAMES,
  type DayOfWeek,
  type ScheduleSlot,
  type CreateScheduleSlotDTO,
} from '../types';
import {
  LIST_HEADER_CLASS,
  CARD_GRID_CLASS,
  SECTION_SPLIT_CLASS,
} from '../../../shared/styles/surfaces';
import { AgendaUpcomingStrip } from '../../agenda/components/AgendaUpcomingStrip';
import { ScrollArrow, ScrollRow } from '../../../shared/components/ScrollRow';
import { EmptyState } from '../../../shared/components/EmptyState';

/** «hours» es la semana por horas (solo tableta y PC). */
type ScheduleViewMode = 'weekly' | 'hours' | 'daily';

/** En PC, el resumen del día desplegado (tarjeta completa) o en una franja. */
const SUMMARY_EXPANDED_KEY = 'agenda_schedule_summary_expanded_v1';

/** Vista elegida a mano en esta sesión (se olvida al cerrar la app). */
const SESSION_VIEW_KEY = 'agenda_schedule_view_session';
/** Cómo se prefiere ver la semana en PC: en columnas o por horas. Se recuerda entre sesiones. */
const WEEK_STYLE_KEY = 'agenda_schedule_week_style_v1';
/** Desde aquí es «PC / pantalla ancha» (md de Tailwind). */
const WIDE_QUERY = '(min-width: 768px)';

function initialScheduleView(preference: 'auto' | 'weekly' | 'daily'): ScheduleViewMode {
  try {
    const chosen = sessionStorage.getItem(SESSION_VIEW_KEY);
    if (chosen === 'weekly' || chosen === 'hours' || chosen === 'daily') return chosen;
  } catch {
    // Sin almacenamiento de sesión: se usa la preferencia
  }
  if (preference === 'daily') return 'daily';
  const isWide = typeof window !== 'undefined' && window.matchMedia(WIDE_QUERY).matches;
  if (preference === 'auto' && !isWide) return 'daily';
  return isWide && getStringPref(WEEK_STYLE_KEY) === 'hours' ? 'hours' : 'weekly';
}

function rememberSessionView(mode: ScheduleViewMode): void {
  if (mode !== 'daily') setStringPref(WEEK_STYLE_KEY, mode);
  try {
    sessionStorage.setItem(SESSION_VIEW_KEY, mode);
  } catch {
    // Solo dura la sesión: si no se puede guardar, no pasa nada
  }
}

interface ScheduleViewProps {
  onNavigateToNotes?: (subjectId?: string, intent?: NotesIntent) => void;
  /** Tocar una clase abre la ficha técnica de su materia (App cambia a la pestaña Materias). */
  onOpenSubjectDetail?: (subjectId: string) => void;
  onEditorActiveChange?: (isActive: boolean) => void;
  /** "Próximos en tu agenda": abre la Agenda en un día o la Agenda sin más. */
  onOpenAgendaDay?: (day: string) => void;
  /** Tocar un evento de «Próximos en tu agenda» abre su ficha. */
  onOpenAgendaEvent?: (eventId: string) => void;
  onOpenAgenda?: () => void;
}

// El horario es la vista de arranque: el modal de archivos solo se descarga si se abre.
const SubjectDocumentsModal = lazy(() =>
  import('../../subjects/components/SubjectDocumentsModal').then((m) => ({
    default: m.SubjectDocumentsModal,
  }))
);

/** Desde cuántos minutos libres entre dos clases se muestra el hueco en la vista del día (ADR 021). */
const MIN_FREE_GAP_MINUTES = 30;

/** «Libre», «1 clase» o «3 clases»: un día sin clases es un dato bueno, no un cero. */
function classCountLabel(count: number): string {
  return count === 0 ? 'Libre' : `${count} ${count === 1 ? 'clase' : 'clases'}`;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  onNavigateToNotes,
  onOpenSubjectDetail,
  onEditorActiveChange,
  onOpenAgendaDay,
  onOpenAgendaEvent,
  onOpenAgenda,
}) => {
  const { slots, isLoading, addSlots, updateSlot, removeSlot, restoreSlot } = useSchedule();
  const { subjects, getSubjectById } = useSubjects();
  const { professors, getProfessorById } = useProfessors();
  const { settings } = useAppSettings();
  const timeFormatter = useTimeFormatter();

  // Reloj del campus: se actualiza cada minuto, así "EN CURSO" y el día actual no se quedan
  // congelados en la hora en que se montó la vista (ni al cruzar la medianoche).
  const { events } = useAgenda();
  const pulse = useCampusPulse(slots, subjects, professors, events);
  const currentDayOfWeek = pulse.todayDayOfWeek;
  const nowTimeString = pulse.nowTimeString;
  const [subjectForFiles, setSubjectForFiles] = useState<Subject | null>(null);

  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(currentDayOfWeek);
  // Vista al abrir: la que el estudiante eligió en esta sesión; si no, la de Ajustes
  // ('auto' = Día en el celular y Semana en la PC, ver initialScheduleView)
  const [chosenView, setViewModeState] = useState<ScheduleViewMode>(() => initialScheduleView(settings.defaultScheduleView));
  const canShowHours = useMediaQuery(WIDE_QUERY);
  // Con la ventana angosta, la semana por horas no cabe: se ve en columnas
  const viewMode: ScheduleViewMode = chosenView === 'hours' && !canShowHours ? 'weekly' : chosenView;
  const setViewMode = useCallback((mode: ScheduleViewMode) => {
    setViewModeState(mode);
    rememberSessionView(mode);
  }, []);
  const [isModalOpen, setIsModalOpen] = useState(false);
  // Página «Clima», que se abre desde la cabecera o desde la cápsula de un día (ADR 052)
  const [isWeatherOpen, setIsWeatherOpen] = useState(false);
  const openWeather = useCallback(() => setIsWeatherOpen(true), [setIsWeatherOpen]);
  const [editingSlot, setEditingSlot] = useState<ScheduleSlot | undefined>(undefined);
  const [newSlotTime, setNewSlotTime] = useState<{ start: string; end: string } | undefined>(undefined);
  const [slotToDelete, setSlotToDelete] = useState<ScheduleSlot | null>(null);
  // PC: «Próximos en tu agenda» sube junto al resumen del día (en el teléfono queda al final)
  const isWide = useMediaQuery('(min-width: 1024px)');
  const wideHeader = useWideHeader();
  // Desde 768 px ya se ve la semana entera: la jornada va en una franja para no empujarla abajo
  const showsStrip = useMediaQuery('(min-width: 768px)');
  // PC: el resumen de arriba va en una franja para que la semana se vea sin bajar; se despliega con su flecha
  const [summaryExpanded, setSummaryExpandedState] = useState(() => getBoolPref(SUMMARY_EXPANDED_KEY, false));
  const setSummaryExpanded = useCallback((expanded: boolean) => {
    setSummaryExpandedState(expanded);
    setBoolPref(SUMMARY_EXPANDED_KEY, expanded);
  }, []);


  useEffect(() => {
    onEditorActiveChange?.(isModalOpen || isWeatherOpen);
    return () => {
      onEditorActiveChange?.(false);
    };
  }, [isModalOpen, isWeatherOpen, onEditorActiveChange]);

  // El formulario empieza arriba, aunque se abra desde el final de la semana; al salir se vuelve a donde se estaba
  const scrollBeforeForm = useRef(0);
  useLayoutEffect(() => {
    if (!isModalOpen) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    return () => {
      const top = scrollBeforeForm.current;
      requestAnimationFrame(() => window.scrollTo({ top, behavior: 'instant' }));
    };
  }, [isModalOpen]);

  const handleOpenCreate = useCallback((day?: DayOfWeek, time?: { start: string; end: string }) => {
    if (day) setSelectedDay(day);
    setNewSlotTime(time);
    scrollBeforeForm.current = window.scrollY;
    setEditingSlot(undefined);
    setIsModalOpen(true);
  }, []);

  const handleOpenEdit = useCallback((slot: ScheduleSlot) => {
    setEditingSlot(slot);
    scrollBeforeForm.current = window.scrollY;
    setIsModalOpen(true);
  }, []);

  // Avisos breves (clase guardada o eliminada). El propio aviso se oculta solo
  const [toast, setToast] = useState<{ text: string; action?: ToastAction } | null>(null);

  /** «Cálculo Diferencial»: para que el aviso diga de qué clase habla. */
  const subjectNameOf = (subjectId: string) => getSubjectById(subjectId)?.name ?? 'La clase';

  const handleSubmit = async (dtos: CreateScheduleSlotDTO[]) => {
    const [first] = dtos;
    const name = subjectNameOf(first.subjectId);
    if (editingSlot) {
      await updateSlot(editingSlot.id, first);
      setToast({ text: `Clase de ${name} actualizada.` });
    } else {
      await addSlots(dtos);
      setToast({
        text:
          dtos.length > 1
            ? `Se agregaron ${dtos.length} clases de ${name}.`
            : `Se agregó ${name}: ${DAY_NAMES[first.dayOfWeek].toLowerCase()}, ${timeFormatter.range(first.startTime, first.endTime)}.`,
      });
    }
    // La vista Día se queda en un día donde se vea lo que se acaba de guardar
    if (!dtos.some((dto) => dto.dayOfWeek === selectedDay)) setSelectedDay(first.dayOfWeek);
    setIsModalOpen(false);
  };

  const confirmDelete = async (slot: ScheduleSlot) => {
    await removeSlot(slot.id);
    setSlotToDelete(null);
    // Si se borró desde su propio formulario de edición, se vuelve al horario
    if (editingSlot?.id === slot.id) setIsModalOpen(false);
    setToast({
      text: `Clase de ${subjectNameOf(slot.subjectId)} del ${DAY_NAMES[slot.dayOfWeek].toLowerCase()} eliminada.`,
      action: { label: 'Deshacer', onClick: () => void restoreSlot(slot) },
    });
  };

  // Días a mostrar: el rango de Ajustes más los días con clases (ver utils/visibleDays.ts)
  const displayedDays = useMemo(
    () => getDisplayedDays(settings.visibleDays, slots.map((slot) => slot.dayOfWeek)),
    [slots, settings.visibleDays]
  );
  // Día activo de la vista por día: si el elegido (hoy, al abrir) no se muestra, el siguiente visible
  const activeDay = resolveVisibleDay(selectedDay, displayedDays);

  // Fecha de cada día de esta semana (lunes = 1), en hora local: el número de la tira y el pronóstico
  const todayDateKey = pulse.todayDateKey;
  const weekDates = useMemo(() => {
    const dates = {} as Record<DayOfWeek, { key: string; dayOfMonth: number; holiday?: string }>;
    ([1, 2, 3, 4, 5, 6, 7] as const).forEach((day) => {
      const key = addDaysToKey(todayDateKey, day - currentDayOfWeek);
      dates[day] = { key, dayOfMonth: Number(key.slice(8)), holiday: holidayOn(events, key)?.title };
    });
    return dates;
  }, [todayDateKey, currentDayOfWeek, events]);

  /** «Libre», «3 clases» o «Día libre» si la agenda lo dice, aunque el horario tenga clases. */
  const dayLabel = (day: DayOfWeek, count: number) => (weekDates[day].holiday ? 'Día libre' : classCountLabel(count));

  /** Las clases de un día, en orden y con todo lo que muestran sus tarjetas: lo mismo en Semana y en Día. */
  const classesOf = (day: DayOfWeek): ClassCardInfo[] =>
    slots
      .filter((slot) => slot.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .map((slot, index, list) => {
        const subject = getSubjectById(slot.subjectId);
        const isToday = day === currentDayOfWeek;
        const isVirtual = isSlotVirtual(slot);
        const state: ClassState = weekDates[day].holiday
          ? 'off'
          : isToday && nowTimeString >= slot.startTime && nowTimeString < slot.endTime
            ? 'now'
            : isToday && nowTimeString >= slot.endTime
              ? 'done'
              : pulse.nextClass?.slot.id === slot.id && pulse.nextClass.dateKey === weekDates[day].key
                ? 'next'
                : null;
        const previous = index > 0 ? list[index - 1] : null;
        const free = previous ? minutesOf(slot.startTime) - minutesOf(previous.endTime) : 0;
        const platform = isVirtual ? meetingPlatform(slot.virtualLink) ?? describeSlotLocation(slot) : null;
        return {
          slot,
          subject,
          professor: getProfessorById(slot.professorId ?? subject?.professorId),
          isVirtual,
          place: isVirtual ? `Virtual${platform ? ` · ${platform}` : ''}` : describeSlotLocation(slot),
          meeting: classMeeting(slot),
          state,
          progress: state === 'now' && pulse.currentClass?.slot.id === slot.id ? pulse.currentClass : null,
          freeBefore: free >= MIN_FREE_GAP_MINUTES ? free : 0,
          previousEnd: previous?.endTime ?? null,
        };
      });
  const dayClasses = classesOf(activeDay);

  const cardActions: ClassCardActions = {
    onOpenSubject: onOpenSubjectDetail,
    onTakeNote: onNavigateToNotes ? (subjectId) => onNavigateToNotes(subjectId, 'compose') : undefined,
    onOpenFiles: setSubjectForFiles,
    onJoin: (meeting) => void openExternalUrl(meeting.url),
    onEdit: handleOpenEdit,
    onDelete: setSlotToDelete,
  };

  // Detección y control de scroll horizontal para vista semanal
  const weeklyScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = weeklyScrollRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const hasScroll = el.scrollWidth > el.clientWidth + 6;
    setCanScrollLeft(hasScroll && el.scrollLeft > 10);
    setCanScrollRight(hasScroll && el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  }, []);

  useEffect(() => {
    const el = weeklyScrollRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);
    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [checkScroll, displayedDays, viewMode]);

  useEffect(() => {
    if (viewMode !== 'weekly') return;
    const el = weeklyScrollRef.current;
    const today = el?.querySelector<HTMLElement>('[data-today]');
    if (!el || !today || el.scrollWidth <= el.clientWidth) return;
    el.scrollLeft = Math.max(0, today.offsetLeft - el.offsetLeft - 8);
  }, [viewMode]);

  const scrollWeekly = (direction: 'left' | 'right') => {
    const el = weeklyScrollRef.current;
    if (!el) return;
    const scrollAmount = direction === 'left' ? -250 : 250;
    el.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  };

  // Confirmación para quitar una clase (desde el menú ⋮ de una tarjeta o desde «Editar clase»)
  const deleteSlotDialog = (
    <DeleteSlotDialog
      slot={slotToDelete}
      subjectName={slotToDelete ? getSubjectById(slotToDelete.subjectId)?.name : undefined}
      onCancel={() => setSlotToDelete(null)}
      onConfirm={confirmDelete}
    />
  );

  // Vista de Edición / Creación Dedicada a Pantalla Completa
  if (isModalOpen) {
    return (
      <div className="w-full pb-8">
        <ErrorBoundary
          fallbackTitle="Error al abrir el formulario de la clase"
          onReset={() => setIsModalOpen(false)}
        >
          <ScheduleSlotForm
            key={editingSlot?.id || 'new-slot'}
            initialData={editingSlot}
            defaultDay={activeDay}
            defaultTime={newSlotTime}
            onSubmit={handleSubmit}
            onCancel={() => setIsModalOpen(false)}
            onDelete={editingSlot ? () => setSlotToDelete(editingSlot) : undefined}
          />
        </ErrorBoundary>
        {deleteSlotDialog}
      </div>
    );
  }

  if (isWeatherOpen) {
    // En un día libre no hay clases a las que ir: ni su clima ni el paraguas
    return <WeatherPage slots={pulse.holiday ? [] : slots} subjects={subjects} onBack={() => setIsWeatherOpen(false)} />;
  }

  // Quien empieza: en vez de una semana en blanco, un solo recuadro que dice qué hacer (ADR 053)
  const isEmpty = !isLoading && slots.length === 0;
  const semesterName = settings.semesterName.trim();
  const semesterLabel = /^semestre\b/i.test(semesterName) ? semesterName : `Semestre ${semesterName}`;

  // En la PC, la próxima clase y lo que sigue en la agenda van dentro de la cabecera y la semana sube una fila
  // (ADR 066). El resumen completo, si se abre, baja debajo
  const summaryInHeader = wideHeader && !isEmpty && Boolean(pulse.currentClass ?? pulse.nextClass);
  const pulseSummary = (strip: boolean) => (
    <CampusPulseBento
      pulse={pulse}
      onTakeNote={cardActions.onTakeNote}
      onOpenSubject={onOpenSubjectDetail}
      onJoin={cardActions.onJoin}
      strip={strip}
      expanded={summaryExpanded}
      onExpandedChange={showsStrip ? setSummaryExpanded : undefined}
    />
  );
  const upcoming = (strip: boolean) =>
    isWide && onOpenAgendaDay && onOpenAgenda && (
      <AgendaUpcomingStrip strip={strip} onOpenDay={onOpenAgendaDay} onOpenEvent={onOpenAgendaEvent} onOpenAgenda={onOpenAgenda} />
    );

  return (
    <div className="glass-legible flex flex-col gap-3 sm:gap-3.5">
      {/* 1. CABECERA COMÚN (ADR 020): Semana | Día siempre a la vista; «Compartir» delineado y
          «Nueva clase», la única acción rellena, en el color de Horario (el mismo de su botón flotante) */}
      <SectionHeader
        areaColor={AREA_COLOR.schedule}
        greeting
        title="Horario"
        subtitle={
          slots.length === 0
            ? 'Tus clases de la semana, con aula y docente.'
            : [semesterName && semesterLabel, classCountLabel(slots.length), `${formatDuration(weeklyMinutes(slots))} por semana`].filter(Boolean).join(' · ')
        }
        // El clima de ahora, en la primera pantalla de la app (ADR 052), junto al título. Tocarlo abre el
        // pronóstico completo
        notch={<WeatherNowPiece variant="notch" todayKey={todayDateKey} onOpen={openWeather} />}
        tools={
          summaryInHeader ? (
            <>
              {pulseSummary(true)}
              {upcoming(true)}
            </>
          ) : undefined
        }
        data={<WeatherNowPiece variant="header" todayKey={todayDateKey} onOpen={openWeather} />}
        badge={
          settings.cardSurfaceStyle === 'soft' ? undefined : (
            <WeatherNowPiece variant="chip" todayKey={todayDateKey} onOpen={openWeather} />
          )
        }
        controls={
          isEmpty ? undefined : <SegmentedControl
            value={viewMode}
            onChange={setViewMode}
            ariaLabel="Ver el horario por"
            // En el teléfono va junto a «Compartir»: sin íconos para que quepan los dos
            className={`w-full soft:w-36 max-sm:soft:[&_svg]:hidden ${canShowHours ? 'sm:w-72 sm:soft:w-72' : 'sm:w-52 sm:soft:w-52'}`}
            tone="tonal"
            options={[
              { value: 'weekly', label: 'Semana', icon: <LayoutGrid className="h-4 w-4" aria-hidden="true" /> },
              ...(canShowHours ? [{ value: 'hours' as const, label: 'Horas', icon: <CalendarRange className="h-4 w-4" aria-hidden="true" /> }] : []),
              { value: 'daily', label: 'Día', icon: <List className="h-4 w-4" aria-hidden="true" /> },
            ]}
          />
        }
        secondary={
          // Abre la hoja inferior unificada «Compartir y pasar datos» (ADR 046)
          <button
            type="button"
            onClick={shareHub.openScheduleMenu}
            aria-label="Compartir, importar o pasar datos"
            className={SECTION_SECONDARY_BUTTON}
          >
            <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Compartir</span>
          </button>
        }
        primary={{
          label: 'Nueva clase',
          icon: <CalendarPlus aria-hidden="true" />,
          onClick: () => handleOpenCreate(activeDay),
          color: AREA_COLOR.schedule,
        }}
      />
      <WhenTabVisible tab="schedule">
      <FabCapsule items={1}>
        {(onRight) => (
          <div className="relative h-12 w-12">
            <button
              type="button"
              onClick={shareHub.openScheduleMenu}
              aria-label="Compartir y pasar datos"
              aria-haspopup="dialog"
              style={areaStyle(AREA_COLOR.schedule)}
              className={capsuleButtonClass(onRight, false)}
            >
              <span className={CAPSULE_ICON_CLASS}>
                <Share2 />
              </span>
            </button>
          </div>
        )}
      </FabCapsule>
      </WhenTabVisible>

      {/* Saludo de temporada (Navidad y Año Nuevo): una píldora fina bajo la cabecera, visible sin estorbar.
          En pantallas anchas va en la cabecera (SectionHeader) */}
      <SeasonalGreeting className="xl:hidden" />

      {/* 2. CAMPUS PULSE: clase en curso, próxima clase y resumen de la jornada en tiempo real.
          En PC (>= 1024 px) va junto a «Próximos en tu agenda», que en el teléfono queda al final */}
      {/* Las dos tarjetas a la misma altura, con la columna lateral del mismo ancho que en Agenda y Estudio */}
      {(!summaryInHeader || summaryExpanded) && (
      <div className={`${SECTION_SPLIT_CLASS} lg:items-stretch`}>
        {isEmpty ? (
          <EmptyState
            icon={<CalendarPlus />}
            title="Arma tu horario"
            description="Agrega tus clases una sola vez: aquí verás la de ahora y la que sigue, y podrás recibir un aviso antes de cada una."
            className="flex flex-col items-center justify-center"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => handleOpenCreate(activeDay)} icon={<Plus className="h-4 w-4" />} className="min-h-10">
                  Agregar mi primera clase
                </Button>
                <Button variant="outline" size="sm" onClick={shareHub.openScheduleMenu} icon={<Share2 className="h-4 w-4" />} className="min-h-10">
                  Recibir un horario
                </Button>
              </div>
            }
          />
        ) : (
          pulseSummary(showsStrip && !summaryExpanded)
        )}
        {upcoming(!summaryExpanded && !isEmpty)}
      </div>
      )}

      {/* 3. SELECTOR DE DÍAS (solo en la vista Día: en Semana se ve toda la semana a la vez) */}
      <div className={viewMode !== 'daily' || isEmpty ? 'hidden' : 'block'}>
        {/* Cada día es su propia píldora sobre el papel tapiz (ADR 021): nombre, número del día y
            cuántas clases tiene; el elegido en el color principal */}
        <ScrollRow className="flex items-stretch gap-1.5 sm:gap-2 overflow-x-auto custom-scrollbar p-0.5" role="group" aria-label="Día del horario">
          {displayedDays.map((day) => {
            const weekday = day as DayOfWeek;
            const isSelected = activeDay === day;
            const isToday = currentDayOfWeek === day;
            const count = slots.filter((s) => s.dayOfWeek === day).length;
            const countLabel = weekDates[weekday].holiday ? 'Libre' : classCountLabel(count);

            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(weekday)}
                aria-pressed={isSelected}
                aria-label={`${DAY_NAMES[weekday]} ${weekDates[weekday].dayOfMonth}${isToday ? ', hoy' : ''}: ${countLabel}`}
                className={`relative flex min-w-[48px] flex-1 cursor-pointer flex-col items-center gap-1 rounded-3xl border px-1 py-2 text-center transition-[transform,background-color] duration-150 ease-out active:scale-95 sm:min-w-[68px] sm:py-2.5 ${
                  isSelected
                    ? 'border-transparent bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-xs'
                    : 'md-card border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)]'
                }`}
              >
                {isToday && (
                  <span
                    aria-hidden="true"
                    className={`absolute right-2 top-2 h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-[var(--color-md-on-primary)]' : 'bg-[var(--color-md-primary)]'
                    }`}
                  />
                )}
                <span
                  className={`text-11px font-semibold leading-none sm:text-xs ${
                    isSelected ? 'text-[var(--color-md-on-primary)]' : 'text-[var(--color-md-on-surface-variant)]'
                  }`}
                >
                  {SHORT_DAY_NAMES[weekday]}
                </span>
                <span className="text-lg font-black leading-none tabular-nums sm:text-xl">{weekDates[weekday].dayOfMonth}</span>
                <span
                  className={`text-11px leading-none ${
                    isSelected ? 'font-bold text-[var(--color-md-on-primary)]' : 'text-[var(--color-md-on-surface-variant)]'
                  }`}
                >
                  {countLabel}
                </span>
              </button>
            );
          })}
        </ScrollRow>
      </div>

      {/* 4. VISTA SEMANAL (Contenedor Compacto de Alta Densidad) */}
      {viewMode === 'weekly' && !isEmpty && (
        // Sin caja alrededor (ADR 021): cada día es su propia tarjeta sobre el papel tapiz
        <div className="relative w-full">
          {/* Más días a un lado: flechas sobre la propia cuadrícula (ley de proximidad), no en la cabecera.
              Van en la fila de los nombres, donde la columna del borde ya está cortada */}
          {(['left', 'right'] as const).map((side) =>
            (side === 'left' ? canScrollLeft : canScrollRight) ? (
              <ScrollArrow
                key={side}
                direction={side}
                onClick={() => scrollWeekly(side)}
                label={side === 'left' ? 'Ver los días anteriores' : 'Ver los días siguientes'}
                className={`top-2.5 hidden sm:flex ${side === 'left' ? 'left-2' : 'right-2'}`}
              />
            ) : null,
          )}
          {/* En el celular: las mismas columnas de la PC, de 240 px, que se deslizan con el dedo y
              encajan día por día (snap); en la PC (>= 768 px), la cuadrícula de siempre */}
          <div
            ref={weeklyScrollRef}
            className="-mx-1 overflow-x-auto px-1 pb-2 pt-0.5 custom-scrollbar snap-x snap-mandatory scroll-px-1 md:snap-none"
          >
            <div
              className={`flex w-full gap-2 md:grid md:gap-2.5 ${
                displayedDays.length === 7
                  ? 'md:min-w-[1200px] xl:min-w-0 md:grid-cols-7'
                  : displayedDays.length === 6
                  ? 'md:min-w-[1080px] xl:min-w-0 md:grid-cols-6'
                  : 'md:min-w-[860px] lg:min-w-0 md:grid-cols-5'
              }`}
            >
              {displayedDays.map((day) => {
                const dayList = classesOf(day);
                const isToday = currentDayOfWeek === day;

                return (
                  <section
                    key={day}
                    data-today={isToday || undefined}
                    aria-label={`${DAY_NAMES[day]}${isToday ? ', hoy' : ''}: ${dayLabel(day, dayList.length)}`}
                    className="flex w-[240px] min-w-[240px] shrink-0 snap-start flex-col gap-2 rounded-[24px] border border-[var(--color-md-outline-variant)]/60 bg-[var(--md-card-surface)] p-2 shadow-2xs transition-colors soft:border-transparent soft:shadow-[var(--md-elevation-soft)] md:w-auto md:min-w-0 md:shrink"
                  >
                    {/* Encabezado del día (ADR 021): la misma píldora con fecha que la tira de la vista Día,
                        en el color principal si es hoy; el nombre y cuántas clases; botón de icono para agregar */}
                    <header className="flex items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`flex w-11 shrink-0 flex-col items-center gap-0.5 rounded-2xl py-1.5 ${
                            isToday
                              ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                              : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)]'
                          }`}
                        >
                          <span className="text-11px font-semibold leading-none opacity-80">{SHORT_DAY_NAMES[day as DayOfWeek]}</span>
                          <span className="text-base font-black leading-none tabular-nums">{weekDates[day as DayOfWeek].dayOfMonth}</span>
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-[var(--color-md-on-surface)] md:max-lg:text-13px">
                            {/* En columnas angostas basta «Hoy»: la fecha de al lado ya dice el día */}
                            {isToday ? <>Hoy<span className="md:max-xl:hidden">, {DAY_NAMES[day].toLowerCase()}</span></> : DAY_NAMES[day]}
                          </h3>
                          <p className={`truncate text-13px ${weekDates[day as DayOfWeek].holiday ? 'font-semibold text-[var(--color-md-error)]' : 'text-[var(--color-md-on-surface-variant)]'}`}>
                            {dayLabel(day, dayList.length)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenCreate(day)}
                        aria-label={`Agregar clase el ${DAY_NAMES[day]}`}
                        title={`Agregar clase el ${DAY_NAMES[day]}`}
                        className="hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-md-primary)] transition-colors duration-150 hover:bg-[var(--color-md-primary)]/10 active:bg-[var(--color-md-primary)]/15"
                      >
                        <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
                      </button>
                    </header>
                    {/* El pronóstico de ese día, si lo hay */}
                    <WeatherDayBadge
                      dateKey={weekDates[day as DayOfWeek].key}
                      dayName={DAY_NAMES[day]}
                      onOpen={openWeather}
                      className="-mt-0.5 self-start px-1"
                    />

                    {/* Clases del día */}
                    <div className="flex min-h-[160px] flex-1 flex-col gap-2">
                      {dayList.length === 0 ? (
                        // Dice lo que hace al tocarlo; que el día está libre ya lo dice su encabezado
                        <button
                          type="button"
                          onClick={() => handleOpenCreate(day)}
                          aria-label={`Agregar clase el ${DAY_NAMES[day].toLowerCase()}`}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--color-md-outline-variant)] px-2 py-8 text-xs font-semibold text-[var(--color-md-on-surface-variant)] transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.04] soft:rounded-3xl soft:border-transparent soft:bg-[var(--color-md-on-surface)]/[0.04] soft:hover:bg-[var(--color-md-on-surface)]/[0.07]"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Agregar clase
                        </button>
                      ) : (
                        dayList.map((info) => (
                          <React.Fragment key={info.slot.id}>
                            {/* En un día libre no hay huecos que contar */}
                            {info.freeBefore > 0 && info.state !== 'off' && <FreeGap minutes={info.freeBefore} className="soft:bg-[var(--color-md-on-surface)]/[0.05]" />}
                            <WeekClassCard info={info} actions={cardActions} />
                          </React.Fragment>
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {viewMode === 'hours' && !isEmpty && (
        <WeekHoursView
          days={displayedDays}
          today={currentDayOfWeek}
          nowTime={nowTimeString}
          dayOfMonth={(day) => weekDates[day].dayOfMonth}
          holidayOf={(day) => weekDates[day].holiday}
          classesOf={classesOf}
          actions={cardActions}
          onCreateAt={(day, start) => handleOpenCreate(day, start ? blockAt(slots, day, start) : undefined)}
        />
      )}

      {/* 5. VISTA DIARIA (Compacta y Fluida) */}
      <div className={viewMode !== 'daily' || isEmpty ? 'hidden' : 'space-y-2.5'}>
        {/* Encabezado de la lista completa del día (distinto del resumen rápido de arriba) */}
        <div className={LIST_HEADER_CLASS}>
          <h3 className="text-sm font-black text-[var(--color-md-on-surface)] sm:text-base">
            {activeDay === currentDayOfWeek ? `Hoy, ${DAY_NAMES[activeDay].toLowerCase()}` : DAY_NAMES[activeDay]}
          </h3>
          <span className="text-xs font-medium text-[var(--color-md-on-surface-variant)]">
            {dayLabel(activeDay, dayClasses.length)}
          </span>
          <WeatherDayBadge dateKey={weekDates[activeDay].key} dayName={DAY_NAMES[activeDay]} onOpen={openWeather} />
        </div>

        {weekDates[activeDay].holiday && (
          <p className={`flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm soft:rounded-[24px] ${HOLIDAY_BANNER_CLASS}`}>
            <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-bold">{weekDates[activeDay].holiday}</strong>
              {activeDay === currentDayOfWeek ? ': hoy no tienes clases.' : ': ese día no tienes clases.'}
              {dayClasses.length > 0 && ' Debajo está tu horario de siempre.'}
            </span>
          </p>
        )}

        {/* En un día libre sin clases, el aviso de arriba ya lo dice todo */}
        {dayClasses.length === 0 && weekDates[activeDay].holiday ? null : dayClasses.length === 0 ? (
          // Un renglón: el resumen y la tira de días ya dicen que está libre
          <div className="md-card flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[24px] border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] px-4 py-3">
            <Calendar className="h-5 w-5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-sm text-[var(--color-md-on-surface)]">No tienes clases este día.</p>
            {/* Tonal: la acción llena del Horario es «Nueva clase» (ADR 020) */}
            <Button variant="secondary" size="sm" onClick={() => handleOpenCreate(activeDay)} icon={<Plus className="h-4 w-4" />} className="hit-44">
              Agregar clase
            </Button>
          </div>
        ) : (
          <div className={CARD_GRID_CLASS}>
            {dayClasses.map((info) => (
              <React.Fragment key={info.slot.id}>
                {/* El hueco solo en el teléfono, donde la lista es una columna */}
                {info.freeBefore > 0 && info.previousEnd && info.state !== 'off' && (
                  <FreeGap
                    minutes={info.freeBefore}
                    range={timeFormatter.range(info.previousEnd, info.slot.startTime)}
                    className="w-fit justify-self-center shadow-2xs sm:hidden"
                  />
                )}
                <DayClassCard info={info} actions={cardActions} />
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      {/* Próximos en tu agenda: debajo del horario, que es lo principal de esta pestaña */}
      {!isWide && onOpenAgendaDay && onOpenAgenda && <AgendaUpcomingStrip onOpenDay={onOpenAgendaDay} onOpenEvent={onOpenAgendaEvent} onOpenAgenda={onOpenAgenda} />}

      {deleteSlotDialog}

      {/* Archivos de una materia: desde el resumen o desde el pie de cada tarjeta */}
      {subjectForFiles && (
        <Suspense fallback={null}>
          <SubjectDocumentsModal
            subject={subjectForFiles}
            isOpen
            onClose={() => setSubjectForFiles(null)}
          />
        </Suspense>
      )}

      <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="nav" onClose={() => setToast(null)} />

      {/* Botón Flotante Reubicable (FAB) */}
      <WhenTabVisible tab="schedule">
      <DraggableFAB
        colorScheme="schedule"
        onClick={() => handleOpenCreate(activeDay)}
        label="Nueva clase"
        icon={<CalendarPlus className="w-6 h-6 stroke-[2.2]" />}
      />
      </WhenTabVisible>
    </div>
  );
};
