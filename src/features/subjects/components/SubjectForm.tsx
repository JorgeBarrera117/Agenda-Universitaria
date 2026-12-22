import React, { useMemo, useRef, useState } from 'react';
import { useFormDirty } from '../../../shared/hooks/useFormDirty';
import { AlertTriangle, Award, MapPin, Plus, X, UserX, UserPlus } from 'lucide-react';
import type { Subject, CreateSubjectDTO } from '../types';
import { SubjectIcon } from './SubjectIcon';
import { SUBJECT_ICONS, SUBJECT_PRESET_COLORS } from './subjectIcons';
import { useSubjects } from '../hooks/useSubjects';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { ProfessorAvatar } from '../../professors/components/ProfessorAvatar';
import { PROFESSOR_PRESET_COLORS } from '../../professors/components/professorIcons';
import { EMAIL_ERROR, isEmailOk } from '../../professors/utils/email';
import { comparableName } from '../../../shared/utils/comparableName';
import { freeColor } from '../../../shared/utils/freeColor';
import { M3Select } from '../../../shared/components/M3Select';
import { DetailChip, DetailHero, DetailIconTile } from '../../../shared/components/detail/DetailKit';
import {
  FormSheet,
  FormSection,
  FormField,
  AppearancePicker,
  formInputClass,
} from '../../../shared/components/form';

interface SubjectFormProps {
  initialData?: Subject;
  /** Docente que hoy la imparte (también si solo está en la lista del docente). */
  initialProfessorId?: string;
  /** Color para una materia nueva: uno que no use otra. */
  defaultColor?: string;
  onSubmit: (data: CreateSubjectDTO) => Promise<void>;
  onCancel: () => void;
}

export const SubjectForm: React.FC<SubjectFormProps> = ({ initialData, initialProfessorId, defaultColor, onSubmit, onCancel }) => {
  const { subjects } = useSubjects();
  const { professors, addProfessor } = useProfessors();

  const [name, setName] = useState(initialData?.name || '');
  const [code, setCode] = useState(initialData?.code || '');
  const [color, setColor] = useState(initialData?.color || defaultColor || SUBJECT_PRESET_COLORS[0]);
  const [icon, setIcon] = useState(initialData?.icon || 'book');
  const [credits, setCredits] = useState<number | undefined>(initialData?.credits);
  // El formulario usa noValidate: min/max del campo no frenaban −5, 500 ni 2,7 (bitácora, entrada 7)
  const [creditsError, setCreditsError] = useState<string | null>(null);
  const creditsRef = useRef<HTMLInputElement>(null);
  const [classroomDefault, setClassroomDefault] = useState(initialData?.classroomDefault || '');
  const [professorId, setProfessorId] = useState<string>(initialData?.professorId || initialProfessorId || '');

  // Alta rápida de docente sin salir del formulario
  const [isCreatingProf, setIsCreatingProf] = useState(false);
  const [newProfName, setNewProfName] = useState('');
  const [newProfOffice, setNewProfOffice] = useState('');
  const [newProfEmail, setNewProfEmail] = useState('');
  const [newProfEmailError, setNewProfEmailError] = useState<string | null>(null);
  const newProfEmailRef = useRef<HTMLInputElement>(null);
  const [isSavingProf, setIsSavingProf] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const professorOptions = useMemo(
    () => [
      {
        value: '',
        label: 'Sin docente asignado',
        icon: (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface-variant)]">
            <UserX className="h-3.5 w-3.5" />
          </span>
        ),
      },
      ...professors.map((p) => ({
        value: p.id,
        label: p.name,
        sublabel: p.office || p.email,
        color: p.color,
        icon: <ProfessorAvatar name={p.name} icon={p.icon} color={p.color} size="select" shape="squircle" />,
      })),
    ],
    [professors]
  );

  const resetQuickProfessor = () => {
    setIsCreatingProf(false);
    setNewProfName('');
    setNewProfOffice('');
    setNewProfEmail('');
    setNewProfEmailError(null);
  };

  /** Crea al docente escrito en el alta rápida y lo deja elegido. */
  const createQuickProfessor = async (): Promise<string> => {
    const created = await addProfessor({
      name: newProfName.trim(),
      office: newProfOffice.trim() || undefined,
      email: newProfEmail.trim() || undefined,
      subjectIds: [],
      icon: 'user',
      color: freeColor(PROFESSOR_PRESET_COLORS, professors),
    });
    setProfessorId(created.id);
    resetQuickProfessor();
    return created.id;
  };

  const isQuickEmailOk = () => {
    if (isEmailOk(newProfEmail)) return true;
    setNewProfEmailError(EMAIL_ERROR);
    newProfEmailRef.current?.focus();
    return false;
  };

  const handleQuickCreateProfessor = async () => {
    if (!newProfName.trim() || isSavingProf || !isQuickEmailOk()) return;
    try {
      setIsSavingProf(true);
      await createQuickProfessor();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar al docente.');
    } finally {
      setIsSavingProf(false);
    }
  };

  // ¿Salir sin guardar? solo si cambió algo desde que se abrió (bitácora, entrada 8)
  const isDirty = useFormDirty({ name, code, color, icon, credits, classroomDefault, professorId, newProfName });

  // Se avisa al escribir, sin impedirlo: puede haber dos materias con el mismo nombre (ley de Postel)
  const twin = name.trim()
    ? subjects.find((s) => !s.isArchived && s.id !== initialData?.id && comparableName(s.name) === comparableName(name))
    : undefined;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('El nombre de la materia es obligatorio.');
      return;
    }
    if (credits !== undefined && (!Number.isInteger(credits) || credits < 0 || credits > 40)) {
      setCreditsError('Escribe un número entero de 0 a 40.');
      creditsRef.current?.focus();
      return;
    }
    // Un docente escrito y sin crear no se pierde: se crea y se asigna al guardar la materia
    const hasPendingProfessor = isCreatingProf && newProfName.trim() !== '';
    if (hasPendingProfessor && !isQuickEmailOk()) return;

    try {
      setIsSubmitting(true);
      setError(null);
      const chosenProfessorId = hasPendingProfessor ? await createQuickProfessor() : professorId;
      await onSubmit({
        name: name.trim(),
        code: code.trim() || undefined,
        color,
        icon,
        credits: credits !== undefined && !isNaN(Number(credits)) ? Number(credits) : undefined,
        classroomDefault: classroomDefault.trim() || undefined,
        professorId: chosenProfessorId || undefined,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error inesperado.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Vista previa (como en «Nueva clase»): la tarjeta de su ficha, al día con lo que se escribe
  const previewProfessor = professors.find((p) => p.id === professorId);
  const preview = (
    <DetailHero
      compact
      color={color}
      leading={
        <AppearancePicker
          name={name.trim() || 'Nombre de la materia'}
          preview={
            <DetailIconTile color={color}>
              <SubjectIcon icon={icon} className="h-8 w-8" />
            </DetailIconTile>
          }
          colors={SUBJECT_PRESET_COLORS}
          color={color}
          onColorChange={setColor}
          icons={SUBJECT_ICONS}
          icon={icon}
          onIconChange={setIcon}
        >
          <DetailIconTile color={color} size="md">
            <SubjectIcon icon={icon} className="h-6 w-6" />
          </DetailIconTile>
        </AppearancePicker>
      }
      kicker={previewProfessor?.name ?? 'Materia'}
      title={name.trim() || <span className="text-[var(--color-md-on-surface-variant)]">Nombre de la materia</span>}
      chips={
        code.trim() || credits || classroomDefault.trim() ? (
          <>
            {code.trim() && <DetailChip tone="mono">{code.trim()}</DetailChip>}
            {credits ? (
              <DetailChip tone="tonal" icon={<Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>
                {credits} {credits === 1 ? 'crédito' : 'créditos'}
              </DetailChip>
            ) : null}
            {classroomDefault.trim() && (
              <DetailChip icon={<MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}>{classroomDefault.trim()}</DetailChip>
            )}
          </>
        ) : undefined
      }
    />
  );

  return (
    <FormSheet
      dirty={isDirty}
      discardMessage={`La materia ${name.trim() || 'nueva'} no se guardará.`}
      preview={preview}
      title={initialData ? 'Editar materia' : 'Nueva materia'}
      subtitle={initialData ? initialData.name : 'Solo el nombre es obligatorio'}
      onBack={onCancel}
      backLabel="Volver a materias"
      onSubmit={handleSubmit}
      submitLabel={initialData ? 'Actualizar' : 'Guardar'}
      isSubmitting={isSubmitting}
      error={error}
      onDismissError={() => setError(null)}
    >
      {/* El color y el ícono se eligen tocando la insignia de la vista previa */}
      {/* Sin título de sección: la etiqueta del campo ya lo dice (auditoría de diseño, hallazgo 11) */}
      {/* Orden (posición serial): lo obligatorio, quién la da y, al final, los datos que se pueden dejar para luego */}
      <FormSection>
        <FormField htmlFor="subject-name" label="Nombre de la materia" required hint="Toca el ícono de arriba para cambiar su color e ícono.">
          <input
            id="subject-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej.: Cálculo integral"
            className={formInputClass}
            autoFocus={!initialData}
          />
        </FormField>
        {twin && (
          <p role="status" className="flex items-start gap-1.5 text-xs font-semibold text-[var(--color-md-warning)]">
            <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Ya tienes una materia llamada «{twin.name}».
          </p>
        )}
      </FormSection>

      <FormSection
        title="Docente"
        description={isCreatingProf ? 'Solo hace falta el nombre.' : 'Se propone solo al programar sus clases.'}
        action={
          <button
            type="button"
            onClick={() => (isCreatingProf ? resetQuickProfessor() : setIsCreatingProf(true))}
            aria-expanded={isCreatingProf}
            className="hit-44 inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-95"
          >
            {isCreatingProf ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            {isCreatingProf ? 'Cerrar' : 'Nuevo docente'}
          </button>
        }
      >
        {isCreatingProf ? (
          <div className="space-y-3 border-l-2 border-[var(--color-md-primary)] pl-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField htmlFor="quick-prof-name" label="Nombre del docente" required>
                <input
                  id="quick-prof-name"
                  type="text"
                  value={newProfName}
                  onChange={(e) => setNewProfName(e.target.value)}
                  placeholder="Ej.: Dra. Elena García"
                  className={formInputClass}
                />
              </FormField>
              <FormField htmlFor="quick-prof-email" label="Correo" error={newProfEmailError}>
                <input
                  ref={newProfEmailRef}
                  id="quick-prof-email"
                  type="email"
                  value={newProfEmail}
                  onChange={(e) => {
                    setNewProfEmail(e.target.value);
                    if (newProfEmailError) setNewProfEmailError(null);
                  }}
                  placeholder="Ej.: nombre@universidad.edu"
                  aria-invalid={newProfEmailError ? true : undefined}
                  aria-describedby={newProfEmailError ? 'quick-prof-email-error' : undefined}
                  className={formInputClass}
                />
              </FormField>
            </div>
            <FormField htmlFor="quick-prof-office" label="Cubículo u oficina">
              <input
                id="quick-prof-office"
                type="text"
                value={newProfOffice}
                onChange={(e) => setNewProfOffice(e.target.value)}
                placeholder="Ej.: Edificio C, cubículo 12"
                className={formInputClass}
              />
            </FormField>
            <button
              type="button"
              disabled={!newProfName.trim() || isSavingProf}
              onClick={handleQuickCreateProfessor}
              className="hit-44 inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--color-md-secondary-container)] px-4 text-xs font-bold text-[var(--color-md-on-secondary-container)] transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-95 disabled:pointer-events-none disabled:opacity-40"
            ><UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              {isSavingProf ? 'Guardando…' : 'Crear y asignar'}
            </button>
          </div>
        ) : (
          <M3Select
            value={professorId}
            onChange={(val) => setProfessorId(val)}
            options={professorOptions}
            placeholder="Sin docente asignado"
          />
        )}
      </FormSection>

      <FormSection title="Código, créditos y aula">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField htmlFor="subject-code" label="Código o sigla">
            <input
              id="subject-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ej.: INF-301"
              className={`${formInputClass} font-mono`}
            />
          </FormField>
          <FormField htmlFor="subject-credits" label="Créditos" error={creditsError}>
            <input
              ref={creditsRef}
              id="subject-credits"
              type="number"
              inputMode="numeric"
              min="0"
              max="40"
              step="1"
              value={credits ?? ''}
              aria-invalid={creditsError ? true : undefined}
              aria-describedby={creditsError ? 'subject-credits-error' : undefined}
              onChange={(e) => {
                setCredits(e.target.value ? Number(e.target.value) : undefined);
                if (creditsError) setCreditsError(null);
              }}
              placeholder="Ej.: 6"
              className={formInputClass}
            />
          </FormField>
        </div>

        <FormField
          htmlFor="subject-classroom"
          label="Aula habitual"
          hint="Se propone sola al programar sus clases. Si es en línea, escribe Zoom, Teams…"
        >
          <input
            id="subject-classroom"
            type="text"
            value={classroomDefault}
            onChange={(e) => setClassroomDefault(e.target.value)}
            placeholder="Ej.: Aula 204"
            className={formInputClass}
          />
        </FormField>
      </FormSection>
    </FormSheet>
  );
};
