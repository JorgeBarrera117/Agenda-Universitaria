import React, { useEffect, useRef, useState } from 'react';
import { Camera, IdCard, ImagePlus, MessageSquareText, Trash2, Wifi, WifiOff } from 'lucide-react';
import { SegmentedControl, formInputClass, type SegmentedOption } from '../../../shared/components/form';
import { CUSTOM_STATUS_ICON, STUDENT_STATUS_MAX_LENGTH, STUDENT_STATUS_PRESETS, findStatusPreset } from '../studentIdentity';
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

/** Cada bloque del perfil es una tarjeta; con Suave, de papel con su sombra y esquinas amplias (ADR 021). */
const CARD_CLASS =
  'md-card rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-4 shadow-2xs sm:p-5 soft:rounded-3xl';
const LABEL_CLASS = 'text-xs font-bold text-[var(--color-md-on-surface)]';
const HELP_CLASS = 'text-11px text-[var(--color-md-on-surface-variant)]';

/** Título de bloque: ícono en un círculo tonal, título y una línea de ayuda. */
const BlockTitle: React.FC<{ id: string; icon: React.ReactNode; title: string; subtitle: string }> = ({ id, icon, title, subtitle }) => (
  <div className="flex items-start gap-3">
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)] [&>svg]:h-4 [&>svg]:w-4"
    >
      {icon}
    </span>
    <div className="min-w-0">
      <h3 id={id} className="text-sm font-black text-[var(--color-md-on-surface)]">
        {title}
      </h3>
      <p className={HELP_CLASS}>{subtitle}</p>
    </div>
  </div>
);

const secondaryButtonClass =
  'hit-44 inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--color-md-outline)] px-3.5 text-xs font-bold text-[var(--color-md-primary)] transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-[0.98] disabled:opacity-50';

/**
 * Formulario del perfil estudiantil en tres bloques: foto con la vista previa del saludo de la barra
 * superior (se actualiza mientras se escribe), datos y estado de la barra. Los cambios son un
 * borrador hasta pulsar "Guardar", y solo se guardan en este dispositivo.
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

  // Vista previa de la barra superior: la misma fecha y el mismo estado que mostrará el saludo
  const [today] = useState(() => new Date());
  const [isOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const formattedDate = today.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
  const previewDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
  const firstName = studentName.trim().split(/\s+/)[0];
  const previewStatus = statusMode === 'custom' ? customStatus.trim() : '';
  const PreviewStatusIcon = previewStatus ? (findStatusPreset(previewStatus)?.icon ?? CUSTOM_STATUS_ICON) : null;

  return (
    <form id={formId} onSubmit={handleSubmit} className="space-y-3 soft:space-y-4">
      {/* 1. Foto y vista previa: así se verá el saludo de la barra superior mientras se edita */}
      <section aria-label="Foto de perfil y vista previa" className={CARD_CLASS}>
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          {/* La foto también es un botón: tocarla abre la galería */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label={avatarUrl ? 'Cambiar foto de perfil' : 'Elegir foto de perfil'}
            className="group relative shrink-0 rounded-3xl transition-transform duration-150 ease-out active:scale-95 soft:rounded-full"
          >
            <StudentAvatar
              avatarUrl={avatarUrl}
              name={studentName}
              className="h-24 w-24 rounded-3xl text-3xl shadow-xs ring-1 ring-[var(--color-md-outline-variant)]/60 soft:rounded-full sm:h-28 sm:w-28"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-xs ring-[3px] ring-[var(--md-card-surface)] transition-transform duration-150 group-hover:scale-110"
            >
              <Camera className="h-4 w-4" />
            </span>
          </button>

          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <p className="text-11px font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">Así te verás en la barra</p>
              <p className="mt-0.5 truncate text-xl font-black tracking-tight text-[var(--color-md-on-surface)] sm:text-2xl">
                {firstName ? `Hola, ${firstName}` : 'Agenda Universitaria'}
              </p>
              <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-medium text-[var(--color-md-on-surface-variant)] sm:justify-start">
                <span className="capitalize">{previewDate}</span>
                <span aria-hidden="true">•</span>
                {previewStatus && PreviewStatusIcon ? (
                  <span className="inline-flex max-w-[220px] items-center gap-1 rounded-full bg-[var(--color-md-primary-container)] px-2 py-px font-semibold text-[var(--color-md-on-primary-container)]">
                    <PreviewStatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{previewStatus}</span>
                  </span>
                ) : isOnline ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                    <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                    En línea
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                    <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Offline
                  </span>
                )}
              </p>
              {careerName.trim() && <p className="mt-1 truncate text-xs text-[var(--color-md-on-surface-variant)]">{careerName.trim()}</p>}
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
              <button type="button" onClick={() => fileInputRef.current?.click()} className={secondaryButtonClass}>
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {avatarUrl ? 'Cambiar foto' : 'Elegir foto de galería'}
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl(undefined)}
                  className="hit-44 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-on-surface-variant)] transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--color-md-surface-container-high)] active:scale-[0.98]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Quitar foto
                </button>
              )}
            </div>
            <p className="text-11px text-[var(--color-md-on-surface-variant)]" role={photoError ? 'alert' : undefined}>
              {photoError ?? 'Al elegirla podrás moverla y acercarla para encuadrarla. Se guarda solo en este dispositivo.'}
            </p>
            <input ref={fileInputRef} type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={handlePhotoSelected} tabIndex={-1} aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* 2. Datos */}
      <section aria-labelledby="profile-data-title" className={`${CARD_CLASS} space-y-4`}>
        <BlockTitle id="profile-data-title" icon={<IdCard />} title="Tus datos" subtitle="Solo se guardan en este dispositivo." />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="profile-student-name" className={LABEL_CLASS}>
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
              className={formInputClass}
            />
            <p className={HELP_CLASS}>Aparece en el saludo de la barra superior.</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-career" className={LABEL_CLASS}>
              Carrera o facultad
            </label>
            <input
              id="profile-career"
              type="text"
              maxLength={FIELD_LIMITS.careerName}
              value={careerName}
              onChange={(e) => setCareerName(e.target.value)}
              placeholder="ej. Ingeniería de Sistemas"
              className={formInputClass}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="profile-goal" className={LABEL_CLASS}>
              Meta del semestre
            </label>
            <span className={HELP_CLASS}>
              {semesterGoal.length}/{FIELD_LIMITS.semesterGoal}
            </span>
          </div>
          <textarea
            id="profile-goal"
            rows={2}
            maxLength={FIELD_LIMITS.semesterGoal}
            value={semesterGoal}
            onChange={(e) => setSemesterGoal(e.target.value)}
            placeholder="ej. Aprobar Cálculo con más de 4.0"
            className={`${formInputClass} resize-none`}
          />
        </div>
      </section>

      {/* 3. Estado junto a la fecha en la barra superior */}
      <section aria-labelledby="profile-status-title" className={`${CARD_CLASS} space-y-3`}>
        <BlockTitle
          id="profile-status-title"
          icon={<MessageSquareText />}
          title="Estado en la barra superior"
          subtitle="Se muestra junto a la fecha. El punto de tu foto siempre indica si estás en línea."
        />
        <SegmentedControl value={statusMode} onChange={setStatusMode} options={STATUS_MODE_OPTIONS} ariaLabel="Estado en la barra superior" />

        {statusMode === 'custom' && (
          <div className="space-y-3">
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
                    className={`hit-44 inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] ${
                      isSelected
                        ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] soft:border-transparent soft:bg-[var(--color-md-primary)] soft:text-[var(--color-md-on-primary)]'
                        : 'border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface-variant)] hover:border-[var(--color-md-outline)] soft:border-transparent soft:bg-[var(--color-md-on-surface)]/[0.05] soft:hover:bg-[var(--color-md-on-surface)]/[0.09]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {preset.text}
                  </button>
                );
              })}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="profile-custom-status" className={LABEL_CLASS}>
                  O escribe tu propia frase
                </label>
                <span className={HELP_CLASS}>
                  {customStatus.length}/{STUDENT_STATUS_MAX_LENGTH}
                </span>
              </div>
              <input
                id="profile-custom-status"
                type="text"
                maxLength={STUDENT_STATUS_MAX_LENGTH}
                value={customStatus}
                onChange={(e) => setCustomStatus(e.target.value)}
                placeholder="ej. Biblioteca hasta las 6"
                className={formInputClass}
              />
              {!customStatus.trim() && <p className={HELP_CLASS}>Sin frase se mostrará la conectividad.</p>}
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
