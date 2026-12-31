import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  FileText,
  Link2,
  Loader2,
  Paperclip,
  Search,
  Send,
  UserRound,
  X,
} from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { useNotes } from '../../notes/hooks/useNotes';
import { useSubjectDocuments } from '../../subjects/hooks/useSubjectDocuments';
import type { QuickShareUploadInvite } from '../services/quickShareProtocol';
import { uploadQuickShare, type QuickSharePayload } from '../services/quickShareService';
import type { ShareTarget } from '../state/shareHubStore';
import { SubjectText } from '../../subjects/components/SubjectText';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';

type PickerCategory = 'schedule' | 'agenda' | 'subjects' | 'professors' | 'notes' | 'documents';

interface QuickShareItemPickerModalProps {
  invite: QuickShareUploadInvite;
  buildSchedulePayload: () => Promise<QuickSharePayload | null>;
  buildTargetPayload: (target: ShareTarget) => Promise<QuickSharePayload | null>;
  onClose: () => void;
  onUploaded: (title: string) => void;
}

type UploadPhase =
  | { kind: 'pick' }
  | { kind: 'uploading'; title: string; done: number; total: number }
  | { kind: 'error'; message: string };

const CATEGORIES: { id: PickerCategory; label: string }[] = [
  { id: 'schedule', label: 'Horario' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'subjects', label: 'Materias' },
  { id: 'professors', label: 'Docentes' },
  { id: 'notes', label: 'Apuntes' },
  { id: 'documents', label: 'Biblioteca' },
];

/**
 * Selector rápido en el teléfono cuando se escanea el QR `d=up` de la PC desde
 * «Escanear un código QR» sin haber elegido previamente un elemento concreto.
 */
export const QuickShareItemPickerModal: React.FC<QuickShareItemPickerModalProps> = ({
  invite,
  buildSchedulePayload,
  buildTargetPayload,
  onClose,
  onUploaded,
}) => {
  const [category, setCategory] = useState<PickerCategory>('documents');
  const [query, setQuery] = useState('');
  const [phase, setPhase] = useState<UploadPhase>({ kind: 'pick' });
  const abortRef = useRef<AbortController | null>(null);

  const { subjects } = useSubjects();
  const { events } = useAgenda();
  const { professors } = useProfessors();
  const { notes } = useNotes();
  const { documents } = useSubjectDocuments();

  const activeSubjects = useMemo(() => subjects.filter((s) => !s.isArchived), [subjects]);
  const subjectNameMap = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);
  const subjectOf = (id?: string) => (id ? subjects.find((s) => s.id === id) : undefined);
  const needle = query.trim().toLowerCase();

  const handleClose = () => {
    abortRef.current?.abort();
    onClose();
  };

  const runUpload = async (loader: () => Promise<QuickSharePayload | null>) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase({ kind: 'uploading', title: 'Preparando…', done: 0, total: 0 });
    try {
      const payload = await loader();
      if (!payload) {
        setPhase({ kind: 'pick' });
        return;
      }
      setPhase({ kind: 'uploading', title: payload.title, done: 0, total: 0 });
      await uploadQuickShare(
        invite,
        payload,
        (done, total) => setPhase({ kind: 'uploading', title: payload.title, done, total }),
        controller.signal
      );
      if (!controller.signal.aborted) onUploaded(payload.title);
    } catch (err: unknown) {
      if (!controller.signal.aborted) {
        setPhase({ kind: 'error', message: err instanceof Error ? err.message : 'No se pudo enviar a la PC.' });
      }
    }
  };

  const filteredEvents = useMemo(
    () =>
      events.filter(
        (ev) => !needle || ev.title.toLowerCase().includes(needle) || (ev.subjectId ? subjectNameMap.get(ev.subjectId) ?? '' : '').toLowerCase().includes(needle)
      ),
    [events, needle, subjectNameMap]
  );

  const filteredSubjects = useMemo(
    () =>
      activeSubjects.filter(
        (s) => !needle || s.name.toLowerCase().includes(needle) || (s.code ?? '').toLowerCase().includes(needle)
      ),
    [activeSubjects, needle]
  );

  const filteredProfessors = useMemo(
    () =>
      professors.filter(
        (p) => !needle || p.name.toLowerCase().includes(needle) || (p.email ?? '').toLowerCase().includes(needle)
      ),
    [professors, needle]
  );

  const filteredNotes = useMemo(
    () =>
      notes.filter(
        (n) => !needle || n.title.toLowerCase().includes(needle) || (n.subjectId ? subjectNameMap.get(n.subjectId) ?? '' : '').toLowerCase().includes(needle)
      ),
    [notes, needle, subjectNameMap]
  );

  const filteredDocuments = useMemo(
    () =>
      documents.filter(
        (d) => !needle || d.name.toLowerCase().includes(needle) || (d.subjectId ? subjectNameMap.get(d.subjectId) ?? '' : '').toLowerCase().includes(needle)
      ),
    [documents, needle, subjectNameMap]
  );

  return (
    <Modal
      isOpen
      onClose={handleClose}
      title={invite.deviceName ? `Enviar a ${invite.deviceName}` : 'Enviar a tu PC'}
      maxWidth="md"
    >
      <div className="space-y-3">
        {phase.kind === 'pick' && (
          <>
            <p className="text-xs text-[var(--color-md-on-surface-variant)]">
              Elige qué quieres enviar a tu computadora. Se agregará sin borrar su agenda.
            </p>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    category === cat.id
                      ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                      : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {category !== 'schedule' && (
              <label className="relative block">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-md-on-surface-variant)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar…"
                  className="w-full rounded-xl border border-[var(--color-md-outline-variant)]/60 bg-[var(--color-md-surface-container)] py-2 pr-3 pl-9 text-sm text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
                />
              </label>
            )}

            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-0.5">
              {category === 'schedule' && (
                <PickerRow
                  icon={<Calendar className="h-4 w-4" />}
                  title="Enviar horario completo"
                  subtitle={`${activeSubjects.length} materias`}
                  onClick={() => void runUpload(buildSchedulePayload)}
                />
              )}

              {category === 'agenda' &&
                (filteredEvents.length === 0 ? (
                  <EmptyHint text="No hay eventos para mostrar." />
                ) : (
                  filteredEvents.map((ev) => (
                    <PickerRow
                      key={ev.id}
                      icon={<Calendar className="h-4 w-4" />}
                      title={ev.title}
                      subtitle={[ev.date, subjectOf(ev.subjectId)?.name].filter(Boolean).join(' · ')}
                      subject={subjectOf(ev.subjectId)}
                      onClick={() => void runUpload(() => buildTargetPayload({ kind: 'event', event: ev }))}
                    />
                  ))
                ))}

              {category === 'subjects' &&
                (filteredSubjects.length === 0 ? (
                  <EmptyHint text="No hay materias activas." />
                ) : (
                  filteredSubjects.map((s) => (
                    <PickerRow
                      key={s.id}
                      icon={<SubjectBadge icon={s.icon} color={s.color} size="md" />}
                      title={s.name}
                      subtitle={s.code ?? 'Materia'}
                      onClick={() => void runUpload(() => buildTargetPayload({ kind: 'subject', subject: s }))}
                    />
                  ))
                ))}

              {category === 'professors' &&
                (filteredProfessors.length === 0 ? (
                  <EmptyHint text="No hay docentes guardados." />
                ) : (
                  filteredProfessors.map((p) => (
                    <PickerRow
                      key={p.id}
                      icon={<UserRound className="h-4 w-4" />}
                      title={p.name}
                      subtitle={p.email ?? 'Docente'}
                      onClick={() => void runUpload(() => buildTargetPayload({ kind: 'professor', professor: p }))}
                    />
                  ))
                ))}

              {category === 'notes' &&
                (filteredNotes.length === 0 ? (
                  <EmptyHint text="No hay apuntes guardados." />
                ) : (
                  filteredNotes.map((n) => (
                    <PickerRow
                      key={n.id}
                      icon={<FileText className="h-4 w-4" />}
                      title={n.title.trim() || 'Apunte sin título'}
                      subtitle={subjectOf(n.subjectId)?.name ?? 'Personal'}
                      subject={subjectOf(n.subjectId)}
                      onClick={() => void runUpload(() => buildTargetPayload({ kind: 'note', note: n }))}
                    />
                  ))
                ))}

              {category === 'documents' &&
                (filteredDocuments.length === 0 ? (
                  <EmptyHint text="No hay archivos ni enlaces guardados." />
                ) : (
                  filteredDocuments.map((d) => (
                    <PickerRow
                      key={d.id}
                      icon={d.isExternalLink ? <Link2 className="h-4 w-4" /> : <Paperclip className="h-4 w-4" />}
                      title={d.name}
                      subject={subjectOf(d.subjectId)}
                      subtitle={[subjectOf(d.subjectId)?.name, d.isExternalLink ? 'Enlace' : d.fileExtension?.toUpperCase()]
                        .filter(Boolean)
                        .join(' · ')}
                      onClick={() => void runUpload(() => buildTargetPayload({ kind: 'document', document: d }))}
                    />
                  ))
                ))}
            </div>
          </>
        )}

        {phase.kind === 'uploading' && (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--color-md-primary)]" aria-hidden="true" />
            <p className="text-sm font-bold text-[var(--color-md-on-surface)]">Enviando «{phase.title}»…</p>
            {phase.total > 0 && (
              <>
                <p className="text-xs text-[var(--color-md-on-surface-variant)]">
                  Bloque {phase.done} de {phase.total}
                </p>
                <div className="h-2 w-full max-w-[240px] overflow-hidden rounded-full bg-[var(--color-md-surface-container-high)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-md-primary)] transition-[width] duration-150"
                    style={{ width: `${Math.round((phase.done / phase.total) * 100)}%` }}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {phase.kind === 'error' && (
          <AlertBanner tone="error" size="md">
            {phase.message}
          </AlertBanner>
        )}

        <ModalActions>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            {phase.kind === 'uploading' ? 'Cancelar' : 'Cerrar'}
          </button>
          {phase.kind === 'error' && (
            <button
              type="button"
              onClick={() => setPhase({ kind: 'pick' })}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--color-md-primary)] px-5 text-sm font-bold text-[var(--color-md-on-primary)]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Volver a elegir
            </button>
          )}
        </ModalActions>
      </div>
    </Modal>
  );
};

const PickerRow: React.FC<{ icon: React.ReactNode; title: string; subtitle?: string; subject?: Subject; onClick: () => void }> = ({
  icon,
  title,
  subtitle,
  subject,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="flex min-h-[52px] w-full items-center gap-3 rounded-xl bg-[var(--color-md-surface-container)] px-3 py-2 text-left transition-colors hover:bg-[var(--color-md-surface-container-high)]"
  >
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
      {icon}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-semibold text-[var(--color-md-on-surface)]">{title}</span>
      {subtitle && <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]"><SubjectText text={subtitle} subjects={[subject]} /></span>}
    </span>
    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
  </button>
);

const EmptyHint: React.FC<{ text: string }> = ({ text }) => (
  <p className="py-6 text-center text-xs text-[var(--color-md-on-surface-variant)]">{text}</p>
);
