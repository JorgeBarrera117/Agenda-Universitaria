import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CopyPlus, FileText, LoaderCircle, Save, Check, X } from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { M3Select } from '../../../shared/components/M3Select';
import { sortActiveSubjects } from '../../subjects/utils/subjectOrder';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { documentRepository } from '../../subjects/repositories/documentRepository';
import { formatRoomBytes, saveRoomDocument, suggestDocumentSubject } from '../services/roomItems';
import type { RoomReceivedItem } from '../types/room';
import { ROOM_FILLED_BUTTON, ROOM_TONAL_BUTTON } from './roomStyles';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';

interface RoomDocumentSaveModalProps {
  item: RoomReceivedItem;
  onClose: () => void;
  /** alreadyHad: el estudiante ya tenía el mismo archivo y decidió no duplicarlo. */
  onSaved: (result: { subjectName: string; alreadyHad: boolean }) => void;
}

/**
 * Guardar un archivo recibido en la Biblioteca: propone la materia de origen si existe con el
 * mismo nombre y avisa si ese archivo (mismo nombre y tamaño) ya está en la materia elegida.
 */
export const RoomDocumentSaveModal: React.FC<RoomDocumentSaveModalProps> = ({ item, onClose, onSaved }) => {
  const payload = item.meta;
  const { subjects } = useSubjects();
  const current = useMemo(() => sortActiveSubjects(subjects), [subjects]);
  const [subjectId, setSubjectId] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedId = subjectId || suggestDocumentSubject(current, payload.subjectName)?.id || current[0]?.id || '';
  const selected = current.find((s) => s.id === selectedId);
  const sizeBytes = item.blob.size;
  const fileName = payload.fileName || payload.title;
  const duplicate = useLiveQuery(
    () =>
      selectedId
        ? documentRepository.queryBySubject(selectedId).then((docs) => {
            const wanted = fileName.trim().toLowerCase();
            return docs.find((d) => !d.isExternalLink && d.name.trim().toLowerCase() === wanted && d.sizeBytes === sizeBytes);
          })
        : undefined,
    [selectedId, fileName, sizeBytes],
    undefined
  );

  const save = async () => {
    if (!selected || saving) return;
    setSaving(true);
    setError(null);
    try {
      await saveRoomDocument(item, selected.id);
      onSaved({ subjectName: selected.name, alreadyHad: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el archivo.');
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Guardar archivo" maxWidth="md">
      <div className="flex items-start gap-3 rounded-2xl bg-[var(--color-md-surface-container-high)] p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
          <FileText className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block break-words text-sm font-bold text-[var(--color-md-on-surface)]">{fileName}</span>
          <span className="block text-xs text-[var(--color-md-on-surface-variant)]">
            {formatRoomBytes(sizeBytes)}
            {payload.subjectName ? ` · de ${payload.subjectName}` : ''}
          </span>
        </span>
      </div>

      {current.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--color-md-on-surface-variant)]">Los archivos se guardan dentro de una materia y aún no tienes ninguna. Crea una en Materias: el archivo sigue aquí mientras la sala esté abierta.</p>
      ) : (
        <>
          <M3Select
            className="mt-4"
            label="Materia"
            value={selectedId}
            onChange={setSubjectId}
            options={current.map((s) => ({ value: s.id, label: s.name, icon: <SubjectBadge icon={s.icon} color={s.color} size="select" /> }))}
          />

          {duplicate && (
            <AlertBanner tone="warning" className="mt-3">
              Ya tienes este archivo en {selected?.name}. Puedes dejarlo así o guardar una copia.
            </AlertBanner>
          )}
          {error && (
            <AlertBanner tone="error" className="mt-3">
              {error}
            </AlertBanner>
          )}
        </>
      )}

      <ModalActions layout="stack">
        {duplicate ? (
          <>
            <button type="button" className={ROOM_TONAL_BUTTON} disabled={saving} onClick={() => void save()}>
              <CopyPlus aria-hidden="true" />
              Guardar como copia
            </button>
            <button type="button" className={ROOM_FILLED_BUTTON} onClick={() => selected && onSaved({ subjectName: selected.name, alreadyHad: true })}><Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              Ya lo tengo
            </button>
          </>
        ) : (
          <>
            <button type="button" className={ROOM_TONAL_BUTTON} onClick={onClose}><X className="h-4 w-4 shrink-0" aria-hidden="true" />
              Cancelar
            </button>
            <button type="button" className={ROOM_FILLED_BUTTON} disabled={!selected || saving} onClick={() => void save()}>
              {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
              Guardar
            </button>
          </>
        )}
      </ModalActions>
    </Modal>
  );
};
