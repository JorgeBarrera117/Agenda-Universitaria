import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { nextClassLabel } from '../utils/nextClassLabel';
import { WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import type { NotesIntent } from '../../notes/types/notesRequest';
import {
  Plus,
  Edit2,
  Trash2,
  BookOpen,
  BookPlus,
  FilePlus2,
  MapPin,
  Award,
  FolderOpen,
  Import,
  Share2,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import { SegmentedControl } from '../../../shared/components/form';
import { ContextualToast } from '../../../shared/components/ContextualToast';
import { useSharedFilePicker } from '../../../shared/hooks/useSharedFilePicker';
import { subjectImportedMessage } from '../../schedule/utils/importMessages';
import {
  AGCLASS_EXTENSION,
  AGCLASS_MIME_TYPE,
  exportSubjectToAgclass,
  parseAgclassContent,
  type SubjectSharePackage,
} from '../services/subjectShareService';
import { ImportSubjectModal } from './ImportSubjectModal';
import { useSubjects } from '../hooks/useSubjects';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useNotes } from '../../notes/hooks/useNotes';
import { SubjectForm } from './SubjectForm';
import { SubjectIcon } from './SubjectIcon';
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
import { ABOVE_STRETCHED_CLASS, CARD_GRID_CLASS, STRETCHED_CARD_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { useDetailSelection, type DetailRequest, type DetailReturn } from '../../../shared/navigation/detailNavigation';
import { SubjectDetailView } from './SubjectDetailView';
import { ScheduleSlotForm } from '../../schedule/components/ScheduleSlotForm';
import { DeleteSlotDialog } from '../../schedule/components/DeleteSlotDialog';
import type { ScheduleSlot } from '../../schedule/types';
import { SubjectWeekStrip } from './SubjectWeekStrip';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { scheduleWeekday } from '../../agenda/utils/agendaDates';

type CatalogTab = 'active' | 'archived';

interface SubjectsViewProps {
  onNavigateToNotes?: (subjectId?: string, intent?: NotesIntent) => void;
  onEditorActiveChange?: (isActive: boolean) => void;
  /** Petición de App para abrir la ficha de una materia (desde el Horario o una ficha docente). */
  detailRequest?: DetailRequest | null;
  /** Abrir la ficha de un catedrático (pestaña Profesores) recordando cómo volver. */
  onOpenProfessorDetail?: (professorId: string, from?: DetailReturn) => void;
  /** Al cerrar una ficha a la que se llegó desde otra pestaña: volver ahí. */
  onReturnFromDetail?: (to: DetailReturn) => void;
}

export const SubjectsView: React.FC<SubjectsViewProps> = ({
  onNavigateToNotes,
  onEditorActiveChange,
  detailRequest,
  onOpenProfessorDetail,
  onReturnFromDetail,
}) => {
  const { subjects, addSubject, updateSubject, removeSubject } = useSubjects();
  const { professors } = useProfessors();
  const { slots, addSlots, updateSlot, removeSlot } = useSchedule();
  const [slotToDelete, setSlotToDelete] = useState<ScheduleSlot | null>(null);
  // Formulario de clase abierto desde la ficha: editar una clase o agregar clases a la materia
  const [slotEditor, setSlotEditor] = useState<{ subject: Subject; slot?: ScheduleSlot } | null>(null);
  const { notes } = useNotes();
  const { settings } = useAppSettings();
  // Día de hoy para la semana de cada tarjeta (se actualiza a medianoche)
  const todayWeekday = scheduleWeekday(useTodayKey());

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
  const isFullScreen = isModalOpen || selectedSubject !== undefined;
  useEffect(() => {
    onEditorActiveChange?.(isFullScreen);
    return () => {
      onEditorActiveChange?.(false);
    };
  }, [isFullScreen, onEditorActiveChange]);

  // Materias en curso y las de semestres anteriores (archivadas desde Ajustes → Finalizar semestre)
  const activeSubjects = useMemo(() => subjects.filter((s) => !s.isArchived), [subjects]);
  const archivedSubjects = useMemo(() => subjects.filter((s) => s.isArchived), [subjects]);
  const [catalogTab, setCatalogTab] = useState<CatalogTab>('active');
  const visibleSubjects = catalogTab === 'archived' ? archivedSubjects : activeSubjects;

  // Estadísticas del semestre en curso memoizadas para rendimiento
  const totalCredits = useMemo(
    () => activeSubjects.reduce((sum, s) => sum + (s.credits || 0), 0),
    [activeSubjects]
  );
  const totalSlotsCount = slots.length;
  // Resumen de la cabecera: «5 en curso · 16 créditos · 8 clases por semana»
  const subjectsSummary =
    activeSubjects.length === 0
      ? 'Inscribe las materias de este semestre: ordenan tu horario, tus apuntes y tus docentes.'
      : [
          `${activeSubjects.length} en curso`,
          totalCredits > 0 ? `${totalCredits} ${totalCredits === 1 ? 'crédito' : 'créditos'}` : '',
          totalSlotsCount > 0 ? `${totalSlotsCount} ${totalSlotsCount === 1 ? 'clase' : 'clases'} por semana` : '',
        ]
          .filter(Boolean)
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
    } else {
      await addSubject(dto);
    }
    setIsModalOpen(false);
  };

  const confirmDelete = async () => {
    if (subjectToDelete) {
      await removeSubject(subjectToDelete.id);
      // Si se eliminó desde su ficha, la ficha ya no tiene qué mostrar: se vuelve al catálogo
      if (subjectToDelete.id === detail.selectedId) detail.dismiss();
      setSubjectToDelete(null);
    }
  };

  // Deshacer un archivado: la materia vuelve a "en curso" (conserva el semestre en que se cursó)
  const handleUnarchive = async (subject: Subject) => {
    await updateSubject(subject.id, { isArchived: false });
    showToast(`«${subject.name}» volvió a tus materias en curso.`);
  };

  // Avisos breves (descarga del .agclass, errores, importación terminada)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const showToast = (text: string) => setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text }));

  // Compartir la materia con sus clases y su docente como archivo .agclass
  const handleShareAgclass = async (subject: Subject) => {
    try {
      const result = await exportSubjectToAgclass(subject, slots, professors);
      if (result.method === 'download') showToast(`Se descargó «${result.fileName}».`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo compartir la materia.');
    }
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
      if (result.method === 'download') showToast(`Se descargó «${result.fileName}».`);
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
    onError: showToast,
  });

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
        showToast('Clase eliminada del horario.');
      }}
    />
  );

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
        Se eliminará <strong>{subjectToDelete?.name}</strong> junto con sus clases del horario y sus apuntes. No se puede deshacer.
      </ConfirmDialog>

      {/* Modal Documentos y Recursos de la Asignatura */}
      <SubjectDocumentsModal
        subject={selectedSubjectForDocs}
        isOpen={selectedSubjectForDocs !== null}
        onClose={() => setSelectedSubjectForDocs(null)}
      />

      <ContextualToast
        message={toast?.text ?? null}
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
            backLabel="Volver a la ficha de la materia"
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
          onNavigateToNotes={(subjectId) => {
            // Se sale de la ficha: en Apuntes vuelve a verse el Navbar
            detail.dismiss();
            onNavigateToNotes?.(subjectId, 'browse');
          }}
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
              { id: 'share-plan', label: 'Compartir el plan de materias', icon: <Share2 className="h-4 w-4" />, onClick: () => void handleSharePlan() },
              { id: 'import-subject', label: 'Importar una materia', icon: <Import className="h-4 w-4" />, onClick: agclassPicker.open },
            ]}
          />
        }
        primary={{ label: 'Nueva materia', icon: <BookPlus aria-hidden="true" />, onClick: handleOpenCreate, color: AREA_COLOR.subjects }}
      />

      {/* 2. En curso | Historial, pegado al catálogo que filtra. Solo cuando hay historial
          (divulgación progresiva): con «Historial (0)» era un control que no hacía nada */}
      {(archivedSubjects.length > 0 || catalogTab === 'archived') && (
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
      {subjects.length > 0 && visibleSubjects.length === 0 ? (
        <EmptyState
          icon={catalogTab === 'archived' ? <Archive /> : <BookOpen />}
          title={catalogTab === 'archived' ? 'Aún no hay materias archivadas' : 'No tienes materias en curso'}
          description={
            catalogTab === 'archived'
              ? 'Cuando finalices un semestre desde Ajustes, sus materias aparecerán aquí con todos sus apuntes y archivos.'
              : 'Inscribe las materias de este semestre. Las anteriores siguen en el historial con sus apuntes.'
          }
          action={
            catalogTab === 'active' && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-4 h-4 stroke-[2.5]" />}
                onClick={handleOpenCreate}
                style={{ backgroundColor: AREA_COLOR.subjects, color: '#ffffff' }}
                className="shadow-xs"
              >
                Nueva materia
              </Button>
            )
          }
        />
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title="Aún no tienes materias"
          description="Registra tus materias del ciclo universitario para estructurar horarios y apuntes."
          action={
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4 stroke-[2.5]" />}
              onClick={handleOpenCreate}
              style={{ backgroundColor: AREA_COLOR.subjects, color: '#ffffff' }}
              className="shadow-xs"
            >
              Agregar mi primera materia
            </Button>
          }
        />
      ) : (
        // pb-28 en el teléfono: el último «Tomar apunte» queda libre de los botones flotantes
        <div className={`${CARD_GRID_CLASS} pb-28`}>
          {visibleSubjects.map((subject) => {
            const subjectSlots = slots.filter((s) => s.subjectId === subject.id);
            const noteCount = notes.filter((n) => n.subjectId === subject.id).length;
            const docCount = getDocumentCountForSubject(subject.id);
            const prof = professors.find(
              (p) => p.id === subject.professorId || (p.subjectIds || []).includes(subject.id)
            );

            return (
              <Card
                key={subject.id}
                padding="none"
                interactive
                // Como SubjectCard de la versión nativa: sin lomo de color, el ícono en un cuadrado grande
                className="flex flex-col gap-[9px] rounded-[24px]! p-4 group"
              >
                {/* Nivel 1 · Identidad: ícono, nombre (protagonista) y código como dato secundario */}
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: subject.color }}
                    aria-hidden="true"
                  >
                    <SubjectIcon icon={subject.icon} className="h-[22px] w-[22px] text-white" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-[17px] font-semibold text-[var(--color-md-on-surface)] group-hover:text-[var(--color-md-primary)] transition-colors duration-150 leading-snug line-clamp-2">
                      {/* Toda la tarjeta abre la ficha técnica */}
                      <button type="button" onClick={() => detail.open(subject.id)} className={STRETCHED_CARD_BUTTON_CLASS}>
                        {subject.name}
                        <span className="sr-only"> · ver ficha</span>
                      </button>
                    </h3>
                    {(subject.code || subject.isArchived) && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        {/* Código como texto (no parece botón) */}
                        {subject.code && (
                          <span className="font-mono text-13px text-[var(--color-md-on-surface-variant)]">
                            <span className="sr-only">Código: </span>
                            {subject.code}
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
                    className={ABOVE_STRETCHED_CLASS}
                    items={[
                      {
                        id: 'docs',
                        label: `Archivos vinculados (${docCount})`,
                        icon: <FolderOpen className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                        onClick: () => setSelectedSubjectForDocs(subject),
                      },
                      ...(onNavigateToNotes
                        ? [
                            {
                              id: 'notes',
                              label: `Ver apuntes (${noteCount})`,
                              icon: <BookOpen className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                              onClick: () => onNavigateToNotes(subject.id, 'browse'),
                            },
                          ]
                        : []),
                      ...(subject.isArchived
                        ? [
                            {
                              id: 'unarchive',
                              label: 'Mover a en curso',
                              icon: <ArchiveRestore className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                              onClick: () => void handleUnarchive(subject),
                            },
                          ]
                        : []),
                      {
                        id: 'share-agclass',
                        label: 'Compartir materia',
                        icon: <Share2 className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                        onClick: () => void handleShareAgclass(subject),
                      },
                      {
                        id: 'edit',
                        label: 'Editar materia',
                        icon: <Edit2 className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                        onClick: () => handleOpenEdit(subject),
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

                {/* Nivel 3 · Aula y créditos: texto secundario con íconos sutiles (son datos, no botones) */}
                {(subject.classroomDefault || (subject.credits !== undefined && subject.credits > 0)) && (
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[var(--color-md-on-surface)]">
                    {subject.classroomDefault && (
                      <span className="inline-flex min-w-0 max-w-full items-center gap-[5px] rounded-full bg-[var(--color-md-on-surface)]/[0.06] px-2 py-1">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                        <span className="sr-only">Aula: </span>
                        <span className="truncate">{subject.classroomDefault}</span>
                      </span>
                    )}
                    {subject.credits !== undefined && subject.credits > 0 && (
                      <span className="inline-flex items-center gap-[5px] rounded-full bg-[var(--color-md-on-surface)]/[0.06] px-2 py-1">
                        <Award className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                        {subject.credits} {subject.credits === 1 ? 'crédito' : 'créditos'}
                      </span>
                    )}
                  </div>
                )}

                {/* Nivel 4 · La semana de la materia en píldoras, como la tira del Horario (ADR 021) */}
                <SubjectWeekStrip slots={subjectSlots} color={subject.color} todayWeekday={todayWeekday} />

                {/* «Próxima clase: lun 08:00», como la nativa (las archivadas no tienen) */}
                {!subject.isArchived && nextClassLabel(subjectSlots) && (
                  <p className="text-13px font-semibold text-[var(--color-md-on-surface)]">{nextClassLabel(subjectSlots)}</p>
                )}

                {/* Nivel 5 · Pie anclado abajo, sin línea divisoria: apuntes y archivos (solo los que
                    tienen algo, sin «0 archivos») y la acción en la zona del pulgar */}
                {/* Con Suave, separado por una línea fina, como el pie de una ficha (ADR 021) */}
                <div className="mt-auto flex items-center justify-between gap-1.5 border-t border-[var(--color-md-outline-variant)] pt-3 text-xs">
                  <p className="min-w-0 text-11px font-medium leading-snug text-[var(--color-md-on-surface-variant)]">
                    {[
                      noteCount > 0 ? `${noteCount} ${noteCount === 1 ? 'apunte' : 'apuntes'}` : '',
                      docCount > 0 ? `${docCount} ${docCount === 1 ? 'archivo' : 'archivos'}` : '',
                    ]
                      .filter(Boolean)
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
