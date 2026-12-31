import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { nextClassLabel } from '../utils/nextClassLabel';
import { WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import type { NotesIntent } from '../../notes/types/notesRequest';
import {
  Edit2,
  Trash2,
  BookOpen,
  BookPlus,
  FilePlus2,
  Laptop,
  MapPin,
  FolderOpen,
  Import,
  Share2,
  Archive,
  ArchiveRestore,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  SearchX,
  Timer,
} from 'lucide-react';
import { SegmentedControl } from '../../../shared/components/form';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { useSharedFilePicker } from '../../../shared/hooks/useSharedFilePicker';
import { subjectImportedMessage } from '../../schedule/utils/importMessages';
import { shareHub } from '../../share/state/shareHubStore';
import {
  AGCLASS_EXTENSION,
  AGCLASS_MIME_TYPE,
  parseAgclassContent,
  type SubjectSharePackage,
} from '../services/subjectShareService';
import { ImportSubjectModal } from './ImportSubjectModal';
import { useSubjects } from '../hooks/useSubjects';
import { pendingOfSubject } from '../utils/subjectPending';
import { sortActiveSubjects, sortArchivedSubjects } from '../utils/subjectOrder';
import { SUBJECT_PRESET_COLORS } from './subjectIcons';
import { freeColor } from '../../../shared/utils/freeColor';
import { useMinuteNow } from '../../../shared/hooks/useMinuteNow';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { studyTimer } from '../../study/state/studyTimerStore';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useNotes } from '../../notes/hooks/useNotes';
import { SubjectForm } from './SubjectForm';
import { SubjectBadge } from './SubjectIcon';
import { ErrorBoundary } from '../../../shared/components/ErrorBoundary';
import { SubjectDocumentsModal } from './SubjectDocumentsModal';
import { useSubjectDocuments } from '../hooks/useSubjectDocuments';
import { ProfessorAvatar } from '../../professors/components/ProfessorAvatar';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { SectionHeader, SECTION_SECONDARY_BUTTON } from '../../../shared/components/SectionHeader';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { Button, Card } from '../../../shared/components/atoms';
import { EmptyState } from '../../../shared/components/EmptyState';
import type { Subject, CreateSubjectDTO } from '../types';
import { ABOVE_STRETCHED_CLASS, CARD_GRID_CLASS, CHIP_ROW_CLASS, CHIP_TEXT_BUTTON_CLASS, STRETCHED_CARD_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { ListToolbar } from '../../../shared/components/ListToolbar';
import { SearchField } from '../../../shared/components/SearchField';
import { useWideHeader } from '../../../shared/components/headerTools';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { subjectMatches } from '../utils/subjectSearch';
import { useDetailSelection, type DetailRequest, type DetailReturn } from '../../../shared/navigation/detailNavigation';
import { SubjectDetailView } from './SubjectDetailView';
import { ScheduleSlotForm } from '../../schedule/components/ScheduleSlotForm';
import { DeleteSlotDialog } from '../../schedule/components/DeleteSlotDialog';
import { DAY_NAMES, type ScheduleSlot } from '../../schedule/types';
import { SubjectWeekStrip } from './SubjectWeekStrip';
import { isSlotVirtual } from '../../schedule/utils/slotModality';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { holidayOn, scheduleWeekday } from '../../agenda/utils/agendaDates';

type CatalogTab = 'active' | 'archived';
/** Filtros rápidos de la cabecera de PC. */
type QuickFilter = 'today' | 'pending';

const QUICK_FILTERS: readonly { id: QuickFilter; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Con clase hoy', icon: CalendarDays },
  { id: 'pending', label: 'Con pendientes', icon: ClipboardList },
];

const MENU_ICON = 'w-3.5 h-3.5 text-[var(--color-md-primary)]';

/** «1 apunte», «3 apuntes»; con cero, nada (sin «0 archivos»). */
const quantity = (count: number, one: string, many: string) => (count > 0 ? `${count} ${count === 1 ? one : many}` : '');

/** «2 clases, 1 apunte y 3 archivos». */
const joinList = (parts: string[]) => {
  const items = parts.filter(Boolean);
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
};

interface SubjectsViewProps {
  onNavigateToNotes?: (subjectId?: string, intent?: NotesIntent) => void;
  onEditorActiveChange?: (isActive: boolean) => void;
  /** Petición de App para abrir la ficha de una materia (desde el Horario o una ficha docente). */
  detailRequest?: DetailRequest | null;
  /** Abrir la ficha de un catedrático (pestaña Profesores) recordando cómo volver. */
  onOpenProfessorDetail?: (professorId: string, from?: DetailReturn) => void;
  /** Al cerrar una ficha a la que se llegó desde otra pestaña: volver ahí. */
  onReturnFromDetail?: (to: DetailReturn) => void;
  /** Abrir un pendiente en la Agenda; al cerrar su ficha se vuelve a la de la materia. */
  onOpenAgendaEvent?: (eventId: string, from?: DetailReturn) => void;
}

export const SubjectsView: React.FC<SubjectsViewProps> = ({
  onNavigateToNotes,
  onEditorActiveChange,
  detailRequest,
  onOpenProfessorDetail,
  onReturnFromDetail,
  onOpenAgendaEvent,
}) => {
  const { subjects, isLoading, addSubject, updateSubject, removeSubject } = useSubjects();
  const { professors } = useProfessors();
  const { slots, addSlots, updateSlot, removeSlot, restoreSlot } = useSchedule();
  const [slotToDelete, setSlotToDelete] = useState<ScheduleSlot | null>(null);
  // Formulario de clase abierto desde la ficha: editar una clase o agregar clases a la materia
  const [slotEditor, setSlotEditor] = useState<{ subject: Subject; slot?: ScheduleSlot } | null>(null);
  const { notes } = useNotes();
  const { settings } = useAppSettings();
  // Día de hoy para la semana de cada tarjeta (se actualiza a medianoche)
  const todayKey = useTodayKey();
  const todayWeekday = scheduleWeekday(todayKey);
  // La hora, para que «Próxima clase» esté al día aunque la pantalla lleve rato abierta
  const now = useMinuteNow();
  const formatter = useTimeFormatter();
  const { events } = useAgenda();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | undefined>(undefined);
  const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null);
  const [selectedSubjectForDocs, setSelectedSubjectForDocs] = useState<Subject | null>(null);
  const { getDocumentCountForSubject } = useSubjectDocuments();

  // Ficha de detalle abierta (por id: así refleja al momento lo que se edite)
  const detail = useDetailSelection('subject', detailRequest, onReturnFromDetail);
  const selectedSubject = detail.selectedId ? subjects.find((s) => s.id === detail.selectedId) : undefined;
  const professorOf = (subject: Subject) =>
    professors.find((p) => p.id === subject.professorId || (p.subjectIds || []).includes(subject.id));

  // Formulario o ficha a pantalla completa: App oculta el Navbar y la barra inferior
  const isFullScreen = isModalOpen || slotEditor !== null || selectedSubject !== undefined;
  useEffect(() => {
    onEditorActiveChange?.(isFullScreen);
    return () => {
      onEditorActiveChange?.(false);
    };
  }, [isFullScreen, onEditorActiveChange]);

  // Materias en curso y las de semestres anteriores (archivadas desde Ajustes → Finalizar semestre)
  const activeSubjects = useMemo(() => sortActiveSubjects(subjects), [subjects]);
  const archivedSubjects = useMemo(() => sortArchivedSubjects(subjects), [subjects]);
  const [catalogTab, setCatalogTab] = useState<CatalogTab>('active');
  // Buscar y los filtros rápidos: solo en la cabecera de PC (ADR 066)
  const wideHeader = useWideHeader();
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter | null>(null);
  const query = wideHeader ? search.trim() : '';
  const todaySubjects = useMemo(() => {
    const ids = new Set(slots.filter((slot) => slot.dayOfWeek === todayWeekday).map((slot) => slot.subjectId));
    return holidayOn(events, todayKey) ? [] : activeSubjects.filter((s) => ids.has(s.id));
  }, [slots, todayWeekday, events, todayKey, activeSubjects]);
  const pendingSubjects = useMemo(() => activeSubjects.filter((s) => pendingOfSubject(events, s.id, todayKey).length > 0), [activeSubjects, events, todayKey]);
  const quickLists: Record<QuickFilter, Subject[]> = { today: todaySubjects, pending: pendingSubjects };
  const activeQuick = wideHeader && catalogTab === 'active' ? quickFilter : null;
  const catalog = catalogTab === 'archived' ? archivedSubjects : activeQuick ? quickLists[activeQuick] : activeSubjects;
  const visibleSubjects = query ? catalog.filter((s) => subjectMatches(s, query, professorOf(s)?.name)) : catalog;
  const isFiltered = query !== '' || activeQuick !== null;
  const clearFilters = () => {
    setSearch('');
    setQuickFilter(null);
  };

  // Estadísticas del semestre en curso memoizadas para rendimiento
  const totalCredits = useMemo(
    () => activeSubjects.reduce((sum, s) => sum + (s.credits || 0), 0),
    [activeSubjects]
  );
  const totalSlotsCount = useMemo(() => {
    const ids = new Set(activeSubjects.map((s) => s.id));
    return slots.filter((slot) => ids.has(slot.subjectId)).length;
  }, [activeSubjects, slots]);
  // Resumen de la cabecera: «5 en curso · 16 créditos · 8 clases por semana». En un teléfono angosto no caben
  // los tres: el número de clases ya lo dice el Horario
  const roomForSlots = useMediaQuery('(min-width: 640px)');
  const subjectsSummary =
    activeSubjects.length === 0
      ? 'Inscribe las materias de este semestre: ordenan tu horario, tus apuntes y tus docentes.'
      : [
          `${activeSubjects.length} en curso`,
          totalCredits > 0 ? `${totalCredits} ${totalCredits === 1 ? 'crédito' : 'créditos'}` : '',
          roomForSlots && totalSlotsCount > 0 ? `${totalSlotsCount} ${totalSlotsCount === 1 ? 'clase' : 'clases'} por semana` : '',
        ]
          .filter(Boolean)
          // En el teléfono parte entre datos, nunca «15 / créditos»
          .map((part) => part.replaceAll(' ', '\u00a0'))
          .join(' · ');

  const handleOpenCreate = useCallback(() => {
    setEditingSubject(undefined);
    setIsModalOpen(true);
  }, []);

  const handleOpenEdit = useCallback((subject: Subject) => {
    setEditingSubject(subject);
    setIsModalOpen(true);
  }, []);

  const handleSubmit = async (dto: CreateSubjectDTO) => {
    if (editingSubject) {
      await updateSubject(editingSubject.id, dto);
      showToast('Materia actualizada.');
    } else {
      const created = await addSubject(dto);
      setCatalogTab('active');
      // El paso que suele seguir, a un toque (ley del gradiente de objetivo)
      showToast('Materia agregada.', { label: 'Programar clases', onClick: () => setSlotEditor({ subject: created }) });
    }
    setIsModalOpen(false);
  };

  const confirmDelete = async () => {
    if (subjectToDelete) {
      const undo = await removeSubject(subjectToDelete.id);
      // Si se eliminó desde su ficha, la ficha ya no tiene qué mostrar: se vuelve al catálogo
      if (subjectToDelete.id === detail.selectedId) detail.dismiss();
      setSubjectToDelete(null);
      showToast(`${subjectToDelete.name} se eliminó.`, undo && { label: 'Deshacer', onClick: () => void undo() });
    }
  };

  // Deshacer un archivado: la materia vuelve a "en curso" (conserva el semestre en que se cursó)
  const handleUnarchive = async (subject: Subject) => {
    await updateSubject(subject.id, { isArchived: false });
    showToast(`${subject.name} volvió a tus materias en curso.`, {
      label: 'Deshacer',
      onClick: () => void updateSubject(subject.id, { isArchived: true }),
    });
  };

  // Avisos breves (descarga del .agclass, errores, importación terminada)
  // El propio aviso se oculta solo; con acción dura más, para que dé tiempo a tocarla
  const [toast, setToast] = useState<{ text: string; action?: ToastAction } | null>(null);
  const showToast = (text: string, action?: ToastAction) => setToast({ text, action });

  // Compartir la materia: abre la hoja inferior unificada (QR, Sala Local, archivo .agclass)
  const handleShareAgclass = (subject: Subject) => {
    shareHub.openSubject(subject);
  };

  // Compartir el plan completo (materias, clases y docentes) como .agschedule, igual que el Horario
  const handleSharePlan = async () => {
    if (subjects.length === 0) {
      showToast('Aún no tienes materias para compartir.');
      return;
    }
    try {
      const { exportScheduleToAgschedule } = await import('../../schedule/services/scheduleShareService');
      const result = await exportScheduleToAgschedule(settings.semesterName, subjects, slots, professors);
      if (result.method === 'download') showToast(`Se descargó ${result.fileName}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo compartir el plan.');
    }
  };

  // Importar un .agclass elegido desde el almacenamiento del dispositivo
  const [importPackage, setImportPackage] = useState<SubjectSharePackage | null>(null);
  const agclassPicker = useSharedFilePicker({
    extension: AGCLASS_EXTENSION,
    mimeType: AGCLASS_MIME_TYPE,
    onContent: (content) => setImportPackage(parseAgclassContent(content)),
    onError: (message) => showToast(message),
  });
  const openImport = () => shareHub.openImport({ title: 'Importar una materia', onPickFile: agclassPicker.open });

  // Quitar una clase del horario desde la ficha (menú ⋮ de la clase o «Editar clase»)
  const deleteSlotDialog = (
    <DeleteSlotDialog
      slot={slotToDelete}
      subjectName={slotToDelete ? subjects.find((s) => s.id === slotToDelete.subjectId)?.name : undefined}
      onCancel={() => setSlotToDelete(null)}
      onConfirm={async (slot) => {
        await removeSlot(slot.id);
        setSlotToDelete(null);
        if (slotEditor?.slot?.id === slot.id) setSlotEditor(null);
        showToast(`Clase del ${DAY_NAMES[slot.dayOfWeek].toLowerCase()} eliminada del horario.`, {
          label: 'Deshacer',
          onClick: () => void restoreSlot(slot),
        });
      }}
    />
  );

  // Qué se va y qué se queda al eliminar, con cantidades: así se decide sabiendo (heurística de Nielsen)
  const deletedParts = subjectToDelete
    ? joinList([
        quantity(slots.filter((s) => s.subjectId === subjectToDelete.id).length, 'clase del horario', 'clases del horario'),
        quantity(notes.filter((n) => n.subjectId === subjectToDelete.id).length, 'apunte', 'apuntes'),
      ])
    : '';
  const keptParts = subjectToDelete
    ? joinList([
        quantity(events.filter((e) => e.subjectId === subjectToDelete.id).length, 'actividad de la agenda', 'actividades de la agenda'),
        quantity(getDocumentCountForSubject(subjectToDelete.id), 'archivo', 'archivos'),
      ])
    : '';

  // Diálogos y avisos que se usan tanto en el catálogo como en la ficha
  const sharedOverlays = (
    <>
      {deleteSlotDialog}
      {/* Modal Confirmar Eliminación */}
      <ConfirmDialog
        isOpen={subjectToDelete !== null}
        title="¿Eliminar materia?"
        confirmLabel="Eliminar"
        onConfirm={confirmDelete}
        onCancel={() => setSubjectToDelete(null)}
      >
        Se eliminará <strong>{subjectToDelete?.name}</strong>
        {deletedParts && ` con ${deletedParts}`}.{keptParts && ` Se conservan, sin materia: ${keptParts}.`}
      </ConfirmDialog>

      {/* Modal Documentos y Recursos de la Asignatura */}
      <SubjectDocumentsModal
        subject={selectedSubjectForDocs}
        isOpen={selectedSubjectForDocs !== null}
        onClose={() => setSelectedSubjectForDocs(null)}
      />

      <ContextualToast
        message={toast?.text ?? null}
        action={toast?.action}
        bottomOffset={selectedSubject ? 'compact' : 'nav'}
        onClose={() => setToast(null)}
      />
    </>
  );

  // Vista de Edición / Creación Dedicada a Pantalla Completa
  if (isModalOpen) {
    return (
      <div className="w-full pb-8">
        <ErrorBoundary
          fallbackTitle="Error al abrir el formulario de la materia"
          onReset={() => setIsModalOpen(false)}
        >
          <SubjectForm
            key={editingSubject?.id || 'new-subject'}
            initialData={editingSubject}
            initialProfessorId={editingSubject && professorOf(editingSubject)?.id}
            defaultColor={freeColor(SUBJECT_PRESET_COLORS, activeSubjects)}
            onSubmit={handleSubmit}
            onCancel={() => setIsModalOpen(false)}
          />
        </ErrorBoundary>
      </div>
    );
  }

  // Clase de la materia (desde la ficha): al guardar o volver, se regresa a la ficha
  if (slotEditor) {
    const { subject, slot } = slotEditor;
    return (
      <div className="w-full pb-8">
        <ErrorBoundary fallbackTitle="Error al abrir el formulario de la clase" onReset={() => setSlotEditor(null)}>
          <ScheduleSlotForm
            key={slot?.id || `new-slot-${subject.id}`}
            initialData={slot}
            preset={{
              subjectId: subject.id,
              professorId: professorOf(subject)?.id,
              classroomDefault: subject.classroomDefault,
            }}
            onSubmit={async (dtos) => {
              if (slot) {
                await updateSlot(slot.id, dtos[0]);
                showToast('Clase actualizada.');
              } else {
                await addSlots(dtos);
                showToast(dtos.length === 1 ? 'Clase agregada al horario.' : `Se agregaron ${dtos.length} clases al horario.`);
              }
              setSlotEditor(null);
            }}
            onCancel={() => setSlotEditor(null)}
            backLabel={selectedSubject ? 'Volver a la ficha de la materia' : 'Volver a materias'}
            onDelete={slot ? () => setSlotToDelete(slot) : undefined}
          />
        </ErrorBoundary>
        {deleteSlotDialog}
      </div>
    );
  }

  // Ficha técnica de la asignatura a pantalla completa
  if (selectedSubject) {
    const professor = professorOf(selectedSubject);
    return (
      <>
        <SubjectDetailView
          subject={selectedSubject}
          professor={professor}
          slots={slots.filter((s) => s.subjectId === selectedSubject.id)}
          noteCount={notes.filter((n) => n.subjectId === selectedSubject.id).length}
          docCount={getDocumentCountForSubject(selectedSubject.id)}
          onBack={detail.close}
          onEdit={() => handleOpenEdit(selectedSubject)}
          onDelete={() => setSubjectToDelete(selectedSubject)}
          onShareAgclass={() => void handleShareAgclass(selectedSubject)}
          onNavigateToNotes={(subjectId, intent) => {
            // Se sale de la ficha: en Apuntes vuelve a verse el Navbar
            detail.dismiss();
            onNavigateToNotes?.(subjectId, intent);
          }}
          onUnarchive={() => void handleUnarchive(selectedSubject)}
          onNotify={showToast}
          onOpenEvent={
            onOpenAgendaEvent
              ? (event) => {
                  const from = detail.returnPoint('subjects');
                  detail.dismiss();
                  onOpenAgendaEvent(event.id, from);
                }
              : undefined
          }
          onNavigateToDocs={(subject) => setSelectedSubjectForDocs(subject)}
          onEditSlot={(slot) => setSlotEditor({ subject: selectedSubject, slot })}
          onAddSlot={() => setSlotEditor({ subject: selectedSubject })}
          onDeleteSlot={(slot) => setSlotToDelete(slot)}
          onSelectProfessor={
            onOpenProfessorDetail
              ? (prof) => {
                  const from = detail.returnPoint('subjects');
                  detail.dismiss();
                  onOpenProfessorDetail(prof.id, from);
                }
              : undefined
          }
        />
        {sharedOverlays}
      </>
    );
  }

  return (
    <div className="glass-legible space-y-3 sm:space-y-3.5">
      {/* 1. CABECERA COMÚN (ADR 020). Las cifras van en la línea de ayuda: antes ocupaban una fila de
          tres tarjetas y el número de materias se repetía cuatro veces (carga cognitiva) */}
      <input {...agclassPicker.inputProps} />
      <SectionHeader
        areaColor={AREA_COLOR.subjects}
        title="Materias"
        subtitle={subjectsSummary}
        secondaryOnPhone
        secondary={
          // Compartir el plan e importar una materia, en un solo menú como «Compartir» de Horario
          <M3KebabMenu
            ariaLabel="Compartir o importar materias"
            label="Compartir"
            icon={<Share2 />}
            triggerClassName={SECTION_SECONDARY_BUTTON}
            items={[
              { id: 'share-plan', label: 'Compartir mi plan', icon: <Share2 className="h-4 w-4" />, onClick: () => void handleSharePlan() },
              { id: 'import-subject', label: 'Importar una materia', icon: <Import className="h-4 w-4" />, onClick: openImport },
            ]}
          />
        }
        primary={{ label: 'Nueva materia', icon: <BookPlus aria-hidden="true" />, onClick: handleOpenCreate, color: AREA_COLOR.subjects }}
        pinTools
        tools={
          wideHeader && subjects.length > 0 ? (
            <ListToolbar
              search={
                <SearchField
                  value={search}
                  onChange={setSearch}
                  results={visibleSubjects.length}
                  placeholder="Buscar materia, código o docente"
                  ariaLabel="Buscar materias por nombre, código, aula o docente"
                />
              }
              filters={
                // Solo lo que separa algo: un filtro vacío o con todas no ayuda a elegir
                <ScrollRow className={CHIP_ROW_CLASS} role="group" aria-label="Mostrar materias">
                  <ChoiceChip
                    selected={catalogTab === 'active' && !activeQuick}
                    onClick={() => {
                      setCatalogTab('active');
                      setQuickFilter(null);
                    }}
                    icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
                    count={activeSubjects.length}
                  >
                    En curso
                  </ChoiceChip>
                  {QUICK_FILTERS.filter(({ id }) => activeQuick === id || quickLists[id].length > 0).map(({ id, label, icon: Icon }) => (
                    <ChoiceChip
                      key={id}
                      selected={activeQuick === id}
                      onClick={() => {
                        setCatalogTab('active');
                        setQuickFilter(id);
                      }}
                      icon={<Icon className="h-4 w-4" aria-hidden="true" />}
                      count={quickLists[id].length}
                    >
                      {label}
                    </ChoiceChip>
                  ))}
                  {(archivedSubjects.length > 0 || catalogTab === 'archived') && (
                    <ChoiceChip
                      selected={catalogTab === 'archived'}
                      onClick={() => setCatalogTab('archived')}
                      icon={<Archive className="h-4 w-4" aria-hidden="true" />}
                      count={archivedSubjects.length}
                    >
                      Historial
                    </ChoiceChip>
                  )}
                </ScrollRow>
              }
            />
          ) : undefined
        }
      />

      {/* 2. En curso | Historial, pegado al catálogo que filtra. Solo cuando hay historial
          (divulgación progresiva): con «Historial (0)» era un control que no hacía nada */}
      {!wideHeader && (archivedSubjects.length > 0 || catalogTab === 'archived') && (
        <SegmentedControl
          value={catalogTab}
          onChange={setCatalogTab}
          ariaLabel="Mostrar materias"
          className="md:max-w-md"
          tone="tonal"
          options={[
            {
              value: 'active',
              label: `Materias en curso (${activeSubjects.length})`,
              shortLabel: `En curso (${activeSubjects.length})`,
              icon: <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />,
            },
            {
              value: 'archived',
              label: `Historial archivado (${archivedSubjects.length})`,
              shortLabel: `Historial (${archivedSubjects.length})`,
              icon: <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />,
            },
          ]}
        />
      )}

      {/* 3. CATÁLOGO DE ASIGNATURAS */}
      {isLoading ? null : visibleSubjects.length === 0 && isFiltered && catalog.length + activeSubjects.length > 0 ? (
        <EmptyState
          icon={<SearchX />}
          title="Ninguna materia coincide"
          description={query ? `Nada con «${query}». Prueba con el nombre, el código, el aula o el docente.` : 'Ya no queda ninguna con este filtro.'}
          action={
            <Button variant="secondary" size="sm" icon={<BookOpen className="h-4 w-4" />} onClick={clearFilters} className="min-h-10">
              Ver todas
            </Button>
          }
        />
      ) : visibleSubjects.length === 0 ? (
        <EmptyState
          icon={catalogTab === 'archived' ? <Archive /> : <BookOpen />}
          title={
            catalogTab === 'archived' ? 'Aún no hay materias archivadas' : subjects.length === 0 ? 'Agrega tus materias' : 'No tienes materias en curso'
          }
          description={
            catalogTab === 'archived'
              ? 'Cuando finalices un semestre desde Ajustes, sus materias aparecerán aquí con todos sus apuntes y archivos.'
              : subjects.length === 0
                ? 'Con el nombre basta para empezar: cada una reúne sus clases, sus apuntes, sus archivos y su docente.'
                : 'Agrega las de este semestre. Las anteriores siguen en el historial con sus apuntes.'
          }
          action={
            catalogTab === 'active' && (
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" size="sm" icon={<BookPlus className="h-4 w-4" />} onClick={handleOpenCreate} className="min-h-10">
                  {subjects.length === 0 ? 'Agregar mi primera materia' : 'Nueva materia'}
                </Button>
                <Button variant="outline" size="sm" icon={<Import className="h-4 w-4" />} onClick={openImport} className="min-h-10">
                  Importar una materia
                </Button>
              </div>
            )
          }
        />
      ) : (
        // pb-28 en el teléfono: el último «Tomar apunte» queda libre de los botones flotantes
        <div className={`${CARD_GRID_CLASS} pb-28`}>
          {visibleSubjects.map((subject) => {
            const subjectSlots = slots.filter((s) => s.subjectId === subject.id);
            const noteCount = notes.filter((n) => n.subjectId === subject.id).length;
            const docCount = getDocumentCountForSubject(subject.id);
            const prof = professorOf(subject);
            const pendingCount = subject.isArchived ? 0 : pendingOfSubject(events, subject.id, todayKey).length;
            const nextClass = subject.isArchived ? null : nextClassLabel(subjectSlots, now, formatter.time, events);

            return (
              <Card
                key={subject.id}
                padding="none"
                interactive
                // Como SubjectCard de la versión nativa: sin lomo de color, el ícono en un cuadrado grande
                className="flex flex-col gap-[9px] rounded-[24px]! p-4 group"
              >
                {/* Nivel 1 · Identidad: ícono, nombre (protagonista) y código como dato secundario */}
                {/* Con un nombre largo, el ícono y el ⋮ se quedan arriba, a la altura de los de las tarjetas vecinas */}
                <div className="flex items-start gap-3">
                  <SubjectBadge icon={subject.icon} color={subject.color} size={44} />

                  <div className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
                    <h3 className="text-[17px] font-semibold text-[var(--color-md-on-surface)] group-hover:text-[var(--color-md-primary)] transition-colors duration-150 leading-snug">
                      {/* Toda la tarjeta abre la ficha técnica */}
                      <button type="button" onClick={() => detail.open(subject.id)} className={`${STRETCHED_CARD_BUTTON_CLASS} line-clamp-2 [overflow-wrap:anywhere]`}>
                        {subject.name}
                        <span className="sr-only"> · ver ficha</span>
                      </button>
                    </h3>
                    {(subject.code || subject.isArchived || (subject.credits ?? 0) > 0) && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        {/* Código como texto (no parece botón) */}
                        {(subject.code || (subject.credits ?? 0) > 0) && (
                          <span className="text-13px text-[var(--color-md-on-surface-variant)]">
                            {subject.code && <span className="sr-only">Código: </span>}
                            {[subject.code, (subject.credits ?? 0) > 0 ? `${subject.credits} ${subject.credits === 1 ? 'crédito' : 'créditos'}` : '']
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}
                        {subject.isArchived && (
                          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-11px font-semibold bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]">
                            <Archive className="h-3 w-3 shrink-0" aria-hidden="true" />
                            Archivada{subject.semester ? ` · ${subject.semester}` : ''}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Acciones de gestión agrupadas en el menú ⋮ para dejar una sola acción visible */}
                  <M3KebabMenu
                    title={subject.name}
                    subtitle={prof?.name ?? 'Materia'}
                    accent={subject.color}
                    size="md"
                    className={`mt-1 ${ABOVE_STRETCHED_CLASS}`}
                    items={[
                      ...(onNavigateToNotes
                        ? [
                            {
                              id: 'notes',
                              label: noteCount > 0 ? `Ver apuntes (${noteCount})` : 'Ver apuntes',
                              icon: <BookOpen className={MENU_ICON} />,
                              onClick: () => onNavigateToNotes(subject.id, 'browse'),
                            },
                          ]
                        : []),
                      {
                        id: 'docs',
                        label: docCount > 0 ? `Ver archivos (${docCount})` : 'Ver archivos',
                        icon: <FolderOpen className={MENU_ICON} />,
                        onClick: () => setSelectedSubjectForDocs(subject),
                      },
                      {
                        id: 'study',
                        label: 'Estudiar',
                        icon: <Timer className={MENU_ICON} />,
                        onClick: () => studyTimer.open(subject.id),
                      },
                      ...(subject.isArchived
                        ? [
                            {
                              id: 'unarchive',
                              label: 'Mover a en curso',
                              icon: <ArchiveRestore className={MENU_ICON} />,
                              onClick: () => void handleUnarchive(subject),
                            },
                          ]
                        : []),
                      {
                        id: 'edit',
                        label: 'Editar materia',
                        icon: <Edit2 className={MENU_ICON} />,
                        onClick: () => handleOpenEdit(subject),
                      },
                      {
                        id: 'share-agclass',
                        label: 'Compartir materia',
                        icon: <Share2 className={MENU_ICON} />,
                        onClick: () => void handleShareAgclass(subject),
                      },
                      {
                        id: 'delete',
                        label: 'Eliminar materia',
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        variant: 'destructive',
                        onClick: () => setSubjectToDelete(subject),
                      },
                    ]}
                  />
                </div>

                {/* Nivel 2 · Docente titular: entidad clara, sin caja que la encierre */}
                {prof && (
                  <div className="flex items-center gap-2 text-13px text-[var(--color-md-on-surface)]">
                    <ProfessorAvatar
                      name={prof.name}
                      icon={prof.icon}
                      color={prof.color}
                      size="select"
                      className="shrink-0"
                    />
                    <span className="font-semibold truncate">
                      <span className="sr-only">Docente: </span>
                      {prof.name}
                    </span>
                  </div>
                )}

                {/* Nivel 3 · Aula: su ícono, en la misma columna que la foto del docente. Los créditos van con el código */}
                {subject.classroomDefault && (
                  <div className="flex min-w-0 items-center gap-2 text-13px text-[var(--color-md-on-surface)]">
                    <span className="flex w-6 shrink-0 justify-center text-[var(--color-md-on-surface-variant)]" aria-hidden="true">
                      {isSlotVirtual({ classroom: subject.classroomDefault }) ? <Laptop className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                    </span>
                    <span className="truncate">
                      <span className="sr-only">Aula: </span>
                      {subject.classroomDefault}
                    </span>
                  </div>
                )}

                {/* Nivel 4 · La semana de la materia en píldoras, como la tira del Horario (ADR 021) */}
                {/* Sin clases, siete píldoras vacías no decían nada: en su lugar, qué falta y cómo resolverlo */}
                {subjectSlots.length > 0 ? (
                  <>
                    <SubjectWeekStrip slots={subjectSlots} color={subject.color} todayWeekday={todayWeekday} />
                    {/* «Próxima clase: lun 08:00», como la nativa (las archivadas no tienen) */}
                    {nextClass && <p className="text-13px font-semibold text-[var(--color-md-on-surface)]">{nextClass}</p>}
                  </>
                ) : (
                  !subject.isArchived && (
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-13px text-[var(--color-md-on-surface-variant)]">Sin clases en el horario</p>
                      <button
                        type="button"
                        onClick={() => setSlotEditor({ subject })}
                        aria-label={`Programar clases de ${subject.name}`}
                        className={`${CHIP_TEXT_BUTTON_CLASS} -my-1 -mr-2 z-10 shrink-0`}
                      >
                        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                        Programar
                      </button>
                    </div>
                  )
                )}

                {/* Nivel 5 · Pie anclado abajo, sin línea divisoria: apuntes y archivos (solo los que
                    tienen algo, sin «0 archivos») y la acción en la zona del pulgar */}
                {/* Con Suave, separado por una línea fina, como el pie de una ficha (ADR 021) */}
                <div className="mt-auto flex items-center justify-between gap-1.5 border-t border-[var(--color-md-outline-variant)] pt-3 text-xs">
                  <p className="min-w-0 text-11px font-medium leading-snug text-[var(--color-md-on-surface-variant)]">
                    {[
                      quantity(pendingCount, 'pendiente', 'pendientes'),
                      quantity(noteCount, 'apunte', 'apuntes'),
                      quantity(docCount, 'archivo', 'archivos'),
                    ]
                      .filter(Boolean)
                      // Espacio duro: al pasar de renglón no se separa «1» de «archivo»
                      .map((part) => part.replace(' ', '\u00a0'))
                      .join(' · ')}
                  </p>

                  {onNavigateToNotes ? (
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => onNavigateToNotes(subject.id, 'compose')}
                      aria-label={`Tomar apunte de ${subject.name}`}
                      icon={<FilePlus2 className="h-4 w-4 stroke-[2.2]" />}
                      // Píldora suave del color de la materia: visible pero sin competir con «Nueva materia»,
                      // la única acción llena del apartado (auditoría de diseño, hallazgo 04)
                      style={{ '--area': subject.color } as React.CSSProperties}
                      className={`${ABOVE_STRETCHED_CLASS} hit-44 area-tonal ml-auto min-h-10 shrink-0 whitespace-nowrap`}
                    >
                      Tomar apunte
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => setSelectedSubjectForDocs(subject)}
                      icon={<FolderOpen className="h-4 w-4 stroke-[2.2]" />}
                      style={{ '--area': subject.color } as React.CSSProperties}
                      className={`${ABOVE_STRETCHED_CLASS} hit-44 area-tonal ml-auto min-h-10 shrink-0 whitespace-nowrap`}
                    >
                      Archivos
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {sharedOverlays}

      {/* Vista previa de un .agclass importado a mano */}
      {importPackage && (
        <ImportSubjectModal
          key={`${importPackage.exportedAt}-${importPackage.subject.name}`}
          sharePackage={importPackage}
          onClose={() => setImportPackage(null)}
          onImported={({ subjectName, summary }) => {
            setImportPackage(null);
            showToast(subjectImportedMessage(subjectName, summary));
          }}
        />
      )}

      {/* Botón Flotante Reubicable (FAB) */}
      <WhenTabVisible tab="subjects">
      <DraggableFAB
        colorScheme="subjects"
        onClick={handleOpenCreate}
        label="Nueva materia"
        icon={<BookPlus className="w-6 h-6 stroke-[2.2]" />}
      />
      </WhenTabVisible>
    </div>
  );
};
