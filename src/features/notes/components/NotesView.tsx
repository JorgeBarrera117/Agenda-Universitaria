import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { IMAGE_ACCEPT } from '../../../shared/utils/imageFormats';
import {
  Plus,
  Edit2,
  TextCursorInput,
  Trash2,
  FileText,
  BookOpen,
  Camera,
  Image as ImageIcon,
  Loader2,
  LayoutGrid,
  List as ListIcon,
  ArrowUpDown,
  Copy,
  Info,
  Share2,
  FileDown,
  Mic,
  FilePlus2,
} from 'lucide-react';
import { useNotes } from '../hooks/useNotes';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { SubjectBadge, SubjectIcon } from '../../subjects/components/SubjectIcon';
import { useNoteImages } from '../hooks/useNoteImages';
import { NoteEditor } from './NoteEditor';
import { NoteDetailsModal } from './NoteDetailsModal';
import { VoiceNoteEmbed, VoiceNotesSection, VoiceRecorderModal } from './VoiceNotes';
import { useNoteAudios, useNoteAudioCounts } from '../hooks/useNoteAudios';
import { useVoiceNoteSlots } from '../hooks/useVoiceNoteSlots';
import { VOICE_NOTE_ATTR, getEmbeddedAudioIds, removeVoiceNoteEmbed } from '../utils/voiceNoteEmbeds';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { StickyToolbar } from '../../../shared/components/StickyToolbar';
import { PAGE_HEADER_PRIMARY_BUTTON, PageHeader } from '../../../shared/components/PageHeader';
import { DetailAction, DetailActions, DetailChip, DetailHero, DetailIconTile } from '../../../shared/components/detail/DetailKit';
import { SearchField } from '../../../shared/components/SearchField';
import { M3Select } from '../../../shared/components/M3Select';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { ImageZoomModal } from '../../../shared/components/ImageZoomModal';
import { ContextualToast } from '../../../shared/components/ContextualToast';
import { ImportNoteModal } from './ImportNoteModal';
import {
  AGNOTE_EXTENSION,
  AGNOTE_MIME_TYPE,
  exportNoteToAgnote,
  parseAgnoteContent,
  type NoteSharePackage,
} from '../services/noteShareService';
import { db } from '../../../shared/db/AppDatabase';
import { useLiveQuery } from 'dexie-react-hooks';
import { Button, Card } from '../../../shared/components/atoms';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { useExitTransition, MOTION_EXIT_MS } from '../../../shared/hooks/useExitTransition';
import { sanitizeNoteHtml } from '../../../shared/utils/sanitizeHtml';
import type { Note, CreateNoteDTO, NoteImage } from '../types';
import { CARD_INTERACTIVE_CLASS, CARD_SURFACE_CLASS, HEADER_SCRIM_CLASS } from '../../../shared/styles/surfaces';
import { notePlainText, parseNotePreview, type NotePreviewData } from '../utils/notePreview';
import { forgetOpenNote } from '../utils/openNoteMemory';
import { isWebUrl, openExternalUrl } from '../../../shared/utils/openExternalUrl';
import { PERSONAL_CATEGORY, PERSONAL_CHOICE, getNoteCategory, subjectIdToChoice } from '../utils/personalNotes';
import type { NotesRequest } from '../types/notesRequest';

interface NotesViewProps {
  /** Pedido de otra pestaña: escribir un apunte de una materia o ver sus apuntes. */
  request?: NotesRequest | null;
  onEditorActiveChange?: (isActive: boolean) => void;
  isActive?: boolean;
}

/** Fecha legible: "Hoy, 10:42", "Ayer, 18:05", "lun 3 nov, 09:15" o "3 nov 2025". */
function formatNoteDate(iso: string, today: Date): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = Math.round((startOfDay(today) - startOfDay(date)) / 86_400_000);
  if (daysAgo === 0) return `Hoy, ${time}`;
  if (daysAgo === 1) return `Ayer, ${time}`;
  if (date.getFullYear() === today.getFullYear()) {
    return `${date.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
  }
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const NotesView: React.FC<NotesViewProps> = ({
  request,
  onEditorActiveChange,
  isActive = true,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    request?.subjectId ? subjectIdToChoice(request.subjectId) : 'all'
  );

  const [searchQuery, setSearchQuery] = useState('');

  // Modo de visualización de galería: cuadrícula 2 columnas o lista
  const [galleryLayout, setGalleryLayout] = useState<'grid' | 'list'>('grid');

  // Ordenamiento de documentos
  const [sortBy, setSortBy] = useState<'updatedAt' | 'createdAt' | 'title'>('updatedAt');

  const { notes, addNote, updateNote, removeNote, getNote } = useNotes(
    selectedSubjectId,
    searchQuery
  );
  const { subjects } = useSubjects();

  // Mapa de materias memoizado para búsqueda O(1) de asignaturas
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  // Optimización de Memoria: Conteo de fotos por apunte mediante claves de índice Dexie
  const imageCounts = useLiveQuery(async () => {
    try {
      const noteIds = (await db.noteImages.orderBy('noteId').keys()) as string[];
      const counts: Record<string, number> = {};
      for (const id of noteIds) {
        counts[id] = (counts[id] || 0) + 1;
      }
      return counts;
    } catch (err) {
      console.warn('Error al consultar conteo de imágenes:', err);
      return {};
    }
  }, []);

  const audioCounts = useNoteAudioCounts();

  // Vistas a pantalla completa: 'list' (galería), 'editor' (crear/editar), 'reader' (lectura)
  const [viewMode, setViewMode] = useState<'list' | 'editor' | 'reader'>('list');
  const [editingNote, setEditingNote] = useState<Note | undefined>(undefined);

  // Pedido de otra pestaña: se atiende durante el render al cambiar el nonce (sin efectos en cascada).
  // «Ver apuntes» muestra la lista filtrada; «Tomar apunte» deja el editor pendiente (ver abajo)
  const [seenRequestNonce, setSeenRequestNonce] = useState<number | null>(null);
  const [composePending, setComposePending] = useState(false);
  // «resume»: reabrir el apunte que quedó abierto cuando el sistema cerró la app
  const [resumeNoteId, setResumeNoteId] = useState<string | null>(null);
  if (request && request.nonce !== seenRequestNonce) {
    setSeenRequestNonce(request.nonce);
    setSelectedSubjectId(request.subjectId ? subjectIdToChoice(request.subjectId) : 'all');
    setViewMode('list');
    setComposePending(request.intent === 'compose');
    setResumeNoteId(request.intent === 'resume' ? (request.noteId ?? null) : null);
  }

  // «Tomar apunte»: el editor se abre un cuadro después, ya montada la pestaña. Si se montara en el
  // mismo render en que aparece la pestaña (que sale de su Suspense), React desconecta y reconecta
  // sus efectos y Tiptap queda con un editor destruido. Igual que al tocar el botón flotante
  useEffect(() => {
    if (!composePending) return;
    const timer = window.setTimeout(() => {
      setComposePending(false);
      setEditingNote(undefined);
      setViewMode('editor');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [composePending]);

  // Reabre el apunte que se estaba editando (ya guardado por el autoguardado), igual que
  // «Tomar apunte»: un cuadro después de montada la pestaña
  useEffect(() => {
    if (!resumeNoteId) return;
    let cancelled = false;
    void getNote(resumeNoteId).then((note) => {
      if (cancelled) return;
      setResumeNoteId(null);
      if (!note) {
        forgetOpenNote();
        return;
      }
      setEditingNote(note);
      setViewMode('editor');
    });
    return () => {
      cancelled = true;
    };
  }, [resumeNoteId, getNote]);
  const [readingNote, setReadingNote] = useState<Note | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);
  // «Cambiar nombre» desde el menú ⋮, sin abrir el apunte
  const [noteToRename, setNoteToRename] = useState<Note | null>(null);
  const [zoomedImage, setZoomedImage] = useState<NoteImage | null>(null);
  const [zoomedInlineImage, setZoomedInlineImage] = useState<{ src: string; alt?: string } | null>(null);
  const [imageToDelete, setImageToDelete] = useState<NoteImage | null>(null);

  // Hook para las imágenes de la nota que se está leyendo
  const {
    images: readingNoteImages,
    addImage: addImageToReadingNote,
    removeImage: removeImageFromReadingNote,
  } = useNoteImages(readingNote?.id);
  const {
    audios: readingNoteAudios,
    addAudio: addAudioToReadingNote,
    renameAudio: renameReadingNoteAudio,
    removeAudio: removeReadingNoteAudio,
  } = useNoteAudios(readingNote?.id);
  const [isRecorderOpen, setIsRecorderOpen] = useState(false);

  const readingNoteHtml = useMemo(
    () => (readingNote ? sanitizeNoteHtml(readingNote.content) : ''),
    [readingNote]
  );
  // Notas de voz insertadas en el texto (se montan en su sitio) y las que van aparte, debajo
  const { containerRef: readerContentRef, slots: readerVoiceSlots } = useVoiceNoteSlots(readingNoteHtml);
  // Fórmulas del apunte: el HTML guarda solo el LaTeX (data-latex) y aquí se dibujan con KaTeX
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
  const readerLooseAudios = useMemo(() => {
    const embedded = getEmbeddedAudioIds(readingNoteHtml);
    return readingNoteAudios.filter((audio) => !embedded.has(audio.id));
  }, [readingNoteAudios, readingNoteHtml]);

  const [isUploadingInReader, setIsUploadingInReader] = useState(false);
  // Referencia fija del "hoy" para fechas relativas del lector ("Hoy", "Ayer")
  const [today] = useState(() => new Date());
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [readerToast, setReaderToast] = useState<string | null>(null);

  const readerCameraInputRef = useRef<HTMLInputElement>(null);
  const readerGalleryInputRef = useRef<HTMLInputElement>(null);

  const showReaderToast = (msg: string) => {
    setReaderToast(msg);
    setTimeout(() => setReaderToast(null), 3000);
  };

  // Compartir e importar apuntes (.agnote)
  const [importPackage, setImportPackage] = useState<NoteSharePackage | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const handleShareNote = async (note: Note) => {
    try {
      // Un apunte personal se comparte sin materia (el paquete .agnote lo admite)
      const result = await exportNoteToAgnote(note, subjectMap.get(note.subjectId));
      // En Android abre la hoja de compartir del sistema; en la web descarga el archivo
      if (result.method === 'download') showReaderToast(`Apunte descargado: ${result.fileName}`);
    } catch (err) {
      showReaderToast(err instanceof Error ? err.message : 'No se pudo compartir el apunte.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setImportPackage(parseAgnoteContent(await file.text()));
    } catch (err) {
      showReaderToast(err instanceof Error ? err.message : 'No se pudo abrir el archivo.');
    }
  };

  // Notificar al layout principal si estamos en modo editor o lector para maximizar pantalla
  useEffect(() => {
    onEditorActiveChange?.(viewMode === 'editor' || viewMode === 'reader');
    return () => {
      onEditorActiveChange?.(false);
    };
  }, [viewMode, onEditorActiveChange]);

  // Salida animada del lector al volver al catálogo
  const readerExit = useExitTransition(MOTION_EXIT_MS.sheet);
  const closeReader = () =>
    readerExit.runExit(() => {
      setViewMode('list');
      setReadingNote(null);
      setEditingNote(undefined);
    });

  // Interceptar botón "Atrás" de Android
  useBackButton(() => {
    if (viewMode === 'editor') {
      if (readingNote) {
        setViewMode('reader');
        setEditingNote(undefined);
      } else {
        setViewMode('list');
        setEditingNote(undefined);
      }
      return true;
    }
    if (viewMode === 'reader') {
      closeReader();
      return true;
    }
    return false;
  }, BACK_PRIORITY.SUBVIEW, isActive && viewMode !== 'list');

  const handleOpenCreate = () => {
    setEditingNote(undefined);
    setViewMode('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenEdit = (note: Note, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingNote(note);
    setViewMode('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenRead = (note: Note) => {
    setReadingNote(note);
    setViewMode('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToList = () => {
    if (viewMode === 'editor' && readingNote) {
      setViewMode('reader');
      setEditingNote(undefined);
    } else {
      setViewMode('list');
      setEditingNote(undefined);
      setReadingNote(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Guardar (a mano o el autoguardado) NO cierra el editor: se sigue escribiendo sobre la nota
  // guardada. El editor dice qué nota es (noteId): sin él se crea, y desde ahí se actualiza esa
  // misma, aunque lleguen dos guardados antes de que esta vista vuelva a renderizar.
  const handleSubmit = async (dto: CreateNoteDTO, noteId?: string): Promise<Note> => {
    const savedNote = noteId ? await updateNote(noteId, dto) : await addNote(dto);
    if (readingNote?.id === savedNote.id) setReadingNote(savedNote);
    setEditingNote(savedNote);
    return savedNote;
  };

  /**
   * Marca o desmarca una tarea desde el modo lectura. El lector muestra el HTML saneado (sin
   * <input>), así que la tarea se ubica por su posición entre todas las del apunte y se cambia su
   * data-checked en el HTML original, que se guarda en la base de datos.
   */
  /** Al borrar una nota de voz insertada en el texto, su marcador también sale del apunte. */
  const handleReaderVoiceEmbedRemoved = async (audioId: string) => {
    if (!readingNote) return;
    try {
      const saved = await updateNote(readingNote.id, { content: removeVoiceNoteEmbed(readingNote.content, audioId) });
      setReadingNote(saved);
    } catch {
      showReaderToast('No se pudo actualizar el apunte. Vuelve a intentarlo.');
    }
  };

  const handleReaderTaskToggle = async (container: HTMLElement, item: Element | null) => {
    if (!readingNote || !item) return;
    const index = Array.from(container.querySelectorAll('ul[data-type="taskList"] > li')).indexOf(item);
    if (index < 0) return;
    const doc = new DOMParser().parseFromString(readingNote.content, 'text/html');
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
      const saved = await updateNote(readingNote.id, { content: doc.body.innerHTML });
      setReadingNote(saved);
    } catch {
      showReaderToast('No se pudo guardar la tarea. Vuelve a intentarlo.');
    }
  };

  const handleReaderFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !readingNote) return;

    try {
      setIsUploadingInReader(true);
      for (let i = 0; i < files.length; i++) {
        await addImageToReadingNote(files[i]);
      }
    } catch (err: unknown) {
      showReaderToast(err instanceof Error ? err.message : 'Error al adjuntar imagen.');
    } finally {
      setIsUploadingInReader(false);
      if (e.target) e.target.value = '';
    }
  };

  const confirmDelete = async () => {
    if (noteToDelete) {
      await removeNote(noteToDelete.id);
      if (readingNote?.id === noteToDelete.id) {
        setReadingNote(null);
        setViewMode('list');
      }
      setNoteToDelete(null);
    }
  };

  // Portada y extracto limpio de cada nota, recalculados solo cuando cambian las notas
  const previewsById = useMemo(() => {
    const map: Record<string, NotePreviewData> = {};
    for (const note of notes) {
      map[note.id] = parseNotePreview(note.content);
    }
    return map;
  }, [notes]);

  // Ordenar notas según criterio
  const sortedNotes = useMemo(() => {
    const list = [...notes];
    if (sortBy === 'title') {
      return list.sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }));
    }
    if (sortBy === 'createdAt') {
      return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [notes, sortBy]);

  // Copiar contenido del apunte al portapapeles
  const handleCopyText = async () => {
    if (!readingNote) return;
    try {
      const clean = notePlainText(readingNote.content);
      const textToCopy = clean ? `${readingNote.title}\n\n${clean}` : readingNote.title;
      await navigator.clipboard.writeText(textToCopy);
      showReaderToast('Contenido copiado al portapapeles');
    } catch (e) {
      console.warn('Error al copiar al portapapeles:', e);
    }
  };

  // Estadísticas del documento
  const getNoteStats = (note: Note) => {
    const text = notePlainText(note.content);
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    return { words, chars };
  };

  // 1. Vista de Edición a Pantalla Completa
  if (viewMode === 'editor') {
    return (
      <NoteEditor
        initialData={editingNote}
        defaultSubjectChoice={selectedSubjectId === 'all' ? undefined : selectedSubjectId}
        onSubmit={handleSubmit}
        onDiscardEmpty={removeNote}
        onCancel={handleBackToList}
      />
    );
  }

  // 2. Vista de lectura a pantalla completa: folio editorial continuo
  if (viewMode === 'reader' && readingNote) {
    const readingCategory = getNoteCategory(readingNote, subjectMap);
    const stats = getNoteStats(readingNote);
    const wasEdited = readingNote.updatedAt !== readingNote.createdAt;

    return (
      <div className={`relative flex min-h-[100dvh] w-full flex-col pb-16 ${readerExit.isClosing ? 'm3-sheet-exit' : 'm3-sheet-enter'}`}>
        {/* Encabezado fijo con el estilo de Ajustes: volver · título y materia · menú de acciones.
            La vista ocupa todo el ancho (sin margen del <main>): relleno lateral propio. */}
        <PageHeader
          title={readingNote.title || 'Apunte sin título'}
          subtitle={
            <span className="flex items-center gap-1.5">
              <SubjectBadge icon={readingCategory.icon} color={readingCategory.color} size="xs" />
              <span className="truncate">{readingCategory.name}</span>
            </span>
          }
          onBack={closeReader}
          backLabel="Volver a los apuntes"
          className="px-3 sm:px-6"
          actions={
          <>
          <button type="button" onClick={() => handleOpenEdit(readingNote)} className={PAGE_HEADER_PRIMARY_BUTTON}>
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Editar</span>
          </button>
          <M3KebabMenu
            size="md"
            ariaLabel="Opciones del apunte"
            items={[
              {
                id: 'camera',
                label: 'Foto de clase',
                icon: <Camera className="h-4 w-4 text-[var(--color-md-primary)]" />,
                onClick: () => readerCameraInputRef.current?.click(),
                disabled: isUploadingInReader,
              },
              {
                id: 'gallery',
                label: 'Subir de galería',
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
                id: 'details',
                label: 'Detalles',
                icon: <Info className="h-4 w-4 text-[var(--color-md-primary)]" />,
                onClick: () => setIsDetailsModalOpen(true),
              },
              {
                id: 'share',
                label: 'Compartir apunte',
                icon: <Share2 className="h-4 w-4 text-[var(--color-md-primary)]" />,
                onClick: () => void handleShareNote(readingNote),
              },
              {
                id: 'delete',
                label: 'Eliminar apunte',
                icon: <Trash2 className="h-4 w-4" />,
                variant: 'destructive',
                onClick: () => setNoteToDelete(readingNote),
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
          {/* Identidad con el color de su materia y lo que más se hace al leer: foto, voz, compartir */}
          <DetailHero
            color={readingCategory.color}
            leading={
              <DetailIconTile color={readingCategory.color}>
                <SubjectIcon icon={readingCategory.icon} className="h-8 w-8 text-white" />
              </DetailIconTile>
            }
            kicker={readingCategory.code ? `${readingCategory.name} · ${readingCategory.code}` : readingCategory.name}
            title={readingNote.title || 'Apunte sin título'}
            chips={
              <>
                <DetailChip>
                  <time dateTime={readingNote.createdAt}>
                    {formatNoteDate(readingNote.createdAt, today)}
                    {wasEdited ? ` · editado ${formatNoteDate(readingNote.updatedAt, today).toLowerCase()}` : ''}
                  </time>
                </DetailChip>
                {readingNote.tags.map((t) => (
                  <DetailChip key={t} tone="tonal">
                    #{t}
                  </DetailChip>
                ))}
              </>
            }
            actions={
              <DetailActions>
                <DetailAction
                  variant="primary"
                  icon={<Camera className="h-4 w-4" aria-hidden="true" />}
                  label="Foto"
                  busy={isUploadingInReader}
                  onClick={() => readerCameraInputRef.current?.click()}
                />
                <DetailAction icon={<Mic className="h-4 w-4" aria-hidden="true" />} label="Nota de voz" onClick={() => setIsRecorderOpen(true)} />
                <DetailAction icon={<Share2 className="h-4 w-4" aria-hidden="true" />} label="Compartir" onClick={() => void handleShareNote(readingNote)} />
              </DetailActions>
            }
          />
          <article className={`${readingNote.docFormat === 'apa' ? 'note-apa ' : ''}md-card w-full space-y-5 rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-5 text-[var(--color-md-on-surface)] shadow-xs sm:p-8`}>
            <div
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target && target.tagName === 'IMG') {
                  const img = target as HTMLImageElement;
                  setZoomedInlineImage({ src: img.src, alt: img.alt || 'Foto del apunte' });
                  return;
                }
                // Enlace web: se abre fuera de la app (navegador o la app que lo maneje)
                const link = target?.closest('a[href]');
                const href = link?.getAttribute('href') ?? undefined;
                if (isWebUrl(href)) {
                  e.preventDefault();
                  void openExternalUrl(href);
                  return;
                }
                // Casilla de una lista de tareas: se marca/desmarca sin entrar al editor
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
                  onRemoved={() => void handleReaderVoiceEmbedRemoved(slot.audioId)}
                />,
                slot.element,
                `${slot.audioId}-${index}`
              )
            )}

            {isUploadingInReader && (
              <p role="status" className="flex items-center gap-2 text-xs font-semibold text-[var(--color-md-on-surface-variant)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--color-md-primary)]" aria-hidden="true" />
                Adjuntando fotografías…
              </p>
            )}

            {/* Fotos del pizarrón: solo aparecen si existen; para añadir la primera, menú ⋮ */}
            {readingNoteImages.length > 0 && (
              <section className="space-y-3 border-t border-[var(--color-md-outline-variant)] pt-5" aria-label="Fotos del pizarrón">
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
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-md-primary)] transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-95 disabled:opacity-50"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isUploadingInReader}
                      onClick={() => readerGalleryInputRef.current?.click()}
                      aria-label="Añadir desde la galería"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-md-primary)] transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-95 disabled:opacity-50"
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

            {/* Notas de voz: solo aparecen si existen; para grabar la primera, menú ⋮ */}
            <VoiceNotesSection
              audios={readerLooseAudios}
              onRecord={() => setIsRecorderOpen(true)}
              onRename={renameReadingNoteAudio}
              onDelete={removeReadingNoteAudio}
              className="border-t border-[var(--color-md-outline-variant)] pt-5"
            />
          </article>
        </div>

        <VoiceRecorderModal
          isOpen={isRecorderOpen}
          onClose={() => setIsRecorderOpen(false)}
          onSave={async ({ blob, mimeType, durationMs, name }) => {
            const audio = await addAudioToReadingNote(blob, mimeType, durationMs, name);
            // Desde el lector no hay cursor: va al final del texto; en el editor se puede mover
            if (readingNote) {
              const embed = document.createElement('div');
              embed.setAttribute(VOICE_NOTE_ATTR, audio.id);
              embed.setAttribute('data-name', audio.name);
              embed.className = 'voice-note-embed';
              try {
                setReadingNote(await updateNote(readingNote.id, { content: `${readingNote.content}${embed.outerHTML}` }));
              } catch {
                // La grabación ya está guardada: si falla, se ve en «Notas de voz», debajo
              }
            }
            setReaderToast('Nota de voz añadida al final del apunte.');
          }}
        />

        <ContextualToast message={readerToast} bottomOffset="compact" onClose={() => setReaderToast(null)} />

        <Modal isOpen={isDetailsModalOpen} onClose={() => setIsDetailsModalOpen(false)} title="Detalles del apunte" maxWidth="sm">
          <dl className="divide-y divide-[var(--color-md-outline-variant)] text-sm">
            {[
              ['Palabras', String(stats.words)],
              ['Caracteres', String(stats.chars)],
              ['Fotos del pizarrón', String(readingNoteImages.length)],
              ['Notas de voz', String(readingNoteAudios.length)],
              ['Creado', new Date(readingNote.createdAt).toLocaleString('es-ES')],
              ['Última edición', new Date(readingNote.updatedAt).toLocaleString('es-ES')],
            ].map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4 py-2">
                <dt className="text-[var(--color-md-on-surface-variant)]">{term}</dt>
                <dd className="text-right font-semibold text-[var(--color-md-on-surface)]">{value}</dd>
              </div>
            ))}
          </dl>
          <ModalActions>
            <Button variant="secondary" size="sm" onClick={() => setIsDetailsModalOpen(false)}>
              Cerrar
            </Button>
          </ModalActions>
        </Modal>

        <Modal isOpen={noteToDelete !== null} onClose={() => setNoteToDelete(null)} title="¿Eliminar apunte?" maxWidth="sm">
          <p className="text-sm text-[var(--color-md-on-surface-variant)]">
            Se eliminará <strong className="text-[var(--color-md-on-surface)]">{noteToDelete?.title}</strong> junto con sus fotos.
            Esta acción no se puede deshacer.
          </p>
          <ModalActions>
            <Button variant="ghost" size="sm" onClick={() => setNoteToDelete(null)}>
              Cancelar
            </Button>
            <Button variant="danger" size="sm" onClick={confirmDelete}>
              Eliminar
            </Button>
          </ModalActions>
        </Modal>

        <Modal isOpen={imageToDelete !== null} onClose={() => setImageToDelete(null)} title="¿Eliminar fotografía?" maxWidth="sm">
          <p className="text-sm text-[var(--color-md-on-surface-variant)]">
            Se quitará esta foto del pizarrón del apunte. Esta acción no se puede deshacer.
          </p>
          <ModalActions>
            <Button variant="ghost" size="sm" onClick={() => setImageToDelete(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (imageToDelete) {
                  await removeImageFromReadingNote(imageToDelete.id);
                  setImageToDelete(null);
                }
              }}
            >
              Eliminar
            </Button>
          </ModalActions>
        </Modal>

        {zoomedImage && <LightboxModal image={zoomedImage} onClose={() => setZoomedImage(null)} />}

        {zoomedInlineImage && (
          <ImageZoomModal src={zoomedInlineImage.src} alt={zoomedInlineImage.alt} onClose={() => setZoomedInlineImage(null)} />
        )}
      </div>
    );
  }

  // 3. Vista de Galería de Documentos (M3 High Density)
  return (
    <div className="glass-legible space-y-3.5 w-full m3-view-enter">
      <ContextualToast message={readerToast} bottomOffset="nav" onClose={() => setReaderToast(null)} />
      {importPackage && (
        <ImportNoteModal
          key={`${importPackage.exportedAt}-${importPackage.note.title}`}
          sharePackage={importPackage}
          onClose={() => setImportPackage(null)}
          onImported={({ title, subjectName }) => {
            setImportPackage(null);
            showReaderToast(`«${title}» se guardó en ${subjectName}.`);
          }}
        />
      )}
      <input
        ref={importInputRef}
        type="file"
        accept={`${AGNOTE_EXTENSION},${AGNOTE_MIME_TYPE},application/json,application/octet-stream`}
        onChange={(e) => void handleImportFile(e)}
        className="hidden"
      />
      {/* 1. Encabezado del Apartado (Jerarquía Nivel 1 Compacta) */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${HEADER_SCRIM_CLASS}`}>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-black text-[var(--color-md-on-surface)] tracking-tight">
              Apuntes
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
              {notes.length}
            </span>
          </div>
          <p className="text-xs text-[var(--color-md-on-surface-variant)] font-medium mt-0.5">
            Notas de clase, fotos del pizarrón y fórmulas por materia.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          icon={<FileDown className="w-4 h-4" />}
          onClick={() => importInputRef.current?.click()}
          title="Importar un apunte compartido"
          className="whitespace-nowrap active:scale-95"
        >
          Importar
        </Button>
        <div
          className={`hidden sm:block shrink-0 transition-all duration-300 ease-out origin-right scale-100 opacity-100 scrolled:scale-75 scrolled:opacity-0 scrolled:pointer-events-none`}
        >
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4 stroke-[2.3]" />}
            onClick={handleOpenCreate}
            style={{ backgroundColor: AREA_COLOR.notes, color: '#ffffff' }}
            className="shadow-sm hover:shadow hover:brightness-110 active:scale-95 whitespace-nowrap"
          >
            Nuevo apunte
          </Button>
        </div>
        </div>
      </div>

      {/* 2. Barra de Búsqueda: se queda fija bajo el Navbar al hacer scroll */}
      {/* Búsqueda, orden y vista en una sola fila (como en Archivos): más apuntes a la vista */}
      <StickyToolbar className="lg:max-w-3xl">
        <div className="flex items-center gap-2">
          <SearchField
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Buscar apuntes o #etiquetas…"
            ariaLabel="Buscar apuntes por título, contenido o #etiqueta"
            className="min-w-0 flex-1"
          />
          <M3Select<'updatedAt' | 'createdAt' | 'title'>
            variant="pill"
            menuAlign="right"
            value={sortBy}
            onChange={setSortBy}
            compactOnPhone
            className="shrink-0"
            leadingIcon={<ArrowUpDown className="w-3.5 h-3.5" />}
            options={[
              { value: 'updatedAt', label: 'Modificación' },
              { value: 'createdAt', label: 'Fecha' },
              { value: 'title', label: 'Alfabético (A-Z)' },
            ]}
          />
          {/* Un solo botón alterna Lista / Cuadrícula (muestra a cuál se cambia) */}
          <button
            type="button"
            onClick={() => setGalleryLayout(galleryLayout === 'grid' ? 'list' : 'grid')}
            aria-label={galleryLayout === 'grid' ? 'Cambiar a vista de lista' : 'Cambiar a vista de cuadrícula'}
            title={galleryLayout === 'grid' ? 'Vista de lista' : 'Vista de cuadrícula'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface-variant)] shadow-2xs transition-[background-color,transform] duration-150 hover:text-[var(--color-md-on-surface)] active:scale-95 sm:h-11 sm:w-11"
          >
            {galleryLayout === 'grid' ? <ListIcon className="h-4 w-4" aria-hidden="true" /> : <LayoutGrid className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </StickyToolbar>

      {/* Píldoras de Materias Compactas */}
      <div className="flex items-center sm:flex-wrap gap-1.5 overflow-x-auto sm:overflow-visible py-0.5 px-0.5 pr-8 sm:pr-0.5 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] sm:[mask-image:none] scrollbar-none select-none">
        <button
          type="button"
          onClick={() => setSelectedSubjectId('all')}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer active:scale-95 ${
            selectedSubjectId === 'all'
              ? 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)] shadow-2xs border border-transparent'
              : 'bg-[var(--color-md-surface)]/85 backdrop-blur-md text-[var(--color-md-on-surface)] border border-[var(--color-md-outline-variant)] hover:bg-[var(--color-md-surface-container-high)]'
          }`}
        >
          <BookOpen className="w-3 h-3 shrink-0" />
          <span>Todos ({notes.length})</span>
        </button>

        {/* Apuntes sin materia: ideas, pendientes, notas de la vida universitaria */}
        {(() => {
          const isSelected = selectedSubjectId === PERSONAL_CHOICE;
          return (
            <button
              type="button"
              onClick={() => setSelectedSubjectId(PERSONAL_CHOICE)}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer active:scale-95 ${
                isSelected
                  ? 'text-white shadow-2xs ring-1 ring-white/30'
                  : 'bg-[var(--color-md-surface)]/85 backdrop-blur-md text-[var(--color-md-on-surface)] border border-[var(--color-md-outline-variant)] hover:bg-[var(--color-md-surface-container-high)]'
              }`}
              style={{ backgroundColor: isSelected ? PERSONAL_CATEGORY.color : undefined }}
            >
              <div
                className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-all ${
                  isSelected ? 'bg-white/25 text-white' : 'text-white shadow-2xs'
                }`}
                style={{ backgroundColor: isSelected ? undefined : PERSONAL_CATEGORY.color }}
              >
                <SubjectIcon icon={PERSONAL_CATEGORY.icon} className="w-2.5 h-2.5 text-white" />
              </div>
              <span>{PERSONAL_CATEGORY.name}</span>
            </button>
          );
        })()}

        {subjects.map((sub) => {
          const isSelected = selectedSubjectId === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => setSelectedSubjectId(sub.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer active:scale-95 ${
                isSelected
                  ? 'text-white shadow-2xs ring-1 ring-white/30'
                  : 'bg-[var(--color-md-surface)]/85 backdrop-blur-md text-[var(--color-md-on-surface)] border border-[var(--color-md-outline-variant)] hover:bg-[var(--color-md-surface-container-high)]'
              }`}
              style={{
                backgroundColor: isSelected ? sub.color : undefined,
              }}
            >
              <div
                className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-all ${
                  isSelected ? 'bg-white/25 text-white' : 'text-white shadow-2xs'
                }`}
                style={{
                  backgroundColor: isSelected ? undefined : sub.color,
                }}
              >
                <SubjectIcon icon={sub.icon} className="w-2.5 h-2.5 text-white" />
              </div>
              <span className="truncate max-w-[160px] sm:max-w-none">{sub.name}</span>
            </button>
          );
        })}
      </div>

      {/* Cuadrícula o Lista de Apuntes */}
      {sortedNotes.length === 0 ? (
        <Card padding="relaxed" className="text-center py-10 border-dashed border-slate-300 dark:border-slate-800">
          <div className="w-10 h-10 rounded-2xl bg-[#00639B]/15 text-[#00639B] dark:text-[#92CCFF] flex items-center justify-center mx-auto mb-2.5">
            <FileText className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
            {searchQuery
              ? 'No se encontraron apuntes'
              : selectedSubjectId === PERSONAL_CHOICE
                ? 'Aún no tienes apuntes personales'
                : 'No hay apuntes registrados'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 max-w-sm mx-auto">
            {searchQuery
              ? 'Intenta con otro término de búsqueda o selecciona otra materia.'
              : selectedSubjectId === PERSONAL_CHOICE
                ? 'Guarda ideas, pendientes o notas que no son de ninguna materia.'
                : 'Redacta tu primer apunte con formato enriquecido o adjunta fotos del pizarrón.'}
          </p>
          <Button
            variant="primary"
            size="md"
            icon={<Plus className="w-4 h-4 stroke-[2.5]" />}
            onClick={handleOpenCreate}
            className="shadow-sm"
          >
            Crear mi primer apunte
          </Button>
        </Card>
      ) : galleryLayout === 'grid' ? (
        /* Cuadrícula Compacta Responsiva */
        <div className="grid grid-cols-2 items-start gap-2.5 pb-28 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {sortedNotes.map((note) => {
            const category = getNoteCategory(note, subjectMap);
            const imageCount = imageCounts?.[note.id] || 0;
            const audioCount = audioCounts[note.id] || 0;
            const preview = previewsById[note.id] ?? parseNotePreview(note.content);
            const dateFormatted = new Date(note.updatedAt).toLocaleDateString('es-ES', {
              day: 'numeric',
              month: 'short',
            });

            return (
              <div
                key={note.id}
                onClick={() => handleOpenRead(note)}
                className={`${CARD_SURFACE_CLASS} ${CARD_INTERACTIVE_CLASS} content-auto p-2.5 sm:p-3.5 flex flex-col justify-between cursor-pointer group`}
              >
                {/* Cabecera de la Tarjeta */}
                <div className="-mr-1 -mt-1 flex items-center justify-between gap-1.5">
                  <div
                    className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 shadow-2xs text-white"
                    style={{
                      backgroundColor: category.color,
                    }}
                  >
                    <SubjectIcon icon={category.icon} className="w-3.5 h-3.5 text-white" />
                  </div>

                  {/* Menú Contextual M3 (Kebab ⋮), con área táctil cómoda */}
                  <M3KebabMenu
                    size="md"
                    items={[
                      {
                        id: 'read',
                        label: 'Leer apunte',
                        icon: <BookOpen className="w-3.5 h-3.5 text-[#00639B] dark:text-[#92CCFF]" />,
                        variant: 'primary',
                        onClick: () => handleOpenRead(note),
                      },
                      {
                        id: 'edit',
                        label: 'Editar apunte',
                        icon: <Edit2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />,
                        onClick: () => handleOpenEdit(note),
                      },
                      {
                        id: 'rename',
                        label: 'Cambiar nombre',
                        icon: <TextCursorInput className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                        onClick: () => setNoteToRename(note),
                      },
                      {
                        id: 'share',
                        label: 'Compartir apunte',
                        icon: <Share2 className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                        onClick: () => void handleShareNote(note),
                      },
                      {
                        id: 'delete',
                        label: 'Eliminar apunte',
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        variant: 'destructive',
                        onClick: () => setNoteToDelete(note),
                      },
                    ]}
                  />
                </div>

                {/* Título a todo el ancho: no compite con el menú y se lee completo (hasta 3 líneas) */}
                <h3 className="mt-0.5 text-xs font-bold text-[var(--color-md-on-surface)] line-clamp-3 leading-snug [overflow-wrap:anywhere] group-hover:text-[var(--color-md-primary)] transition-colors">
                  {note.title || 'Apunte'}
                </h3>

                {preview.coverImageUrl ? (
                  /* Portada: primera foto del apunte con el extracto superpuesto */
                  <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 my-2 shadow-2xs group-hover:border-[#00639B]/40 transition-colors">
                    <img
                      src={preview.coverImageUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <div className="absolute top-1 left-1 flex items-center gap-1">
                      {imageCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-11px font-bold text-amber-800 bg-amber-50/95 px-1 py-0.5 rounded shadow-2xs">
                          <Camera className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>{imageCount}</span>
                        </span>
                      )}
                      {audioCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[var(--color-md-primary-container)] px-1 py-0.5 text-11px font-bold text-[var(--color-md-on-primary-container)] shadow-2xs">
                          <Mic className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>{audioCount}</span>
                          <span className="sr-only">notas de voz</span>
                        </span>
                      )}
                    </div>
                    {preview.hasText && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 pt-4">
                        <p className="text-11px text-white/95 leading-tight line-clamp-1 font-medium drop-shadow-xs">
                          {preview.cleanText}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Hoja de papel en miniatura con el extracto en texto plano */
                  <div className="min-h-[4.5rem] rounded-xl bg-white dark:bg-slate-100 border border-slate-200/80 p-2 overflow-hidden text-slate-800 shadow-2xs my-2 flex flex-col justify-between gap-1.5 select-none relative group-hover:border-[#00639B]/40 transition-colors">
                    <div className="space-y-1 min-h-0">
                      <div className="w-1/2 h-1 rounded-full bg-slate-300 dark:bg-slate-400 mb-1" />
                      <p
                        className={`text-11px leading-snug line-clamp-4 font-sans ${
                          preview.hasText ? 'text-slate-600 dark:text-slate-700' : 'italic text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {preview.cleanText}
                      </p>
                    </div>

                    {/* Pie de la hoja: fotos adjuntas y materia */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                      <div className="flex items-center gap-1">
                        {imageCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-11px font-bold text-amber-700 bg-amber-50 px-1 py-0.5 rounded">
                            <Camera className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>{imageCount}</span>
                          </span>
                        )}
                        {audioCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[var(--color-md-primary-container)] px-1 py-0.5 text-11px font-bold text-[var(--color-md-on-primary-container)]">
                            <Mic className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>{audioCount}</span>
                            <span className="sr-only">notas de voz</span>
                          </span>
                        )}
                      </div>

                      <div
                        className="w-4 h-4 rounded flex items-center justify-center text-white shadow-2xs shrink-0"
                        style={{ backgroundColor: category.color }}
                        title={category.name}
                      >
                        <SubjectIcon icon={category.icon} className="w-2.5 h-2.5 text-white" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Pie de la Tarjeta */}
                <div className="flex items-center justify-between text-11px text-[var(--color-md-on-surface-variant)]">
                  <span className="truncate max-w-[80px] font-medium">
                    {category.name}
                  </span>
                  <span className="text-11px text-[var(--color-md-on-surface-variant)] font-medium">
                    {dateFormatted}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Vista de Lista Agrupada */
        <div className="mb-28 bg-white dark:bg-[#1D2024] border border-[#C3C7D0]/40 dark:border-[#43474E]/40 rounded-2xl divide-y divide-slate-100 dark:divide-white/5 overflow-hidden shadow-2xs">
          {sortedNotes.map((note) => {
            const category = getNoteCategory(note, subjectMap);
            const imageCount = imageCounts?.[note.id] || 0;
            const audioCount = audioCounts[note.id] || 0;
            const dateFormatted = new Date(note.updatedAt).toLocaleDateString('es-ES', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });

            return (
              <div
                key={note.id}
                onClick={() => handleOpenRead(note)}
                className="content-auto [contain-intrinsic-size:auto_64px] flex items-center justify-between p-2.5 sm:p-3 hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group relative"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs text-white"
                    style={{
                      backgroundColor: category.color,
                    }}
                  >
                    <SubjectIcon icon={category.icon} className="w-4 h-4 text-white" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-[#00639B] dark:group-hover:text-[#92CCFF] transition-colors leading-tight">
                      {note.title || 'Apunte sin título'}
                    </h3>
                    <div className="flex items-center gap-1.5 text-11px text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="truncate max-w-[120px] font-semibold text-slate-600 dark:text-slate-300">
                        {category.name}
                      </span>
                      <span>•</span>
                      <span>{dateFormatted}</span>
                      {imageCount > 0 && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                            <Camera className="w-2.5 h-2.5" />
                            {imageCount}
                          </span>
                        </>
                      )}
                      {audioCount > 0 && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--color-md-primary)]">
                            <Mic className="w-2.5 h-2.5" aria-hidden="true" />
                            {audioCount}
                            <span className="sr-only">notas de voz</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Menú Contextual M3 (Kebab ⋮) */}
                <div className="shrink-0 ml-2">
                  <M3KebabMenu
                    items={[
                      {
                        id: 'read',
                        label: 'Leer apunte',
                        icon: <BookOpen className="w-3.5 h-3.5 text-[#00639B] dark:text-[#92CCFF]" />,
                        variant: 'primary',
                        onClick: () => handleOpenRead(note),
                      },
                      {
                        id: 'edit',
                        label: 'Editar apunte',
                        icon: <Edit2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />,
                        onClick: () => handleOpenEdit(note),
                      },
                      {
                        id: 'rename',
                        label: 'Cambiar nombre',
                        icon: <TextCursorInput className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                        onClick: () => setNoteToRename(note),
                      },
                      {
                        id: 'share',
                        label: 'Compartir apunte',
                        icon: <Share2 className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                        onClick: () => void handleShareNote(note),
                      },
                      {
                        id: 'delete',
                        label: 'Eliminar apunte',
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        variant: 'destructive',
                        onClick: () => setNoteToDelete(note),
                      },
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <NoteDetailsModal
        isOpen={noteToRename !== null}
        mode="rename"
        initial={{ title: noteToRename?.title ?? '', subjectChoice: '', tags: [] }}
        onConfirm={({ title: newTitle }) => {
          const target = noteToRename;
          setNoteToRename(null);
          if (target && newTitle && newTitle !== target.title) void updateNote(target.id, { title: newTitle });
        }}
        onClose={() => setNoteToRename(null)}
      />

      {/* Modal Confirmar Eliminación */}
      <Modal
        isOpen={noteToDelete !== null}
        onClose={() => setNoteToDelete(null)}
        title="¿Eliminar apunte?"
        maxWidth="sm"
      >
        <div className="space-y-3">
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            ¿Deseas eliminar el apunte <strong className="text-slate-900 dark:text-white">{noteToDelete?.title}</strong>? Esta acción no se puede deshacer.
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              onClick={() => setNoteToDelete(null)}
              className="px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-white/10 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={confirmDelete}
              className="px-3.5 py-1.5 text-xs sm:text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors shadow-2xs cursor-pointer"
            >
              Eliminar
            </button>
          </div>
        </div>
      </Modal>

      {/* Botón Flotante Compacto */}
      {isActive && (
        <DraggableFAB
          colorScheme="notes"
          onClick={handleOpenCreate}
          label="Nuevo apunte"
          icon={<FilePlus2 className="w-6 h-6 stroke-[2.2]" />}
        />
      )}
    </div>
  );
};

// Componente Lightbox para ver la imagen en alta resolución con zoom interactivo
interface LightboxModalProps {
  image: NoteImage;
  onClose: () => void;
}

const LightboxModal: React.FC<LightboxModalProps> = ({ image, onClose }) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(image.blob);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [image.blob]);

  if (!objectUrl) return null;

  return (
    <ImageZoomModal
      src={objectUrl}
      alt={image.name}
      onClose={onClose}
    />
  );
};

// Componente para Miniatura de Imagen con URL en memoria
interface ThumbnailCardProps {
  image: NoteImage;
  onZoom: () => void;
  onDelete: () => void;
}

const ThumbnailCard: React.FC<ThumbnailCardProps> = ({ image, onZoom, onDelete }) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(image.blob);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [image.blob]);

  if (!objectUrl) return null;

  return (
    <div
      onClick={onZoom}
      className="relative group rounded-xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 aspect-square shadow-2xs hover:shadow-sm transition-all cursor-zoom-in active:scale-95 select-none"
      title="Tocar para ampliar"
    >
      <img
        src={objectUrl}
        alt={image.name || 'Foto del pizarrón'}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 pointer-events-none"
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/75 hover:bg-red-600 text-white flex items-center justify-center shadow-md active:scale-95 transition-all z-10 cursor-pointer"
        title="Eliminar foto"
        aria-label="Eliminar fotografía"
      >
        <Trash2 className="w-3 h-3 text-white" />
      </button>
    </div>
  );
};
