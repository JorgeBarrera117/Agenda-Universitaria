import React, { useMemo, useState } from 'react';
import { Link2, Save, X } from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useSubjectDocuments } from '../../subjects/hooks/useSubjectDocuments';
import { isSafeHttpUrl, type LinkSharePackage } from '../services/eventAndLinkFormat';

interface ImportLinkModalProps {
  sharePackage: LinkSharePackage;
  onClose: () => void;
  onImported: (result: { name: string; subjectName: string }) => void;
}

/** Vista previa e importación aditiva de un enlace recibido (`agenda_link`). */
export const ImportLinkModal: React.FC<ImportLinkModalProps> = ({ sharePackage, onClose, onImported }) => {
  const { subjects } = useSubjects();
  const { addExternalLink } = useSubjectDocuments();

  const activeSubjects = useMemo(() => subjects.filter((s) => !s.isArchived), [subjects]);
  const suggestedId = useMemo(() => {
    if (!sharePackage.subjectName) return activeSubjects[0]?.id ?? '';
    const norm = sharePackage.subjectName.trim().toLowerCase();
    return activeSubjects.find((s) => s.name.trim().toLowerCase() === norm)?.id ?? activeSubjects[0]?.id ?? '';
  }, [activeSubjects, sharePackage.subjectName]);

  const [subjectChoice, setSubjectChoice] = useState<string | null>(null);
  const selectedId = subjectChoice !== null ? subjectChoice : suggestedId;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urlValid = isSafeHttpUrl(sharePackage.url);

  const handleSave = async () => {
    if (saving || !urlValid) return;
    const targetSubject = activeSubjects.find((s) => s.id === selectedId);
    if (!targetSubject) {
      setError('Crea primero una materia para guardar el enlace en la Biblioteca.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await addExternalLink(targetSubject.id, sharePackage.name, sharePackage.url);
      onImported({ name: sharePackage.name, subjectName: targetSubject.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el enlace.');
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Guardar enlace en Biblioteca" maxWidth="md">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl bg-[var(--color-md-surface-container)] p-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
            <Link2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-11px font-bold uppercase tracking-wide text-[var(--color-md-primary)]">Enlace web</p>
            <p className="break-words text-sm font-bold text-[var(--color-md-on-surface)]">{sharePackage.name}</p>
            <p className="break-all text-xs text-[var(--color-md-on-surface-variant)]">{sharePackage.url}</p>
          </div>
        </div>

        {activeSubjects.length > 0 ? (
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-md-on-surface)]">
              Guardar en materia{sharePackage.subjectName ? ` (original: ${sharePackage.subjectName})` : ''}
            </span>
            <select
              value={selectedId}
              onChange={(e) => setSubjectChoice(e.target.value)}
              className="w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] px-3 py-2.5 text-sm text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
            >
              {activeSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">
            Aún no tienes materias activas. Crea una para guardar este enlace.
          </p>
        )}

        {!urlValid && (
          <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
            El enlace no usa un protocolo web seguro (`http://` o `https://`).
          </p>
        )}

        {error && (
          <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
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
            onClick={() => void handleSave()}
            disabled={saving || !urlValid || activeSubjects.length === 0}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--color-md-primary)] px-5 text-sm font-bold text-[var(--color-md-on-primary)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Guardar enlace
          </button>
        </ModalActions>
      </div>
    </Modal>
  );
};
