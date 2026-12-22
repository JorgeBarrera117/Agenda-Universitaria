import React from 'react';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { attachmentsLabel } from '../utils/noteListHelpers';
import type { Note } from '../types';

interface DeleteNoteDialogProps {
  note: Note | null;
  photos: number;
  voices: number;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

/** La misma pregunta en la lista y en el lector: dice qué se va con el apunte. Después se puede deshacer. */
export const DeleteNoteDialog: React.FC<DeleteNoteDialogProps> = ({ note, photos, voices, onConfirm, onCancel }) => {
  const attachments = attachmentsLabel(photos, voices);
  return (
    <ConfirmDialog isOpen={note !== null} title="¿Eliminar apunte?" confirmLabel="Eliminar" onConfirm={onConfirm} onCancel={onCancel}>
      Se eliminará <strong>{note?.title || 'este apunte'}</strong>
      {attachments && ` con ${attachments}`}.
    </ConfirmDialog>
  );
};
