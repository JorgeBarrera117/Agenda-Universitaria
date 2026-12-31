import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileDown, FilePlus2, FileText, Layers, X } from 'lucide-react';
import { TabBackButton, WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import { useNoteCounts, useNotes } from '../hooks/useNotes';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useNoteImageCounts } from '../hooks/useNoteImages';
import { useNoteAudioCounts } from '../hooks/useNoteAudios';
import { NoteEditor } from './NoteEditor';
import { NoteReaderView } from './NoteReaderView';
import { NoteDetailsModal, type NoteDetails } from './NoteDetailsModal';
import { NotesFilterBar, type NotesGalleryLayout, type NotesSortBy } from './NotesFilterBar';
import { NoteCard } from './NoteCard';
import { ImportNoteModal } from './ImportNoteModal';
import { DeleteNoteDialog } from './DeleteNoteDialog';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { Button } from '../../../shared/components/atoms';
import { EmptyState } from '../../../shared/components/EmptyState';
import { SectionHeader, SECTION_SECONDARY_BUTTON } from '../../../shared/components/SectionHeader';
import { BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { useExitTransition, MOTION_EXIT_MS } from '../../../shared/hooks/useExitTransition';
import { shareHub } from '../../share/state/shareHubStore';
import {
  AGNOTE_EXTENSION,
  AGNOTE_MIME_TYPE,
  parseAgnoteContent,
  type NoteSharePackage,
} from '../services/noteShareService';
import { parseNotePreview, type NotePreviewData } from '../utils/notePreview';
import { forgetOpenNote } from '../utils/openNoteMemory';
import { shortNoteDate } from '../utils/noteListHelpers';
import { completeTag, matchesNote, suggestTags, toSearchable } from '../utils/noteSearch';
import {
  PERSONAL_CATEGORY,
  PERSONAL_CHOICE,
  PERSONAL_LABEL,
  choiceToSubjectId,
  getNoteCategory,
  subjectIdToChoice,
} from '../utils/personalNotes';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { sortActiveSubjects, sortArchivedSubjects } from '../../subjects/utils/subjectOrder';
import type { M3SelectOption } from '../../../shared/components/M3Select';
import { getStringPref, setStringPref } from '../../../shared/utils/uiPreferences';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { fromDateKey } from '../../../shared/utils/calendarDates';
import type { CreateNoteDTO, Note } from '../types';
import type { NotesRequest } from '../types/notesRequest';
import type { DetailReturn } from '../../../shared/navigation/detailNavigation';

// La vista y el orden elegidos se recuerdan: son gusto de cada quien, no de cada visita
const LAYOUT_KEY = 'agenda_notes_layout';
const SORT_KEY = 'agenda_notes_sort';
const SORTS: readonly NotesSortBy[] = ['updatedAt', 'createdAt', 'title'];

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
  const [galleryLayout, setGalleryLayout] = useState<NotesGalleryLayout>(() => (getStringPref(LAYOUT_KEY) === 'list' ? 'list' : 'grid'));
  const [sortBy, setSortBy] = useState<NotesSortBy>(() => SORTS.find((sort) => sort === getStringPref(SORT_KEY)) ?? 'updatedAt');

  const { notes, isLoading, addNote, updateNote, removeNote, getNote } = useNotes(selectedSubjectId);
  const noteCounts = useNoteCounts();
  const { subjects: allSubjects } = useSubjects();
  const subjects = useMemo(() => [...sortActiveSubjects(allSubjects), ...sortArchivedSubjects(allSubjects)], [allSubjects]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const subjectsWithNotes = [...noteCounts.byChoice.keys()].filter((id) => subjectMap.has(id)).length;
  const imageCounts = useNoteImageCounts();
  const audioCounts = useNoteAudioCounts();

  const [viewMode, setViewMode] = useState<'list' | 'editor' | 'reader'>('list');
  const [editingNote, setEditingNote] = useState<Note | undefined>(undefined);
  const [readingNote, setReadingNote] = useState<Note | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);
  const [noteForDetails, setNoteForDetails] = useState<Note | null>(null);
  const todayKey = useTodayKey();
  const today = useMemo(() => fromDateKey(todayKey), [todayKey]);
  const [toast, setToast] = useState<{ text: string; action?: ToastAction } | null>(null);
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
    setViewMode('list');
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

  const showToast = (text: string, action?: ToastAction) => setToast({ text, action });

  const handleShareNote = (note: Note) => {
    shareHub.openNote({ note });
  };

  const openImport = () =>
    shareHub.openImport({
      title: 'Importar un apunte',
      onPickFile: () => importInputRef.current?.click(),
    });

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setImportPackage(parseAgnoteContent(await file.text()));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo abrir el archivo.');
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
      setViewMode('list');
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
    const undo = await removeNote(noteToDelete.id);
    if (readingNote?.id === noteToDelete.id) {
      setReadingNote(null);
      setViewMode('list');
    }
    setNoteToDelete(null);
    showToast('Apunte eliminado.', undo && { label: 'Deshacer', onClick: () => void undo() });
  };

  /** «Personal» y las materias, para mover un apunte sin abrirlo. */
  const subjectOptions = useMemo<M3SelectOption[]>(
    () => [
      {
        value: PERSONAL_CHOICE,
        label: PERSONAL_LABEL,
        color: PERSONAL_CATEGORY.color,
        icon: <SubjectBadge icon={PERSONAL_CATEGORY.icon} color={PERSONAL_CATEGORY.color} size="select" />,
      },
      ...subjects.map((s) => ({
        value: s.id,
        label: s.name,
        sublabel: s.isArchived ? 'Archivada' : s.code,
        color: s.color,
        icon: <SubjectBadge icon={s.icon} color={s.color} size="select" />,
      })),
    ],
    [subjects]
  );

  const saveDetails = async (details: NoteDetails) => {
    const target = noteForDetails;
    setNoteForDetails(null);
    if (!target) return;
    const next = {
      title: details.title || target.title,
      subjectId: details.subjectChoice ? choiceToSubjectId(details.subjectChoice) : target.subjectId,
      tags: details.tags,
    };
    const moved = next.subjectId !== target.subjectId;
    // Sin cambios no se guarda: así no salta al principio de «Editados hace poco»
    if (!moved && next.title === target.title && next.tags.join() === (target.tags ?? []).join()) return;
    try {
      const saved = await updateNote(target.id, next);
      if (readingNote?.id === saved.id) setReadingNote(saved);
      const { title, subjectId, tags } = target;
      showToast(moved ? `Apunte cambiado a ${getNoteCategory(saved, subjectMap).name}.` : 'Apunte actualizado.', {
        label: 'Deshacer',
        onClick: () =>
          void updateNote(target.id, { title, subjectId, tags }).then((restored) =>
            // Si el lector sigue abierto en este apunte, también vuelve atrás
            setReadingNote((current) => (current?.id === restored.id ? restored : current))
          ),
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo guardar el cambio.');
    }
  };

  const previewsById = useMemo(() => {
    const map: Record<string, NotePreviewData> = {};
    for (const note of notes) map[note.id] = parseNotePreview(note.content);
    return map;
  }, [notes]);

  // El texto de cada apunte se prepara una sola vez por búsqueda, no con cada letra
  const isSearching = searchQuery.trim() !== '';
  const searchable = useMemo(
    () => (isSearching ? notes.map((note) => toSearchable(note, getNoteCategory(note, subjectMap).name)) : []),
    [isSearching, notes, subjectMap]
  );
  const suggestedTags = useMemo(() => suggestTags(notes, searchQuery), [notes, searchQuery]);

  const sortedNotes = useMemo(() => {
    const list = isSearching ? searchable.filter((item) => matchesNote(item, searchQuery)).map((item) => item.note) : [...notes];
    if (sortBy === 'title') {
      return list.sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }));
    }
    if (sortBy === 'createdAt') {
      return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [notes, sortBy, isSearching, searchable, searchQuery]);

  const selectedName = selectedSubjectId === PERSONAL_CHOICE ? PERSONAL_LABEL : (subjectMap.get(selectedSubjectId)?.name ?? 'esta materia');

  if (viewMode === 'editor') {
    return (
      <>
        {backButton}
        <NoteEditor
          initialData={editingNote}
          defaultSubjectChoice={selectedSubjectId === 'all' ? undefined : selectedSubjectId}
          onSubmit={handleSubmit}
          onDiscardEmpty={async (id) => void (await removeNote(id))}
          onCancel={handleBackToList}
        />
      </>
    );
  }

  // Los mismos diálogos en la lista y en el lector
  const dialogs = (
    <>
      <NoteDetailsModal
        isOpen={noteForDetails !== null}
        mode="edit"
        initial={{
          title: noteForDetails?.title ?? '',
          subjectChoice: subjectIdToChoice(noteForDetails?.subjectId ?? ''),
          tags: noteForDetails?.tags ?? [],
        }}
        subjectOptions={subjectOptions}
        onConfirm={(details) => void saveDetails(details)}
        onClose={() => setNoteForDetails(null)}
      />
      <DeleteNoteDialog
        note={noteToDelete}
        photos={noteToDelete ? (imageCounts?.[noteToDelete.id] ?? 0) : 0}
        voices={noteToDelete ? (audioCounts[noteToDelete.id] ?? 0) : 0}
        onConfirm={confirmDelete}
        onCancel={() => setNoteToDelete(null)}
      />
    </>
  );

  if (viewMode === 'reader' && readingNote) {
    return (
      <NoteReaderView
        note={readingNote}
        category={getNoteCategory(readingNote, subjectMap)}
        isClosing={readerExit.isClosing}
        backButton={backButton}
        today={today}
        toast={toast}
        onClearToast={() => setToast(null)}
        onShowToast={showToast}
        onBack={closeReader}
        onEdit={handleOpenEdit}
        onShare={handleShareNote}
        onEditDetails={setNoteForDetails}
        onRequestDelete={setNoteToDelete}
        onUpdateNote={updateNote}
        onNoteUpdated={setReadingNote}
        dialogs={dialogs}
      />
    );
  }

  return (
    <div className="glass-legible space-y-3.5 w-full m3-view-enter">
      <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="nav" onClose={() => setToast(null)} />
      {importPackage && (
        <ImportNoteModal
          key={`${importPackage.exportedAt}-${importPackage.note.title}`}
          sharePackage={importPackage}
          onClose={() => setImportPackage(null)}
          onImported={({ note, subjectName }) => {
            setImportPackage(null);
            showToast(`Apunte guardado en ${subjectName}.`, { label: 'Abrir', onClick: () => handleOpenRead(note) });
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
          <button type="button" onClick={openImport} className={SECTION_SECONDARY_BUTTON} aria-label="Importar un apunte compartido">
            <FileDown aria-hidden="true" />
            Importar
          </button>
        }
        primary={{ label: 'Nuevo apunte', icon: <FilePlus2 aria-hidden="true" />, onClick: handleOpenCreate, color: AREA_COLOR.notes }}
        pinTools
        // Sin ningún apunte, buscar, ordenar y filtrar no sirven: queda el estado vacío con sus botones
        tools={
          noteCounts.total > 0 && (
            <NotesFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            onSortChange={(sort) => {
              setSortBy(sort);
              setStringPref(SORT_KEY, sort);
            }}
            galleryLayout={galleryLayout}
            onToggleLayout={() => {
              const next = galleryLayout === 'grid' ? 'list' : 'grid';
              setGalleryLayout(next);
              setStringPref(LAYOUT_KEY, next);
            }}
            selectedSubjectId={selectedSubjectId}
            onSelectSubject={setSelectedSubjectId}
            notesCount={noteCounts.total}
            resultsCount={sortedNotes.length}
            countsBySubject={noteCounts.byChoice}
            subjects={subjects}
            suggestedTags={suggestedTags}
            onPickTag={(tag) => setSearchQuery(completeTag(searchQuery, tag))}
          />
          )
        }
      />

      {isLoading ? null : sortedNotes.length === 0 ? (
        isSearching ? (
          <EmptyState
            icon={<FileText />}
            title="No se encontraron apuntes"
            description={
              <>
                Nada coincide con «{searchQuery.trim()}»
                {selectedSubjectId !== 'all' && ` en ${selectedName}`}. Se busca en el título, el texto y las etiquetas.
              </>
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" size="sm" icon={<X className="h-4 w-4" aria-hidden="true" />} onClick={() => setSearchQuery('')} className="min-h-10">
                  Borrar búsqueda
                </Button>
                {selectedSubjectId !== 'all' && (
                  <Button variant="outline" size="sm" icon={<Layers className="h-4 w-4" aria-hidden="true" />} onClick={() => setSelectedSubjectId('all')} className="min-h-10">
                    Buscar en todos
                  </Button>
                )}
              </div>
            }
          />
        ) : noteCounts.total > 0 ? (
          <EmptyState
            icon={<FileText />}
            title={selectedSubjectId === PERSONAL_CHOICE ? 'Aún no tienes apuntes personales' : `Aún no hay apuntes de ${selectedName}`}
            description={
              selectedSubjectId === PERSONAL_CHOICE
                ? 'Guarda ideas, pendientes o notas que no son de ninguna materia.'
                : 'El que escribas ahora quedará en esta materia.'
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" size="sm" icon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />} onClick={handleOpenCreate} className="min-h-10">
                  Nuevo apunte
                </Button>
                <Button variant="outline" size="sm" icon={<Layers className="h-4 w-4" aria-hidden="true" />} onClick={() => setSelectedSubjectId('all')} className="min-h-10">
                  Ver todos
                </Button>
              </div>
            }
          />
        ) : (
          <EmptyState
            icon={<FileText />}
            title="Escribe tus apuntes"
            description="De una clase o personales, con fotos del pizarrón, fórmulas y notas de voz. Se guardan en este dispositivo, también sin internet."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" size="sm" icon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />} onClick={handleOpenCreate} className="min-h-10">
                  Escribir mi primer apunte
                </Button>
                <Button variant="outline" size="sm" icon={<FileDown className="h-4 w-4" aria-hidden="true" />} onClick={openImport} className="min-h-10">
                  Importar un apunte
                </Button>
              </div>
            }
          />
        )
      ) : (
        <div
          className={
            galleryLayout === 'grid'
              ? 'grid auto-rows-fr grid-cols-2 items-stretch gap-2.5 pb-28 sm:grid-cols-3 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4'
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
              dateLabel={shortNoteDate(sortBy === 'createdAt' ? note.createdAt : note.updatedAt, today)}
              onRead={handleOpenRead}
              onEdit={handleOpenEdit}
              onEditDetails={setNoteForDetails}
              onShare={handleShareNote}
              onDelete={setNoteToDelete}
            />
          ))}
        </div>
      )}

      {dialogs}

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
