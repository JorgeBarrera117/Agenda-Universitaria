import React, { useMemo, useState } from 'react';
import { CalendarDays, Check, Clock, ListChecks, MapPin, Plus, TriangleAlert, X } from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { AGENDA_TYPE_LABEL } from '../../agenda/types';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import { longDayLabel } from '../../agenda/utils/agendaDates';
import {
  findDuplicateAgendaEvent,
  toImportedEventDto,
  type AgendaEventSharePackage,
} from '../services/eventAndLinkFormat';

interface ImportAgendaEventModalProps {
  sharePackage: AgendaEventSharePackage;
  onClose: () => void;
  onImported: (result: { title: string; id: string }) => void;
}

/** Vista previa e importación aditiva de un evento `.agevent` o recibido por QR `agenda-share://v1`. */
export const ImportAgendaEventModal: React.FC<ImportAgendaEventModalProps> = ({
  sharePackage,
  onClose,
  onImported,
}) => {
  const { subjects } = useSubjects();
  const { events, addEvent } = useAgenda();
  const { settings } = useAppSettings();
  const { payload } = sharePackage;

  const activeSubjects = useMemo(() => subjects.filter((s) => !s.isArchived), [subjects]);
  const suggestedSubjectId = useMemo(() => {
    if (!payload.subject) return '';
    const norm = payload.subject.trim().toLowerCase();
    return activeSubjects.find((s) => s.name.trim().toLowerCase() === norm)?.id ?? '';
  }, [activeSubjects, payload.subject]);

  const [subjectChoice, setSubjectChoice] = useState<string | null>(null);
  const selectedSubjectId = subjectChoice !== null ? subjectChoice : suggestedSubjectId;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const duplicate = useMemo(() => findDuplicateAgendaEvent(sharePackage, events), [sharePackage, events]);

  const handleImport = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const dto = toImportedEventDto(sharePackage, selectedSubjectId || undefined);
      const created = await addEvent(dto);
      onImported({ title: created.title, id: created.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el evento.');
      setSaving(false);
    }
  };

  const dateText =
    payload.endDate && payload.endDate > payload.date
      ? `Del ${longDayLabel(payload.date).toLowerCase()} al ${longDayLabel(payload.endDate).toLowerCase()}`
      : [
          longDayLabel(payload.date),
          payload.time ? formatClockTime(payload.time, settings.timeFormat) : undefined,
        ]
          .filter(Boolean)
          .join(' · ');

  return (
    <Modal isOpen onClose={onClose} title="Guardar evento en tu agenda" maxWidth="md">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl bg-[var(--color-md-surface-container)] p-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
            <AgendaTypeIcon type={payload.kind} className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-11px font-bold uppercase tracking-wide text-[var(--color-md-primary)]">
              {AGENDA_TYPE_LABEL[payload.kind]}
            </p>
            <p className="break-words text-sm font-bold text-[var(--color-md-on-surface)]">{payload.title}</p>
            <p className="flex items-center gap-1.5 text-xs text-[var(--color-md-on-surface-variant)]">
              {payload.time ? (
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{dateText}</span>
            </p>
            {payload.place && (
              <p className="flex items-center gap-1.5 text-xs text-[var(--color-md-on-surface-variant)]">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{payload.place}</span>
              </p>
            )}
            {payload.checklist && payload.checklist.length > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-[var(--color-md-on-surface-variant)]">
                <ListChecks className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {payload.checklist.length} {payload.checklist.length === 1 ? 'paso' : 'pasos'} (sin marcar)
                </span>
              </p>
            )}
          </div>
        </div>

        {payload.notes && (
          <p className="whitespace-pre-wrap break-words rounded-2xl bg-[var(--color-md-surface-container-high)]/60 px-3.5 py-2.5 text-xs text-[var(--color-md-on-surface-variant)]">
            {payload.notes}
          </p>
        )}

        {activeSubjects.length > 0 && (
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-md-on-surface)]">
              Materia{payload.subject ? ` (original: ${payload.subject})` : ''}
            </span>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSubjectChoice(e.target.value)}
              className="w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] px-3 py-2.5 text-sm text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
            >
              <option value="">Sin materia</option>
              {activeSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {duplicate && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl bg-[var(--color-md-warning-container)] p-3 text-xs text-[var(--color-md-on-warning-container)]"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Ya tienes un evento parecido ese día («{duplicate.title}»). Si lo agregas se creará una copia nueva sin borrar el actual.</span>
          </p>
        )}

        {error && (
          <p role="alert" className="text-xs font-semibold text-[var(--color-md-error)]">
            {error}
          </p>
        )}

        <ModalActions>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-surface-container)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void handleImport()}
            disabled={saving}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--color-md-primary)] px-5 text-sm font-bold text-[var(--color-md-on-primary)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
          >
            {saving ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            {duplicate ? 'Agregar de todos modos' : 'Agregar a mi agenda'}
          </button>
        </ModalActions>
      </div>
    </Modal>
  );
};
