import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { SubjectDocumentItem } from '../../subjects/hooks/useSubjectDocuments';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/atoms';
import { FormField, formInputClass } from '../../../shared/components/form';
import { baseNameOf, renamedFile } from '../utils/fileNames';

interface DeleteDocumentDialogProps {
  document: SubjectDocumentItem | null;
  onConfirm: (doc: SubjectDocumentItem) => Promise<void>;
  onCancel: () => void;
}

/** La misma pregunta en Archivos, en la ficha y en «Archivos de la materia». Después se puede deshacer. */
export const DeleteDocumentDialog: React.FC<DeleteDocumentDialogProps> = ({ document: doc, onConfirm, onCancel }) => (
  <ConfirmDialog
    isOpen={doc !== null}
    title={doc?.isExternalLink ? '¿Eliminar el enlace?' : '¿Eliminar el archivo?'}
    confirmLabel="Eliminar"
    onConfirm={() => (doc ? onConfirm(doc) : undefined)}
    onCancel={onCancel}
  >
    Se eliminará <strong>{doc?.name}</strong> de la app.{' '}
    {doc?.isExternalLink ? 'La página web no cambia.' : 'Si lo tienes guardado en el dispositivo, ahí no cambia.'}
  </ConfirmDialog>
);

interface RenameDocumentDialogProps {
  document: SubjectDocumentItem | null;
  onRename: (doc: SubjectDocumentItem, name: string) => void;
  onClose: () => void;
}

export const RenameDocumentDialog: React.FC<RenameDocumentDialogProps> = ({ document: doc, onRename, onClose }) => (
  <Modal isOpen={doc !== null} onClose={onClose} title="Cambiar nombre" maxWidth="md">
    {doc && <RenameForm key={doc.id} document={doc} onRename={onRename} onClose={onClose} />}
  </Modal>
);

const RenameForm: React.FC<RenameDocumentDialogProps & { document: SubjectDocumentItem }> = ({ document: doc, onRename, onClose }) => {
  const [name, setName] = useState(() => baseNameOf(doc.name, doc.fileExtension));
  const next = renamedFile(name, doc.name, doc.fileExtension);
  const keepsExtension = baseNameOf(doc.name, doc.fileExtension) !== doc.name;
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        onRename(doc, next);
      }}
    >
      <FormField
        htmlFor="document-name"
        label={doc.isExternalLink ? 'Nombre del enlace' : 'Nombre del archivo'}
        hint={keepsExtension ? `Se guardará con su terminación .${doc.fileExtension}` : undefined}
      >
        <input
          id="document-name"
          type="text"
          autoFocus
          maxLength={160}
          enterKeyHint="done"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ej.: Guía de límites"
          className={formInputClass}
        />
      </FormField>
      <ModalActions>
        <Button type="button" variant="ghost" size="sm" icon={<X className="h-4 w-4" aria-hidden="true" />} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={!name.trim()} icon={<Check className="h-4 w-4" aria-hidden="true" />}>
          Guardar
        </Button>
      </ModalActions>
    </form>
  );
};
