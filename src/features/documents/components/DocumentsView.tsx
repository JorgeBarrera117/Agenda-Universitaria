import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowUpDown,
  Clock,
  File,
  FileDown,
  FileText,
  FolderOpen,
  FolderPlus,
  HardDrive,
  History,
  Image as ImageIcon,
  Layers,
  Link2,
  Presentation,
  Sheet,
  Unlink,
  X,
} from 'lucide-react';
import { WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import { shareHub } from '../../share/state/shareHubStore';
import { useSubjectDocuments, type SubjectDocumentItem } from '../../subjects/hooks/useSubjectDocuments';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { sortActiveSubjects, sortArchivedSubjects } from '../../subjects/utils/subjectOrder';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { shortNoteDate } from '../../notes/utils/noteListHelpers';
import { M3Select } from '../../../shared/components/M3Select';
import { ListToolbar } from '../../../shared/components/ListToolbar';
import { useWideHeader } from '../../../shared/components/headerTools';
import { SearchField } from '../../../shared/components/SearchField';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { SECTION_SECONDARY_BUTTON, SectionHeader } from '../../../shared/components/SectionHeader';
import { EmptyState } from '../../../shared/components/EmptyState';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { Button } from '../../../shared/components/atoms';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { DetailPanelContext, DETAIL_PANEL_QUERY, PANEL_GRID_CLASS } from '../../../shared/components/detail/detailPanel';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import { CARD_GRID_CLASS, CHIP_ROW_CLASS, SECTION_SPLIT_CLASS } from '../../../shared/styles/surfaces';
import { fromDateKey } from '../../../shared/utils/calendarDates';
import { formatBytes } from '../../../shared/utils/formatBytes';
import { fillWithInk } from '../../../shared/utils/ink';
import { getStringPref, setStringPref } from '../../../shared/utils/uiPreferences';
import { NO_SUBJECT, listDocuments, type DocumentSort } from '../utils/documentList';
import { fileFormatOf, type FileKind } from '../utils/fileFormats';
import { DocumentCard } from './DocumentCard';
import { DocumentDetailView } from './DocumentDetailView';
import { DeleteDocumentDialog, RenameDocumentDialog } from './DocumentDialogs';
import { DocumentLinkForm } from './DocumentLinkForm';
import { DocumentReassignView } from './DocumentReassignView';

interface DocumentsViewProps {
  onEditorActiveChange?: (isActive: boolean) => void;
  /** Abrir la ficha de un archivo (buscador general); `nonce` distingue dos pedidos iguales. */
  openRequest?: { id: string; nonce: number } | null;
}

type KindFilter = FileKind | 'all';
type DocumentsViewMode = 'list' | 'add' | 'details' | 'reassign';

interface Notice {
  text: string;
  variant?: 'error';
  action?: ToastAction;
}

const CHIP_ICON = 'h-4 w-4 shrink-0';
const KIND_FILTERS: readonly { id: KindFilter; label: string; icon: React.ReactNode }[] = [
  { id: 'all', label: 'Todo tipo', icon: <Layers className={CHIP_ICON} aria-hidden="true" /> },
  { id: 'pdf', label: 'PDF', icon: <FileText className={CHIP_ICON} aria-hidden="true" /> },
  { id: 'slides', label: 'Presentaciones', icon: <Presentation className={CHIP_ICON} aria-hidden="true" /> },
  { id: 'docs', label: 'Word', icon: <FileText className={CHIP_ICON} aria-hidden="true" /> },
  { id: 'sheets', label: 'Excel', icon: <Sheet className={CHIP_ICON} aria-hidden="true" /> },
  { id: 'photos', label: 'Fotos', icon: <ImageIcon className={CHIP_ICON} aria-hidden="true" /> },
  { id: 'links', label: 'Enlaces', icon: <Link2 className={CHIP_ICON} aria-hidden="true" /> },
  { id: 'other', label: 'Otros', icon: <File className={CHIP_ICON} aria-hidden="true" /> },
];

const SORT_KEY = 'agenda_documents_sort';
const SORT_OPTIONS: { value: DocumentSort; label: string; icon: React.ReactNode }[] = [
  { value: 'newest', label: 'Más recientes', icon: <Clock className={CHIP_ICON} aria-hidden="true" /> },
  { value: 'oldest', label: 'Más antiguos', icon: <History className={CHIP_ICON} aria-hidden="true" /> },
  { value: 'largest', label: 'Mayor tamaño', icon: <HardDrive className={CHIP_ICON} aria-hidden="true" /> },
  { value: 'name', label: 'Nombre A-Z', icon: <ArrowDownAZ className={CHIP_ICON} aria-hidden="true" /> },
];

/** Lo que se puede guardar, de un vistazo, cuando aún no hay nada. */
const EMPTY_ART = (
  <div className="mx-auto flex w-fit items-end justify-center gap-1.5" aria-hidden="true">
    {(
      [
        ['pdf', false, '-rotate-6'],
        ['docx', false, '-translate-y-1'],
        ['pptx', false, '-translate-y-1'],
        ['', true, 'rotate-6'],
      ] as const
    ).map(([ext, isLink, tilt]) => {
      const { color, Icon, label } = fileFormatOf(ext, isLink);
      return (
        <span key={label} className={`flex h-10 w-10 items-center justify-center rounded-2xl shadow-2xs ${tilt}`} style={fillWithInk(color)}>
          <Icon className="h-5 w-5" />
        </span>
      );
    })}
  </div>
);

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

export const DocumentsView: React.FC<DocumentsViewProps> = ({ onEditorActiveChange, openRequest }) => {
  const { documents, isLoading, addLocalDocument, addExternalLink, openDocument, deleteDocument, reassignSubject, renameDocument } =
    useSubjectDocuments();
  const { subjects: allSubjects } = useSubjects();
  const subjects = useMemo(() => [...sortActiveSubjects(allSubjects), ...sortArchivedSubjects(allSubjects)], [allSubjects]);
  const subjectsMap = useMemo(() => new Map(subjects.map((subject) => [subject.id, subject])), [subjects]);

  const [viewMode, setViewMode] = useState<DocumentsViewMode>('list');
  // Desde dónde se abrió «Cambiar de materia»: al terminar o cancelar se vuelve ahí
  const [reassignReturn, setReassignReturn] = useState<'list' | 'details'>('list');
  const [openedDoc, setOpenedDoc] = useState<SubjectDocumentItem | null>(null);
  // La ficha muestra siempre el archivo como está guardado ahora (nombre o materia recién cambiados)
  const selectedDoc = openedDoc && (documents.find((doc) => doc.id === openedDoc.id) ?? openedDoc);

  // Pedido del buscador general: la ficha se abre en cuanto el archivo está leído
  const [seenRequest, setSeenRequest] = useState<number | null>(null);
  if (openRequest && openRequest.nonce !== seenRequest) {
    const requested = documents.find((doc) => doc.id === openRequest.id);
    if (requested) {
      setSeenRequest(openRequest.nonce);
      setOpenedDoc(requested);
      setViewMode('details');
    }
  }

  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const wideHeader = useWideHeader();
  const [sortBy, setSortBy] = useState<DocumentSort>(
    () => SORT_OPTIONS.find((option) => option.value === getStringPref(SORT_KEY))?.value ?? 'newest'
  );

  const [openingId, setOpeningId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [toDelete, setToDelete] = useState<SubjectDocumentItem | null>(null);
  const [toRename, setToRename] = useState<SubjectDocumentItem | null>(null);

  const todayKey = useTodayKey();
  const today = useMemo(() => fromDateKey(todayKey), [todayKey]);

  // En las subvistas, App oculta las barras de arriba y de abajo (en PC la ficha va junto a la lista, ADR 056)
  const hasPanel = useMediaQuery(DETAIL_PANEL_QUERY);
  const isListVisible = viewMode === 'list' || (viewMode === 'details' && hasPanel);
  useEffect(() => {
    onEditorActiveChange?.(!isListVisible);
    return () => onEditorActiveChange?.(false);
  }, [isListVisible, onEditorActiveChange]);

  const totalBytes = useMemo(() => documents.reduce((sum, doc) => sum + (doc.sizeBytes ?? 0), 0), [documents]);
  const visibleDocs = useMemo(
    () => listDocuments(documents, { text: searchQuery, subject: subjectFilter, kind: kindFilter, sort: sortBy }, (id) => subjectsMap.get(id)),
    [documents, searchQuery, subjectFilter, kindFilter, sortBy, subjectsMap]
  );

  // Solo los filtros que muestran algo (ley de Hick); el elegido se queda aunque ya no tenga archivos
  const subjectChips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const doc of documents) {
      const key = subjectsMap.has(doc.subjectId) ? doc.subjectId : NO_SUBJECT;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [
      ...subjects.map((subject) => ({
        id: subject.id,
        name: subject.name,
        icon: <SubjectBadge icon={subject.icon} color={subject.color} size="select" />,
      })),
      { id: NO_SUBJECT, name: 'Sin materia', icon: <Unlink className={CHIP_ICON} aria-hidden="true" /> },
    ]
      .map((chip) => ({ ...chip, count: counts.get(chip.id) }))
      .filter((chip) => chip.count !== undefined || chip.id === subjectFilter);
  }, [documents, subjects, subjectsMap, subjectFilter]);

  const kindChips = useMemo(() => {
    const present = new Set<KindFilter>(documents.map((doc) => fileFormatOf(doc.fileExtension, doc.isExternalLink).kind));
    return KIND_FILTERS.filter((filter) => filter.id === 'all' || present.has(filter.id) || filter.id === kindFilter);
  }, [documents, kindFilter]);

  const clearFilters = () => {
    setSearchQuery('');
    setSubjectFilter('all');
    setKindFilter('all');
  };

  const handleOpen = async (doc: SubjectDocumentItem) => {
    if (openingId) return;
    setOpeningId(doc.id);
    try {
      await openDocument(doc);
    } catch (error) {
      setNotice({ text: messageOf(error, 'No se pudo abrir el archivo.'), variant: 'error' });
    } finally {
      setOpeningId(null);
    }
  };

  const handleDelete = async (doc: SubjectDocumentItem) => {
    const undo = await deleteDocument(doc.id);
    setToDelete(null);
    setViewMode('list');
    setOpenedDoc(null);
    setNotice({
      text: doc.isExternalLink ? 'Enlace eliminado.' : 'Archivo eliminado.',
      action: undo && { label: 'Deshacer', onClick: () => void undo() },
    });
  };

  const handleRename = async (doc: SubjectDocumentItem, name: string) => {
    setToRename(null);
    if (name === doc.name) return;
    try {
      await renameDocument(doc.id, name);
      setNotice({ text: 'Nombre actualizado.' });
    } catch (error) {
      setNotice({ text: messageOf(error, 'No se pudo cambiar el nombre.'), variant: 'error' });
    }
  };

  const openReassign = (doc: SubjectDocumentItem, from: 'list' | 'details') => {
    setOpenedDoc(doc);
    setReassignReturn(from);
    setViewMode('reassign');
  };

  const leaveReassign = () => {
    if (reassignReturn === 'list') setOpenedDoc(null);
    setViewMode(reassignReturn);
  };

  if (viewMode === 'add') {
    return (
      <DocumentLinkForm
        subjects={subjects}
        initialSubjectId={subjectFilter === 'all' ? undefined : subjectFilter}
        onAddFile={addLocalDocument}
        onAddLink={addExternalLink}
        onDone={({ count, subjectId, isLink }) => {
          setViewMode('list');
          // Lo recién agregado tiene que verse: si un filtro lo dejaría fuera, se quita
          setSearchQuery('');
          setKindFilter('all');
          if (subjectFilter !== 'all' && subjectFilter !== (subjectId || NO_SUBJECT)) setSubjectFilter('all');
          setNotice({ text: isLink ? 'Enlace agregado.' : count === 1 ? 'Archivo agregado.' : `Se agregaron ${count} archivos.` });
        }}
        onCancel={() => setViewMode('list')}
      />
    );
  }

  // Los mismos avisos y diálogos en la lista y en la ficha
  const overlays = (
    <>
      <ContextualToast
        message={notice?.text ?? null}
        variant={notice?.variant}
        action={notice?.action}
        bottomOffset={isListVisible ? 'nav' : 'compact'}
        onClose={() => setNotice(null)}
      />
      <DeleteDocumentDialog document={toDelete} onConfirm={handleDelete} onCancel={() => setToDelete(null)} />
      <RenameDocumentDialog document={toRename} onRename={(doc, name) => void handleRename(doc, name)} onClose={() => setToRename(null)} />
    </>
  );

  const detailView = viewMode === 'details' && selectedDoc && (
    <DocumentDetailView
      key={selectedDoc.id}
      document={selectedDoc}
      subject={subjectsMap.get(selectedDoc.subjectId)}
      onBack={() => {
        setViewMode('list');
        setOpenedDoc(null);
      }}
      onOpen={handleOpen}
      onShare={(doc) => shareHub.openDocument(doc)}
      onRequestRename={setToRename}
      onRequestReassign={(doc) => openReassign(doc, 'details')}
      onRequestDelete={setToDelete}
    />
  );
  if (detailView && !hasPanel) {
    return (
      <>
        {overlays}
        {detailView}
      </>
    );
  }

  if (viewMode === 'reassign' && selectedDoc) {
    return (
      <DocumentReassignView
        document={selectedDoc}
        currentSubject={subjectsMap.get(selectedDoc.subjectId)}
        subjects={subjects}
        backLabel={reassignReturn === 'details' ? 'Volver a la ficha' : 'Volver a los archivos'}
        onConfirmReassign={async (doc, newSubjectId) => {
          const previous = doc.subjectId;
          await reassignSubject(doc.id, newSubjectId);
          leaveReassign();
          setNotice({
            text: `Archivo cambiado a ${subjectsMap.get(newSubjectId)?.name ?? 'Sin materia'}.`,
            action: { label: 'Deshacer', onClick: () => void reassignSubject(doc.id, previous) },
          });
        }}
        onCancel={leaveReassign}
      />
    );
  }

  const openImport = () =>
    shareHub.openImport({
      title: 'Importar un archivo',
      fileHint: 'PDF, Word, fotos… guardados en este dispositivo.',
      onPickFile: () => setViewMode('add'),
    });

  const isFiltered = searchQuery.trim() !== '' || subjectFilter !== 'all' || kindFilter !== 'all';

  return (
    <div className="glass-legible space-y-3.5 w-full animate-in fade-in duration-200">
      <SectionHeader
        areaColor={AREA_COLOR.documents}
        title="Archivos"
        subtitle={
          documents.length === 0
            ? 'Guías, presentaciones, fotos y enlaces de tus materias.'
            : // Si solo hay enlaces no ocupan espacio: «0 B» no le dice nada a nadie
              `${documents.length} ${documents.length === 1 ? 'archivo' : 'archivos'}${totalBytes > 0 ? ` · ${formatBytes(totalBytes)}` : ''}`
        }
        secondaryOnPhone
        secondary={
          // También se comparten por QR: aquí se reciben (ADR 063)
          <button type="button" onClick={openImport} className={SECTION_SECONDARY_BUTTON} aria-label="Importar un archivo">
            <FileDown aria-hidden="true" />
            Importar
          </button>
        }
        primary={{ label: 'Agregar archivo', icon: <FolderPlus aria-hidden="true" />, onClick: () => setViewMode('add'), color: AREA_COLOR.documents }}
        pinTools
        // Sin ningún archivo, buscar, ordenar y filtrar no sirven: queda el estado vacío con su botón
        tools={
          documents.length > 0 && (
            <>
              <ListToolbar
                search={
                  <SearchField
                    value={searchQuery}
                    onChange={setSearchQuery}
                    results={visibleDocs.length}
                    placeholder="Buscar archivos…"
                    ariaLabel="Buscar archivos por nombre, tipo o materia"
                  />
                }
                actions={
                  <>
                  <M3Select<DocumentSort>
                    value={sortBy}
                    onChange={(sort) => {
                      setSortBy(sort);
                      setStringPref(SORT_KEY, sort);
                    }}
                    variant="icon"
                    placeholder="Ordenar archivos por"
                    leadingIcon={<ArrowUpDown aria-hidden="true" />}
                    menuAlign="right"
                    options={SORT_OPTIONS}
                  />
                  {/* En la cabecera de PC, los tipos van en un menú: dos filas de fichas no caben en una */}
                  {wideHeader && kindChips.length > 2 && (
                    <M3Select<KindFilter>
                      value={kindFilter}
                      onChange={setKindFilter}
                      variant="pill"
                      placeholder="Filtrar por tipo"
                      className="w-40 shrink-0"
                      options={kindChips.map((kind) => ({ value: kind.id, label: kind.id === 'all' ? 'Todo tipo' : kind.label, icon: kind.icon }))}
                    />
                  )}
                  </>
                }
                // Una sola materia no filtra nada: la fila no sale
                filters={
                  subjectChips.length > 1 || subjectFilter !== 'all' ? (
                    <ScrollRow className={CHIP_ROW_CLASS} role="group" aria-label="Filtrar por materia">
                      <ChoiceChip selected={subjectFilter === 'all'} onClick={() => setSubjectFilter('all')} count={documents.length}>
                        Todos
                      </ChoiceChip>
                      {subjectChips.map((chip) => (
                        <ChoiceChip key={chip.id} selected={subjectFilter === chip.id} onClick={() => setSubjectFilter(chip.id)} icon={chip.icon} count={chip.count}>
                          {chip.name}
                        </ChoiceChip>
                      ))}
                    </ScrollRow>
                  ) : null
                }
              />
              {!wideHeader && kindChips.length > 2 && (
                <ScrollRow className={CHIP_ROW_CLASS} role="group" aria-label="Filtrar por tipo">
                  {kindChips.map((filter) => (
                    <ChoiceChip key={filter.id} selected={kindFilter === filter.id} onClick={() => setKindFilter(filter.id)} icon={filter.icon}>
                      {filter.label}
                    </ChoiceChip>
                  ))}
                </ScrollRow>
              )}
            </>
          )
        }
      />

      <div className={detailView ? `${SECTION_SPLIT_CLASS} lg:items-start` : undefined}>
      {isLoading ? null : visibleDocs.length === 0 ? (
        documents.length === 0 ? (
          <EmptyState
            className="mb-28"
            art={EMPTY_ART}
            title="Guarda tus archivos"
            description="PDF, Word, presentaciones, fotos o enlaces, ordenados por materia y a mano también sin internet."
            action={
              <Button variant="secondary" size="sm" icon={<FolderPlus className="h-4 w-4" aria-hidden="true" />} onClick={() => setViewMode('add')} className="min-h-10">
                Agregar mi primer archivo
              </Button>
            }
          />
        ) : (
          <EmptyState
            className="mb-28"
            icon={<FolderOpen />}
            title="No se encontraron archivos"
            description={
              searchQuery.trim()
                ? `Nada coincide con «${searchQuery.trim()}»${subjectFilter !== 'all' || kindFilter !== 'all' ? ' en lo que filtraste' : ''}. Se busca por nombre, tipo y materia.`
                : 'No hay ninguno con esos filtros.'
            }
            action={
              isFiltered && (
                <Button variant="secondary" size="sm" icon={<X className="h-4 w-4" aria-hidden="true" />} onClick={clearFilters} className="min-h-10">
                  Ver todos
                </Button>
              )
            }
          />
        )
      ) : (
        // pb-28 en el teléfono: la última tarjeta queda libre de los botones flotantes
        <div className={`${detailView ? PANEL_GRID_CLASS : CARD_GRID_CLASS} pb-28`}>
          {visibleDocs.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              subject={subjectsMap.get(doc.subjectId)}
              dateLabel={shortNoteDate(doc.createdAt, today)}
              isOpening={openingId === doc.id}
              selected={Boolean(detailView) && doc.id === selectedDoc?.id}
              onOpen={() => void handleOpen(doc)}
              onDetails={() => {
                setOpenedDoc(doc);
                setViewMode('details');
              }}
              onRename={() => setToRename(doc)}
              onReassign={() => openReassign(doc, 'list')}
              onShare={() => shareHub.openDocument(doc)}
              onDelete={() => setToDelete(doc)}
            />
          ))}
        </div>
      )}

      {detailView && (
        <div className="lg:h-full">
          <DetailPanelContext.Provider value={{ returns: false }}>{detailView}</DetailPanelContext.Provider>
        </div>
      )}
      </div>

      {overlays}

      <WhenTabVisible tab="documents" when={isListVisible}>
        <DraggableFAB
          colorScheme="documents"
          onClick={() => setViewMode('add')}
          label="Agregar archivo"
          icon={<FolderPlus className="w-6 h-6 stroke-[2.2]" />}
        />
      </WhenTabVisible>
    </div>
  );
};
