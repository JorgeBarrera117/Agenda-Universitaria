import React, { useState, useEffect, useMemo } from 'react';
import { WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import {
  Import,
  MessageSquareText,
  Plus,
  Edit2,
  Trash2,
  Mail,
  Phone,
  MapPin,
  Users,
  UserPlus,
  CalendarCheck,
  Share2,
  ArrowUpDown,
  X,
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
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { ErrorBoundary } from '../../../shared/components/ErrorBoundary';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { AREA_COLOR, areaVars } from '../../../shared/components/floatingStyles';
import { SectionHeader, SECTION_SECONDARY_BUTTON } from '../../../shared/components/SectionHeader';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { Button, Card } from '../../../shared/components/atoms';
import { EmptyState } from '../../../shared/components/EmptyState';
import type { Professor, CreateProfessorDTO } from '../types';
import {
  ABOVE_STRETCHED_CLASS,
  STRETCHED_CARD_BUTTON_CLASS,
  CARD_GRID_CLASS,
} from '../../../shared/styles/surfaces';
import { useDetailSelection, type DetailRequest, type DetailReturn } from '../../../shared/navigation/detailNavigation';
import { ProfessorDetailView } from './ProfessorDetailView';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { ProfessorContactSheet } from './ProfessorContactSheet';
import { ContextualToast } from '../../../shared/components/ContextualToast';
import { StickyToolbar } from '../../../shared/components/StickyToolbar';
import { SearchField } from '../../../shared/components/SearchField';
import {
  AGCONTACT_EXTENSION,
  AGCONTACT_MIME_TYPE,
  exportProfessorToAgcontact,
  parseAgcontactContent,
  shareProfessorContact,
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
  const { professors, addProfessor, updateProfessor, removeProfessor } = useProfessors();
  const { subjects } = useSubjects();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProfessor, setEditingProfessor] = useState<Professor | undefined>(undefined);
  const [profToDelete, setProfToDelete] = useState<Professor | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdvisoriesModalOpen, setIsAdvisoriesModalOpen] = useState(false);

  // Mapa de materias para búsqueda O(1)
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const { slots } = useSchedule();

  // Ficha de detalle abierta (por id: así refleja al momento lo que se edite)
  const detail = useDetailSelection('professor', detailRequest, onReturnFromDetail);
  const selectedProfessor = detail.selectedId ? professors.find((p) => p.id === detail.selectedId) : undefined;
  /** Materias que imparte: las de su lista y las que lo tienen como titular. */
  const subjectsOf = (prof: Professor) => {
    const ids = new Set(prof.subjectIds || []);
    return subjects.filter((s) => ids.has(s.id) || s.professorId === prof.id);
  };

  // Formulario o ficha a pantalla completa: App oculta el Navbar y la barra inferior
  const isFullScreen = isModalOpen || selectedProfessor !== undefined;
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
    } else {
      await addProfessor(dto);
    }
    setIsModalOpen(false);
  };

  const confirmDelete = async () => {
    if (profToDelete) {
      await removeProfessor(profToDelete.id);
      // Si se eliminó desde su ficha, se vuelve al directorio
      if (profToDelete.id === detail.selectedId) detail.dismiss();
      setProfToDelete(null);
    }
  };

  // Orden del directorio, elegido en el encabezado de la lista
  const [sortBy, setSortBy] = useState<ProfessorSort>('name');

  // Filtrado y ordenamiento
  const filteredProfessors = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const byName = (a: Professor, b: Professor) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
    // Primera materia (en orden alfabético) de cada docente; sin materias, al final
    const firstSubject = (prof: Professor) =>
      (prof.subjectIds || [])
        .map((sid) => subjectMap.get(sid)?.name)
        .filter((name): name is string => Boolean(name))
        .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))[0];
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

    return sorted.filter((prof) => {
      if (prof.name.toLowerCase().includes(query)) return true;
      if (prof.email?.toLowerCase().includes(query)) return true;
      if (prof.phone?.includes(query)) return true;
      if (prof.office?.toLowerCase().includes(query)) return true;
      if (prof.notes?.toLowerCase().includes(query)) return true;
      // Búsqueda O(1) por nombre de materia
      return (prof.subjectIds || []).some((sid) => {
        const sub = subjectMap.get(sid);
        return sub?.name.toLowerCase().includes(query);
      });
    });
  }, [professors, searchQuery, subjectMap, sortBy]);

  // Avisos breves (p. ej. tras copiar un contacto al portapapeles)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const showToast = (text: string) => setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text }));

  // Compartir contacto: hoja de compartir del sistema o, si no hay, portapapeles
  const handleShareProfessor = async (prof: Professor) => {
    const subjectNames = (prof.subjectIds || [])
      .map((sid) => subjectMap.get(sid)?.name)
      .filter((name): name is string => Boolean(name));
    try {
      const outcome = await shareProfessorContact(prof, subjectNames);
      if (outcome === 'copied') {
        showToast('Información de contacto copiada al portapapeles para enviar por WhatsApp');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo compartir el contacto.');
    }
  };

  // "Contacto": el estudiante elige llamar, WhatsApp, Telegram o en qué app guardarlo
  const [contactProf, setContactProf] = useState<Professor | null>(null);
  const contactSubjectNames = useMemo(
    () =>
      (contactProf?.subjectIds || [])
        .map((sid) => subjectMap.get(sid)?.name)
        .filter((name): name is string => Boolean(name)),
    [contactProf, subjectMap]
  );
  const contactSheet = (
    <ProfessorContactSheet
      professor={contactProf}
      subjectNames={contactSubjectNames}
      onClose={() => setContactProf(null)}
      onNotify={showToast}
    />
  );

  // Compartir como archivo .agcontact: quien lo recibe lo abre directo en su agenda
  const handleShareAgcontact = async (prof: Professor) => {
    const subjectNames = (prof.subjectIds || [])
      .map((sid) => subjectMap.get(sid)?.name)
      .filter((name): name is string => Boolean(name));
    try {
      const result = await exportProfessorToAgcontact(prof, subjectNames);
      if (result.method === 'download') showToast(`Se descargó ${result.fileName}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo compartir el contacto.');
    }
  };

  // Importar un .agcontact elegido desde el almacenamiento del dispositivo
  const [importPackage, setImportPackage] = useState<ProfessorSharePackage | null>(null);
  const agcontactPicker = useSharedFilePicker({
    extension: AGCONTACT_EXTENSION,
    mimeType: AGCONTACT_MIME_TYPE,
    onContent: (content) => setImportPackage(parseAgcontactContent(content)),
    onError: showToast,
  });

  // Lista memoizada de profesores con datos de asesoría o cubículo para el modal
  const professorsWithAdvisories = useMemo(
    () => professors.filter((p) => p.office || p.notes),
    [professors]
  );

  // Confirmación de borrado: se usa en el directorio y en la ficha
  const deleteModal = (
    <ConfirmDialog
      isOpen={profToDelete !== null}
      title="¿Eliminar docente?"
      confirmLabel="Eliminar"
      onConfirm={confirmDelete}
      onCancel={() => setProfToDelete(null)}
    >
      Se eliminará <strong>{profToDelete?.name}</strong> de tus docentes. Sus materias y apuntes no cambian.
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
            initialData={editingProfessor}
            onSubmit={handleSubmit}
            onCancel={() => setIsModalOpen(false)}
          />
        </ErrorBoundary>
      </div>
    );
  }

  // Ficha de contacto del catedrático a pantalla completa
  if (selectedProfessor) {
    return (
      <>
        <ProfessorDetailView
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
          onShareText={() => void handleShareProfessor(selectedProfessor)}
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
        {deleteModal}
        {contactSheet}
        <ContextualToast message={toast?.text ?? null} bottomOffset="compact" onClose={() => setToast(null)} />
      </>
    );
  }

  return (
    <div className="glass-legible space-y-3.5 w-full">
      <ContextualToast message={toast?.text ?? null} bottomOffset="nav" onClose={() => setToast(null)} />
      {/* 1. CABECERA COMÚN (ADR 020). «Asesorías» deja de ser una fila propia y pasa a acción
          secundaria: lo primero bajo la cabecera es buscar y la lista (Pareto) */}
      <input {...agcontactPicker.inputProps} />
      <SectionHeader
        areaColor={AREA_COLOR.professors}
        title="Docentes"
        subtitle="Contactos, cubículos y horarios de asesoría."
        secondaryOnPhone
        secondary={
          <>
            <button type="button" onClick={() => setIsAdvisoriesModalOpen(true)} className={SECTION_SECONDARY_BUTTON}>
              <CalendarCheck aria-hidden="true" />
              Asesorías
            </button>
            <button type="button" onClick={agcontactPicker.open} className={SECTION_SECONDARY_BUTTON} aria-label="Importar un docente">
              <Import aria-hidden="true" />
              Importar
            </button>
          </>
        }
        primary={{ label: 'Nuevo docente', icon: <UserPlus aria-hidden="true" />, onClick: handleOpenCreate, color: AREA_COLOR.professors }}
      />

      {/* 3. Barra de Búsqueda: se queda fija bajo el Navbar al hacer scroll */}
      <StickyToolbar className="lg:max-w-3xl">
        <SearchField
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Buscar por nombre, materia o cubículo…"
          ariaLabel="Buscar docentes por nombre, materia, cubículo o correo"
        />
      </StickyToolbar>

      {/* Encabezado de la lista: el orden del directorio se elige aquí (botón con ▾) y al lado va
          cuántos docentes hay. Antes era una píldora con «Directorio alfabético» que no hacía nada. */}
      <div className="flex items-center gap-2">
        <h3 className="sr-only">{searchQuery ? 'Resultados' : 'Directorio de docentes'}</h3>
        <M3Select<ProfessorSort>
          variant="pill"
          value={sortBy}
          onChange={setSortBy}
          className="shrink-0"
          leadingIcon={<ArrowUpDown className="h-3.5 w-3.5" />}
          options={PROFESSOR_SORT_OPTIONS}
          placeholder="Ordenar docentes por"
        />
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[var(--color-md-on-surface-variant)]">
          {filteredProfessors.length} {filteredProfessors.length === 1 ? 'docente' : 'docentes'}
        </span>
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="hit-44 h-9 shrink-0 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-primary)]/10 active:scale-95"
          >
            Borrar búsqueda
          </button>
        )}
      </div>

      {/* Lista de Contactos (Material Design 3 High-Density Cards) */}
      {filteredProfessors.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title={searchQuery ? 'No se encontraron docentes' : 'Aún no tienes docentes'}
          description={
            searchQuery
              ? `No hay coincidencias para "${searchQuery}". Intenta con otro término.`
              : 'Registra a tus docentes para tener a mano sus contactos y horarios de asesoría.'
          }
          action={
            searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="hit-44 inline-flex h-9 items-center rounded-full bg-[var(--color-md-secondary-container)] px-3.5 text-xs font-bold text-[var(--color-md-on-secondary-container)] transition-[filter,transform] duration-150 hover:brightness-[0.97] active:scale-95"
              >
                Borrar filtro
              </button>
            ) : (
            <Button
              variant="primary"
              size="md"
              icon={<Plus className="w-4 h-4 stroke-[2.5]" />}
              onClick={handleOpenCreate}
              className="shadow-sm"
            >
              Registrar mi primer docente
            </Button>
            )
          }
        />
      ) : (
        // pb-28 en el teléfono: el último «Correo» queda libre de los botones flotantes
        <div className={`${CARD_GRID_CLASS} pb-28`}>
          {filteredProfessors.map((prof) => {
            // Acciones visibles: Correo (si hay correo) y Contacto (si hay teléfono: llamar,
            // WhatsApp, Telegram o guardarlo). La principal va rellena; la otra, tonal.
            const hasEmail = Boolean(prof.email?.trim());
            const hasPhone = Boolean(prof.phone?.trim());
            const assignedSubjects = (prof.subjectIds || []).flatMap((sid) => {
              const sub = subjectMap.get(sid);
              return sub ? [sub] : [];
            });

            return (
            <Card
              key={prof.id}
              padding="compact"
              tint={prof.color}
              interactive
              className="content-auto flex flex-col gap-2.5 group"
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
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-md-on-surface)] leading-tight break-words group-hover:text-[var(--color-md-primary)] transition-colors duration-150">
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
                  subtitle={prof.email?.trim() || 'Docente'}
                  accent={AREA_COLOR.professors}
                  size="md"
                  className={ABOVE_STRETCHED_CLASS}
                  items={[
                    {
                      id: 'share-agcontact',
                      label: 'Compartir contacto',
                      icon: <Share2 className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                      onClick: () => void handleShareAgcontact(prof),
                    },
                    {
                      id: 'share',
                      label: 'Compartir como texto',
                      icon: <MessageSquareText className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                      onClick: () => void handleShareProfessor(prof),
                    },
                    {
                      id: 'edit',
                      label: 'Editar docente',
                      icon: <Edit2 className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
                      onClick: () => handleOpenEdit(prof),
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
              {(hasEmail || hasPhone) && (
                <div className="mt-auto flex items-center justify-end gap-3 pt-1">
                  {hasPhone && (
                    <button
                      type="button"
                      onClick={() => setContactProf(prof)}
                      // Contacto y Correo tienen el mismo peso: el mismo botón tonal (ley de similitud)
                      style={areaVars('professors')}
                      className="area-tonal relative z-10 inline-flex items-center gap-1.5 h-10 px-4 shrink-0 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-150 ease-out active:scale-[0.98]"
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
                      className="area-tonal relative z-10 inline-flex items-center gap-1.5 h-10 px-4 shrink-0 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-150 ease-out active:scale-[0.98]"
                      aria-label={`Enviar correo a ${prof.name}`}
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Correo</span>
                    </a>
                  )}
                </div>
              )}
            </Card>
            );
          })}
        </div>
      )}

      {contactSheet}

      {/* Modal Directorio de Asesorías y Cubículos */}
      <Modal
        isOpen={isAdvisoriesModalOpen}
        onClose={() => setIsAdvisoriesModalOpen(false)}
        title="Directorio de Asesorías y Cubículos"
        maxWidth="md"
      >
        {/* Cada docente es un bloque (ADR 021); solo tokens del tema, sin grises ni verdes fijos */}
        <p className="text-xs text-[var(--color-md-on-surface-variant)]">
          Horarios de atención fuera de clase y ubicación física de los docentes en el campus.
        </p>
        <ul className="mt-3 max-h-[60vh] space-y-1.5 overflow-y-auto pr-1">
          {professorsWithAdvisories.length === 0 ? (
            <li className="rounded-3xl bg-[var(--color-md-surface-container-high)] px-4 py-6 text-center text-xs text-[var(--color-md-on-surface-variant)] soft:bg-[var(--md-card-surface)]">
              No hay docentes con información de cubículo o asesorías registrada.
            </li>
          ) : (
            professorsWithAdvisories.map((p) => (
              <li
                key={p.id}
                className="flex items-start gap-3 rounded-3xl bg-[var(--color-md-surface-container-high)] px-3 py-2.5 soft:bg-[var(--md-card-surface)]"
              >
                <ProfessorAvatar name={p.name} icon={p.icon} color={p.color} size="sm" shape="circle" className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[var(--color-md-on-surface)]">{p.name}</p>
                  {p.office && (
                    <span className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-[var(--color-md-on-surface)]/[0.07] px-2 py-0.5 text-11px font-semibold text-[var(--color-md-on-surface-variant)]">
                      <MapPin className="h-3 w-3 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                      <span className="truncate">
                        <span className="sr-only">Cubículo: </span>
                        {p.office}
                      </span>
                    </span>
                  )}
                  {p.notes && (
                    <p className="mt-1 flex items-start gap-1.5 text-xs text-[var(--color-md-on-surface-variant)]">
                      <CalendarCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                      <span className="min-w-0 whitespace-pre-line">
                        <span className="font-semibold text-[var(--color-md-on-surface)]">Asesorías: </span>
                        {p.notes}
                      </span>
                    </p>
                  )}
                </div>
              </li>
            ))
          )}
        </ul>
        <ModalActions>
          <Button icon={<X className="h-4 w-4" aria-hidden="true" />} variant="ghost" size="sm" onClick={() => setIsAdvisoriesModalOpen(false)}>
            Cerrar
          </Button>
        </ModalActions>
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
