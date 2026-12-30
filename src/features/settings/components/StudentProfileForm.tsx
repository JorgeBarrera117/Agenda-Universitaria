import React, { useEffect, useRef, useState } from 'react';
import { Camera, IdCard, ImagePlus, MessageSquareText, Trash2, Wifi, WifiOff } from 'lucide-react';
import { SegmentedControl, formInputClass, type SegmentedOption } from '../../../shared/components/form';
import { CUSTOM_STATUS_ICON, STUDENT_STATUS_MAX_LENGTH, STUDENT_STATUS_PRESETS, findStatusPreset } from '../studentIdentity';
import { IMAGE_ACCEPT, SUPPORTED_IMAGE_FORMATS_LABEL, isImageFile } from '../../../shared/utils/imageFormats';
import { AvatarCropModal } from './AvatarCropModal';
import { StudentAvatar } from './StudentAvatar';
import type { AppSettings, StudentStatusMode } from '../types';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { SettingsPaperBlock } from './SettingsPrimitives';
import { AvatarAccessoryPicker } from './AvatarAccessoryPicker';
import { useSeason } from '../../../shared/seasons/useSeason';
import { backAccessory, topAccessory } from '../../../shared/avatar/accessories';
import { AvatarWithAccessories } from '../../../shared/avatar/AvatarWithAccessories';

export type ProfileFields = Pick<
  AppSettings,
  | 'studentName'
  | 'careerName'
  | 'semesterGoal'
  | 'studentAvatarUrl'
  | 'studentStatusMode'
  | 'studentCustomStatus'
  | 'avatarAccessory'
  | 'avatarBackdrop'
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

/** La tarjeta de la foto, sin título: con el mismo papel que los demás bloques. */
const CARD_CLASS =
  'md-card rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-4 shadow-2xs soft:rounded-[24px]';
const LABEL_CLASS = 'text-13px font-bold text-[var(--color-md-on-surface)]';
const HELP_CLASS = 'text-xs text-[var(--color-md-on-surface-variant)]';

const secondaryButtonClass =
  'hit-44 inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--color-md-outline)] px-4 text-13px font-bold text-[var(--color-md-primary)] transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-[0.98] disabled:opacity-40';

/**
 * Formulario del perfil estudiantil en cuatro bloques (ADR 065): la foto en grande con una muestra de la
 * barra superior (se actualiza mientras se escribe), sus adornos, los datos y el estado de la barra. Los cambios son un
 * borrador hasta pulsar "Guardar", y solo se guardan en este dispositivo.
 */
export const StudentProfileForm: React.FC<StudentProfileFormProps> = ({ initialValues, onSave, formId, onDirtyChange }) => {
  const [studentName, setStudentName] = useState(initialValues.studentName ?? '');
  const [careerName, setCareerName] = useState(initialValues.careerName ?? '');
  const [semesterGoal, setSemesterGoal] = useState(initialValues.semesterGoal ?? '');
  const [avatarUrl, setAvatarUrl] = useState(initialValues.studentAvatarUrl);
  const [statusMode, setStatusMode] = useState<StudentStatusMode>(initialValues.studentStatusMode ?? 'network');
  const [customStatus, setCustomStatus] = useState(initialValues.studentCustomStatus ?? '');
  const [accessory, setAccessory] = useState(initialValues.avatarAccessory ?? 'auto');
  const [backdrop, setBackdrop] = useState(initialValues.avatarBackdrop ?? 'none');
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
    customStatus.trim() !== (initialValues.studentCustomStatus ?? '') ||
    accessory !== (initialValues.avatarAccessory ?? 'auto') ||
    backdrop !== (initialValues.avatarBackdrop ?? 'none');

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
      avatarAccessory: accessory === 'auto' ? undefined : accessory,
      avatarBackdrop: backdrop === 'none' ? undefined : backdrop,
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

  const topItem = topAccessory(accessory, useSeason());
  const backItem = backAccessory(backdrop);
  const renderPhoto = (className: string) => <StudentAvatar avatarUrl={avatarUrl} name={studentName} className={className} />;

  return (
    <form id={formId} onSubmit={handleSubmit} className="space-y-3 soft:space-y-4">
      {/* 1. La foto en grande, con sus adornos, y debajo la barra superior tal como quedará */}
      <section aria-label="Foto de perfil y vista previa" className={`${CARD_CLASS} overflow-hidden !p-0`}>
        <div className="flex flex-col items-center gap-4 p-4 sm:flex-row sm:gap-6 sm:p-5">
          <div className="flex h-[200px] w-full shrink-0 items-center justify-center rounded-2xl bg-[var(--color-md-primary-container)] pt-5 sm:w-[240px]">
            {/* La foto también es un botón: tocarla abre la galería */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={avatarUrl ? 'Cambiar foto de perfil' : 'Elegir foto de perfil'}
              className="group relative rounded-[40%] transition-transform duration-150 ease-out active:scale-95"
            >
              <AvatarWithAccessories top={topItem} back={backItem}>
                {renderPhoto('h-24 w-24 rounded-[40%] text-3xl ring-[3px] ring-[var(--color-md-card-bg)]')}
              </AvatarWithAccessories>
              <span
                aria-hidden="true"
                className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-xs ring-[3px] ring-[var(--color-md-primary-container)] transition-transform duration-150 group-hover:scale-110"
              >
                <Camera className="h-4 w-4" />
              </span>
            </button>
          </div>

          <div className="w-full min-w-0 flex-1 space-y-3 text-center sm:text-left">
            <div>
              <p className="text-xl font-extrabold leading-tight tracking-tight text-[var(--color-md-on-surface)] [overflow-wrap:anywhere] sm:text-2xl">
                {studentName.trim() || 'Tu nombre'}
              </p>
              <p className="mt-0.5 text-sm text-[var(--color-md-on-surface-variant)] [overflow-wrap:anywhere]">
                {careerName.trim() || 'Tu carrera o facultad'}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
              <button type="button" onClick={() => fileInputRef.current?.click()} className={secondaryButtonClass}>
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                {avatarUrl ? 'Cambiar foto' : 'Elegir foto'}
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl(undefined)}
                  className="hit-44 inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-13px font-bold text-[var(--color-md-on-surface-variant)] transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--color-md-surface-container-high)] active:scale-[0.98]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Quitar foto
                </button>
              )}
            </div>
            {photoError && (
              <p className="text-13px font-semibold text-[var(--color-md-error)]" role="alert">
                {photoError}
              </p>
            )}
          </div>
        </div>

        <input ref={fileInputRef} type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={handlePhotoSelected} tabIndex={-1} aria-hidden="true" />

        {/* Muestra de la barra superior, con sus colores y a su tamaño real */}
        <div className="border-t border-[var(--color-md-outline-variant)]/60 px-4 py-3 sm:px-5">
          <p className="mb-2 text-13px font-semibold text-[var(--color-md-on-surface-variant)]">Así se ve en la barra de arriba</p>
          <div className="app-top-bar flex h-16 items-center gap-3 rounded-2xl bg-[var(--color-md-surface-container)] px-4">
            <AvatarWithAccessories top={topItem} back={backItem} className={topItem || backItem ? 'origin-bottom scale-[0.84]' : ''}>
              {renderPhoto('h-9 w-9 rounded-[40%] text-sm')}
            </AvatarWithAccessories>
            <div className="min-w-0 text-left">
              <p className="truncate text-sm font-extrabold leading-tight text-[var(--color-md-on-surface)]">
                {firstName ? `Hola, ${firstName}` : 'Agenda Universitaria'}
              </p>
              <p className="mt-0.5 flex items-center gap-x-1.5 whitespace-nowrap text-xs font-medium text-[var(--color-md-on-surface-variant)]">
                <span>{previewDate}</span>
                <span aria-hidden="true">•</span>
                {previewStatus && PreviewStatusIcon ? (
                  <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-[var(--color-md-primary-container)] px-2 py-px font-semibold text-[var(--color-md-on-primary-container)]">
                    <PreviewStatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{previewStatus}</span>
                  </span>
                ) : isOnline ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--top-online)]">
                    <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                    En línea
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--top-offline)]">
                    <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Sin conexión
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Adornos: uno encima y otro detrás */}
      <AvatarAccessoryPicker top={accessory} back={backdrop} onTopChange={setAccessory} onBackChange={setBackdrop} renderPhoto={renderPhoto} />

      {/* 3. Datos */}
      <SettingsPaperBlock icon={<IdCard />} title="Tus datos" subtitle="Solo se guardan en este dispositivo.">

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
              placeholder="Ej.: Ana Martínez"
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
              placeholder="Ej.: Ingeniería de Sistemas"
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
            placeholder="Ej.: Aprobar Cálculo con más de 4.0"
            className={`${formInputClass} resize-none`}
          />
        </div>
      </SettingsPaperBlock>

      {/* 4. Estado junto a la fecha en la barra superior */}
      <SettingsPaperBlock
        icon={<MessageSquareText />}
        title="Estado en la barra superior"
        subtitle="Se muestra junto a la fecha. El punto de tu foto siempre indica si estás en línea."
      >
        <SegmentedControl value={statusMode} onChange={setStatusMode} options={STATUS_MODE_OPTIONS} ariaLabel="Estado en la barra superior" />

        {statusMode === 'custom' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Frases rápidas">
              {STUDENT_STATUS_PRESETS.map((preset) => {
                const Icon = preset.icon;
                return (
                  <ChoiceChip
                    key={preset.text}
                    on="card"
                    selected={customStatus.trim().toLowerCase() === preset.text.toLowerCase()}
                    onClick={() => setCustomStatus(preset.text)}
                    icon={<Icon className="h-4 w-4" aria-hidden="true" />}
                  >
                    {preset.text}
                  </ChoiceChip>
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
                placeholder="Ej.: Biblioteca hasta las 6"
                className={formInputClass}
              />
              {!customStatus.trim() && <p className={HELP_CLASS}>Sin frase se mostrará la conectividad.</p>}
            </div>
          </div>
        )}
      </SettingsPaperBlock>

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
