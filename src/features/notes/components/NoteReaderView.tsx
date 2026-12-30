import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Copy, Edit2, Image as ImageIcon, Info, Loader2, Mic, Share2, Tags, Trash2, X } from 'lucide-react';
import { IMAGE_ACCEPT } from '../../../shared/utils/imageFormats';
import { SubjectBadge, SubjectIcon } from '../../subjects/components/SubjectIcon';
import { VoiceNoteEmbed, VoiceNotesSection, VoiceRecorderModal } from './VoiceNotes';
import { useNoteImages } from '../hooks/useNoteImages';
import { useNoteAudios } from '../hooks/useNoteAudios';
import { useVoiceNoteSlots } from '../hooks/useVoiceNoteSlots';
import { VOICE_NOTE_ATTR, getEmbeddedAudioIds, removeVoiceNoteEmbed } from '../utils/voiceNoteEmbeds';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { PAGE_HEADER_PRIMARY_BUTTON, PageHeader } from '../../../shared/components/PageHeader';
import { DetailAction, DetailActions, DetailChip, DetailHero, DetailIconTile } from '../../../shared/components/detail/DetailKit';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { ImageZoomModal } from '../../../shared/components/ImageZoomModal';
import { useObjectUrl } from '../../../shared/hooks/useObjectUrl';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { Button } from '../../../shared/components/atoms';
import { sanitizeNoteHtml } from '../../../shared/utils/sanitizeHtml';
import { isWebUrl, openExternalUrl } from '../../../shared/utils/openExternalUrl';
import { noteTextLines } from '../utils/notePreview';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { formatNoteDate, getNoteStats } from '../utils/noteListHelpers';
import type { NoteCategory } from '../utils/personalNotes';
import type { Note, NoteAudio, NoteImage, UpdateNoteDTO } from '../types';

interface NoteReaderViewProps {
  note: Note;
  category: NoteCategory;
  isClosing: boolean;
  backButton: React.ReactNode;
  today: Date;
  toast: { text: string; action?: ToastAction } | null;
  onClearToast: () => void;
  onShowToast: (message: string, action?: ToastAction) => void;
  onBack: () => void;
  onEdit: (note: Note) => void;
  onShare: (note: Note) => void;
  /** Nombre, materia y etiquetas, sin abrir el editor. */
  onEditDetails: (note: Note) => void;
  onRequestDelete: (note: Note) => void;
  onUpdateNote: (id: string, dto: UpdateNoteDTO) => Promise<Note>;
  onNoteUpdated: (note: Note) => void;
  /** Diálogos compartidos con la lista (detalles y eliminar). */
  dialogs: React.ReactNode;
}

/**
 * Vista de lectura a pantalla completa de un apunte: folio continuo, fotos del pizarrón,
 * notas de voz (insertadas y sueltas), casillas de tareas interactivas y detalles.
 */
export const NoteReaderView: React.FC<NoteReaderViewProps> = ({
  note,
  category,
  isClosing,
  backButton,
  today,
  toast,
  onClearToast,
  onShowToast,
  onBack,
  onEdit,
  onShare,
  onEditDetails,
  onRequestDelete,
  onUpdateNote,
  onNoteUpdated,
  dialogs,
}) => {
  const [zoomedImage, setZoomedImage] = useState<NoteImage | null>(null);
  const [zoomedInlineImage, setZoomedInlineImage] = useState<{ src: string; alt?: string } | null>(null);
  const [imageToDelete, setImageToDelete] = useState<NoteImage | null>(null);
  const [isRecorderOpen, setIsRecorderOpen] = useState(false);
  const [isUploadingInReader, setIsUploadingInReader] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  const readerCameraInputRef = useRef<HTMLInputElement>(null);
  const readerGalleryInputRef = useRef<HTMLInputElement>(null);

  const {
    images: readingNoteImages,
    addImage: addImageToReadingNote,
    removeImage: removeImageFromReadingNote,
  } = useNoteImages(note.id);
  const {
    audios: readingNoteAudios,
    addAudio: addAudioToReadingNote,
    renameAudio: renameReadingNoteAudio,
    removeAudio: removeReadingNoteAudio,
    restoreAudio: restoreReadingNoteAudio,
  } = useNoteAudios(note.id);

  const readingNoteHtml = useMemo(() => sanitizeNoteHtml(note.content), [note.content]);
  const { containerRef: readerContentRef, slots: readerVoiceSlots } = useVoiceNoteSlots(readingNoteHtml);
  const [readerElement, setReaderElement] = useState<HTMLDivElement | null>(null);
  const setReaderRef = useCallback(
    (element: HTMLDivElement | null) => {
      readerContentRef(element);
      setReaderElement(element);
    },
    [readerContentRef]
  );

  useEffect(() => {
    if (!readerElement || !readingNoteHtml.includes('data-latex')) return;
    let alive = true;
    void import('../utils/mathRender').then(({ renderMathIn }) => {
      if (alive) renderMathIn(readerElement);
    });
    return () => {
      alive = false;
    };
  }, [readerElement, readingNoteHtml]);

  // El título del apunte sube a la barra cuando su tarjeta deja de verse: antes salía dos veces seguidas
  const heroRef = useRef<HTMLDivElement>(null);
  const [heroShown, setHeroShown] = useState(true);
  useEffect(() => {
    if (!heroRef.current) return;
    // 84 px: la barra, que tapa lo que pasa por debajo
    const observer = new IntersectionObserver(([entry]) => setHeroShown(entry.isIntersecting), { rootMargin: '-84px 0px 0px' });
    observer.observe(heroRef.current);
    return () => observer.disconnect();
  }, []);

  const readerLooseAudios = useMemo(() => {
    const embedded = getEmbeddedAudioIds(readingNoteHtml);
    return readingNoteAudios.filter((audio) => !embedded.has(audio.id));
  }, [readingNoteAudios, readingNoteHtml]);

  const saveContent = async (content: string) => {
    try {
      onNoteUpdated(await onUpdateNote(note.id, { content }));
    } catch {
      onShowToast('No se pudo actualizar el apunte. Vuelve a intentarlo.');
    }
  };

  // El apunte tal como está ahora: al deshacer pudo cambiar (una casilla marcada, por ejemplo)
  const contentRef = useRef(note.content);
  useEffect(() => {
    contentRef.current = note.content;
  }, [note.content]);

  /** Elimina una nota de voz; si estaba dentro del texto, deshacer la devuelve a su sitio. */
  const handleDeleteVoice = async (audio: NoteAudio, embedded: boolean) => {
    const before = contentRef.current;
    const without = embedded ? removeVoiceNoteEmbed(before, audio.id) : before;
    // Primero se quita del texto: así el reproductor no llega a mostrarse como «no disponible»
    if (embedded) await saveContent(without);
    await removeReadingNoteAudio(audio.id);
    onShowToast('Nota de voz eliminada.', {
      label: 'Deshacer',
      onClick: () => {
        void restoreReadingNoteAudio(audio).then(() => {
          // Si el texto cambió entretanto no se pisa: la grabación queda en «Notas de voz», debajo
          if (embedded && contentRef.current === without) return saveContent(before);
        });
      },
    });
  };

  const handleReaderTaskToggle = async (container: HTMLElement, item: Element | null) => {
    if (!item) return;
    const index = Array.from(container.querySelectorAll('ul[data-type="taskList"] > li')).indexOf(item);
    if (index < 0) return;
    const doc = new DOMParser().parseFromString(note.content, 'text/html');
    const target = doc.querySelectorAll('ul[data-type="taskList"] > li')[index];
    if (!target) return;
    const checked = target.getAttribute('data-checked') !== 'true';
    target.setAttribute('data-checked', String(checked));
    const input = target.querySelector(':scope > label > input[type="checkbox"]');
    if (input) {
      if (checked) input.setAttribute('checked', 'checked');
      else input.removeAttribute('checked');
    }
    try {
      const saved = await onUpdateNote(note.id, { content: doc.body.innerHTML });
      onNoteUpdated(saved);
    } catch {
      onShowToast('No se pudo guardar la tarea. Vuelve a intentarlo.');
    }
  };

  const handleReaderFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      setIsUploadingInReader(true);
      for (let i = 0; i < files.length; i++) {
        await addImageToReadingNote(files[i]);
      }
    } catch (err: unknown) {
      onShowToast(err instanceof Error ? err.message : 'No se pudo agregar la foto.');
    } finally {
      setIsUploadingInReader(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleCopyText = async () => {
    try {
      const clean = noteTextLines(note.content);
      const textToCopy = clean ? `${note.title}\n\n${clean}` : note.title;
      await navigator.clipboard.writeText(textToCopy);
      onShowToast('Texto copiado.');
    } catch (e) {
      console.warn('Error al copiar al portapapeles:', e);
      onShowToast('No se pudo copiar el texto.');
    }
  };

  const formatter = useTimeFormatter();
  const dateOf = (iso: string) => formatNoteDate(iso, today, formatter.time);
  const stats = getNoteStats(note);
  const wasEdited = note.updatedAt !== note.createdAt;

  return (
    <div className={`relative flex min-h-[100dvh] w-full flex-col pb-16 ${isClosing ? 'm3-sheet-exit' : 'm3-sheet-enter'}`}>
      {backButton}
      <PageHeader
        title={heroShown ? 'Apunte' : note.title || 'Apunte sin título'}
        subtitle={heroShown ? undefined : (
          <span className="flex items-center gap-1.5">
            <SubjectBadge icon={category.icon} color={category.color} size="xs" />
            <span className="truncate">{category.name}</span>
          </span>
        )}
        onBack={onBack}
        backLabel="Volver a los apuntes"
        className=""
        actions={
          <>
            <button type="button" onClick={() => onEdit(note)} className={PAGE_HEADER_PRIMARY_BUTTON}>
              <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Editar</span>
            </button>
            <M3KebabMenu
              title={note.title || 'Apunte sin título'}
              subtitle={category.name}
              accent={category.color}
              size="md"
              ariaLabel="Opciones del apunte"
              items={[
                {
                  id: 'camera',
                  label: 'Tomar foto',
                  icon: <Camera className="h-4 w-4 text-[var(--color-md-primary)]" />,
                  onClick: () => readerCameraInputRef.current?.click(),
                  disabled: isUploadingInReader,
                },
                {
                  id: 'gallery',
                  label: 'Agregar de la galería',
                  icon: <ImageIcon className="h-4 w-4 text-[var(--color-md-primary)]" />,
                  onClick: () => readerGalleryInputRef.current?.click(),
                  disabled: isUploadingInReader,
                },
                {
                  id: 'voice',
                  label: 'Grabar nota de voz',
                  icon: <Mic className="h-4 w-4 text-[var(--color-md-primary)]" />,
                  onClick: () => setIsRecorderOpen(true),
                },
                {
                  id: 'copy',
                  label: 'Copiar texto',
                  icon: <Copy className="h-4 w-4 text-[var(--color-md-primary)]" />,
                  onClick: () => void handleCopyText(),
                },
                {
                  id: 'edit-details',
                  label: 'Nombre y materia',
                  icon: <Tags className="h-4 w-4 text-[var(--color-md-primary)]" />,
                  onClick: () => onEditDetails(note),
                },
                {
                  id: 'details',
                  label: 'Información',
                  icon: <Info className="h-4 w-4 text-[var(--color-md-primary)]" />,
                  onClick: () => setIsDetailsModalOpen(true),
                },
                {
                  id: 'share',
                  label: 'Compartir apunte',
                  icon: <Share2 className="h-4 w-4 text-[var(--color-md-primary)]" />,
                  onClick: () => onShare(note),
                },
                {
                  id: 'delete',
                  label: 'Eliminar apunte',
                  icon: <Trash2 className="h-4 w-4" />,
                  variant: 'destructive',
                  onClick: () => onRequestDelete(note),
                },
              ]}
            />
          </>
        }
      />

      <input
        ref={readerCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleReaderFiles}
        className="hidden"
      />
      <input
        ref={readerGalleryInputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        onChange={handleReaderFiles}
        className="hidden"
      />

      <div className="mx-auto w-full max-w-3xl space-y-3 px-3 py-3 sm:px-6 sm:py-6">
        <div ref={heroRef}>
        <DetailHero
          color={category.color}
          leading={
            <DetailIconTile color={category.color}>
              <SubjectIcon icon={category.icon} className="h-8 w-8" />
            </DetailIconTile>
          }
          kicker={category.code ? `${category.name} · ${category.code}` : category.name}
          title={note.title || 'Apunte sin título'}
          chips={
            <>
              <DetailChip>
                <time dateTime={note.createdAt}>
                  {dateOf(note.createdAt)}
                  {wasEdited ? ` · editado ${dateOf(note.updatedAt).toLowerCase()}` : ''}
                </time>
              </DetailChip>
              {note.tags.map((t) => (
                <DetailChip key={t} tone="tonal">
                  #{t}
                </DetailChip>
              ))}
            </>
          }
          actions={
            <DetailActions>
              <DetailAction
                icon={<Camera className="h-4 w-4" aria-hidden="true" />}
                label="Foto"
                busy={isUploadingInReader}
                onClick={() => readerCameraInputRef.current?.click()}
              />
              <DetailAction icon={<Mic className="h-4 w-4" aria-hidden="true" />} label="Nota de voz" onClick={() => setIsRecorderOpen(true)} />
              <DetailAction icon={<Share2 className="h-4 w-4" aria-hidden="true" />} label="Compartir" onClick={() => onShare(note)} />
            </DetailActions>
          }
        />
        </div>
        <article className={`${note.docFormat === 'apa' ? 'note-apa ' : ''}md-card w-full space-y-5 rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-5 text-[var(--color-md-on-surface)] shadow-xs soft:rounded-3xl sm:p-8`}>
          <div
            onClick={(e) => {
              const target = e.target as HTMLElement;
              if (target && target.tagName === 'IMG') {
                const img = target as HTMLImageElement;
                setZoomedInlineImage({ src: img.src, alt: img.alt || 'Foto del apunte' });
                return;
              }
              const link = target?.closest('a[href]');
              const href = link?.getAttribute('href') ?? undefined;
              if (isWebUrl(href)) {
                e.preventDefault();
                void openExternalUrl(href);
                return;
              }
              const taskLabel = target?.closest('ul[data-type="taskList"] > li > label');
              if (taskLabel) void handleReaderTaskToggle(e.currentTarget, taskLabel.parentElement);
            }}
            ref={setReaderRef}
            className="note-content select-text text-15px leading-relaxed sm:text-base [&_img]:cursor-zoom-in"
            dangerouslySetInnerHTML={{ __html: readingNoteHtml }}
          />
          {readerVoiceSlots.map((slot, index) =>
            createPortal(
              <VoiceNoteEmbed
                audioId={slot.audioId}
                fallbackName={slot.name}
                onRemoved={() => void saveContent(removeVoiceNoteEmbed(note.content, slot.audioId))}
                onDelete={(audio) => handleDeleteVoice(audio, true)}
              />,
              slot.element,
              `${slot.audioId}-${index}`
            )
          )}

          {isUploadingInReader && (
            <p role="status" className="flex items-center gap-2 text-xs font-semibold text-[var(--color-md-on-surface-variant)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--color-md-primary)]" aria-hidden="true" />
              Agregando fotos…
            </p>
          )}

          {readingNoteImages.length > 0 && (
            <section
              className="space-y-3 border-t border-[var(--color-md-outline-variant)] pt-5 soft:rounded-3xl soft:border-t-0 soft:bg-[var(--color-md-on-surface)]/[0.05] soft:p-4"
              aria-label="Fotos del pizarrón"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">
                  Fotos del pizarrón
                  <span className="ml-1.5 font-medium text-[var(--color-md-on-surface-variant)]">
                    {readingNoteImages.length}
                  </span>
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isUploadingInReader}
                    onClick={() => readerCameraInputRef.current?.click()}
                    aria-label="Tomar otra foto"
                    className="hit-44 flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-md-primary)] transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-95 disabled:opacity-40"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={isUploadingInReader}
                    onClick={() => readerGalleryInputRef.current?.click()}
                    aria-label="Agregar fotos de la galería"
                    className="hit-44 flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-md-primary)] transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-95 disabled:opacity-40"
                  >
                    <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {readingNoteImages.map((img) => (
                  <ThumbnailCard
                    key={img.id}
                    image={img}
                    onZoom={() => setZoomedImage(img)}
                    onDelete={() => setImageToDelete(img)}
                  />
                ))}
              </div>
            </section>
          )}

          <VoiceNotesSection
            audios={readerLooseAudios}
            onRecord={() => setIsRecorderOpen(true)}
            onRename={renameReadingNoteAudio}
            onDelete={(audio) => handleDeleteVoice(audio, false)}
            canUndoDelete
            className="border-t border-[var(--color-md-outline-variant)] pt-5 soft:rounded-3xl soft:border-t-0 soft:bg-[var(--color-md-on-surface)]/[0.05] soft:p-4"
          />
        </article>
      </div>

      <VoiceRecorderModal
        isOpen={isRecorderOpen}
        onClose={() => setIsRecorderOpen(false)}
        onSave={async ({ blob, mimeType, durationMs, name }) => {
          const audio = await addAudioToReadingNote(blob, mimeType, durationMs, name);
          const embed = document.createElement('div');
          embed.setAttribute(VOICE_NOTE_ATTR, audio.id);
          embed.setAttribute('data-name', audio.name);
          embed.className = 'voice-note-embed';
          try {
            onNoteUpdated(await onUpdateNote(note.id, { content: `${note.content}${embed.outerHTML}` }));
          } catch {
            // La grabación ya está guardada: si falla, se ve en «Notas de voz», debajo
          }
          onShowToast('Nota de voz agregada al final del apunte.');
        }}
      />

      <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="compact" onClose={onClearToast} />

      <Modal isOpen={isDetailsModalOpen} onClose={() => setIsDetailsModalOpen(false)} title="Información del apunte" maxWidth="sm">
        <dl className="divide-y divide-[var(--color-md-outline-variant)] text-sm soft:space-y-1.5 soft:divide-y-0">
          {[
            ['Palabras', String(stats.words)],
            ['Caracteres', String(stats.chars)],
            ['Fotos del pizarrón', String(readingNoteImages.length)],
            ['Notas de voz', String(readingNoteAudios.length)],
            ['Creado', dateOf(note.createdAt)],
            ['Última edición', dateOf(note.updatedAt)],
          ].map(([term, value]) => (
            <div
              key={term}
              className="flex justify-between gap-4 py-2 soft:rounded-2xl soft:bg-[var(--color-md-on-surface)]/[0.05] soft:px-3.5 soft:py-2.5"
            >
              <dt className="text-[var(--color-md-on-surface-variant)]">{term}</dt>
              <dd className="text-right font-semibold text-[var(--color-md-on-surface)]">{value}</dd>
            </div>
          ))}
        </dl>
        <ModalActions>
          <Button icon={<X className="h-4 w-4" aria-hidden="true" />} variant="secondary" size="sm" onClick={() => setIsDetailsModalOpen(false)}>
            Cerrar
          </Button>
        </ModalActions>
      </Modal>

      {dialogs}

      <ConfirmDialog
        isOpen={imageToDelete !== null}
        title="¿Eliminar la foto?"
        confirmLabel="Eliminar"
        onConfirm={async () => {
          if (imageToDelete) {
            const undo = await removeImageFromReadingNote(imageToDelete.id);
            setImageToDelete(null);
            onShowToast('Foto eliminada.', undo && { label: 'Deshacer', onClick: () => void undo() });
          }
        }}
        onCancel={() => setImageToDelete(null)}
      >
        Se quitará de este apunte. Si la tienes en tu galería, ahí no cambia.
      </ConfirmDialog>

      {zoomedImage && <LightboxModal image={zoomedImage} onClose={() => setZoomedImage(null)} />}

      {zoomedInlineImage && (
        <ImageZoomModal src={zoomedInlineImage.src} alt={zoomedInlineImage.alt} onClose={() => setZoomedInlineImage(null)} />
      )}
    </div>
  );
};

interface LightboxModalProps {
  image: NoteImage;
  onClose: () => void;
}

const LightboxModal: React.FC<LightboxModalProps> = ({ image, onClose }) => {
  const objectUrl = useObjectUrl(image.blob);
  if (!objectUrl) return null;
  return <ImageZoomModal src={objectUrl} alt={image.name} onClose={onClose} />;
};

interface ThumbnailCardProps {
  image: NoteImage;
  onZoom: () => void;
  onDelete: () => void;
}

const ThumbnailCard: React.FC<ThumbnailCardProps> = ({ image, onZoom, onDelete }) => {
  const objectUrl = useObjectUrl(image.blob);
  if (!objectUrl) return null;

  return (
    <div className="relative aspect-square select-none overflow-hidden rounded-2xl bg-[var(--color-md-surface-container-high)]">
      <button type="button" onClick={onZoom} aria-label={`Ampliar ${image.name || 'la foto'}`} className="group h-full w-full cursor-zoom-in transition-transform duration-150 active:scale-[0.98]">
        <img src={objectUrl} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
      </button>
      <span className="absolute right-1.5 top-1.5">
        <button
          type="button"
          onClick={onDelete}
          aria-label="Eliminar foto"
          title="Eliminar foto"
          className="hit-44 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-md-card-bg)]/90 text-[var(--color-md-error)] shadow-md transition-transform duration-150 active:scale-95"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </span>
    </div>
  );
};
