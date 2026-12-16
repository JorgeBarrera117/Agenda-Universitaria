import React, { useState, useMemo, useRef, useEffect } from 'react';
import { WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import {
  FileText,
  Table,
  Presentation,
  File,
  Link as LinkIcon,
  Trash2,
  ArrowUpRight,
  FolderOpen,
  Plus,
  Info,
  ArrowUpDown,
  RefreshCw,
  FolderPlus,
  Share2,
  ArrowDownAZ,
  Clock,
  FileType,
  HardDrive,
  History,
  Layers,
  Link2,
  Sheet,
} from 'lucide-react';
import { useSubjectDocuments, type SubjectDocumentItem } from '../../subjects/hooks/useSubjectDocuments';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { M3Select } from '../../../shared/components/M3Select';
import { StickyToolbar } from '../../../shared/components/StickyToolbar';
import { SearchField } from '../../../shared/components/SearchField';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { ContextualToast } from '../../../shared/components/ContextualToast';
import { DocumentLinkForm } from './DocumentLinkForm';
import { DocumentDetailView } from './DocumentDetailView';
import { DocumentReassignView } from './DocumentReassignView';
import { CARD_GRID_CLASS, CARD_INTERACTIVE_CLASS, CARD_SURFACE_CLASS, filterChipClass } from '../../../shared/styles/surfaces';
import { SectionHeader } from '../../../shared/components/SectionHeader';
import { EmptyState } from '../../../shared/components/EmptyState';
import { useNavState } from '../../../shared/hooks/useNavState';

interface DocumentsViewProps {
  onEditorActiveChange?: (isActive: boolean) => void;
}

type FormatFilterType = 'all' | 'pdf' | 'slides' | 'docs' | 'sheets' | 'links' | 'other';

const FORMAT_FILTERS: readonly { id: FormatFilterType; label: string; icon: React.ReactNode }[] = [
  { icon: <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />, id: 'all', label: 'Todos los tipos' },
  { icon: <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />, id: 'pdf', label: 'PDF' },
  { icon: <Presentation className="h-4 w-4 shrink-0" aria-hidden="true" />, id: 'slides', label: 'Presentaciones' },
  { icon: <FileType className="h-4 w-4 shrink-0" aria-hidden="true" />, id: 'docs', label: 'Word' },
  { icon: <Sheet className="h-4 w-4 shrink-0" aria-hidden="true" />, id: 'sheets', label: 'Excel' },
  { icon: <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />, id: 'links', label: 'Enlaces' },
];
type SortByType = 'newest' | 'oldest' | 'largest' | 'name';
type DocumentsViewMode = 'list' | 'add' | 'details' | 'reassign';

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  onEditorActiveChange,
}) => {
  const { documents, addLocalDocument, addExternalLink, openDocument, shareDocument, deleteDocument, reassignSubject } =
    useSubjectDocuments();
  const { subjects } = useSubjects();

  // Modo de navegación: apartado principal de lista o apartados dedicados independientes a pantalla completa
  const [viewMode, setViewMode] = useState<DocumentsViewMode>('list');
  // Desde dónde se abrió «Cambiar de materia»: al terminar o cancelar se vuelve ahí
  const [reassignReturn, setReassignReturn] = useState<'list' | 'details'>('list');
  const [selectedDoc, setSelectedDoc] = useNavState<SubjectDocumentItem | null>(null);

  // Estados de Búsqueda, Filtros y Ordenamiento
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('all');
  const [selectedFormatFilter, setSelectedFormatFilter] = useState<FormatFilterType>('all');
  const [sortBy, setSortBy] = useState<SortByType>('newest');

  // Estados interactivos
  const [isOpeningId, setIsOpeningId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [docToast, setDocToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Notificar al contenedor principal (App.tsx) para ocultar las barras superior e inferior en sub-apartados
  useEffect(() => {
    const isSubViewActive = viewMode !== 'list';
    onEditorActiveChange?.(isSubViewActive);
    return () => {
      onEditorActiveChange?.(false);
    };
  }, [viewMode, onEditorActiveChange]);
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showDocToast = (msg: string) => {
    setDocToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setDocToast(null), 3000);
  };

  // Helper para mapear formato a glifo y colores M3
  const getFormatVisuals = (ext: string, isLink?: boolean) => {
    if (isLink) {
      return {
        bg: '#00639B',
        icon: <LinkIcon className="w-4.5 h-4.5 text-white" />,
        label: 'ENLACE',
        category: 'links' as FormatFilterType,
      };
    }

    const clean = ext.toLowerCase();
    switch (clean) {
      case 'pdf':
        return {
          bg: '#D9381E',
          icon: <FileText className="w-4.5 h-4.5 text-white" />,
          label: 'PDF',
          category: 'pdf' as FormatFilterType,
        };
      case 'ppt':
      case 'pptx':
        return {
          bg: '#D04423',
          icon: <Presentation className="w-4.5 h-4.5 text-white" />,
          label: 'SLIDES',
          category: 'slides' as FormatFilterType,
        };
      case 'doc':
      case 'docx':
        return {
          bg: '#185ABD',
          icon: <FileText className="w-4.5 h-4.5 text-white" />,
          label: 'WORD',
          category: 'docs' as FormatFilterType,
        };
      case 'xls':
      case 'xlsx':
        return {
          bg: '#107C41',
          icon: <Table className="w-4.5 h-4.5 text-white" />,
          label: 'EXCEL',
          category: 'sheets' as FormatFilterType,
        };
      default:
        return {
          bg: '#5E6B7A',
          icon: <File className="w-4.5 h-4.5 text-white" />,
          label: clean.toUpperCase(),
          category: 'other' as FormatFilterType,
        };
    }
  };

  // Helper para formatear peso de bytes
  const formatFileSize = (bytes?: number): string => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // Mapeo memoizado de materias por ID (Búsqueda O(1))
  const subjectsMap = useMemo(() => {
    const map = new Map<string, (typeof subjects)[0]>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  // Conteo memoizado de documentos por materia (Búsqueda O(1) en las píldoras de filtro)
  const subjectDocCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of documents) {
      if (d.subjectId) {
        counts.set(d.subjectId, (counts.get(d.subjectId) || 0) + 1);
      }
    }
    return counts;
  }, [documents]);

  // Cálculos de estadísticas globales
  const stats = useMemo(() => {
    let totalBytes = 0;
    const subjectsWithDocs = new Set<string>();

    documents.forEach((d) => {
      if (d.sizeBytes) totalBytes += d.sizeBytes;
      if (d.subjectId) subjectsWithDocs.add(d.subjectId);
    });

    return {
      totalCount: documents.length,
      totalBytesFormatted: formatFileSize(totalBytes),
      totalBytesRaw: totalBytes,
      subjectsCount: subjectsWithDocs.size,
    };
  }, [documents]);

  // Filtrado y Ordenamiento
  const filteredAndSortedDocs = useMemo(() => {
    return documents
      .filter((doc) => {
        // Filtro de Búsqueda
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchName = doc.name.toLowerCase().includes(q);
          const subj = subjectsMap.get(doc.subjectId);
          const matchSubj = subj
            ? subj.name.toLowerCase().includes(q) || (subj.code && subj.code.toLowerCase().includes(q))
            : false;
          if (!matchName && !matchSubj) return false;
        }

        // Filtro de Materia
        if (selectedSubjectFilter !== 'all' && doc.subjectId !== selectedSubjectFilter) {
          return false;
        }

        // Filtro de Formato
        if (selectedFormatFilter !== 'all') {
          const visuals = getFormatVisuals(doc.fileExtension, doc.isExternalLink);
          if (visuals.category !== selectedFormatFilter) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sortBy === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (sortBy === 'largest') {
          return (b.sizeBytes || 0) - (a.sizeBytes || 0);
        }
        if (sortBy === 'name') {
          return a.name.localeCompare(b.name);
        }
        return 0;
      });
  }, [documents, searchQuery, selectedSubjectFilter, selectedFormatFilter, sortBy, subjectsMap]);

  // Tipos para filtrar: «Todos» y solo los que tienen algún archivo (el elegido se queda aunque ya no haya)
  const formatOptions = useMemo(() => {
    const present = new Set(documents.map((doc) => getFormatVisuals(doc.fileExtension, doc.isExternalLink).category));
    return FORMAT_FILTERS.filter((f) => f.id === 'all' || present.has(f.id) || f.id === selectedFormatFilter);
  }, [documents, selectedFormatFilter]);

  // Compartir documento: archivo real (Android) o enlace; avisa solo cuando no se ve la hoja del sistema
  const handleShareDoc = async (doc: SubjectDocumentItem) => {
    try {
      setActionError(null);
      const outcome = await shareDocument(doc);
      if (outcome === 'copied') showDocToast('Enlace copiado al portapapeles');
      if (outcome === 'downloaded') showDocToast('Archivo descargado para que lo adjuntes');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'No se pudo compartir el archivo.');
    }
  };

  // Abrir documento con manejo de estados
  const handleOpenDoc = async (doc: SubjectDocumentItem) => {
    try {
      setIsOpeningId(doc.id);
      setActionError(null);
      await openDocument(doc);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setActionError(err.message);
      } else {
        setActionError('No se pudo abrir el archivo.');
      }
    } finally {
      setIsOpeningId(null);
    }
  };

  const handleOpenAdd = () => {
    if (subjects.length === 0) {
      setActionError('Debes registrar al menos una materia antes de vincular archivos.');
      return;
    }
    setViewMode('add');
  };

  // 1. APARTADO INDEPENDIENTE A PANTALLA COMPLETA: VINCULAR DOCUMENTO
  if (viewMode === 'add') {
    return (
      <DocumentLinkForm
        subjects={subjects}
        initialSubjectId={selectedSubjectFilter !== 'all' ? selectedSubjectFilter : undefined}
        onSubmitLocalFile={async (subjectId, file) => {
          await addLocalDocument(subjectId, file);
          setViewMode('list');
          showDocToast('Archivo vinculado correctamente');
        }}
        onSubmitExternalLink={async (subjectId, name, url) => {
          await addExternalLink(subjectId, name, url);
          setViewMode('list');
          showDocToast('Enlace guardado correctamente');
        }}
        onCancel={() => setViewMode('list')}
      />
    );
  }

  // Aviso compartido por la lista y la ficha técnica (antes solo existía en la lista, así que los
  // mensajes de la ficha —copiar, compartir— no se veían)
  const docToastElement = (
    <ContextualToast
      message={docToast || actionError}
      bottomOffset="nav"
      onClose={() => {
        setDocToast(null);
        setActionError(null);
      }}
    />
  );

  // 2. APARTADO INDEPENDIENTE A PANTALLA COMPLETA: FICHA TÉCNICA
  if (viewMode === 'details' && selectedDoc) {
    const docSubject = subjectsMap.get(selectedDoc.subjectId);
    return (
      <>
      {docToastElement}
      <DocumentDetailView
        document={selectedDoc}
        subject={docSubject}
        onBack={() => {
          setViewMode('list');
          setSelectedDoc(null);
        }}
        onOpen={async (doc) => {
          await handleOpenDoc(doc);
        }}
        onShare={handleShareDoc}
        onRequestReassign={(doc) => {
          setSelectedDoc(doc);
          setReassignReturn('details');
          setViewMode('reassign');
        }}
        onDelete={(doc) => {
          deleteDocument(doc.id);
          setViewMode('list');
          setSelectedDoc(null);
          showDocToast('Archivo eliminado');
        }}
        onShowToast={showDocToast}
      />
      </>
    );
  }

  // 3. APARTADO INDEPENDIENTE A PANTALLA COMPLETA: REASIGNAR MATERIA
  if (viewMode === 'reassign' && selectedDoc) {
    const docSubject = subjectsMap.get(selectedDoc.subjectId);
    return (
      <DocumentReassignView
        document={selectedDoc}
        currentSubject={docSubject}
        subjects={subjects}
        onConfirmReassign={async (docId, newSubjectId) => {
          await reassignSubject(docId, newSubjectId);
          // De vuelta a donde estaba (la ficha, ya con su nueva materia, o la lista)
          setSelectedDoc(reassignReturn === 'details' ? { ...selectedDoc, subjectId: newSubjectId } : null);
          setViewMode(reassignReturn);
          showDocToast('Movido a la nueva materia');
        }}
        onCancel={() => {
          if (reassignReturn === 'list') setSelectedDoc(null);
          setViewMode(reassignReturn);
        }}
      />
    );
  }

  // 4. APARTADO PRINCIPAL: CATÁLOGO Y LISTADO GENERAL
  return (
    <div className="glass-legible space-y-3.5 w-full animate-in fade-in duration-200">
      {/* 1. CABECERA COMÚN (ADR 020): el total y el tamaño pasan a la línea de ayuda (antes una
          insignia que competía con el título); «Agregar archivo», la única acción rellena */}
      <SectionHeader
        areaColor={AREA_COLOR.documents}
        title="Archivos"
        subtitle={
          stats.totalCount === 0
            ? 'Presentaciones, guías PDF, archivos Word y enlaces por materia.'
            : // Si solo hay enlaces no ocupan espacio: «0 B» no le dice nada a nadie
              `${stats.totalCount} ${stats.totalCount === 1 ? 'archivo' : 'archivos'}${stats.totalBytesRaw > 0 ? ` · ${stats.totalBytesFormatted}` : ''} · PDF, presentaciones, Word y enlaces`
        }
        primary={{ label: 'Agregar archivo', icon: <FolderPlus aria-hidden="true" />, onClick: handleOpenAdd, color: AREA_COLOR.documents }}
      />

      {/* Sin ningún archivo, buscar, ordenar y filtrar no sirven: solo queda el estado vacío con su
          botón (bitácora de mejoras continuas, entrada 4) */}
      {documents.length > 0 && (
      <>
      {/* 2. Búsqueda y orden: fijos bajo el Navbar al hacer scroll. Van fuera del bloque de
          filtros porque un elemento sticky solo se queda pegado mientras su contenedor esté visible */}
      <StickyToolbar className="lg:max-w-3xl">
        <div className="flex items-center gap-2">
          {/* Campo de Búsqueda (mismo componente que Profesores y Apuntes) */}
          <SearchField
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Buscar archivos…"
            ariaLabel="Buscar archivos por nombre o por materia"
            className="flex-1"
            shape="square"
          />

          {/* Selector de Ordenamiento M3 */}
          <M3Select<SortByType>
            value={sortBy}
            onChange={setSortBy}
            variant="icon"
            leadingIcon={<ArrowUpDown aria-hidden="true" />}
            menuAlign="right"
            options={[
              { icon: <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'newest', label: 'Más recientes' },
              { icon: <History className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'oldest', label: 'Más antiguos' },
              { icon: <HardDrive className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'largest', label: 'Mayor tamaño' },
              { icon: <ArrowDownAZ className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'name', label: 'Nombre A-Z' },
            ]}
          />
        </div>
      </StickyToolbar>

      {/* Filtros por materia y por tipo con la píldora común de Agenda y Apuntes (similitud). Los
          tipos solo aparecen si hay archivos de más de un tipo (divulgación progresiva, Hick) */}
      <div className="space-y-2">
        <div
          className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none] select-none sm:flex-wrap sm:overflow-visible sm:pr-1 sm:[mask-image:none]"
          role="group"
          aria-label="Filtrar por materia"
        >
          <button
            type="button"
            aria-pressed={selectedSubjectFilter === 'all'}
            onClick={() => setSelectedSubjectFilter('all')}
            className={filterChipClass(selectedSubjectFilter === 'all')}
          >
            Todas ({documents.length})
          </button>

          {subjects.map((subj) => {
            const count = subjectDocCounts.get(subj.id) || 0;
            const isSelected = selectedSubjectFilter === subj.id;

            return (
              <button
                key={subj.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedSubjectFilter(subj.id)}
                className={`${filterChipClass(isSelected)} pl-2`}
              >
                <SubjectBadge icon={subj.icon} color={subj.color} size="sm" className="h-5 w-5 shrink-0 rounded-md ring-1 ring-white/20" />
                <span className="max-w-[140px] truncate sm:max-w-none">{subj.name}</span>
                {count > 0 && (
                  <span className="rounded-full bg-[var(--color-md-surface-container-high)] px-1.5 text-11px">{count}</span>
                )}
              </button>
            );
          })}
        </div>

        {formatOptions.length > 2 && (
          <div
            className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none] select-none sm:flex-wrap sm:overflow-visible sm:pr-1 sm:[mask-image:none]"
            role="group"
            aria-label="Filtrar por tipo"
          >
            {formatOptions.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFormatFilter(f.id)}
                aria-pressed={selectedFormatFilter === f.id}
                className={filterChipClass(selectedFormatFilter === f.id)}
              >
                {f.icon}
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>
      </>
      )}

      {/* 3. Listado de Archivos en Rejilla M3 */}
      {filteredAndSortedDocs.length === 0 ? (
        <EmptyState
          className="mb-28"
          // Sin archivos: los formatos que admite, como fichas de colores (dicen qué se puede guardar)
          icon={<FolderOpen />}
          art={
            documents.length === 0 ? (
              <div className="mx-auto flex w-fit items-end justify-center gap-1.5" aria-hidden="true">
                {(
                  [
                    ['pdf', false, '-rotate-6'],
                    ['docx', false, '-translate-y-1'],
                    ['pptx', false, '-translate-y-1'],
                    ['', true, 'rotate-6'],
                  ] as const
                ).map(([ext, isLink, tilt]) => {
                  const v = getFormatVisuals(ext, isLink);
                  return (
                    <span
                      key={v.label}
                      className={`flex h-10 w-10 items-center justify-center rounded-2xl shadow-2xs ${tilt}`}
                      style={{ backgroundColor: v.bg }}
                    >
                      {v.icon}
                    </span>
                  );
                })}
              </div>
            ) : undefined
          }
          title={documents.length === 0 ? 'Aún no has vinculado ningún archivo' : 'No se encontraron archivos con los filtros actuales'}
          description={
            documents.length === 0
              ? 'Vincula diapositivas, archivos Word, guías PDF o enlaces web para organizarlos por materia.'
              : 'Prueba cambiando la materia seleccionada o borrando la búsqueda.'
          }
          action={
            documents.length === 0 && (
              <button
                type="button"
                onClick={handleOpenAdd}
                style={{ backgroundColor: AREA_COLOR.documents }}
                className="hit-44 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold text-white shadow-2xs transition-[filter,transform] duration-150 hover:brightness-110 active:scale-95"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                <span>Vincular mi primer archivo</span>
              </button>
            )
          }
        />
      ) : (
        // pb-28 en el teléfono: la última tarjeta queda libre de los botones flotantes
        <div className={`${CARD_GRID_CLASS} pb-28`}>
          {filteredAndSortedDocs.map((doc) => {
            const visuals = getFormatVisuals(doc.fileExtension, doc.isExternalLink);
            const subj = subjectsMap.get(doc.subjectId);
            const isOpening = isOpeningId === doc.id;

            return (
              <div
                key={doc.id}
                onClick={() => !isOpening && handleOpenDoc(doc)}
                className={`${CARD_SURFACE_CLASS} ${CARD_INTERACTIVE_CLASS} content-auto p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer group select-none ${
                  isOpening ? 'opacity-70 ring-2 ring-[var(--color-md-primary)]/40' : ''
                }`}
              >
                {/* Parte Superior: Ícono, Título y Ficha Técnica */}
                <div className="flex items-start gap-2.5">
                  <div
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ring-1 ring-white/20 select-none"
                    style={{ backgroundColor: visuals.bg }}
                  >
                    {visuals.icon}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs sm:text-sm font-bold text-[var(--color-md-on-surface)] truncate group-hover:text-[var(--color-md-primary)] transition-colors leading-snug">
                      <span className="sr-only">{visuals.label}: </span>
                      {doc.name}
                    </h4>
                    {/* Ficha técnica: el formato como chip con punto (ADR 021) y, al lado, tamaño y fecha */}
                    <p className="mt-1 flex min-w-0 items-center gap-1.5 text-11px text-[var(--color-md-on-surface-variant)]">
                      <span
                        aria-hidden="true"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-md-on-surface)]/[0.07] py-0.5 pl-1.5 pr-2 text-10px font-bold tracking-wide"
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: visuals.bg }} />
                        {doc.isExternalLink ? 'ENLACE' : visuals.label}
                      </span>
                      <span className="min-w-0 truncate">
                        {[
                          !doc.isExternalLink && doc.sizeBytes ? formatFileSize(doc.sizeBytes) : null,
                          new Date(doc.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </p>
                  </div>

                  {/* Menú Contextual M3 (Kebab ⋮) para Descongestionar Tarjetas */}
                  <M3KebabMenu
                    title={doc.name}
                    subtitle={subj?.name ?? 'Archivo'}
                    accent={subj?.color}
                    size="md"
                    items={[
                      {
                        id: 'open',
                        label: isOpening ? 'Abriendo...' : 'Abrir archivo / enlace',
                        icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                        variant: 'primary',
                        disabled: isOpening,
                        onClick: () => handleOpenDoc(doc),
                      },
                      {
                        id: 'share',
                        label: 'Compartir archivo',
                        icon: <Share2 className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                        onClick: () => void handleShareDoc(doc),
                      },
                      {
                        id: 'details',
                        label: 'Ver ficha',
                        icon: <Info className="w-3.5 h-3.5 text-[#00639B] dark:text-[#92CCFF]" />,
                        onClick: () => {
                          setSelectedDoc(doc);
                          setViewMode('details');
                        },
                      },
                      {
                        id: 'reassign',
                        label: 'Cambiar de materia',
                        icon: <RefreshCw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />,
                        onClick: () => {
                          setSelectedDoc(doc);
                          setReassignReturn('list');
                          setViewMode('reassign');
                        },
                      },
                      {
                        id: 'delete',
                        label: 'Quitar acceso directo',
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        variant: 'destructive',
                        onClick: () => {
                          deleteDocument(doc.id);
                          showDocToast('Archivo eliminado');
                        },
                      },
                    ]}
                  />
                </div>

                {/* Parte Inferior: Materia asignada y Acción Primaria Descongestionada */}
                {/* Sin línea divisoria (ADR 021): la materia va en píldora con su punto de color */}
                <div className="flex items-center justify-between gap-1.5 pt-1 text-11px">
                  <div className="flex min-w-0 flex-1 items-center">
                    {subj ? (
                      <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-[var(--color-md-on-surface)]/[0.07] py-1 pl-2 pr-2.5 font-bold text-[var(--color-md-on-surface-variant)]">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: subj.color }} aria-hidden="true" />
                        <span className="truncate" title={subj.name}>
                          {subj.name}
                        </span>
                      </span>
                    ) : (
                      <span className="italic text-[var(--color-md-outline)]">Sin materia</span>
                    )}
                  </div>

                  {/* Acción Primaria Canónica en Thumb Zone */}
                  <button
                    type="button"
                    disabled={isOpening}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenDoc(doc);
                    }}
                    className="hit-44 inline-flex h-9 items-center gap-1.5 px-3.5 rounded-full text-xs font-bold bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)] hover:brightness-[0.97] hover:shadow-xs active:scale-95 transition-[filter,transform,box-shadow] duration-150 shadow-2xs cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <ArrowUpRight className={`h-4 w-4 ${isOpening ? 'animate-spin' : ''}`} />
                    <span>{isOpening ? 'Abriendo...' : 'Abrir'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Notificación Contextual */}
      {docToastElement}

      {/* Botón Flotante Compacto (visible solo en modo lista) */}
      <WhenTabVisible tab="documents" when={viewMode === 'list'}>
      <DraggableFAB
        colorScheme="documents"
        onClick={handleOpenAdd}
        label="Agregar archivo"
        icon={<FolderPlus className="w-6 h-6 stroke-[2.2]" />}
      />
      </WhenTabVisible>
    </div>
  );
};
