import React, { useState, useMemo } from 'react';
import { useFormDirty } from '../../../shared/hooks/useFormDirty';
import { Building2, Clock, Laptop, UserX, Timer, AlertCircle, Trash2, CalendarPlus, Plus, X } from 'lucide-react';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { SubjectBadge, SubjectIcon } from '../../subjects/components/SubjectIcon';
import { DetailChip, DetailHero, DetailIconTile } from '../../../shared/components/detail/DetailKit';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { ProfessorAvatar } from '../../professors/components/ProfessorAvatar';
import { M3Switch } from '../../settings/components/SettingsPrimitives';
import { M3Select } from '../../../shared/components/M3Select';
import { TimePickerField } from '../../../shared/components/pickers/TimePickerField';
import {
  FormSheet,
  FormSection,
  FormField,
  SegmentedControl,
  formInputClass,
  type SegmentedOption,
} from '../../../shared/components/form';
import { Button } from '../../../shared/components/atoms';
import { SUBJECT_PRESET_COLORS } from '../../subjects/components/subjectIcons';
import { useSchedule } from '../hooks/useSchedule';
import { formatDuration } from '../utils/duration';
import { isSlotVirtual } from '../utils/slotModality';
import { endTimeForStart, findSlotConflicts, minutesOf, usualDurationMinutes } from '../utils/slotPlanning';
import { DayPicker } from './DayPicker';
import {
  DAY_NAMES,
  SHORT_DAY_NAMES,
  type ScheduleSlot,
  type CreateScheduleSlotDTO,
  type DayOfWeek,
  type ClassModality,
} from '../types';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';

/** Clase nueva desde la ficha de una materia: la materia, su docente y su aula ya elegidos. */
export interface ScheduleSlotPreset {
  subjectId: string;
  professorId?: string;
  classroomDefault?: string;
}

interface ScheduleSlotFormProps {
  initialData?: ScheduleSlot;
  defaultDay?: DayOfWeek;
  preset?: ScheduleSlotPreset;
  /** Texto accesible del botón atrás (depende de dónde se abrió el formulario). */
  backLabel?: string;
  /** Al editar: quitar esta clase del horario (el padre pide confirmación). */
  onDelete?: () => void;
  /** Una clase por día elegido (al editar, siempre una sola). */
  onSubmit: (data: CreateScheduleSlotDTO[]) => Promise<void>;
  onCancel: () => void;
}

interface TimeRange {
  start: string;
  end: string;
}

const VIRTUAL_PRESETS = ['Zoom', 'Microsoft Teams', 'Google Meet', 'Campus Virtual', 'Discord'] as const;

const MODALITY_OPTIONS: SegmentedOption<ClassModality>[] = [
  { value: 'presencial', label: 'Presencial', icon: <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  { value: 'virtual', label: 'Virtual', icon: <Laptop className="h-4 w-4 shrink-0" aria-hidden="true" /> },
];

/** Minutos de clase, o null si falta alguna hora. */
function durationOf(range: TimeRange): number | null {
  return range.start && range.end ? minutesOf(range.end) - minutesOf(range.start) : null;
}

/** Color para una materia creada aquí: el primero de la paleta que aún no usa otra, para distinguirlas. */
function freeSubjectColor(subjects: readonly { color: string }[]): string {
  const used = new Set(subjects.map((subject) => subject.color.toLowerCase()));
  return SUBJECT_PRESET_COLORS.find((color) => !used.has(color.toLowerCase())) ?? SUBJECT_PRESET_COLORS[0];
}

/** Duración en un chip de ayuda M3 (o el aviso si el fin no es posterior al inicio). */
const DurationChip: React.FC<{ range: TimeRange; compact?: boolean }> = ({ range, compact = false }) => {
  const minutes = durationOf(range);
  if (minutes === null) return null;
  const invalid = minutes <= 0;
  return (
    <p
      role="status"
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
        invalid
          ? 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)]'
          : 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
      }`}
    >
      {invalid ? <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" /> : <Timer className="h-3.5 w-3.5" aria-hidden="true" />}
      {invalid ? (compact ? 'Fin antes del inicio' : 'El fin debe ser posterior al inicio') : `${formatDuration(minutes)} de clase`}
    </p>
  );
};

/** «Lunes» para un día; «Lun, Mié y Vie» para varios. */
function describeDays(days: DayOfWeek[]): string {
  if (days.length === 0) return 'Sin días';
  if (days.length === 1) return DAY_NAMES[days[0]];
  const names = days.map((day) => SHORT_DAY_NAMES[day]);
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

export const ScheduleSlotForm: React.FC<ScheduleSlotFormProps> = ({ initialData, defaultDay = 1, preset, backLabel = 'Volver al horario', onDelete, onSubmit, onCancel }) => {
  const { subjects: allSubjects, isLoading: isLoadingSubjects, addSubject, getSubjectById } = useSubjects();
  const { slots } = useSchedule();
  // Solo materias en curso: las archivadas (semestres anteriores) no reciben clases nuevas. Si se
  // edita una clase existente, su materia se mantiene en la lista aunque esté archivada.
  const subjects = useMemo(
    () => allSubjects.filter((s) => !s.isArchived || s.id === initialData?.subjectId || s.id === preset?.subjectId),
    [allSubjects, initialData?.subjectId, preset?.subjectId]
  );
  const { professors } = useProfessors();
  const isEditing = Boolean(initialData);

  // Aula de partida: la de la clase que se edita o, en una clase nueva desde la ficha, la habitual
  const presetClassroom = !initialData ? preset?.classroomDefault?.trim() || '' : '';
  const initialIsVirtual = initialData
    ? isSlotVirtual(initialData)
    : presetClassroom !== '' && isSlotVirtual({ classroom: presetClassroom });

  const [subjectId, setSubjectId] = useState(initialData?.subjectId || preset?.subjectId || '');
  const [professorId, setProfessorId] = useState(initialData?.professorId || preset?.professorId || '');
  const [modality, setModality] = useState<ClassModality>(initialIsVirtual ? 'virtual' : 'presencial');

  // Días y horas. Una clase nueva puede repetirse en varios días: con «mismo horario» todos usan
  // inicio/fin compartidos; si no, cada día tiene los suyos (se rellenan con los compartidos).
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>([initialData?.dayOfWeek || defaultDay]);
  const [sameTime, setSameTime] = useState(true);
  const [sharedTime, setSharedTime] = useState<TimeRange>({
    start: initialData?.startTime || '',
    end: initialData?.endTime || '',
  });
  const [dayTimes, setDayTimes] = useState<Partial<Record<DayOfWeek, TimeRange>>>({});

  // Los campos de ambas modalidades se conservan al alternar, así no se pierde lo escrito
  const [classroom, setClassroom] = useState(!initialIsVirtual ? initialData?.classroom || presetClassroom : '');
  const [building, setBuilding] = useState(!initialIsVirtual ? initialData?.building || '' : '');
  const [virtualPlatform, setVirtualPlatform] = useState(initialIsVirtual ? initialData?.classroom || presetClassroom : '');
  const [virtualLink, setVirtualLink] = useState(
    initialData?.virtualLink || (initialIsVirtual ? initialData?.building || '' : '')
  );

  // Materia nueva sin salir del formulario: así nadie pierde la clase a medio llenar por ir a crearla
  const [wantsNewSubject, setWantsNewSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [isSavingSubject, setIsSavingSubject] = useState(false);
  const noSubjects = !isLoadingSubjects && subjects.length === 0;
  const isCreatingSubject = wantsNewSubject || (noSubjects && !subjectId);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSubject = useMemo(() => getSubjectById(subjectId), [getSubjectById, subjectId]);
  const isMultiDay = selectedDays.length > 1;
  const usesSharedTime = !isMultiDay || sameTime;

  const timeFormatter = useTimeFormatter();
  const timeFor = (day: DayOfWeek): TimeRange => (usesSharedTime ? sharedTime : dayTimes[day] ?? sharedTime);

  const toggleDay = (day: DayOfWeek) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleSameTimeChange = (checked: boolean) => {
    // Al pasar a horarios por día, cada día parte del horario compartido (no hay que reescribirlo)
    if (!checked) {
      setDayTimes((prev) => {
        const next = { ...prev };
        for (const day of selectedDays) next[day] = prev[day] ?? sharedTime;
        return next;
      });
    }
    setSameTime(checked);
  };

  /** Al elegir el inicio, el fin se propone solo con lo que suele durar la clase (se puede cambiar). */
  const withStart = (range: TimeRange, start: string): TimeRange => ({
    start,
    end: endTimeForStart(start, range, usualDurationMinutes(slots, subjectId)),
  });

  const setDayTime = (day: DayOfWeek, field: keyof TimeRange, value: string) => {
    setDayTimes((prev) => {
      const range = prev[day] ?? sharedTime;
      return { ...prev, [day]: field === 'start' ? withStart(range, value) : { ...range, end: value } };
    });
  };

  // Se avisa del cruce al elegir la hora, no al guardar (ley de Postel: el error se evita, no se castiga)
  const conflicts = findSlotConflicts(
    slots,
    selectedDays.map((day) => {
      const range = timeFor(day);
      return { dayOfWeek: day, startTime: range.start, endTime: range.end };
    }),
    initialData?.id
  );

  const handleQuickCreateSubject = async () => {
    const name = newSubjectName.trim();
    if (!name || isSavingSubject) return;
    try {
      setIsSavingSubject(true);
      setError(null);
      const created = await addSubject({ name, color: freeSubjectColor(allSubjects), icon: 'book' });
      setSubjectId(created.id);
      setNewSubjectName('');
      setWantsNewSubject(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la materia.');
    } finally {
      setIsSavingSubject(false);
    }
  };

  // Al elegir materia se proponen su docente titular y su aula/modalidad habitual
  const handleSubjectChange = (newSubjectId: string) => {
    setSubjectId(newSubjectId);
    const sub = subjects.find((s) => s.id === newSubjectId);
    if (!sub) return;

    const titular = sub.professorId
      ? professors.find((p) => p.id === sub.professorId)
      : professors.find((p) => (p.subjectIds || []).includes(newSubjectId));
    setProfessorId(titular?.id ?? '');

    if (sub.classroomDefault) {
      if (isSlotVirtual({ classroom: sub.classroomDefault })) {
        setModality('virtual');
        setVirtualPlatform(sub.classroomDefault);
      } else {
        setModality('presencial');
        setClassroom(sub.classroomDefault);
      }
    }
  };

  const subjectOptions = useMemo(
    () =>
      subjects.map((s) => {
        const titular = s.professorId
          ? professors.find((p) => p.id === s.professorId)
          : professors.find((p) => (p.subjectIds || []).includes(s.id));
        return {
          value: s.id,
          label: s.name,
          sublabel: [s.code, titular ? `Prof. ${titular.name}` : ''].filter(Boolean).join(' · ') || undefined,
          color: s.color,
          icon: <SubjectBadge icon={s.icon} color={s.color} size="select" />,
        };
      }),
    [subjects, professors]
  );

  const titular = professors.find((p) => p.id === selectedSubject?.professorId);
  const professorOptions = useMemo(
    () => [
      // Sin docente propio, la clase muestra al titular de la materia: aquí se dice igual que en su tarjeta
      titular && {
        value: '',
        label: titular.name,
        sublabel: 'Titular de la materia',
        color: titular.color,
        icon: <ProfessorAvatar name={titular.name} icon={titular.icon} color={titular.color} size="select" shape="squircle" />,
      },
      !titular && {
        value: '',
        label: 'Sin docente asignado',
        icon: (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface-variant)]">
            <UserX className="h-3.5 w-3.5" />
          </span>
        ),
      },
      ...professors.filter((p) => p.id !== titular?.id || p.id === professorId).map((p) => ({
        value: p.id,
        label: p.name,
        sublabel: p.office || p.email,
        color: p.color,
        icon: <ProfessorAvatar name={p.name} icon={p.icon} color={p.color} size="select" shape="squircle" />,
      })),
    ].filter((option) => option !== undefined && option !== false),
    [professors, titular, professorId]
  );

  // ¿Salir sin guardar? solo si cambió algo desde que se abrió (bitácora, entrada 8)
  const isDirty = useFormDirty({ subjectId, professorId, modality, selectedDays, sameTime, sharedTime, dayTimes, classroom, building, virtualPlatform, virtualLink, newSubjectName });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!subjectId) {
      setError(isCreatingSubject ? 'Escribe el nombre de la materia y toca «Crear materia».' : 'Selecciona la materia de la clase.');
      return;
    }
    if (selectedDays.length === 0) {
      setError('Elige al menos un día de clase.');
      return;
    }
    for (const day of selectedDays) {
      const range = timeFor(day);
      const where = usesSharedTime ? '' : ` del ${DAY_NAMES[day].toLowerCase()}`;
      if (!range.start || !range.end) {
        setError(`Indica la hora de inicio y de fin${where}.`);
        return;
      }
      if (minutesOf(range.end) <= minutesOf(range.start)) {
        setError(`La hora de fin${where} debe ser posterior a la de inicio.`);
        return;
      }
    }

    try {
      setIsSubmitting(true);
      setError(null);
      const isVirtual = modality === 'virtual';
      const common = {
        subjectId,
        professorId: professorId || undefined,
        modality,
        classroom: isVirtual ? virtualPlatform.trim() || 'Virtual' : classroom.trim() || undefined,
        building: isVirtual ? virtualLink.trim() || undefined : building.trim() || undefined,
        virtualLink: isVirtual ? virtualLink.trim() || undefined : undefined,
      };
      await onSubmit(
        selectedDays.map((day) => {
          const range = timeFor(day);
          return { ...common, dayOfWeek: day, startTime: range.start, endTime: range.end };
        })
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la clase.');
    } finally {
      setIsSubmitting(false);
    }
  };


  // Vista previa: cómo se verá la clase (materia, días, hora y lugar) mientras se completa
  const previewColor = selectedSubject?.color ?? '#5E6B7A';
  const previewTime =
    usesSharedTime && sharedTime.start && sharedTime.end
      ? timeFormatter.range(sharedTime.start, sharedTime.end)
      : usesSharedTime
        ? null
        : 'Hora distinta por día';
  const previewPlace =
    modality === 'virtual' ? virtualPlatform.trim() || 'Virtual' : [classroom.trim(), building.trim()].filter(Boolean).join(' · ') || null;
  const preview = (
    <DetailHero
      compact
      color={selectedSubject?.color}
      leading={
        <DetailIconTile color={previewColor} size="md">
          {selectedSubject ? (
            <SubjectIcon icon={selectedSubject.icon} className="h-6 w-6" />
          ) : (
            <CalendarPlus className="h-6 w-6" />
          )}
        </DetailIconTile>
      }
      kicker={describeDays(selectedDays)}
      title={selectedSubject?.name ?? <span className="text-[var(--color-md-on-surface-variant)]">Elige una materia</span>}
      chips={
        <>
          {previewTime && <DetailChip icon={<Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>{previewTime}</DetailChip>}
          {previewPlace && (
            <DetailChip
              icon={
                modality === 'virtual' ? (
                  <Laptop className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )
              }
            >
              {previewPlace}
            </DetailChip>
          )}
        </>
      }
    />
  );

  return (
    <FormSheet
      dirty={isDirty}
      discardMessage={`La clase no se guardará en tu horario.`}
      preview={preview}
      title={isEditing ? 'Editar clase' : 'Nueva clase'}
      subtitle={`${describeDays(selectedDays)} · ${selectedSubject?.name || 'Selecciona una materia'}`}
      onBack={onCancel}
      backLabel={backLabel}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? 'Actualizar' : isMultiDay ? `Guardar ${selectedDays.length} clases` : 'Guardar'}
      isSubmitting={isSubmitting}
      error={error}
      onDismissError={() => setError(null)}
    >
      <FormSection
        title="Materia"
        description={isCreatingSubject ? 'Solo hace falta el nombre: el código, el color y lo demás los completas luego en Materias.' : undefined}
        action={
          isEditing || (isCreatingSubject && noSubjects) ? undefined : (
            <button
              type="button"
              onClick={() => setWantsNewSubject((open) => !open)}
              aria-expanded={isCreatingSubject}
              className="hit-44 inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-95"
            >
              {isCreatingSubject ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              {isCreatingSubject ? 'Cerrar' : 'Nueva materia'}
            </button>
          )
        }
      >
        {isCreatingSubject ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <FormField htmlFor="quick-subject-name" label="Nombre de la materia" required>
                <input
                  id="quick-subject-name"
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  onKeyDown={(e) => {
                    // Enter crea la materia; no envía la clase a medio llenar
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    void handleQuickCreateSubject();
                  }}
                  placeholder="Ej.: Cálculo Diferencial"
                  className={formInputClass}
                />
              </FormField>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={!newSubjectName.trim()}
              isLoading={isSavingSubject}
              onClick={() => void handleQuickCreateSubject()}
              icon={<Plus className="h-4 w-4" />}
              className="min-h-11 shrink-0"
              type="button"
            >
              Crear materia
            </Button>
          </div>
        ) : (
          <M3Select
            value={subjectId}
            onChange={handleSubjectChange}
            options={subjectOptions}
            placeholder="Selecciona una materia"
            required
          />
        )}
      </FormSection>

      <FormSection
        title={isEditing ? 'Día y horario' : 'Días y horario'}
        description={isEditing ? undefined : 'Marca todos los días en que tienes esta materia.'}
      >
        {/* Al editar se cambia esta clase (un bloque de un día); para otro día se crea una nueva */}
        <DayPicker value={selectedDays} onPick={(day) => (isEditing ? setSelectedDays([day]) : toggleDay(day))} multiple={!isEditing} />

        {isMultiDay && (
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-[var(--color-md-surface-container)] px-4 py-2.5">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[var(--color-md-on-surface)]">Mismo horario todos los días</span>
              <span className="block text-xs text-[var(--color-md-on-surface-variant)]">
                {sameTime ? 'Desactívalo si algún día empieza o termina a otra hora.' : 'Cada día tiene su propio horario.'}
              </span>
            </span>
            <M3Switch checked={sameTime} onChange={handleSameTimeChange} label="Mismo horario todos los días" />
          </label>
        )}

        {usesSharedTime ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <FormField htmlFor="slot-start" label="Inicio" required>
                <TimePickerField
                  id="slot-start"
                  value={sharedTime.start}
                  onChange={(start) => setSharedTime((prev) => withStart(prev, start))}
                  dialogTitle="Hora de inicio"
                />
              </FormField>
              <FormField htmlFor="slot-end" label="Fin" required>
                <TimePickerField
                  id="slot-end"
                  value={sharedTime.end}
                  onChange={(end) => setSharedTime((prev) => ({ ...prev, end }))}
                  invalid={(durationOf(sharedTime) ?? 1) <= 0}
                  dialogTitle="Hora de fin"
                />
              </FormField>
            </div>
            <DurationChip range={sharedTime} />
          </>
        ) : (
          // Una fila por día (lista M3): nombre del día, inicio y fin, y la duración
          <ul className="divide-y divide-[var(--color-md-outline-variant)] overflow-hidden rounded-2xl border border-[var(--color-md-outline-variant)]">
            {selectedDays.map((day) => {
              const range = timeFor(day);
              const dayName = DAY_NAMES[day].toLowerCase();
              return (
                <li key={day} className="space-y-2 px-3 py-3 sm:px-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--color-md-on-surface)]">{DAY_NAMES[day]}</span>
                    <DurationChip range={range} compact />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="mb-1 block text-xs text-[var(--color-md-on-surface-variant)]" aria-hidden="true">Inicio</span>
                      <TimePickerField
                        value={range.start}
                        onChange={(start) => setDayTime(day, 'start', start)}
                        ariaLabel={`Inicio del ${dayName}`}
                        dialogTitle={`Inicio del ${dayName}`}
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-xs text-[var(--color-md-on-surface-variant)]" aria-hidden="true">Fin</span>
                      <TimePickerField
                        value={range.end}
                        onChange={(end) => setDayTime(day, 'end', end)}
                        ariaLabel={`Fin del ${dayName}`}
                        invalid={(durationOf(range) ?? 1) <= 0}
                        dialogTitle={`Fin del ${dayName}`}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {conflicts.length > 0 && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-2xl bg-[var(--color-md-error-container)] p-3 text-13px text-[var(--color-md-on-error-container)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-bold">A esa hora ya tienes clase</p>
              <ul>
                {conflicts.map(({ slot }) => (
                  <li key={slot.id}>
                    {getSubjectById(slot.subjectId)?.name ?? 'Otra clase'}: {DAY_NAMES[slot.dayOfWeek].toLowerCase()},{' '}
                    {timeFormatter.range(slot.startTime, slot.endTime)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </FormSection>

      <FormSection title="Docente">
        <M3Select
          value={professorId}
          onChange={(val) => setProfessorId(val)}
          options={professorOptions}
          placeholder="Sin docente asignado"
        />
      </FormSection>

      <FormSection title="Modalidad y ubicación">
        <SegmentedControl value={modality} onChange={setModality} options={MODALITY_OPTIONS} ariaLabel="Modalidad de la clase" />

        {modality === 'presencial' ? (
          <div key="presencial" className="grid grid-cols-1 gap-3 animate-in fade-in duration-150 sm:grid-cols-2">
            <FormField htmlFor="slot-classroom" label="Aula, salón o laboratorio">
              <input
                id="slot-classroom"
                type="text"
                value={classroom}
                onChange={(e) => setClassroom(e.target.value)}
                placeholder="Ej.: Aula 204"
                className={formInputClass}
              />
            </FormField>
            <FormField htmlFor="slot-building" label="Edificio o pabellón">
              <input
                id="slot-building"
                type="text"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                placeholder="Ej.: Edificio C"
                className={formInputClass}
              />
            </FormField>
          </div>
        ) : (
          <div key="virtual" className="space-y-3 animate-in fade-in duration-150">
            <FormField htmlFor="slot-platform" label="Plataforma">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {VIRTUAL_PRESETS.map((platform) => (
                  <ChoiceChip key={platform} on="card" selected={virtualPlatform === platform} onClick={() => setVirtualPlatform(platform)}>
                    {platform}
                  </ChoiceChip>
                ))}
              </div>
              <input
                id="slot-platform"
                type="text"
                value={virtualPlatform}
                onChange={(e) => setVirtualPlatform(e.target.value)}
                placeholder="Ej.: Zoom"
                className={formInputClass}
              />
            </FormField>
            <FormField htmlFor="slot-link" label="Enlace o ID de la reunión">
              <input
                id="slot-link"
                type="text"
                inputMode="url"
                value={virtualLink}
                onChange={(e) => setVirtualLink(e.target.value)}
                placeholder="https://… o 123 456 789"
                className={`${formInputClass} font-mono text-xs`}
              />
            </FormField>
          </div>
        )}
      </FormSection>
      {isEditing && onDelete && (
        <FormSection>
          <button
            type="button"
            onClick={onDelete}
            className="hit-44 inline-flex h-10 items-center gap-2 rounded-full border border-[var(--color-md-error)]/50 px-4 text-sm font-medium text-[var(--color-md-error)] transition-colors hover:bg-[var(--color-md-error)]/10"
          >
            <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
            Eliminar esta clase
          </button>
        </FormSection>
      )}
    </FormSheet>
  );
};
