import React, { useState, useEffect, useMemo } from 'react';
import { WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import {
  Import,
  Edit2,
  Trash2,
  Mail,
  Phone,
  MapPin,
  Users,
  UserPlus,
  CalendarCheck,
  ChevronRight,
  Share2,
  ArrowUpDown,
  ArrowDownAZ,
  BookOpen,
  Clock,
  MessageCircleQuestion,
} from 'lucide-react';
import { M3Select } from '../../../shared/components/M3Select';
import { useProfessors } from '../hooks/useProfessors';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { ProfessorForm } from './ProfessorForm';
import { ProfessorAvatar } from './ProfessorAvatar';
import { PROFESSOR_PRESET_COLORS } from './professorIcons';
import { comparableName } from '../../../shared/utils/comparableName';
import { freeColor } from '../../../shared/utils/freeColor';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { ErrorBoundary } from '../../../shared/components/ErrorBoundary';
import { Modal } from '../../../shared/components/Modal';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { AREA_COLOR, areaVars } from '../../../shared/components/floatingStyles';
import { SectionHeader, SECTION_SECONDARY_BUTTON } from '../../../shared/components/SectionHeader';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { Button, Card } from '../../../shared/components/atoms';
import { EmptyState } from '../../../shared/components/EmptyState';
import type { Professor, CreateProfessorDTO } from '../types';
import type { Subject } from '../../subjects/types';
import {
  ABOVE_STRETCHED_CLASS,
  STRETCHED_CARD_BUTTON_CLASS,
  CARD_GRID_CLASS,
  SECTION_SPLIT_CLASS,
  CHIP_TEXT_BUTTON_CLASS,
} from '../../../shared/styles/surfaces';
import { useDetailSelection, type DetailRequest, type DetailReturn } from '../../../shared/navigation/detailNavigation';
import { DetailPanelContext, DETAIL_PANEL_QUERY, PANEL_GRID_CLASS, PANEL_SELECTED_CLASS } from '../../../shared/components/detail/detailPanel';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import { ProfessorDetailView } from './ProfessorDetailView';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { ProfessorContactSheet } from './ProfessorContactSheet';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { ListToolbar } from '../../../shared/components/ListToolbar';
import { SearchField } from '../../../shared/components/SearchField';
import { shareHub } from '../../share/state/shareHubStore';
import {
  AGCONTACT_EXTENSION,
  AGCONTACT_MIME_TYPE,
  parseAgcontactContent,
  type ProfessorSharePackage,
} from '../services/professorShareService';
import { professorImportedMessage } from '../utils/importMessage';
import { ImportProfessorModal } from './ImportProfessorModal';
import { useSharedFilePicker } from '../../../shared/hooks/useSharedFilePicker';

interface ProfessorsViewProps {
  onEditorActiveChange?: (isActive: boolean) => void;
  /** Petición de App para abrir la ficha de un catedrático (desde la ficha de una materia). */
  detailRequest?: DetailRequest | null;
  /** Abrir la ficha técnica de una materia (pestaña Materias) recordando cómo volver. */
  onOpenSubjectDetail?: (subjectId: string, from?: DetailReturn) => void;
  /** Al cerrar una ficha a la que se llegó desde otra pestaña: volver ahí. */
  onReturnFromDetail?: (to: DetailReturn) => void;
}

const MENU_ICON = 'w-3.5 h-3.5 text-[var(--color-md-primary)]';

/** Órdenes del directorio de docentes. */
type ProfessorSort = 'name' | 'subject' | 'advisory' | 'recent';

const PROFESSOR_SORT_OPTIONS: { value: ProfessorSort; label: string; icon: React.ReactNode }[] = [
  { icon: <ArrowDownAZ className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'name', label: 'Alfabético (A-Z)' },
  { icon: <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'subject', label: 'Por materia' },
  { icon: <MessageCircleQuestion className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'advisory', label: 'Con asesoría primero' },
  { icon: <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'recent', label: 'Recién agregados' },
];

export const ProfessorsView: React.FC<ProfessorsViewProps> = ({
  onEditorActiveChange,
  detailRequest,
  onOpenSubjectDetail,
  onReturnFromDetail,
}) => {
  const { professors, isLoading, addProfessor, updateProfessor, removeProfessor } = useProfessors();
  const { subjects } = useSubjects();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProfessor, setEditingProfessor] = useState<Professor | undefined>(undefined);
  const [profToDelete, setProfToDelete] = useState<Professor | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdvisoriesModalOpen, setIsAdvisoriesModalOpen] = useState(false);

  const { slots } = useSchedule();

  // Ficha de detalle abierta (por id: así refleja al momento lo que se edite)
  const detail = useDetailSelection('professor', detailRequest, onReturnFromDetail);
  const selectedProfessor = detail.selectedId ? professors.find((p) => p.id === detail.selectedId) : undefined;
  /**
   * Materias que imparte cada docente, por nombre: las de su lista y las que lo tienen como titular. Es la
   * misma cuenta en la tarjeta, la ficha, la búsqueda y la cabecera (antes la tarjeta miraba solo la lista).
   */
  const subjectsByProfessor = useMemo(() => {
    const sorted = [...subjects].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
    return new Map(
      professors.map((prof) => {
        const ids = new Set(prof.subjectIds || []);
        return [prof.id, sorted.filter((s) => ids.has(s.id) || s.professorId === prof.id)] as const;
      })
    );
  }, [professors, subjects]);
  const subjectsOf = (prof: Professor): Subject[] => subjectsByProfessor.get(prof.id) ?? [];

  // Formulario o ficha a pantalla completa: App oculta el Navbar y la barra inferior
  // (en PC la ficha va en un panel junto a la lista, ADR 056)
  const hasPanel = useMediaQuery(DETAIL_PANEL_QUERY);
  const isFullScreen = isModalOpen || (selectedProfessor !== undefined && !hasPanel);
  useEffect(() => {
    onEditorActiveChange?.(isFullScreen);
    return () => {
      onEditorActiveChange?.(false);
    };
  }, [isFullScreen, onEditorActiveChange]);

  const handleOpenCreate = () => {
    setEditingProfessor(undefined);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (prof: Professor) => {
    setEditingProfessor(prof);
    setIsModalOpen(true);
  };

  const handleSubmit = async (dto: CreateProfessorDTO) => {
    if (editingProfessor) {
      await updateProfessor(editingProfessor.id, dto);
      showToast('Docente actualizado.');
    } else {
      const created = await addProfessor(dto);
      showToast('Docente agregado.', { label: 'Ver ficha', onClick: () => detail.open(created.id) });
    }
    setIsModalOpen(false);
  };

  const confirmDelete = async () => {
    if (profToDelete) {
      const undo = await removeProfessor(profToDelete.id);
      // Si se eliminó desde su ficha, se vuelve al directorio
      if (profToDelete.id === detail.selectedId) detail.dismiss();
      setProfToDelete(null);
      showToast(`${profToDelete.name} se eliminó.`, undo && { label: 'Deshacer', onClick: () => void undo() });
    }
  };

  // Orden del directorio, elegido en el encabezado de la lista
  const [sortBy, setSortBy] = useState<ProfessorSort>('name');

  // Filtrado y ordenamiento
  const filteredProfessors = useMemo(() => {
    // Sin tildes ni mayúsculas: «garcia» encuentra a «García» (ley de Postel)
    const query = comparableName(searchQuery);
    const byName = (a: Professor, b: Professor) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
    // Primera materia (en orden alfabético) de cada docente; sin materias, al final
    const firstSubject = (prof: Professor) => subjectsByProfessor.get(prof.id)?.[0]?.name;
    const hasAdvisory = (prof: Professor) => Boolean(prof.office?.trim() || prof.notes?.trim());
    const sorted = [...professors].sort((a, b) => {
      if (sortBy === 'subject') {
        const sa = firstSubject(a);
        const sb = firstSubject(b);
        if (sa && sb && sa !== sb) return sa.localeCompare(sb, 'es', { sensitivity: 'base' });
        if (sa !== sb) return sa ? -1 : 1;
      } else if (sortBy === 'advisory') {
        const diff = Number(hasAdvisory(b)) - Number(hasAdvisory(a));
        if (diff !== 0) return diff;
      } else if (sortBy === 'recent') {
        const diff = b.createdAt.localeCompare(a.createdAt);
        if (diff !== 0) return diff;
      }
      return byName(a, b);
    });

    if (!query) return sorted;

    const digits = query.replace(/\D/g, '');
    return sorted.filter((prof) => {
      const texts = [prof.name, prof.email, prof.phone, prof.office, prof.notes, ...(subjectsByProfessor.get(prof.id) ?? []).map((s) => s.name)];
      if (texts.some((text) => text && comparableName(text).includes(query))) return true;
      // Un teléfono se busca con o sin espacios
      return digits.length >= 3 && Boolean(prof.phone?.replace(/\D/g, '').includes(digits));
    });
  }, [professors, searchQuery, subjectsByProfessor, sortBy]);

  // Avisos breves; el propio aviso se oculta solo (con acción dura más, para que dé tiempo a tocarla)
  const [toast, setToast] = useState<{ text: string; action?: ToastAction } | null>(null);
  const showToast = (text: string, action?: ToastAction) => setToast({ text, action });

  // "Contacto": el estudiante elige llamar, WhatsApp, Telegram o en qué app guardarlo
  const [contactProf, setContactProf] = useState<Professor | null>(null);
  const contactSubjectNames = contactProf ? subjectsOf(contactProf).map((s) => s.name) : [];
  const contactSheet = (
    <ProfessorContactSheet
      professor={contactProf}
      subjectNames={contactSubjectNames}
      onClose={() => setContactProf(null)}
      onNotify={showToast}
    />
  );

  // Compartir docente: abre la hoja inferior unificada (QR, Sala Local, .agcontact, .vcf y texto)
  const handleShareAgcontact = (prof: Professor) => {
    shareHub.openProfessor(prof);
  };

  // Importar un .agcontact elegido desde el almacenamiento del dispositivo
  const [importPackage, setImportPackage] = useState<ProfessorSharePackage | null>(null);
  const agcontactPicker = useSharedFilePicker({
    extension: AGCONTACT_EXTENSION,
    mimeType: AGCONTACT_MIME_TYPE,
    onContent: (content) => setImportPackage(parseAgcontactContent(content)),
    onError: showToast,
  });
  const openImport = () => shareHub.openImport({ title: 'Importar un docente', onPickFile: agcontactPicker.open });

  // Lista memoizada de profesores con datos de asesoría o cubículo para el modal
  const professorsWithAdvisories = useMemo(
    () =>
      professors
        .filter((p) => p.office?.trim() || p.notes?.trim())
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })),
    [professors]
  );

  // Qué cambia al eliminarlo: sus materias siguen, sin docente
  const leftAlone = profToDelete ? subjectsOf(profToDelete) : [];

  // Confirmación de borrado: se usa en el directorio y en la ficha
  const deleteModal = (
    <ConfirmDialog
      isOpen={profToDelete !== null}
      title="¿Eliminar docente?"
      confirmLabel="Eliminar"
      onConfirm={confirmDelete}
      onCancel={() => setProfToDelete(null)}
    >
      Se eliminará <strong>{profToDelete?.name}</strong> con sus datos de contacto.
      {leftAlone.length === 1 && ` ${leftAlone[0].name} se queda sin docente.`}
      {leftAlone.length > 1 && ` Sus ${leftAlone.length} materias se quedan sin docente.`}
    </ConfirmDialog>
  );

  // Vista de Edición / Creación Dedicada a Pantalla Completa
  if (isModalOpen) {
    return (
      <div className="w-full pb-8">
        <ErrorBoundary
          fallbackTitle="Error al abrir el formulario de docente"
          onReset={() => setIsModalOpen(false)}
        >
          <ProfessorForm
            key={editingProfessor?.id ?? 'new-professor'}
            initialData={editingProfessor}
            initialSubjectIds={editingProfessor && subjectsOf(editingProfessor).map((s) => s.id)}
            defaultColor={freeColor(PROFESSOR_PRESET_COLORS, professors)}
            onSubmit={handleSubmit}
            onCancel={() => setIsModalOpen(false)}
          />
        </ErrorBoundary>
      </div>
    );
  }

  // Ficha de contacto del docente: a pantalla completa o, en PC, junto a la lista
  const detailView = selectedProfessor && (
    <ProfessorDetailView
      key={selectedProfessor.id}
      professor={selectedProfessor}
      subjects={subjectsOf(selectedProfessor)}
      // Sus clases: las de sus materias, salvo las que tienen asignado a otro docente
      slots={slots.filter(
        (slot) =>
          subjectsOf(selectedProfessor).some((sub) => sub.id === slot.subjectId) &&
          (!slot.professorId || slot.professorId === selectedProfessor.id)
      )}
      onBack={detail.close}
      onEdit={() => handleOpenEdit(selectedProfessor)}
      onDelete={() => setProfToDelete(selectedProfessor)}
      onShareAgcontact={() => void handleShareAgcontact(selectedProfessor)}
      onOpenContact={() => setContactProf(selectedProfessor)}
      onSelectSubject={
        onOpenSubjectDetail
          ? (subject) => {
              const from = detail.returnPoint('professors');
              detail.dismiss();
              onOpenSubjectDetail(subject.id, from);
            }
          : undefined
      }
    />
  );
  if (detailView && !hasPanel) {
    return (
      <>
        {detailView}
        {deleteModal}
        {contactSheet}
        <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="compact" onClose={() => setToast(null)} />
      </>
    );
  }

  const taughtSubjects = new Set(professors.flatMap((prof) => subjectsOf(prof).map((s) => s.id))).size;

  return (
    <div className="glass-legible space-y-3.5 w-full">
      <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="nav" onClose={() => setToast(null)} />
      {/* 1. CABECERA COMÚN (ADR 020). «Asesorías» deja de ser una fila propia y pasa a acción
          secundaria: lo primero bajo la cabecera es buscar y la lista (Pareto) */}
      <input {...agcontactPicker.inputProps} />
      <SectionHeader
        areaColor={AREA_COLOR.professors}
        title="Docentes"
        subtitle={
          professors.length === 0
            ? 'Contactos, cubículos y horarios de asesoría.'
            : `${professors.length} ${professors.length === 1 ? 'docente' : 'docentes'}${taughtSubjects > 0 ? ` · ${taughtSubjects} ${taughtSubjects === 1 ? 'materia' : 'materias'}` : ''}`
        }
        secondaryOnPhone
        secondary={
          <>
            {professors.length > 0 && (
              <button type="button" onClick={() => setIsAdvisoriesModalOpen(true)} className={SECTION_SECONDARY_BUTTON}>
                <CalendarCheck aria-hidden="true" />
                Asesorías
              </button>
            )}
            <button type="button" onClick={openImport} className={SECTION_SECONDARY_BUTTON} aria-label="Importar un docente">
              <Import aria-hidden="true" />
              Importar
            </button>
          </>
        }
        primary={{ label: 'Nuevo docente', icon: <UserPlus aria-hidden="true" />, onClick: handleOpenCreate, color: AREA_COLOR.professors }}
        pinTools
        // Buscar y, al lado, el orden, como en Apuntes y Archivos. Sin docentes no hay nada que buscar
        tools={
          professors.length > 0 && (
            <ListToolbar
              search={
                <SearchField
                  value={searchQuery}
                  onChange={setSearchQuery}
                  results={filteredProfessors.length}
                  placeholder="Buscar docentes o materias…"
                  ariaLabel="Buscar docentes por nombre, materia, cubículo o correo"
                />
              }
              actions={
                <M3Select<ProfessorSort>
                  variant="icon"
                  menuAlign="right"
                  value={sortBy}
                  onChange={setSortBy}
                  className="shrink-0"
                  leadingIcon={<ArrowUpDown aria-hidden="true" />}
                  options={PROFESSOR_SORT_OPTIONS}
                  placeholder="Ordenar docentes por"
                />
              }
            />
          )
        }
      />

      <h3 className="sr-only">{searchQuery ? 'Resultados' : 'Directorio de docentes'}</h3>

      <div className={detailView ? `${SECTION_SPLIT_CLASS} lg:items-start` : undefined}>
      {/* Lista de Contactos (Material Design 3 High-Density Cards) */}
      {isLoading ? null : filteredProfessors.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title={searchQuery ? 'No se encontraron docentes' : 'Agrega a tus docentes'}
          description={
            searchQuery
              ? `Nada coincide con «${searchQuery.trim()}». Prueba con su nombre, una materia o el cubículo.`
              : 'Ten a mano cómo contactarlos, dónde está su cubículo y cuándo dan asesorías.'
          }
          action={
            searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="hit-44 inline-flex h-9 items-center rounded-full bg-[var(--color-md-secondary-container)] px-3.5 text-xs font-bold text-[var(--color-md-on-secondary-container)] transition-[filter,transform] duration-150 hover:brightness-[0.97] active:scale-95"
              >
                Borrar búsqueda
              </button>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" size="sm" icon={<UserPlus className="h-4 w-4" />} onClick={handleOpenCreate} className="min-h-10">
                  Agregar mi primer docente
                </Button>
                <Button variant="outline" size="sm" icon={<Import className="h-4 w-4" />} onClick={openImport} className="min-h-10">
                  Importar un docente
                </Button>
              </div>
            )
          }
        />
      ) : (
        // pb-28 en el teléfono: el último «Correo» queda libre de los botones flotantes
        <div className={`${detailView ? PANEL_GRID_CLASS : CARD_GRID_CLASS} pb-28`}>
          {filteredProfessors.map((prof) => {
            // Acciones visibles: Correo (si hay correo) y Contacto (si hay teléfono: llamar,
            // WhatsApp, Telegram o guardarlo). La principal va rellena; la otra, tonal.
            const hasEmail = Boolean(prof.email?.trim());
            const hasPhone = Boolean(prof.phone?.trim());
            const assignedSubjects = subjectsOf(prof);

            return (
            <Card
              key={prof.id}
              padding="none"
              interactive
              // La misma tarjeta que las materias: papel neutro, el color solo en el avatar (ley de similitud)
              className={`content-auto flex flex-col gap-2.5 rounded-[24px]! p-4 group ${prof.id === detail.selectedId ? PANEL_SELECTED_CLASS : ''}`}
            >
              {/* Cabecera: nombre del docente protagonista y, debajo, las materias que imparte */}
              <div className="flex items-start gap-3">
                <ProfessorAvatar
                  name={prof.name}
                  icon={prof.icon}
                  color={prof.color}
                  size="contact"
                  shape="circle"
                  className="shrink-0 ring-1 ring-white/60 dark:ring-white/10 shadow-2xs"
                />

                <div className="min-w-0 flex-1">
                  <h3 className="text-[17px] font-semibold text-[var(--color-md-on-surface)] leading-snug break-words group-hover:text-[var(--color-md-primary)] transition-colors duration-150">
                    {/* Toda la tarjeta abre la ficha de contacto */}
                    <button type="button" onClick={() => detail.open(prof.id)} className={STRETCHED_CARD_BUTTON_CLASS}>
                      {prof.name}
                      <span className="sr-only"> · ver ficha</span>
                    </button>
                  </h3>

                  {/* Materias en píldoras con su ícono sobre su color, el mismo de su tarjeta (ADR 021).
                      El nombre completo se parte en renglones en vez de cortarse */}
                  {assignedSubjects.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-1">
                      <span className="sr-only">Materias que imparte: </span>
                      {assignedSubjects.map((sub) => (
                        <span
                          key={sub.id}
                          className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full bg-[var(--color-md-on-surface)]/[0.07] py-0.5 pl-0.5 pr-2 text-11px font-bold leading-snug text-[var(--color-md-on-surface-variant)]"
                        >
                          <SubjectBadge icon={sub.icon} color={sub.color} size="xs" />
                          <span className="min-w-0 break-words">{sub.name}</span>
                        </span>
                      ))}
                    </p>
                  )}
                </div>

                {/* Acciones secundarias y de gestión agrupadas en el menú ⋮ */}
                <M3KebabMenu
                  title={prof.name}
                  subtitle={assignedSubjects.map((s) => s.name).join(' · ') || 'Docente'}
                  accent={prof.color ?? AREA_COLOR.professors}
                  size="md"
                  className={ABOVE_STRETCHED_CLASS}
                  items={[
                    {
                      id: 'edit',
                      label: 'Editar docente',
                      icon: <Edit2 className={MENU_ICON} />,
                      onClick: () => handleOpenEdit(prof),
                    },
                    {
                      id: 'share-agcontact',
                      label: 'Compartir docente',
                      icon: <Share2 className={MENU_ICON} />,
                      onClick: () => handleShareAgcontact(prof),
                    },
                    {
                      id: 'delete',
                      label: 'Eliminar docente',
                      icon: <Trash2 className="w-3.5 h-3.5" />,
                      variant: 'destructive',
                      onClick: () => setProfToDelete(prof),
                    },
                  ]}
                />
              </div>

              {/* Cuerpo: cubículo y asesorías en renglones legibles (sin truncar a la mitad) */}
              {(prof.office || prof.notes) && (
                <ul className="space-y-1.5 text-xs text-[var(--color-md-on-surface)]">
                  {prof.office && (
                    <li className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                      <span className="min-w-0 break-words">
                        <span className="sr-only">Cubículo: </span>
                        {prof.office}
                      </span>
                    </li>
                  )}
                  {prof.notes && (
                    <li className="flex items-start gap-2">
                      <CalendarCheck className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                      <span className="min-w-0 break-words whitespace-pre-line line-clamp-3 text-[var(--color-md-on-surface-variant)]">
                        <span className="sr-only">Asesorías: </span>
                        {prof.notes}
                      </span>
                    </li>
                  )}
                </ul>
              )}

              {/* Pie anclado abajo, sin línea divisoria (ADR 021): el contacto en la zona del pulgar */}
              {hasEmail || hasPhone ? (
                <div className="mt-auto flex items-center justify-end gap-3 pt-1">
                  {hasPhone && (
                    <button
                      type="button"
                      onClick={() => setContactProf(prof)}
                      // Contacto y Correo tienen el mismo peso: el mismo botón tonal (ley de similitud)
                      style={areaVars('professors')}
                      className="hit-44 area-tonal z-10 inline-flex items-center gap-1.5 h-10 px-4 shrink-0 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-150 ease-out active:scale-[0.98]"
                      aria-label={`Contactar a ${prof.name}: llamar, WhatsApp, Telegram o guardar`}
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Contacto</span>
                    </button>
                  )}
                  {hasEmail && (
                    <a
                      href={`mailto:${prof.email?.trim()}`}
                      style={areaVars('professors')}
                      className="font-display hit-44 area-tonal z-10 inline-flex items-center gap-1.5 h-10 px-4 shrink-0 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-150 ease-out active:scale-[0.98]"
                      aria-label={`Enviar correo a ${prof.name}`}
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Correo</span>
                    </a>
                  )}
                </div>
              ) : (
                <div className="mt-auto flex items-center justify-between gap-2">
                  <p className="text-13px text-[var(--color-md-on-surface-variant)]">Sin teléfono ni correo</p>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(prof)}
                    aria-label={`Agregar el contacto de ${prof.name}`}
                    className={`${CHIP_TEXT_BUTTON_CLASS} -my-1 -mr-2 z-10 shrink-0`}
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    Agregar
                  </button>
                </div>
              )}
            </Card>
            );
          })}
        </div>
      )}

      {detailView && (
        <div className="lg:h-full">
          <DetailPanelContext.Provider value={{ returns: detail.returns }}>{detailView}</DetailPanelContext.Provider>
        </div>
      )}
      </div>

      {contactSheet}

      {/* Asesorías de un vistazo: tocar a un docente abre su ficha */}
      <Modal isOpen={isAdvisoriesModalOpen} onClose={() => setIsAdvisoriesModalOpen(false)} title="Asesorías y cubículos" maxWidth="md" dismissOnBackdrop>
        {professorsWithAdvisories.length === 0 ? (
          <p className="py-4 text-center text-13px leading-relaxed text-[var(--color-md-on-surface-variant)]">
            Ningún docente tiene todavía su cubículo ni su horario. Agrégalos al editar a cada uno, en «Asesorías y cubículo».
          </p>
        ) : (
          <ul className="space-y-2">
            {professorsWithAdvisories.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    setIsAdvisoriesModalOpen(false);
                    detail.open(p.id);
                  }}
                  className="flex w-full items-center gap-3 rounded-3xl bg-[var(--color-md-on-surface)]/[0.05] px-3 py-2.5 text-left transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/[0.09] active:scale-[0.98]"
                >
                  <ProfessorAvatar name={p.name} icon={p.icon} color={p.color} size="contact" shape="circle" className="shrink-0" />
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">{p.name}</span>
                    {p.notes?.trim() && (
                      <span className="flex items-start gap-1.5 text-xs text-[var(--color-md-on-surface)]">
                        <CalendarCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                        <span className="min-w-0 whitespace-pre-line break-words">
                          <span className="sr-only">Asesorías: </span>
                          {p.notes.trim()}
                        </span>
                      </span>
                    )}
                    {p.office?.trim() && (
                      <span className="flex items-start gap-1.5 text-xs text-[var(--color-md-on-surface-variant)]">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                        <span className="min-w-0 break-words">
                          <span className="sr-only">Cubículo: </span>
                          {p.office.trim()}
                        </span>
                      </span>
                    )}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>

      {deleteModal}

      {/* Vista previa de un .agcontact importado a mano */}
      {importPackage && (
        <ImportProfessorModal
          key={`${importPackage.exportedAt}-${importPackage.professor.name}`}
          sharePackage={importPackage}
          onClose={() => setImportPackage(null)}
          onImported={(result) => {
            setImportPackage(null);
            showToast(professorImportedMessage(result));
          }}
        />
      )}

      {/* Botón Flotante Reubicable */}
      <WhenTabVisible tab="professors">
      <DraggableFAB
        colorScheme="professors"
        onClick={handleOpenCreate}
        label="Nuevo docente"
        icon={<UserPlus className="w-6 h-6 stroke-[2.2]" />}
      />
      </WhenTabVisible>
    </div>
  );
};
