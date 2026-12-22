import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileDown, FilePlus2, FileText, Plus } from 'lucide-react';
import { TabBackButton, WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import { useNoteCounts, useNotes } from '../hooks/useNotes';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useNoteImageCounts } from '../hooks/useNoteImages';
import { useNoteAudioCounts } from '../hooks/useNoteAudios';
import { NoteEditor } from './NoteEditor';
import { NoteReaderView } from './NoteReaderView';
import { NoteDetailsModal } from './NoteDetailsModal';
import { NotesFilterBar, type NotesGalleryLayout, type NotesSortBy } from './NotesFilterBar';
import { NoteCard } from './NoteCard';
import { ImportNoteModal } from './ImportNoteModal';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { ContextualToast } from '../../../shared/components/ContextualToast';
import { Button } from '../../../shared/components/atoms';
import { EmptyState } from '../../../shared/components/EmptyState';
import { SectionHeader, SECTION_SECONDARY_BUTTON } from '../../../shared/components/SectionHeader';
import { BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { useExitTransition, MOTION_EXIT_MS } from '../../../shared/hooks/useExitTransition';
import { useNavState } from '../../../shared/hooks/useNavState';
import { shareHub } from '../../share/state/shareHubStore';
import {
  AGNOTE_EXTENSION,
  AGNOTE_MIME_TYPE,
  parseAgnoteContent,
  type NoteSharePackage,
} from '../services/noteShareService';
import { parseNotePreview, type NotePreviewData } from '../utils/notePreview';
import { forgetOpenNote } from '../utils/openNoteMemory';
import { PERSONAL_CHOICE, getNoteCategory, subjectIdToChoice } from '../utils/personalNotes';
import type { CreateNoteDTO, Note } from '../types';
import type { NotesRequest } from '../types/notesRequest';
import type { DetailReturn } from '../../../shared/navigation/detailNavigation';

interface NotesViewProps {
  /** Pedido de otra pestaña: escribir un apunte de una materia o ver sus apuntes. */
  request?: NotesRequest | null;
  onEditorActiveChange?: (isActive: boolean) => void;
  /** Vuelve a la pestaña o ficha desde la que se pidió escribir el apunte. */
  onReturn?: (to: DetailReturn) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  request,
  onEditorActiveChange,
  onReturn,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    request?.subjectId ? subjectIdToChoice(request.subjectId) : 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [galleryLayout, setGalleryLayout] = useState<NotesGalleryLayout>('grid');
  const [sortBy, setSortBy] = useState<NotesSortBy>('updatedAt');

  const { notes, isLoading, addNote, updateNote, removeNote, getNote } = useNotes(
    selectedSubjectId,
    searchQuery
  );
  const noteCounts = useNoteCounts();
  const { subjects } = useSubjects();
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const subjectsWithNotes = [...noteCounts.byChoice.keys()].filter((id) => subjectMap.has(id)).length;
  const imageCounts = useNoteImageCounts();
  const audioCounts = useNoteAudioCounts();

  const [viewMode, setViewMode, setViewModeNow] = useNavState<'list' | 'editor' | 'reader'>('list');
  const [editingNote, setEditingNote] = useState<Note | undefined>(undefined);
  const [readingNote, setReadingNote] = useState<Note | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);
  const [noteToRename, setNoteToRename] = useState<Note | null>(null);
  const [today] = useState(() => new Date());
  const [readerToast, setReaderToast] = useState<string | null>(null);
  const [importPackage, setImportPackage] = useState<NoteSharePackage | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const [seenRequestNonce, setSeenRequestNonce] = useState<number | null>(null);
  const [composePending, setComposePending] = useState(false);
  const [resumeNoteId, setResumeNoteId] = useState<string | null>(null);
  const [returnTo, setReturnTo] = useState<DetailReturn | null>(null);

  const leaveEditor = () => {
    if (!returnTo) return false;
    const to = returnTo;
    setReturnTo(null);
    onReturn?.(to);
    return true;
  };

  if (request && request.nonce !== seenRequestNonce) {
    setSeenRequestNonce(request.nonce);
    setSelectedSubjectId(request.subjectId ? subjectIdToChoice(request.subjectId) : 'all');
    setViewModeNow('list');
    setComposePending(request.intent === 'compose');
    setReturnTo(request.intent === 'compose' ? (request.returnTo ?? null) : null);
    setResumeNoteId(request.intent === 'resume' ? (request.noteId ?? null) : null);
  }

  useEffect(() => {
    if (!composePending) return;
    const timer = window.setTimeout(() => {
      setComposePending(false);
      setEditingNote(undefined);
      setViewMode('editor');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [setViewMode, composePending]);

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
  }, [setViewMode, resumeNoteId, getNote]);

  const showReaderToast = (msg: string) => {
    setReaderToast(msg);
    setTimeout(() => setReaderToast(null), 3000);
  };

  const handleShareNote = (note: Note) => {
    shareHub.openNote({ note });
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

  useEffect(() => {
    onEditorActiveChange?.(viewMode === 'editor' || viewMode === 'reader');
    return () => {
      onEditorActiveChange?.(false);
    };
  }, [viewMode, onEditorActiveChange]);

  const readerExit = useExitTransition(MOTION_EXIT_MS.sheet);
  const closeReader = () =>
    readerExit.runExit(() => {
      setViewModeNow('list');
      setReadingNote(null);
      setEditingNote(undefined);
    });

  const handleBack = () => {
    if (viewMode === 'editor') {
      if (readingNote) {
        setViewMode('reader');
        setEditingNote(undefined);
      } else {
        setViewMode('list');
        setEditingNote(undefined);
        leaveEditor();
      }
      return true;
    }
    if (viewMode === 'reader') {
      closeReader();
      return true;
    }
    return false;
  };

  const backButton = <TabBackButton tab="notes" handler={handleBack} priority={BACK_PRIORITY.SUBVIEW} enabled={viewMode !== 'list'} />;

  const handleOpenCreate = () => {
    setEditingNote(undefined);
    setViewMode('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenEdit = (note: Note) => {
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
      if (!leaveEditor()) window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = async (dto: CreateNoteDTO, noteId?: string): Promise<Note> => {
    const savedNote = noteId ? await updateNote(noteId, dto) : await addNote(dto);
    if (readingNote?.id === savedNote.id) setReadingNote(savedNote);
    setEditingNote(savedNote);
    return savedNote;
  };

  const confirmDelete = async () => {
    if (!noteToDelete) return;
    await removeNote(noteToDelete.id);
    if (readingNote?.id === noteToDelete.id) {
      setReadingNote(null);
      setViewMode('list');
    }
    setNoteToDelete(null);
  };

  const previewsById = useMemo(() => {
    const map: Record<string, NotePreviewData> = {};
    for (const note of notes) map[note.id] = parseNotePreview(note.content);
    return map;
  }, [notes]);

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

  if (viewMode === 'editor') {
    return (
      <>
        {backButton}
        <NoteEditor
          initialData={editingNote}
          defaultSubjectChoice={selectedSubjectId === 'all' ? undefined : selectedSubjectId}
          onSubmit={handleSubmit}
          onDiscardEmpty={removeNote}
          onCancel={handleBackToList}
        />
      </>
    );
  }

  if (viewMode === 'reader' && readingNote) {
    return (
      <NoteReaderView
        note={readingNote}
        category={getNoteCategory(readingNote, subjectMap)}
        isClosing={readerExit.isClosing}
        backButton={backButton}
        today={today}
        toastMessage={readerToast}
        onClearToast={() => setReaderToast(null)}
        onShowToast={showReaderToast}
        onBack={closeReader}
        onEdit={handleOpenEdit}
        onShare={handleShareNote}
        onRequestDelete={setNoteToDelete}
        onUpdateNote={updateNote}
        onNoteUpdated={setReadingNote}
        noteToDelete={noteToDelete}
        onConfirmDelete={confirmDelete}
        onCancelDelete={() => setNoteToDelete(null)}
      />
    );
  }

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
            showReaderToast(`${title} se guardó en ${subjectName}.`);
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
      <SectionHeader
        areaColor={AREA_COLOR.notes}
        title="Apuntes"
        subtitle={
          noteCounts.total === 0
            ? 'Notas de clase, fotos del pizarrón y fórmulas por materia.'
            : `${noteCounts.total} ${noteCounts.total === 1 ? 'apunte' : 'apuntes'}${subjectsWithNotes > 0 ? ` · ${subjectsWithNotes} ${subjectsWithNotes === 1 ? 'materia' : 'materias'}` : ''}`
        }
        secondaryOnPhone
        secondary={
          <button type="button" onClick={() => importInputRef.current?.click()} className={SECTION_SECONDARY_BUTTON} aria-label="Importar un apunte compartido">
            <FileDown aria-hidden="true" />
            Importar
          </button>
        }
        primary={{ label: 'Nuevo apunte', icon: <FilePlus2 aria-hidden="true" />, onClick: handleOpenCreate, color: AREA_COLOR.notes }}
      />

      <NotesFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortBy={sortBy}
        onSortChange={setSortBy}
        galleryLayout={galleryLayout}
        onToggleLayout={() => setGalleryLayout(galleryLayout === 'grid' ? 'list' : 'grid')}
        selectedSubjectId={selectedSubjectId}
        onSelectSubject={setSelectedSubjectId}
        notesCount={noteCounts.total}
        countsBySubject={noteCounts.byChoice}
        subjects={subjects}
      />

      {isLoading ? null : sortedNotes.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title={
            searchQuery
              ? 'No se encontraron apuntes'
              : selectedSubjectId === PERSONAL_CHOICE
                ? 'Aún no tienes apuntes personales'
                : 'No hay apuntes registrados'
          }
          description={
            searchQuery
              ? 'Intenta con otro término de búsqueda o selecciona otra materia.'
              : selectedSubjectId === PERSONAL_CHOICE
                ? 'Guarda ideas, pendientes o notas que no son de ninguna materia.'
                : 'Redacta tu primer apunte con formato enriquecido o adjunta fotos del pizarrón.'
          }
          action={
            <Button variant="primary" size="md" icon={<Plus className="w-4 h-4 stroke-[2.5]" />} onClick={handleOpenCreate} className="shadow-sm">
              Crear mi primer apunte
            </Button>
          }
        />
      ) : (
        <div
          className={
            galleryLayout === 'grid'
              ? 'grid grid-cols-2 items-stretch gap-2.5 pb-28 sm:grid-cols-3 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4'
              : 'mb-28 space-y-2.5'
          }
        >
          {sortedNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              category={getNoteCategory(note, subjectMap)}
              preview={previewsById[note.id] ?? parseNotePreview(note.content)}
              imageCount={imageCounts?.[note.id] || 0}
              audioCount={audioCounts[note.id] || 0}
              layout={galleryLayout}
              onRead={handleOpenRead}
              onEdit={handleOpenEdit}
              onRename={setNoteToRename}
              onShare={handleShareNote}
              onDelete={setNoteToDelete}
            />
          ))}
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

      <ConfirmDialog
        isOpen={noteToDelete !== null}
        title="¿Eliminar apunte?"
        confirmLabel="Eliminar"
        onConfirm={confirmDelete}
        onCancel={() => setNoteToDelete(null)}
      >
        Se eliminará <strong>{noteToDelete?.title}</strong> junto con sus fotos. No se puede deshacer.
      </ConfirmDialog>

      {backButton}
      <WhenTabVisible tab="notes">
        <DraggableFAB
          colorScheme="notes"
          onClick={handleOpenCreate}
          label="Nuevo apunte"
          icon={<FilePlus2 className="w-6 h-6 stroke-[2.2]" />}
        />
      </WhenTabVisible>
    </div>
  );
};
