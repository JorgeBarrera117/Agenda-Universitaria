import React, { useState } from 'react';
import { AlertTriangle, Check, Timer, X } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { FormField } from '../../../shared/components/form';
import { M3Select } from '../../../shared/components/M3Select';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { DatePickerField } from '../../../shared/components/pickers/DatePickerField';
import { TimePickerField } from '../../../shared/components/pickers/TimePickerField';
import { fromDateKey, toDateKey } from '../../../shared/utils/calendarDates';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { sortActiveSubjects, sortArchivedSubjects } from '../../subjects/utils/subjectOrder';
import type { Subject } from '../../subjects/types';
import { getStudyTimerState } from '../state/studyTimerStore';
import type { StudySession } from '../types';
import { SESSION_MINUTES, clockOf, overlappingSession, sessionProblem } from '../utils/studyStats';
import { Stepper } from './Stepper';

interface StudySessionModalProps {
  /** 'new' para anotar una; una sesión para editarla; null cerrado. */
  target: StudySession | 'new' | null;
  subjects: Subject[];
  sessions: StudySession[];
  onSave: (values: Omit<StudySession, 'id'>, before: StudySession | null) => Promise<void>;
  onClose: () => void;
}

/** Anotar a mano lo que se estudió sin el temporizador, o corregir una sesión (casi siempre, su materia). */
export const StudySessionModal: React.FC<StudySessionModalProps> = ({ target, ...props }) => (
  <Modal isOpen={target !== null} onClose={props.onClose} title={target === 'new' ? 'Agregar sesión' : 'Editar sesión'} maxWidth="md">
    {target !== null && <SessionForm key={target === 'new' ? 'new' : target.id} before={target === 'new' ? null : target} {...props} />}
  </Modal>
);

/** Lo más probable al anotar una: la materia del temporizador, un bloque de su ritmo, recién terminado. */
function initialValues(before: StudySession | null): { subjectId: string; start: Date; minutes: number } {
  if (before) return { subjectId: before.subjectId ?? '', start: new Date(before.startedAt), minutes: before.minutes };
  const timer = getStudyTimerState();
  const minutes = timer.config.focusMin;
  return { subjectId: timer.subjectId ?? '', start: new Date(Date.now() - minutes * 60_000), minutes };
}

const SessionForm: React.FC<Omit<StudySessionModalProps, 'target'> & { before: StudySession | null }> = ({ before, subjects, sessions, onSave, onClose }) => {
  const [initial] = useState(() => initialValues(before));
  const [subjectId, setSubjectId] = useState(() => (subjects.some((s) => s.id === initial.subjectId) ? initial.subjectId : ''));
  const [day, setDay] = useState(() => toDateKey(initial.start));
  const [time, setTime] = useState(() => clockOf(initial.start));
  const [minutes, setMinutes] = useState(initial.minutes);
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const formatter = useTimeFormatter();

  // Sin tocar el día ni la hora se conserva el instante exacto que guardó el temporizador
  const untouched = day === toDateKey(initial.start) && time === clockOf(initial.start);
  const start = untouched ? initial.start : fromDateKey(day, time);
  const overlap = Number.isNaN(start.getTime()) ? undefined : overlappingSession(sessions, start, minutes, before?.id);
  const change = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setProblem(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const issue = sessionProblem(start, minutes, new Date());
    if (issue) {
      setProblem(issue);
      return;
    }
    setIsSaving(true);
    try {
      await onSave({ subjectId: subjectId || undefined, startedAt: start.toISOString(), minutes }, before);
    } catch {
      setProblem('No se pudo guardar. Vuelve a intentarlo.');
      setIsSaving(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)}>
      <M3Select<string>
        value={subjectId}
        onChange={setSubjectId}
        label="Materia"
        placeholder="Sin materia"
        options={[
          { value: '', label: 'Sin materia' },
          ...[...sortActiveSubjects(subjects), ...sortArchivedSubjects(subjects)].map((s) => ({
            value: s.id,
            label: s.name,
            sublabel: s.isArchived ? 'Archivada' : undefined,
            icon: <SubjectBadge icon={s.icon} color={s.color} size="select" />,
          })),
        ]}
      />
      <Stepper id="study-session-minutes" label="Tiempo de estudio" icon={<Timer className="h-3.5 w-3.5" />} unit="min" step={5} {...SESSION_MINUTES} value={minutes} onChange={change(setMinutes)} />
      <div className="grid grid-cols-2 gap-3">
        <FormField htmlFor="study-session-day" label="Día">
          <DatePickerField id="study-session-day" value={day} onChange={change(setDay)} dialogTitle="¿Qué día estudiaste?" />
        </FormField>
        <FormField htmlFor="study-session-time" label="Empezaste a las">
          <TimePickerField id="study-session-time" value={time} onChange={change(setTime)} dialogTitle="¿A qué hora empezaste?" invalid={problem !== null} />
        </FormField>
      </div>
      <p role="alert" className={problem ? 'text-xs font-semibold text-[var(--color-md-error)]' : 'sr-only'}>
        {problem ?? ''}
      </p>
      {!problem && overlap && (
        <p role="status" className="flex items-start gap-1.5 text-xs font-semibold text-[var(--color-md-warning)]">
          <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Ya hay una sesión a esa hora ({formatter.time(clockOf(new Date(overlap.startedAt)))}, {overlap.minutes} min). Puedes guardarla igual.
        </p>
      )}
      <ModalActions>
        <Button type="button" variant="ghost" size="sm" icon={<X className="h-4 w-4" aria-hidden="true" />} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" size="sm" isLoading={isSaving} icon={<Check className="h-4 w-4" aria-hidden="true" />}>
          Guardar
        </Button>
      </ModalActions>
    </form>
  );
};
