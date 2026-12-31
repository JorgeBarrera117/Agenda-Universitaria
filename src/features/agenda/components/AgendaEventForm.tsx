import React, { useId, useRef, useState } from 'react';
import { useMinuteNow } from '../../../shared/hooks/useMinuteNow';
import { useFormDirty } from '../../../shared/hooks/useFormDirty';
import { Bell, CalendarDays, ChevronDown, Clock, ListChecks, Plus, Repeat, SlidersHorizontal, X } from 'lucide-react';
import { FormField, FormSection, FormSheet, formInputClass } from '../../../shared/components/form';
import { M3Select } from '../../../shared/components/M3Select';
import { DatePickerField } from '../../../shared/components/pickers/DatePickerField';
import { TimePickerField } from '../../../shared/components/pickers/TimePickerField';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { DetailChip, DetailHero, DetailIconTile } from '../../../shared/components/detail/DetailKit';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { mediumDateLabel } from '../../../shared/utils/calendarDates';
import type { ScheduleSlot } from '../../schedule/types';
import type { Subject } from '../../subjects/types';
import {
  AGENDA_ALERT_LABEL,
  AGENDA_DEFAULT_LEAD,
  AGENDA_EVENT_TYPES,
  AGENDA_TYPE_LABEL,
  AGENDA_REPEAT_MAX,
  AGENDA_STUDY_LABEL,
  AGENDA_STUDY_LEADS,
  AGENDA_YEARLY_TYPES,
  type AgendaAlertLead,
  type AgendaChecklistItem,
  type AgendaDailyReminder,
  type AgendaRepeat,
  type AgendaStudyLead,
  type AgendaEvent,
  type AgendaEventType,
  type CreateAgendaEventDTO,
  AGENDA_LIMITS,
} from '../types';
import { storedDone } from '../utils/agendaCompletion';
import { addDaysToKey, addMonthsToKey, isDateKey, isTimeValue, longDayLabel, nextClassOf, relativeDayLabel, repeatDates } from '../utils/agendaDates';
import { alertFields, alertMoments, alertSummary, cleanDailyReminder, cleanRemindAt, eventAlertLeads } from '../utils/agendaAlerts';
import { AgendaReminderFields } from './AgendaReminderFields';
import { AgendaVoiceCard } from './AgendaVoiceCard';
import { AgendaTypeIcon } from './AgendaTypeIcon';
import { agendaEventColor } from './agendaVisuals';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { SubjectText } from '../../subjects/components/SubjectText';

interface AgendaEventFormProps {
  initialData?: AgendaEvent;
  /** Tipo con que empieza uno nuevo (el filtro puesto o lo elegido en la agenda vacía). */
  defaultType?: AgendaEventType;
  /** Título ya escrito al crear (lo que se tecleó en el buscador general). */
  defaultTitle?: string;
  /** Horario y agenda: para proponer la próxima clase de la materia como fecha. */
  slots: readonly ScheduleSlot[];
  events: readonly AgendaEvent[];
  todayKey: string;
  /** Fecha propuesta para uno nuevo (el día elegido en el calendario o hoy). */
  defaultDate: string;
  subjects: readonly Subject[];
  notificationsEnabled: boolean;
  /** Con `repeat`, se crea en cada fecha de la repetición (solo al crear). */
  onSubmit: (data: CreateAgendaEventDTO, repeat?: AgendaRepeat) => Promise<void>;
  onCancel: () => void;
}

/** Siete tipos no caben como botones en el teléfono: se eligen en un menú desplegable. */
const TYPE_OPTIONS = AGENDA_EVENT_TYPES.map((value) => ({
  value,
  label: AGENDA_TYPE_LABEL[value],
  icon: <AgendaTypeIcon type={value} className="h-4 w-4 shrink-0" />,
}));

const TITLE_HINT: Record<AgendaEventType, string> = {
  task: 'Ej.: Entregar el proyecto',
  exam: 'Ej.: Parcial 2',
  lesson: 'Ej.: Lección de la unidad 3',
  forum: 'Ej.: Foro de discusión',
  birthday: 'Ej.: Cumpleaños de Ana',
  reminder: 'Ej.: Llevar la calculadora',
  holiday: 'Ej.: Carnaval, vacaciones',
};


type RepeatChoice = 'none' | 'day' | 'week' | '2week' | 'month' | 'year';
const REPEAT_CHOICES: readonly RepeatChoice[] = ['none', 'day', 'week', '2week', 'month', 'year'];
const REPEAT_LABEL: Record<RepeatChoice, string> = {
  none: 'No se repite',
  day: 'Cada día',
  week: 'Cada semana',
  '2week': 'Cada 2 semanas',
  month: 'Cada mes',
  year: 'Cada año',
};
const REPEAT_SERIES: Record<Exclude<RepeatChoice, 'none' | 'year'>, Pick<AgendaRepeat, 'unit' | 'every'>> = {
  day: { unit: 'day', every: 1 },
  week: { unit: 'week', every: 1 },
  '2week': { unit: 'week', every: 2 },
  month: { unit: 'month', every: 1 },
};

/** «Hasta» inicial de cada repetición: 2 semanas si es diaria, 8 semanas si es semanal y 6 meses si es mensual. */
const defaultUntil = (choice: RepeatChoice, date: string): string =>
  choice === 'day' ? addDaysToKey(date, 13) : choice === 'month' ? addMonthsToKey(date, 5) : addDaysToKey(date, 7 * 8);

/** Avisos con que empieza un evento nuevo de ese tipo. */
const defaultLeads = (type: AgendaEventType): AgendaAlertLead[] => {
  const lead = AGENDA_DEFAULT_LEAD[type];
  return lead === 'none' ? [] : [lead];
};

/**
 * Formulario de la agenda (mismo FormSheet que los demás formularios): tipo, título, fecha y hora,
 * materia, aviso y notas. Un día libre puede abarcar varios días (vacaciones) y no lleva hora ni aviso.
 */
export const AgendaEventForm: React.FC<AgendaEventFormProps> = ({
  initialData,
  defaultType = 'task',
  defaultTitle = '',
  slots,
  events,
  todayKey,
  defaultDate,
  subjects,
  notificationsEnabled,
  onSubmit,
  onCancel,
}) => {
  const [type, setType] = useState<AgendaEventType>(initialData?.type ?? defaultType);
  const [title, setTitle] = useState(initialData?.title ?? defaultTitle.slice(0, AGENDA_LIMITS.title));
  const [date, setDate] = useState(initialData?.date ?? defaultDate);
  const [endDate, setEndDate] = useState(initialData?.endDate ?? '');
  const [time, setTime] = useState(initialData?.time ?? '');
  /** Hora que puso la ficha «Próxima clase». */
  const [classTime, setClassTime] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState(initialData?.subjectId ?? '');
  const [place, setPlace] = useState(initialData?.place ?? '');
  const [notes, setNotes] = useState(initialData?.notes ?? '');
  const [leads, setLeads] = useState<AgendaAlertLead[]>(() =>
    initialData ? eventAlertLeads(initialData) : defaultLeads(defaultType)
  );
  const [remindTouched, setRemindTouched] = useState(Boolean(initialData));
  const [remindAt, setRemindAt] = useState<string[]>(() => cleanRemindAt(initialData?.remindAt ?? []));
  const [daily, setDaily] = useState<AgendaDailyReminder | null>(() => cleanDailyReminder(initialData?.dailyReminder) ?? null);
  const [sound, setSound] = useState<string | undefined>(initialData?.sound);
  const [checklist, setChecklist] = useState<AgendaChecklistItem[]>(initialData?.checklist ?? []);
  const [newStep, setNewStep] = useState('');
  // Repaso escalonado propuesto para los exámenes nuevos: 3 días y 1 día antes
  const [study, setStudy] = useState<AgendaStudyLead[]>(initialData ? initialData.study ?? [] : ['3d', '1d']);
  const [repeatChoice, setRepeatChoice] = useState<RepeatChoice>(initialData?.yearly || (!initialData && defaultType === 'birthday') ? 'year' : 'none');
  const [repeatTouched, setRepeatTouched] = useState(Boolean(initialData));
  const [repeatUntil, setRepeatUntil] = useState(() => addDaysToKey(initialData?.date ?? defaultDate, 7 * 8));
  const [untilTouched, setUntilTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Error del título: junto al campo, anunciado y con el foco en él (no en el aviso flotante)
  const [titleError, setTitleError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  // Al crear, a la vista solo lo que hace falta (qué, cuándo y materia); al editar, todo
  const [showMore, setShowMore] = useState(Boolean(initialData));
  const morePanelId = useId();
  const isSoft = useAppSettings().settings.cardSurfaceStyle === 'soft';

  const isHoliday = type === 'holiday';
  // Cada año: solo cumpleaños y recordatorios, y se puede cambiar al editar. Las demás repeticiones
  // crean una fecha por vez, así que solo se eligen al crear (un cumpleaños no se repite cada semana)
  const canYearly = AGENDA_YEARLY_TYPES.includes(type);
  const canSeries = !initialData && !isHoliday && type !== 'birthday';
  const repeatOptions = REPEAT_CHOICES.filter((choice) =>
    choice === 'none' ? true : choice === 'year' ? canYearly : canSeries
  );
  const repeatValue: RepeatChoice = repeatOptions.includes(repeatChoice) ? repeatChoice : 'none';
  const seriesRepeat = repeatValue !== 'none' && repeatValue !== 'year' ? REPEAT_SERIES[repeatValue] : null;
  const repeatCount =
    seriesRepeat && isDateKey(date) && isDateKey(repeatUntil)
      ? repeatDates(date, seriesRepeat, repeatUntil, AGENDA_REPEAT_MAX).length
      : 0;

  /** Los pasos con el que quedó escrito en el campo: al guardar sin tocar «+» no se pierde (Postel). */
  const stepsWithPending = (): AgendaChecklistItem[] => {
    const text = newStep.trim();
    if (!text || checklist.length >= AGENDA_LIMITS.steps) return checklist;
    return [...checklist, { id: crypto.randomUUID(), text: text.slice(0, AGENDA_LIMITS.step), done: false }];
  };
  const addStep = () => {
    if (!newStep.trim() || checklist.length >= AGENDA_LIMITS.steps) return;
    setChecklist(stepsWithPending());
    setNewStep('');
  };

  // Fechas a un toque: hoy, mañana y la próxima clase de la materia, que es cuando se suele entregar (Tesler)
  const nextClass = !isHoliday && type !== 'birthday' && subjectId ? nextClassOf(subjectId, slots, events, todayKey) : null;
  const tomorrow = addDaysToKey(todayKey, 1);
  const quickDates: { key: string; label: string; date: string; time?: string }[] = [
    { key: 'today', label: 'Hoy', date: todayKey },
    // Si la próxima clase es mañana, una sola ficha: dos iguales encendidas confunden
    ...(nextClass?.date === tomorrow ? [] : [{ key: 'tomorrow', label: 'Mañana', date: tomorrow }]),
    ...(nextClass
      ? [{ key: 'class', label: `Próxima clase: ${relativeDayLabel(nextClass.date, todayKey).toLowerCase()}`, date: nextClass.date, time: nextClass.slot.startTime }]
      : []),
  ];

  const toggleStudy = (lead: AgendaStudyLead) =>
    setStudy((prev) => (prev.includes(lead) ? prev.filter((l) => l !== lead) : AGENDA_STUDY_LEADS.filter((l) => l === lead || prev.includes(l))));
  const timeFormatter = useTimeFormatter();
  const now = useMinuteNow();
  const activeSubjects = subjects.filter((s) => !s.isArchived || s.id === subjectId);

  const changeType = (next: AgendaEventType) => {
    setType(next);
    // Mientras el estudiante no elija un aviso, se ajusta al tipo
    if (!remindTouched) setLeads(defaultLeads(next));
    // Un cumpleaños nuevo se repite cada año, salvo que el estudiante ya eligiera otra cosa
    if (!repeatTouched) setRepeatChoice(next === 'birthday' ? 'year' : 'none');
  };

  // ¿Salir sin guardar? solo si cambió algo desde que se abrió (bitácora, entrada 8)
  const isDirty = useFormDirty({ type, title, date, endDate, time, subjectId, place, notes, leads, remindAt, daily, sound, checklist, newStep, study, repeatChoice });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleError('Escribe un título.');
      titleRef.current?.focus();
      return;
    }
    if (!isDateKey(date)) {
      setError('Elige una fecha válida.');
      return;
    }
    if (isHoliday && endDate && (!isDateKey(endDate) || endDate < date)) {
      setError('El último día no puede ser anterior al primero.');
      return;
    }
    if (!isHoliday && time && !isTimeValue(time)) {
      setError('La hora no es válida.');
      return;
    }
    if (seriesRepeat && repeatCount < 2) {
      setError('Para repetirlo, elige una fecha «Hasta» que deje al menos dos fechas.');
      return;
    }
    const steps = stepsWithPending();
    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit({
        type,
        title: title.trim(),
        date,
        endDate: isHoliday && endDate && endDate > date ? endDate : undefined,
        time: !isHoliday && time ? time : undefined,
        subjectId: !isHoliday && subjectId ? subjectId : undefined,
        place: type === 'exam' && place.trim() ? place.trim() : undefined,
        notes: notes.trim() || undefined,
        ...(isHoliday ? { remind: 'none' as const, reminders: undefined } : alertFields(leads)),
        remindAt: !isHoliday && !seriesRepeat && remindAt.length ? cleanRemindAt(remindAt) : undefined,
        dailyReminder: !isHoliday && daily ? daily : undefined,
        sound: isHoliday ? undefined : sound,
        yearly: repeatValue === 'year' ? true : undefined,
        done: storedDone(type, initialData?.done),
        checklist: type === 'task' && steps.length ? steps : undefined,
        study: type === 'exam' && study.length ? study : undefined,
        seriesId: initialData?.seriesId,
      }, seriesRepeat ? { ...seriesRepeat, until: repeatUntil } : undefined);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
      setIsSubmitting(false);
    }
  };

  // Vista previa: la misma tarjeta de identidad que tendrá su ficha, al día con lo que se escribe
  const previewAlertsText = isHoliday
    ? null
    : alertSummary(
        { ...alertFields(leads), remindAt, dailyReminder: daily ?? undefined } as AgendaEvent,
        AGENDA_ALERT_LABEL
      );
  // Lo que se eligió para avisar, ¿todavía puede llegar? (una tarea para hoy con «1 día antes» no avisaría)
  const hasAlerts = leads.length > 0 || remindAt.length > 0 || daily !== null;
  const alertsAllPast =
    hasAlerts &&
    !isHoliday &&
    isDateKey(date) &&
    !initialData?.done &&
    alertMoments(
      { type, date, time: time || undefined, ...alertFields(leads), remindAt, dailyReminder: daily ?? undefined, yearly: repeatValue === 'year' || undefined } as AgendaEvent,
      now
    ).length === 0;
  // En la vista previa, con mayúscula inicial («1 día antes +1», «Cada día»); un aviso que ya pasó no se promete
  const alertsTooLate = alertsAllPast && !seriesRepeat;
  const previewAlerts = previewAlertsText ? previewAlertsText.charAt(0).toUpperCase() + previewAlertsText.slice(1) : null;
  // Lo que hay dentro de «Más opciones», en una línea
  const moreSummary = [
    isHoliday ? null : alertsTooLate ? 'Sin aviso a tiempo' : previewAlerts ? `Aviso: ${previewAlertsText}` : 'Sin aviso',
    type === 'task' ? (checklist.length > 0 ? `${checklist.length} ${checklist.length === 1 ? 'paso' : 'pasos'}` : 'pasos') : null,
    notes.trim() ? 'con notas' : 'notas',
    repeatValue === 'none' ? (repeatOptions.length > 1 ? 'repetición' : null) : REPEAT_LABEL[repeatValue].toLowerCase(),
  ]
    .filter(Boolean)
    .join(' · ');
  const previewSubject = !isHoliday && subjectId ? subjects.find((s) => s.id === subjectId) : undefined;
  const previewColor = agendaEventColor({ type, subjectId: isHoliday ? undefined : subjectId || undefined }, subjects);
  const previewDate = isDateKey(date)
    ? isHoliday && isDateKey(endDate) && endDate > date
      ? `${mediumDateLabel(date)} – ${mediumDateLabel(endDate)}`
      : mediumDateLabel(date)
    : null;
  const preview = (
    <DetailHero
      compact
      color={previewColor}
      leading={
        <DetailIconTile color={previewColor} size="md">
          <AgendaTypeIcon type={type} className="h-6 w-6" />
        </DetailIconTile>
      }
      kicker={<SubjectText text={`${AGENDA_TYPE_LABEL[type]} · ${isHoliday ? 'Sin avisos de clase' : previewSubject?.name ?? 'Personal'}`} subjects={[previewSubject]} />}
      title={title.trim() || <span className="text-[var(--color-md-on-surface-variant)]">Sin título</span>}
      chips={
        <>
          {previewDate && <DetailChip icon={<CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>{previewDate}</DetailChip>}
          {!isHoliday && time && isTimeValue(time) && (
            <DetailChip icon={<Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>{timeFormatter.time(time)}</DetailChip>
          )}
          {previewAlerts && !alertsTooLate && (
            <DetailChip icon={<Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>{previewAlerts}</DetailChip>
          )}
          {repeatValue === 'year' && (
            <DetailChip tone="tonal" icon={<Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>
              Cada año
            </DetailChip>
          )}
          {type === 'task' && checklist.length > 0 && (
            <DetailChip icon={<ListChecks className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>
              {checklist.length} {checklist.length === 1 ? 'paso' : 'pasos'}
            </DetailChip>
          )}
          {repeatCount > 1 && (
            <DetailChip tone="tonal" icon={<Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>
              {repeatCount} fechas
            </DetailChip>
          )}
        </>
      }
    />
  );

  return (
    <FormSheet
      dirty={isDirty}
      discardMessage={`${title.trim() || 'Sin título'} no se guardará en la agenda.`}
      preview={preview}
      title={initialData ? `Editar ${AGENDA_TYPE_LABEL[type].toLowerCase()}` : 'Nuevo en la agenda'}
      onBack={onCancel}
      backLabel="Volver a la agenda"
      onSubmit={handleSubmit}
      submitLabel={initialData ? 'Actualizar' : 'Guardar'}
      isSubmitting={isSubmitting}
      error={error}
      onDismissError={() => setError(null)}
    >
      {/* Qué y cuándo, juntos: lo único que hace falta para guardar (Pareto) */}
      <FormSection>
        <M3Select<AgendaEventType> value={type} onChange={changeType} options={TYPE_OPTIONS} label="Tipo" />
        {isHoliday && (
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">
            Ese día (o esos días) la app no te avisará de tus clases. Útil para feriados, Carnaval o vacaciones.
          </p>
        )}
        <FormField htmlFor="agenda-title" label="Título" required error={titleError}>
          <input
            ref={titleRef}
            id="agenda-title"
            // Al crear se empieza escribiendo: sin un clic de más
            autoFocus={!initialData}
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError) setTitleError(null);
            }}
            aria-required="true"
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? 'agenda-title-error' : undefined}
            placeholder={TITLE_HINT[type]}
            maxLength={AGENDA_LIMITS.title}
            className={`${formInputClass} aria-invalid:border-[var(--color-md-error)]`}
            autoComplete="off"
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField htmlFor="agenda-date" label={isHoliday ? 'Desde' : 'Fecha'} required>
            <DatePickerField id="agenda-date" value={date} onChange={setDate} dialogTitle={isHoliday ? 'Primer día libre' : 'Fecha'} />
          </FormField>
          {isHoliday ? (
            <FormField htmlFor="agenda-end" label="Hasta (opcional)">
              <DatePickerField
                id="agenda-end"
                value={endDate}
                min={date}
                onChange={setEndDate}
                allowClear
                placeholder="Solo un día"
                dialogTitle="Último día libre"
              />
            </FormField>
          ) : (
            <FormField htmlFor="agenda-time" label="Hora (opcional)">
              <TimePickerField id="agenda-time" value={time} onChange={setTime} allowClear placeholder="Sin hora" />
            </FormField>
          )}
        </div>

        {!isHoliday && type !== 'birthday' && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Fechas rápidas">
            {quickDates.map((option) => (
              <ChoiceChip
                key={option.key}
                on="card"
                selected={date === option.date}
                onClick={() => {
                  setDate(option.date);
                  // La hora de la clase entra y sale con su ficha; la que escribió el estudiante no se toca
                  if (option.time && !time) {
                    setTime(option.time);
                    setClassTime(option.time);
                  } else if (!option.time && classTime && time === classTime) {
                    setTime('');
                    setClassTime(null);
                  }
                }}
              >
                {option.label}
              </ChoiceChip>
            ))}
          </div>
        )}

        {type === 'exam' && (
          <FormField htmlFor="agenda-place" label="Aula o lugar (opcional)">
            <input
              id="agenda-place"
              type="text"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="Ej.: Aula 204"
              maxLength={AGENDA_LIMITS.place}
              className={formInputClass}
            />
          </FormField>
        )}

        {/* La materia le da su color en la agenda y en el calendario */}
        {!isHoliday && (
          <M3Select<string>
            label="Materia"
            value={subjectId}
            onChange={setSubjectId}
            placeholder="Ninguna (personal)"
            options={[
              { value: '', label: 'Ninguna (personal)' },
              ...activeSubjects.map((s) => ({
                value: s.id,
                label: s.name,
                sublabel: s.code,
                icon: <SubjectBadge icon={s.icon} color={s.color} size="sm" />,
              })),
            ]}
          />
        )}
      </FormSection>

      {/* Lo demás, plegado al crear: su resumen dice qué quedará puesto si no se abre */}
      <div className={isSoft ? 'md-card rounded-[24px] bg-[var(--md-card-surface)] p-1.5' : 'p-1.5'}>
        <button
          type="button"
          onClick={() => setShowMore((open) => !open)}
          aria-expanded={showMore}
          aria-controls={morePanelId}
          className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/5 active:scale-[0.99]"
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">Más opciones</span>
            <span className="line-clamp-2 text-xs text-[var(--color-md-on-surface-variant)]">
              {moreSummary}
            </span>
          </span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)] transition-transform duration-200 ${showMore ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <div id={morePanelId} hidden={!showMore} className={isSoft ? 'space-y-3' : 'divide-y divide-[var(--color-md-outline-variant)]'}>

      {type === 'task' && (
        <FormSection title="Pasos" description="Divide la tarea en partes y márcalas a medida que avanzas.">
          {checklist.length > 0 && (
            <ul className="space-y-1.5">
              {checklist.map((item) => (
                <li key={item.id} className="flex items-center gap-2 rounded-xl bg-[var(--color-md-surface-container)] py-1 pl-3 pr-1">
                  <ListChecks className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                  <span className="min-w-0 flex-1 break-words text-sm">{item.text}</span>
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.filter((i) => i.id !== item.id))}
                    aria-label={`Quitar «${item.text}»`}
                    className="hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input
              type="text"
              value={newStep}
              onChange={(e) => setNewStep(e.target.value)}
              onKeyDown={(e) => {
                // Enter agrega el paso (no envía el formulario)
                if (e.key !== 'Enter') return;
                e.preventDefault();
                addStep();
              }}
              placeholder="Ej.: Buscar bibliografía"
              maxLength={AGENDA_LIMITS.step}
              aria-label="Nuevo paso"
              className={`${formInputClass} min-w-0 flex-1`}
            />
            <button
              type="button"
              onClick={addStep}
              disabled={!newStep.trim()}
              aria-label="Agregar paso"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] transition-opacity disabled:opacity-40"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </FormSection>
      )}

      <FormSection>
        <FormField htmlFor="agenda-notes" label="Notas (opcional)">
          <textarea
            id="agenda-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={AGENDA_LIMITS.notes}
            className={`${formInputClass} resize-y`}
            placeholder="Temas, materiales, qué entregar…"
          />
        </FormField>
      </FormSection>

      {!isHoliday && (
        <AgendaReminderFields
          leads={leads}
          onLeadsChange={(next) => {
            setLeads(next);
            setRemindTouched(true);
          }}
          remindAt={remindAt}
          onRemindAtChange={setRemindAt}
          daily={daily}
          onDailyChange={setDaily}
          eventDate={isDateKey(date) ? date : defaultDate}
          hasTime={Boolean(time)}
          repeating={Boolean(seriesRepeat)}
          notificationsEnabled={notificationsEnabled}
          allPast={alertsTooLate}
          isTask={type === 'task'}
        />
      )}

      {type === 'exam' && (
        <FormSection title="Avisos de repaso" description="Te recordamos estudiar con tiempo, a las 18:00 de esos días.">
          <div className="flex flex-wrap gap-2">
            {AGENDA_STUDY_LEADS.map((lead) => {
              const selected = study.includes(lead);
              return (
                <ChoiceChip key={lead} on="card" selected={selected} onClick={() => toggleStudy(lead)}>
                  {AGENDA_STUDY_LABEL[lead]}
                </ChoiceChip>
              );
            })}
          </div>
        </FormSection>
      )}

      {!isHoliday && (
        <AgendaVoiceCard
          soundId={sound}
          onSoundChange={setSound}
          type={type}
          title={title}
          creating={!initialData}
          hasAlerts={hasAlerts || (type === 'exam' && study.length > 0)}
          notificationsEnabled={notificationsEnabled}
        />
      )}

      {repeatOptions.length > 1 && (
        <FormSection
          title="Se repite"
          description={
            canSeries
              ? 'Para entregas o quices que se repiten: se crea en cada fecha.'
              : 'Cada año pasa sola a la fecha del año siguiente.'
          }
        >
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Se repite">
            {repeatOptions.map((choice) => (
              <ChoiceChip
                key={choice}
                on="card"
                role="radio"
                selected={repeatValue === choice}
                onClick={() => {
                  setRepeatChoice(choice);
                  setRepeatTouched(true);
                  // «Hasta» se ajusta a la repetición mientras el estudiante no lo elija
                  if (!untilTouched && isDateKey(date)) setRepeatUntil(defaultUntil(choice, date));
                }}
              >
                {REPEAT_LABEL[choice]}
              </ChoiceChip>
            ))}
          </div>
          {seriesRepeat && (
            <>
              <FormField htmlFor="agenda-repeat-until" label="Hasta">
                <DatePickerField
                  id="agenda-repeat-until"
                  value={repeatUntil}
                  min={date}
                  onChange={(value) => {
                    setRepeatUntil(value);
                    setUntilTouched(true);
                  }}
                  dialogTitle="Última fecha"
                />
              </FormField>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-md-on-surface-variant)]">
                <Repeat className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                {repeatCount > 1
                  ? `Se creará en ${repeatCount} fechas${repeatCount === AGENDA_REPEAT_MAX ? ' (el máximo)' : ''}.`
                  : 'Elige una fecha «Hasta» posterior.'}
              </p>
            </>
          )}
          {repeatValue === 'year' && isDateKey(date) && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-md-on-surface-variant)]">
              <Repeat className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
              Cada {longDayLabel(date).replace(/^\S+ /, '')}.
            </p>
          )}
        </FormSection>
      )}
      </div>
    </FormSheet>
  );
};
