import React, { useRef, useState } from 'react';
import { useFormDirty } from '../../../shared/hooks/useFormDirty';
import { AlertTriangle, MapPin, Plus, X } from 'lucide-react';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { SUBJECT_PRESET_COLORS } from '../../subjects/components/subjectIcons';
import { sortActiveSubjects } from '../../subjects/utils/subjectOrder';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { useProfessors } from '../hooks/useProfessors';
import type { Professor, CreateProfessorDTO } from '../types';
import { EMPTY_ADVISING_DRAFT, advisingLine, appendAdvisingLine } from '../utils/advisingHours';
import { EMAIL_ERROR, isEmailOk } from '../utils/email';
import { comparableName } from '../../../shared/utils/comparableName';
import { freeColor } from '../../../shared/utils/freeColor';
import { Button } from '../../../shared/components/atoms';
import { ProfessorAvatar } from './ProfessorAvatar';
import { PROFESSOR_PRESET_COLORS } from './professorIcons';
import { PROFESSOR_ICONS } from './professorIcons';
import { DetailChip, DetailHero } from '../../../shared/components/detail/DetailKit';
import { AdvisingHoursHelper } from './AdvisingHoursHelper';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import {
  FormSheet,
  FormSection,
  FormField,
  AppearancePicker,
  PhoneField,
  formInputClass,
} from '../../../shared/components/form';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';

interface ProfessorFormProps {
  initialData?: Professor;
  /** Materias que ya imparte (también las que lo tienen de titular y no están en su lista). */
  initialSubjectIds?: string[];
  /** Color para un docente nuevo: uno que no use otro. */
  defaultColor?: string;
  onSubmit: (data: CreateProfessorDTO) => Promise<void>;
  onCancel: () => void;
}

export const ProfessorForm: React.FC<ProfessorFormProps> = ({ initialData, initialSubjectIds, defaultColor, onSubmit, onCancel }) => {
  const { subjects, isLoading, addSubject } = useSubjects();
  const { professors } = useProfessors();
  const { settings } = useAppSettings();

  const [name, setName] = useState(initialData?.name || '');
  const [email, setEmail] = useState(initialData?.email || '');
  // El correo es opcional, pero si se escribe debe servir: «Correo» abre mailto: con él
  const [emailError, setEmailError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [office, setOffice] = useState(initialData?.office || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(initialSubjectIds ?? initialData?.subjectIds ?? []);
  const [icon, setIcon] = useState(initialData?.icon || 'user');
  const [color, setColor] = useState(initialData?.color || defaultColor || PROFESSOR_PRESET_COLORS[0]);
  const [advisingDraft, setAdvisingDraft] = useState(EMPTY_ADVISING_DRAFT);
  // Alta rápida de materia, como en «Nueva clase»: sin materias, el campo ya está abierto
  const [wantsNewSubject, setWantsNewSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [isSavingSubject, setIsSavingSubject] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSubject = (subjectId: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId) ? prev.filter((id) => id !== subjectId) : [...prev, subjectId]
    );
  };

  // Las que se cursan ahora y las que ya tiene; las del historial solo estorbarían
  const active = sortActiveSubjects(subjects);
  const choices = [...active, ...subjects.filter((s) => s.isArchived && selectedSubjectIds.includes(s.id))];
  const isCreatingSubject = wantsNewSubject || (!isLoading && choices.length === 0);

  const createQuickSubject = async (): Promise<string> => {
    const created = await addSubject({ name: newSubjectName.trim(), color: freeColor(SUBJECT_PRESET_COLORS, subjects), icon: 'book' });
    setSelectedSubjectIds((prev) => [...prev, created.id]);
    setNewSubjectName('');
    setWantsNewSubject(false);
    return created.id;
  };

  const handleQuickCreateSubject = async () => {
    if (!newSubjectName.trim() || isSavingSubject) return;
    try {
      setIsSavingSubject(true);
      setError(null);
      await createQuickSubject();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la materia.');
    } finally {
      setIsSavingSubject(false);
    }
  };

  // Se avisa antes de guardar: una materia tiene un solo docente, así que cambiaría de manos
  const takenFrom = choices.flatMap((sub) => {
    if (!selectedSubjectIds.includes(sub.id) || !sub.professorId || sub.professorId === initialData?.id) return [];
    const teacher = professors.find((p) => p.id === sub.professorId);
    return teacher ? [{ subject: sub.name, teacher: teacher.name }] : [];
  });
  const twin = name.trim()
    ? professors.find((p) => p.id !== initialData?.id && comparableName(p.name) === comparableName(name))
    : undefined;

  // ¿Salir sin guardar? solo si cambió algo desde que se abrió (bitácora, entrada 8)
  const isDirty = useFormDirty({ name, email, phone, office, notes, selectedSubjectIds, icon, color, newSubjectName, advisingDays: advisingDraft.days });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('El nombre del docente es obligatorio.');
      return;
    }
    if (!isEmailOk(email)) {
      setEmailError(EMAIL_ERROR);
      emailRef.current?.focus();
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      // Lo que quedó a medio agregar no se pierde: el horario del reloj y la materia escrita
      const pendingLine = advisingLine(advisingDraft, settings.timeFormat);
      const finalNotes = pendingLine ? appendAdvisingLine(notes, pendingLine) : notes.trim();
      const finalSubjectIds = isCreatingSubject && newSubjectName.trim() ? [...selectedSubjectIds, await createQuickSubject()] : selectedSubjectIds;
      await onSubmit({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        office: office.trim() || undefined,
        notes: finalNotes || undefined,
        subjectIds: finalSubjectIds,
        icon,
        color,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error inesperado.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Vista previa (como en «Nueva clase»): la tarjeta de su ficha, al día con lo que se escribe
  const linkedSubjects = subjects.filter((s) => selectedSubjectIds.includes(s.id));
  const preview = (
    <DetailHero
      compact
      color={color}
      leading={
        <AppearancePicker
          name={name.trim() || 'Nombre del docente'}
          preview={<ProfessorAvatar name={name.trim() || 'Docente'} icon={icon} color={color} size="xl" shape="circle" />}
          colors={PROFESSOR_PRESET_COLORS}
          color={color}
          onColorChange={setColor}
          icons={PROFESSOR_ICONS}
          icon={icon}
          onIconChange={setIcon}
        >
          <ProfessorAvatar name={name.trim() || 'Docente'} icon={icon} color={color} size="xl" shape="circle" />
        </AppearancePicker>
      }
      kicker={
        linkedSubjects.length === 1
          ? linkedSubjects[0].name
          : linkedSubjects.length > 1
            ? `${linkedSubjects.length} materias`
            : 'Docente'
      }
      title={name.trim() || <span className="text-[var(--color-md-on-surface-variant)]">Nombre del docente</span>}
      chips={
        office.trim() ? (
          <DetailChip icon={<MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>{office.trim()}</DetailChip>
        ) : undefined
      }
    />
  );

  return (
    <FormSheet
      dirty={isDirty}
      discardMessage={`Los datos de ${name.trim() || 'nuevo docente'} no se guardarán.`}
      preview={preview}
      title={initialData ? 'Editar docente' : 'Nuevo docente'}
      subtitle={initialData ? initialData.name : 'Solo el nombre es obligatorio'}
      onBack={onCancel}
      backLabel="Volver a docentes"
      onSubmit={handleSubmit}
      submitLabel={initialData ? 'Actualizar' : 'Guardar'}
      isSubmitting={isSubmitting}
      error={error}
      onDismissError={() => setError(null)}
    >
      {/* El color y el ícono se eligen tocando el avatar de la vista previa */}
      {/* Sin título de sección: la etiqueta del campo ya lo dice (auditoría de diseño, hallazgo 11) */}
      <FormSection>
        <FormField
          htmlFor="prof-name"
          label="Nombre completo"
          required
          hint="Con su título, si quieres (Dra., Ing., Mtro.). Su color y su ícono se cambian tocando la vista previa."
        >
          <input
            id="prof-name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej.: Dra. María Fernández"
            className={formInputClass}
            autoFocus={!initialData}
          />
        </FormField>
        {twin && (
          <p role="status" className="flex items-start gap-1.5 text-xs font-semibold text-[var(--color-md-warning)]">
            <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Ya tienes un docente llamado «{twin.name}».
          </p>
        )}
      </FormSection>

      <FormSection
        title="Materias que imparte"
        description={choices.length > 0 ? 'Toca las que te da este docente.' : 'Escribe la que te da: con el nombre basta.'}
        action={
          choices.length === 0 ? undefined : (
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
        {choices.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {choices.map((sub) => (
              <ChoiceChip
                key={sub.id}
                on="card"
                selected={selectedSubjectIds.includes(sub.id)}
                onClick={() => toggleSubject(sub.id)}
                icon={<SubjectBadge icon={sub.icon} color={sub.color} size="sm" />}
              >
                {sub.name}
              </ChoiceChip>
            ))}
          </div>
        )}
        {takenFrom.map(({ subject, teacher }) => (
          <p key={subject} role="status" className="flex items-start gap-1.5 text-xs font-semibold text-[var(--color-md-warning)]">
            <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            «{subject}» la tiene {teacher}; al guardar pasará a este docente.
          </p>
        ))}
        {isCreatingSubject && (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <FormField htmlFor="prof-new-subject" label="Nombre de la materia">
                <input
                  id="prof-new-subject"
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  onKeyDown={(e) => {
                    // Enter crea la materia; no guarda al docente a medio llenar
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    void handleQuickCreateSubject();
                  }}
                  placeholder="Ej.: Cálculo integral"
                  className={formInputClass}
                />
              </FormField>
            </div>
            <Button
              variant="secondary"
              size="sm"
              type="button"
              disabled={!newSubjectName.trim()}
              isLoading={isSavingSubject}
              onClick={() => void handleQuickCreateSubject()}
              icon={<Plus className="h-4 w-4" />}
              className="min-h-11 shrink-0"
            >
              Crear materia
            </Button>
          </div>
        )}
      </FormSection>

      <FormSection title="Contacto">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField htmlFor="prof-email" label="Correo electrónico" error={emailError}>
            <input
              ref={emailRef}
              id="prof-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              value={email}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? 'prof-email-error' : undefined}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              placeholder="Ej.: nombre@universidad.edu"
              className={formInputClass}
            />
          </FormField>
          <FormField htmlFor="prof-phone" label="Teléfono o WhatsApp" hint="Elige el país y escribe el número; el código se pone solo.">
            <PhoneField id="prof-phone" value={phone} onChange={setPhone} />
          </FormField>
        </div>
      </FormSection>

      <FormSection title="Asesorías y cubículo" description="Dónde y cuándo atiende fuera de clase.">
        <FormField htmlFor="prof-office" label="Cubículo, oficina o sala virtual">
          <input
            id="prof-office"
            type="text"
            value={office}
            onChange={(e) => setOffice(e.target.value)}
            placeholder="Ej.: Edificio C, cubículo 204"
            className={formInputClass}
          />
        </FormField>
        <FormField htmlFor="prof-notes" label="Horario de asesoría o notas">
          <textarea
            id="prof-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej.: Viernes a las 11:00, previa cita por correo."
            className={`${formInputClass} resize-none`}
          />
        </FormField>
        <AdvisingHoursHelper draft={advisingDraft} onChange={setAdvisingDraft} onAdd={(line) => setNotes((prev) => appendAdvisingLine(prev, line))} />
      </FormSection>
    </FormSheet>
  );
};
