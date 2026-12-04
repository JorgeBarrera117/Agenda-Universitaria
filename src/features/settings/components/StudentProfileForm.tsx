import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, MessageSquareText, Trash2, Wifi } from 'lucide-react';
import { SegmentedControl, type SegmentedOption } from '../../../shared/components/form';
import { STUDENT_STATUS_MAX_LENGTH, STUDENT_STATUS_PRESETS } from '../studentIdentity';
import { IMAGE_ACCEPT, SUPPORTED_IMAGE_FORMATS_LABEL, isImageFile } from '../../../shared/utils/imageFormats';
import { AvatarCropModal } from './AvatarCropModal';
import { StudentAvatar } from './StudentAvatar';
import type { AppSettings, StudentStatusMode } from '../types';

export type ProfileFields = Pick<
  AppSettings,
  'studentName' | 'careerName' | 'semesterGoal' | 'studentAvatarUrl' | 'studentStatusMode' | 'studentCustomStatus'
>;

interface StudentProfileFormProps {
  initialValues: ProfileFields;
  onSave: (values: ProfileFields) => void;
  /** id del <form>: el botón Guardar vive en la barra superior y lo envía con form={id}. */
  formId?: string;
  /** Avisa si hay cambios sin guardar (para preguntar antes de salir). */
  onDirtyChange?: (dirty: boolean) => void;
}

const FIELD_LIMITS = { studentName: 60, careerName: 80, semesterGoal: 140 } as const;

const STATUS_MODE_OPTIONS: SegmentedOption<StudentStatusMode>[] = [
  { value: 'network', label: 'Conectividad', icon: <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  { value: 'custom', label: 'Frase de estudio', icon: <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" /> },
];

const inputClassName =
  'w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] px-3 py-2 text-sm text-[var(--color-md-on-surface)] placeholder:text-[var(--color-md-on-surface-variant)] transition-colors duration-150 focus:border-[var(--color-md-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-md-primary)]/30';

const secondaryButtonClass =
  'inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--color-md-outline)] px-3.5 text-xs font-bold text-[var(--color-md-primary)] transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-[0.98] disabled:opacity-50';

/**
 * Formulario del perfil estudiantil: foto, datos y estado de la barra superior. Los cambios son un
 * borrador hasta pulsar "Guardar perfil", y solo se guardan en este dispositivo.
 */
export const StudentProfileForm: React.FC<StudentProfileFormProps> = ({ initialValues, onSave, formId, onDirtyChange }) => {
  const [studentName, setStudentName] = useState(initialValues.studentName ?? '');
  const [careerName, setCareerName] = useState(initialValues.careerName ?? '');
  const [semesterGoal, setSemesterGoal] = useState(initialValues.semesterGoal ?? '');
  const [avatarUrl, setAvatarUrl] = useState(initialValues.studentAvatarUrl);
  const [statusMode, setStatusMode] = useState<StudentStatusMode>(initialValues.studentStatusMode ?? 'network');
  const [customStatus, setCustomStatus] = useState(initialValues.studentCustomStatus ?? '');
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Foto elegida que se está recortando (abre el recortador)
  const [photoToCrop, setPhotoToCrop] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Permite volver a elegir el mismo archivo después
    event.target.value = '';
    if (!file) return;
    if (!isImageFile(file)) {
      setPhotoError(`Ese archivo no es una imagen. Elige una foto (${SUPPORTED_IMAGE_FORMATS_LABEL}).`);
      return;
    }
    setPhotoError(null);
    setPhotoToCrop(file);
  };

  // ¿Algo distinto de lo guardado? (los espacios de más no cuentan, igual que al guardar)
  const dirty =
    studentName.trim() !== (initialValues.studentName ?? '') ||
    careerName.trim() !== (initialValues.careerName ?? '') ||
    semesterGoal.trim() !== (initialValues.semesterGoal ?? '') ||
    avatarUrl !== initialValues.studentAvatarUrl ||
    statusMode !== (initialValues.studentStatusMode ?? 'network') ||
    customStatus.trim() !== (initialValues.studentCustomStatus ?? '');

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Un campo vacío se guarda como undefined para volver al texto por defecto
    onSave({
      studentName: studentName.trim() || undefined,
      careerName: careerName.trim() || undefined,
      semesterGoal: semesterGoal.trim() || undefined,
      studentAvatarUrl: avatarUrl,
      studentStatusMode: statusMode,
      studentCustomStatus: customStatus.trim() || undefined,
    });
  };

  return (
    <form
      id={formId}
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-card-bg)] p-3 shadow-2xs sm:p-4"
    >
      {/* Foto de perfil */}
      <section aria-label="Foto de perfil" className="flex items-center gap-4">
        {/* La foto también es un botón: tocarla abre la galería */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label={avatarUrl ? 'Cambiar foto de perfil' : 'Elegir foto de perfil'}
          className="group relative shrink-0 rounded-2xl transition-transform duration-150 ease-out active:scale-95"
        >
          <StudentAvatar
            avatarUrl={avatarUrl}
            name={studentName}
            className="h-24 w-24 rounded-2xl border border-[var(--color-md-outline-variant)] text-3xl shadow-xs"
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-xs ring-2 ring-[var(--color-md-card-bg)] transition-transform duration-150 group-hover:scale-110"
          >
            <Camera className="h-4 w-4" />
          </span>
        </button>
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Foto de perfil</p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={secondaryButtonClass}
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {avatarUrl ? 'Cambiar foto' : 'Elegir foto de galería'}
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => setAvatarUrl(undefined)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-on-surface-variant)] transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--color-md-surface-container-high)] active:scale-[0.98]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Quitar foto
              </button>
            )}
          </div>
          <p className="text-11px text-[var(--color-md-on-surface-variant)]" role={photoError ? 'alert' : undefined}>
            {photoError ?? 'Al elegirla podrás moverla y acercarla para encuadrarla. Se guarda solo en este dispositivo.'}
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            className="hidden"
            onChange={handlePhotoSelected}
            tabIndex={-1}
            aria-hidden="true"
          />
        </div>
      </section>

      <div className="space-y-1">
        <label htmlFor="profile-student-name" className="text-xs font-bold text-[var(--color-md-on-surface)]">
          Nombre
        </label>
        <input
          id="profile-student-name"
          type="text"
          autoComplete="name"
          maxLength={FIELD_LIMITS.studentName}
          value={studentName}
          onChange={(e) => setStudentName(e.target.value)}
          placeholder="ej. Ana Martínez"
          className={inputClassName}
        />
        <p className="text-11px text-[var(--color-md-on-surface-variant)]">
          Aparece en el saludo de la barra superior.
        </p>
      </div>

      <div className="space-y-1">
        <label htmlFor="profile-career" className="text-xs font-bold text-[var(--color-md-on-surface)]">
          Carrera o facultad
        </label>
        <input
          id="profile-career"
          type="text"
          maxLength={FIELD_LIMITS.careerName}
          value={careerName}
          onChange={(e) => setCareerName(e.target.value)}
          placeholder="ej. Ingeniería de Sistemas"
          className={inputClassName}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="profile-goal" className="text-xs font-bold text-[var(--color-md-on-surface)]">
          Meta del semestre
        </label>
        <textarea
          id="profile-goal"
          rows={2}
          maxLength={FIELD_LIMITS.semesterGoal}
          value={semesterGoal}
          onChange={(e) => setSemesterGoal(e.target.value)}
          placeholder="ej. Aprobar Cálculo con más de 4.0"
          className={`${inputClassName} resize-none`}
        />
        <p className="text-right text-11px text-[var(--color-md-on-surface-variant)]">
          {semesterGoal.length}/{FIELD_LIMITS.semesterGoal}
        </p>
      </div>

      {/* Estado junto a la fecha en la barra superior */}
      <section aria-label="Estado en la barra superior" className="space-y-2 border-t border-[var(--color-md-outline-variant)] soft:border-transparent pt-3">
        <div>
          <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Estado en la barra superior</p>
          <p className="text-11px text-[var(--color-md-on-surface-variant)]">
            Se muestra junto a la fecha. El punto de tu foto siempre indica si estás en línea.
          </p>
        </div>
        <SegmentedControl
          value={statusMode}
          onChange={setStatusMode}
          options={STATUS_MODE_OPTIONS}
          ariaLabel="Estado en la barra superior"
        />

        {statusMode === 'custom' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Frases rápidas">
              {STUDENT_STATUS_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const isSelected = customStatus.trim().toLowerCase() === preset.text.toLowerCase();
                return (
                  <button
                    key={preset.text}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setCustomStatus(preset.text)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] ${
                      isSelected
                        ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                        : 'border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface-variant)] hover:border-[var(--color-md-outline)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {preset.text}
                  </button>
                );
              })}
            </div>
            <div className="space-y-1">
              <label htmlFor="profile-custom-status" className="text-xs font-bold text-[var(--color-md-on-surface)]">
                O escribe tu propia frase
              </label>
              <input
                id="profile-custom-status"
                type="text"
                maxLength={STUDENT_STATUS_MAX_LENGTH}
                value={customStatus}
                onChange={(e) => setCustomStatus(e.target.value)}
                placeholder="ej. Biblioteca hasta las 6"
                className={inputClassName}
              />
              <p className="flex justify-between gap-2 text-11px text-[var(--color-md-on-surface-variant)]">
                <span>{customStatus.trim() ? '' : 'Sin frase se mostrará la conectividad.'}</span>
                <span>
                  {customStatus.length}/{STUDENT_STATUS_MAX_LENGTH}
                </span>
              </p>
            </div>
          </div>
        )}
      </section>

      {/* El botón Guardar está en la barra superior (Ajustes → Mi perfil) */}

      <AvatarCropModal
        file={photoToCrop}
        onCancel={() => setPhotoToCrop(null)}
        onConfirm={(dataUrl) => {
          setAvatarUrl(dataUrl);
          setPhotoToCrop(null);
        }}
      />
    </form>
  );
};
