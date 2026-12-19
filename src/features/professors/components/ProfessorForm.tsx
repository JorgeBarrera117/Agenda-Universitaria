import React, { useRef, useState } from 'react';
import { useFormDirty } from '../../../shared/hooks/useFormDirty';
import { Check, MapPin } from 'lucide-react';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import type { Professor, CreateProfessorDTO } from '../types';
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

interface ProfessorFormProps {
  initialData?: Professor;
  onSubmit: (data: CreateProfessorDTO) => Promise<void>;
  onCancel: () => void;
}

export const ProfessorForm: React.FC<ProfessorFormProps> = ({ initialData, onSubmit, onCancel }) => {
  const { subjects } = useSubjects();

  const [name, setName] = useState(initialData?.name || '');
  const [email, setEmail] = useState(initialData?.email || '');
  // El correo es opcional, pero si se escribe debe servir: «Correo» abre mailto: con él
  const [emailError, setEmailError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [office, setOffice] = useState(initialData?.office || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(initialData?.subjectIds || []);
  const [icon, setIcon] = useState(initialData?.icon || 'user');
  const [color, setColor] = useState(initialData?.color || PROFESSOR_PRESET_COLORS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSubject = (subjectId: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId) ? prev.filter((id) => id !== subjectId) : [...prev, subjectId]
    );
  };

  // ¿Salir sin guardar? solo si cambió algo desde que se abrió (bitácora, entrada 8)
  const isDirty = useFormDirty({ name, email, phone, office, notes, selectedSubjectIds, icon, color });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('El nombre del docente es obligatorio.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Revisa el correo: debe ser como nombre@universidad.edu');
      emailRef.current?.focus();
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        office: office.trim() || undefined,
        notes: notes.trim() || undefined,
        subjectIds: selectedSubjectIds,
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
      subtitle="Directorio docente y asesorías"
      onBack={onCancel}
      backLabel="Volver al directorio docente"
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
          hint="Incluye el grado si quieres verlo en el directorio (Dra., Ing., Mtro.). El color y el ícono se cambian tocando el de arriba."
        >
          <input
            id="prof-name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ej. Dra. María Fernández"
            className={formInputClass}
            autoFocus={!initialData}
          />
        </FormField>
      </FormSection>

      <FormSection title="Canales de contacto">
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
              placeholder="docente@universidad.edu"
              className={formInputClass}
            />
          </FormField>
          <FormField htmlFor="prof-phone" label="Teléfono o WhatsApp" hint="Elige el país y escribe el número; el código se pone solo.">
            <PhoneField id="prof-phone" value={phone} onChange={setPhone} />
          </FormField>
        </div>
        <FormField htmlFor="prof-office" label="Cubículo, oficina o sala virtual">
          <input
            id="prof-office"
            type="text"
            value={office}
            onChange={(e) => setOffice(e.target.value)}
            placeholder="ej. Edificio C, cubículo 204"
            className={formInputClass}
          />
        </FormField>
      </FormSection>

      <FormSection title="Materias que imparte" description="Toca las materias de este docente.">
        {subjects.length === 0 ? (
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">
            Primero registra materias en la pestaña Materias para vincularlas aquí.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {subjects.map((sub) => {
              const isSelected = selectedSubjectIds.includes(sub.id);
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => toggleSubject(sub.id)}
                  aria-pressed={isSelected}
                  className={`hit-44 inline-flex min-h-[36px] max-w-full items-center gap-2 rounded-full border px-3 text-xs font-bold transition-all duration-150 ease-out active:scale-95 ${
                    isSelected
                      ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                      : 'border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface-variant)] hover:border-[var(--color-md-outline)]'
                  }`}
                >
                  <SubjectBadge icon={sub.icon} color={sub.color} size="sm" />
                  <span className="truncate">{sub.name}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        )}
      </FormSection>

      <FormSection title="Asesorías y notas">
        <FormField htmlFor="prof-notes" label="Horario de asesoría o notas">
          <textarea
            id="prof-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ej. Viernes a las 11:00, previa cita por correo."
            className={`${formInputClass} resize-none`}
          />
        </FormField>
        <AdvisingHoursHelper onAdd={(line) => setNotes((prev) => (prev.trim() ? `${prev.trim()}\n${line}` : line))} />
      </FormSection>
    </FormSheet>
  );
};
