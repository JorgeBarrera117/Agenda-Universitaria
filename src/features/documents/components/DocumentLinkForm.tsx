import React, { useRef, useState } from 'react';
import { FileText, Globe, HardDrive, Link as LinkIcon, LogOut, Plus, SquareArrowOutUpRight, Unlink, UploadCloud, X } from 'lucide-react';
import type { Subject } from '../../subjects/types';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { normalizeWebUrl } from '../../subjects/hooks/useSubjectDocuments';
import { DetailChip, DetailHero, DetailIconTile } from '../../../shared/components/detail/DetailKit';
import { M3Select, type M3SelectOption } from '../../../shared/components/M3Select';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import {
  FormSheet,
  FormSection,
  FormField,
  SegmentedControl,
  formInputClass,
  type SegmentedOption,
  type FormSheetHandle,
} from '../../../shared/components/form';
import { formatBytes } from '../../../shared/utils/formatBytes';
import { fillWithInk } from '../../../shared/utils/ink';
import { openExternalUrl } from '../../../shared/utils/openExternalUrl';
import { CHIP_TEXT_BUTTON_CLASS, optionChipClass } from '../../../shared/styles/surfaces';
import { NO_SUBJECT } from '../utils/documentList';
import { fileFormatOf } from '../utils/fileFormats';
import { extensionOf, siteNameOf } from '../utils/fileNames';
import { SubjectText } from '../../subjects/components/SubjectText';

export interface DocumentLinkFormProps {
  /** En curso primero y, después, las del historial. */
  subjects: Subject[];
  /** Materia del filtro puesto (o NO_SUBJECT): lo nuevo se propone ahí. */
  initialSubjectId?: string;
  onAddFile: (subjectId: string, file: File) => Promise<unknown>;
  onAddLink: (subjectId: string, name: string, url: string) => Promise<unknown>;
  onDone: (result: { count: number; subjectId: string; isLink: boolean }) => void;
  onCancel: () => void;
}

type AddMode = 'file' | 'link';

const MODE_OPTIONS: SegmentedOption<AddMode>[] = [
  { value: 'file', label: 'Archivos', icon: <HardDrive className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  { value: 'link', label: 'Enlace web', icon: <LinkIcon className="h-4 w-4 shrink-0" aria-hidden="true" /> },
];

const ACCEPTED_FILES = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*';
const ACCEPTED_LABELS = ['PDF', 'Word', 'PowerPoint', 'Excel', 'Texto', 'Fotos'];

/** Dónde suelen estar los enlaces de la universidad: se abre el sitio para copiar ahí la dirección. */
const CLOUD_SITES = [
  { label: 'Google Drive', url: 'https://drive.google.com/' },
  { label: 'OneDrive', url: 'https://onedrive.live.com/' },
  { label: 'Notion', url: 'https://notion.so/' },
  { label: 'Dropbox', url: 'https://dropbox.com/' },
];

const URL_ERROR = 'Esa dirección no es un enlace web. Cópiala desde el navegador.';

/** Dos veces el mismo archivo en la misma tanda no sirve de nada. */
const fileKey = (file: File) => `${file.name}|${file.size}|${file.lastModified}`;

export const DocumentLinkForm: React.FC<DocumentLinkFormProps> = ({ subjects, initialSubjectId, onAddFile, onAddLink, onDone, onCancel }) => {
  // Con varias materias no se adivina: guardarlo en la que no es cuesta más que elegirla
  const [subjectChoice, setSubjectChoice] = useState(
    () => initialSubjectId ?? (subjects.length === 0 ? NO_SUBJECT : subjects.length === 1 ? subjects[0].id : '')
  );
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [addMode, setAddMode] = useState<AddMode>('file');
  const [files, setFiles] = useState<File[]>([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showDiscardModal, setShowDiscardModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<FormSheetHandle>(null);

  const hasUnsavedInput = files.length > 0 || linkName.trim() !== '' || linkUrl.trim() !== '';

  // Solo se pide confirmación si hay algo que perder; si no, FormSheet sale animado
  const handleRequestBack = (): boolean => {
    if (showDiscardModal) {
      setShowDiscardModal(false);
      return false;
    }
    if (hasUnsavedInput) setShowDiscardModal(true);
    return !hasUnsavedInput;
  };

  const subjectOptions: M3SelectOption[] = [
    ...subjects.map((s) => ({
      value: s.id,
      label: s.name,
      sublabel: s.isArchived ? 'Archivada' : s.code || undefined,
      color: s.color,
      icon: <SubjectBadge icon={s.icon} color={s.color} size="select" />,
    })),
    { value: NO_SUBJECT, label: 'Sin materia', icon: <Unlink className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  ];
  const subject = subjects.find((s) => s.id === subjectChoice);

  const addFiles = (picked: FileList | null | undefined) => {
    if (!picked || picked.length === 0) return;
    const incoming = [...picked];
    setFiles((current) => {
      const known = new Set(current.map(fileKey));
      return [...current, ...incoming.filter((file) => !known.has(fileKey(file)))];
    });
    setErrorMessage(null);
  };

  const dragProps = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setIsDraggingOver(true);
    },
    onDragLeave: () => setIsDraggingOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setIsDraggingOver(false);
      addFiles(e.dataTransfer.files);
    },
  };

  const webUrl = normalizeWebUrl(linkUrl);
  const suggestedName = webUrl ? siteNameOf(webUrl) : '';

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (addMode === 'link' && !webUrl) {
      setUrlError(linkUrl.trim() ? URL_ERROR : 'Pega la dirección del enlace.');
      urlRef.current?.focus();
      return;
    }
    if (!subjectChoice) {
      setSubjectError('Elige su materia, o «Sin materia».');
      return;
    }
    const subjectId = subjectChoice === NO_SUBJECT ? '' : subjectChoice;
    setIsSubmitting(true);
    setErrorMessage(null);
    let saved = 0;
    try {
      if (addMode === 'link' && webUrl) {
        await onAddLink(subjectId, linkName.trim() || suggestedName, webUrl);
        saved = 1;
      } else {
        for (const file of files) {
          await onAddFile(subjectId, file);
          saved += 1;
        }
      }
      onDone({ count: saved, subjectId, isLink: addMode === 'link' });
    } catch (err: unknown) {
      // Los que ya se guardaron salen de la lista: al reintentar no se repiten
      setFiles((current) => current.slice(saved));
      const reason = err instanceof Error && err.name !== 'QuotaExceededError' ? err.message : 'No queda espacio en el dispositivo.';
      setErrorMessage(saved > 0 ? `Se ${saved === 1 ? 'guardó 1 archivo' : `guardaron ${saved} archivos`}; el resto no. ${reason}` : reason);
      setIsSubmitting(false);
    }
  };

  // Vista previa: el mismo cuadro de color que tendrá en la lista
  const isLink = addMode === 'link';
  const first = files[0];
  const format = isLink ? fileFormatOf('url', true) : first ? fileFormatOf(extensionOf(first.name)) : null;
  const PreviewIcon = format?.Icon ?? UploadCloud;
  const previewTitle = isLink ? linkName.trim() || suggestedName : files.length > 1 ? `${files.length} archivos` : first?.name;
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const preview = (
    <DetailHero
      compact
      color={subject?.color}
      leading={
        <DetailIconTile color={format?.color ?? '#5E6B7A'} size="md">
          <PreviewIcon className="h-6 w-6" />
        </DetailIconTile>
      }
      kicker={<SubjectText text={subject?.name ?? (subjectChoice === NO_SUBJECT ? 'Sin materia' : isLink ? 'Enlace' : 'Archivo')} subjects={[subject]} />}
      title={previewTitle || <span className="text-[var(--color-md-on-surface-variant)]">{isLink ? 'Pega un enlace' : 'Elige un archivo'}</span>}
      chips={
        isLink ? (
          webUrl && <DetailChip icon={<Globe className="h-3 w-3 shrink-0" aria-hidden="true" />}>{new URL(webUrl).hostname.replace(/^www\./, '')}</DetailChip>
        ) : (
          first && <DetailChip icon={<HardDrive className="h-3 w-3 shrink-0" aria-hidden="true" />}>{formatBytes(totalSize)}</DetailChip>
        )
      }
    />
  );

  return (
    <>
      <FormSheet
        preview={preview}
        title="Agregar archivo"
        subtitle="Desde tu dispositivo o con un enlace"
        onBack={onCancel}
        onRequestBack={handleRequestBack}
        sheetRef={sheetRef}
        backLabel="Volver a los archivos"
        backPriority={BACK_PRIORITY.SUBVIEW}
        onSubmit={(e) => void handleSubmit(e)}
        submitLabel={!isLink && files.length > 1 ? `Agregar ${files.length}` : 'Agregar'}
        isSubmitting={isSubmitting}
        submitDisabled={!isLink && files.length === 0}
        error={errorMessage}
        onDismissError={() => setErrorMessage(null)}
      >
        <FormSection title="Qué quieres guardar">
          <SegmentedControl
            value={addMode}
            onChange={(mode) => {
              setAddMode(mode);
              setErrorMessage(null);
            }}
            options={MODE_OPTIONS}
            ariaLabel="Qué quieres guardar"
          />

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPTED_FILES}
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
          />

          {!isLink ? (
            files.length > 0 ? (
              <div {...dragProps} className="space-y-2">
                <ul className="space-y-2">
                  {files.map((file) => {
                    const { color, Icon, label } = fileFormatOf(extensionOf(file.name));
                    return (
                      <li key={fileKey(file)} className="flex items-center gap-3 rounded-3xl bg-[var(--color-md-on-surface)]/[0.05] p-2">
                        <span aria-hidden="true" style={fillWithInk(color)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 break-words text-sm font-bold leading-snug text-[var(--color-md-on-surface)]">{file.name}</span>
                          <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">
                            {label} · {formatBytes(file.size)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setFiles((current) => current.filter((item) => item !== file))}
                          aria-label={`Quitar ${file.name}`}
                          className="hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/[0.08] active:scale-95"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button type="button" onClick={() => fileInputRef.current?.click()} className={CHIP_TEXT_BUTTON_CLASS}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Agregar otro
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                {...dragProps}
                className={`flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed p-6 text-center transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.98] sm:p-8 ${
                  isDraggingOver
                    ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)]'
                    : 'border-[var(--color-md-outline)] hover:border-[var(--color-md-primary)] hover:bg-[var(--color-md-on-surface)]/[0.04]'
                }`}
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
                  <UploadCloud className="h-7 w-7" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold text-[var(--color-md-on-surface)]">
                  {isDraggingOver ? (
                    'Suéltalos aquí'
                  ) : (
                    <>
                      Toca para elegir uno o varios
                      <span className="hidden lg:inline">, o arrástralos aquí</span>
                    </>
                  )}
                </span>
                <span className="text-xs text-[var(--color-md-on-surface-variant)]">{ACCEPTED_LABELS.join(' · ')}</span>
              </button>
            )
          ) : (
            <div className="space-y-3 animate-in fade-in duration-150">
              <FormField htmlFor="doc-link-url" label="Dirección del enlace" required error={urlError}>
                <input
                  ref={urlRef}
                  id="doc-link-url"
                  type="url"
                  inputMode="url"
                  autoFocus
                  value={linkUrl}
                  aria-invalid={urlError ? true : undefined}
                  aria-describedby={urlError ? 'doc-link-url-error' : undefined}
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    setUrlError(null);
                  }}
                  onBlur={() => linkUrl.trim() && !webUrl && setUrlError(URL_ERROR)}
                  placeholder="Ej.: https://drive.google.com/…"
                  className={formInputClass}
                />
              </FormField>

              <FormField htmlFor="doc-link-name" label="Nombre" hint={suggestedName ? undefined : 'Si lo dejas vacío, se usa el nombre del sitio.'}>
                <input
                  id="doc-link-name"
                  type="text"
                  value={linkName}
                  onChange={(e) => setLinkName(e.target.value)}
                  placeholder={suggestedName || 'Ej.: Diapositivas unidad 3'}
                  className={formInputClass}
                />
              </FormField>

              <div className="space-y-1.5">
                <p className="text-xs text-[var(--color-md-on-surface-variant)]">¿Aún no lo tienes? Abre el sitio y copia ahí la dirección:</p>
                <div className="flex flex-wrap gap-1.5">
                  {CLOUD_SITES.map((site) => (
                    <button key={site.label} type="button" onClick={() => void openExternalUrl(site.url)} className={optionChipClass(false)}>
                      <SquareArrowOutUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {site.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </FormSection>

        <FormSection title="Materia" description={subjects.length === 0 ? 'Aún no tienes materias. Podrás elegirla después, en ⋮.' : undefined}>
          {subjects.length === 0 ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--color-md-on-surface)]">
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              Se guardará sin materia
            </p>
          ) : (
            <M3Select
              value={subjectChoice}
              onChange={(value) => {
                setSubjectChoice(value);
                setSubjectError(null);
              }}
              options={subjectOptions}
              placeholder="Elige una materia"
              error={subjectError}
              required
            />
          )}
        </FormSection>
      </FormSheet>

      {/* Siempre montado para que el diálogo también anime su salida */}
      <ConfirmDialog
        isOpen={showDiscardModal}
        title="¿Salir sin guardar?"
        cancelLabel="Seguir editando"
        confirmLabel="Salir sin guardar"
        confirmIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
        onConfirm={() => {
          setShowDiscardModal(false);
          sheetRef.current?.close();
        }}
        onCancel={() => setShowDiscardModal(false)}
      >
        {files.length > 0
          ? files.length === 1
            ? `«${files[0].name}» no se agregará.`
            : `Los ${files.length} archivos elegidos no se agregarán.`
          : 'Se perderá el enlace que escribiste.'}
      </ConfirmDialog>
    </>
  );
};
