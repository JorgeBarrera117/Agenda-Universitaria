import React, { useRef, useState } from 'react';
import { ArrowUpRight, FilePlus2, FolderOpen, Link as LinkIcon, Loader2, Save, Share2, Trash2, X } from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { Button } from '../../../shared/components/atoms';
import { FormField, formInputClass } from '../../../shared/components/form';
import { formatBytes } from '../../../shared/utils/formatBytes';
import { fillWithInk } from '../../../shared/utils/ink';
import { fileFormatOf } from '../../documents/utils/fileFormats';
import { SubjectBadge } from './SubjectIcon';
import { normalizeWebUrl, useSubjectDocuments, type SubjectDocumentItem } from '../hooks/useSubjectDocuments';
import type { Subject } from '../types';

interface SubjectDocumentsModalProps {
  subject: Subject | null;
  isOpen: boolean;
  onClose: () => void;
}

interface Notice {
  text: string;
  variant?: 'error';
  action?: ToastAction;
}

const LINK_FORM_ID = 'subject-link-form';

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

const addedOn = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Archivos y enlaces de una materia, sin salir de ella. Tocar una fila la abre y el resto va en ⋮, como en
 * las demás listas (ley de Jacob); agregar queda abajo, junto al pulgar (ley de Fitts).
 */
export const SubjectDocumentsModal: React.FC<SubjectDocumentsModalProps> = ({ subject, isOpen, onClose }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const { documents, addLocalDocument, addExternalLink, openDocument, shareDocument, deleteDocument } = useSubjectDocuments(subject?.id);

  const [isAddingLink, setIsAddingLink] = useState(false);
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [toDelete, setToDelete] = useState<SubjectDocumentItem | null>(null);

  if (!subject) return null;

  // Lo último que se agregó, arriba: es lo que se acaba de buscar
  const sorted = [...documents].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const closeLinkForm = () => {
    setIsAddingLink(false);
    setLinkName('');
    setLinkUrl('');
    setUrlError(null);
  };

  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (files.length === 0) return;
    setIsAdding(true);
    try {
      for (const file of files) await addLocalDocument(subject.id, file);
    } catch (error) {
      setNotice({ text: messageOf(error, 'No se pudo agregar el archivo.'), variant: 'error' });
    } finally {
      setIsAdding(false);
    }
  };

  const handleSaveLink = async (event: React.FormEvent) => {
    event.preventDefault();
    const url = normalizeWebUrl(linkUrl);
    if (!url) {
      setUrlError(linkUrl.trim() ? 'Esa dirección no es un enlace web. Cópiala desde el navegador.' : 'Pega la dirección del enlace.');
      urlRef.current?.focus();
      return;
    }
    try {
      // Sin nombre sirve el del sitio (ley de Postel): «drive.google.com»
      await addExternalLink(subject.id, linkName.trim() || new URL(url).hostname.replace(/^www\./, ''), url);
      closeLinkForm(); // Sin aviso: el enlace nuevo ya se ve, arriba de la lista
    } catch (error) {
      setUrlError(messageOf(error, 'No se pudo guardar el enlace.'));
    }
  };

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    try {
      await action();
    } catch (error) {
      setNotice({ text: messageOf(error, fallback), variant: 'error' });
    }
  };

  const handleOpen = async (doc: SubjectDocumentItem) => {
    if (openingId) return;
    setOpeningId(doc.id);
    await run(() => openDocument(doc), 'No se pudo abrir el archivo.');
    setOpeningId(null);
  };

  const handleDelete = async (doc: SubjectDocumentItem) => {
    const undo = await deleteDocument(doc.id);
    setToDelete(null);
    setNotice({
      text: doc.isExternalLink ? 'Enlace eliminado.' : 'Archivo eliminado.',
      action: undo && { label: 'Deshacer', onClick: () => void undo() },
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Archivos de la materia" maxWidth="lg">
      <div className="space-y-4">
        <p className="flex min-w-0 items-center gap-2 text-13px text-[var(--color-md-on-surface-variant)]">
          <SubjectBadge icon={subject.icon} color={subject.color} size="select" />
          <span className="min-w-0 truncate">
            <span className="font-bold text-[var(--color-md-on-surface)]">{subject.name}</span>
            {sorted.length > 0 && ` · ${sorted.length} ${sorted.length === 1 ? 'archivo' : 'archivos'}`}
          </span>
        </p>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*"
          onChange={(event) => void handleFiles(event)}
          className="hidden"
        />

        {isAddingLink ? (
          <form id={LINK_FORM_ID} onSubmit={(event) => void handleSaveLink(event)} noValidate className="space-y-3">
            <FormField htmlFor="subject-link-url" label="Dirección del enlace" required error={urlError}>
              <input
                ref={urlRef}
                id="subject-link-url"
                type="url"
                inputMode="url"
                autoFocus
                value={linkUrl}
                aria-invalid={urlError ? true : undefined}
                aria-describedby={urlError ? 'subject-link-url-error' : undefined}
                onChange={(event) => {
                  setLinkUrl(event.target.value);
                  if (urlError) setUrlError(null);
                }}
                placeholder="Ej.: https://drive.google.com/…"
                className={formInputClass}
              />
            </FormField>
            <FormField htmlFor="subject-link-name" label="Nombre" hint="Si lo dejas vacío, se usa el nombre del sitio.">
              <input
                id="subject-link-name"
                type="text"
                value={linkName}
                onChange={(event) => setLinkName(event.target.value)}
                placeholder="Ej.: Diapositivas del curso"
                className={formInputClass}
              />
            </FormField>
          </form>
        ) : sorted.length === 0 ? (
          <div className="px-4 py-6 text-center">
            <div
              aria-hidden="true"
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]"
            >
              <FolderOpen className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-[var(--color-md-on-surface)]">Aún no hay archivos</h3>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">
              Guarda aquí las guías, presentaciones o enlaces de esta materia para abrirlos con un toque, también sin internet.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {sorted.map((doc) => {
              const { color, Icon, label } = fileFormatOf(doc.fileExtension, doc.isExternalLink);
              const isOpening = openingId === doc.id;
              return (
                <li key={doc.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isOpening}
                    onClick={() => void handleOpen(doc)}
                    aria-label={`Abrir ${doc.name}, ${label}`}
                    className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-3xl bg-[var(--color-md-on-surface)]/[0.05] p-2 pr-3 text-left transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/[0.09] active:scale-[0.98] disabled:opacity-60"
                  >
                    <span aria-hidden="true" style={fillWithInk(color)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
                      {isOpening ? <Loader2 className="h-5 w-5 animate-spin" /> : <Icon className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 break-words text-sm font-bold leading-snug text-[var(--color-md-on-surface)]">{doc.name}</span>
                      <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">
                        {[label, doc.sizeBytes ? formatBytes(doc.sizeBytes) : '', addedOn(doc.createdAt)].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </button>
                  <M3KebabMenu
                    ariaLabel={`Opciones de ${doc.name}`}
                    title={doc.name}
                    subtitle={subject.name}
                    accent={subject.color}
                    items={[
                      { id: 'open', label: 'Abrir', icon: <ArrowUpRight className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />, onClick: () => void handleOpen(doc) },
                      {
                        id: 'share',
                        label: 'Compartir',
                        icon: <Share2 className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
                        onClick: () => void run(() => shareDocument(doc), 'No se pudo compartir el archivo.'),
                      },
                      { id: 'delete', label: 'Eliminar', icon: <Trash2 className="h-3.5 w-3.5" />, variant: 'destructive', onClick: () => setToDelete(doc) },
                    ]}
                  />
                </li>
              );
            })}
          </ul>
        )}

        <ModalActions className="[&>button]:whitespace-nowrap">
          {isAddingLink ? (
            <>
              <Button type="button" variant="ghost" size="sm" icon={<X className="h-4 w-4" aria-hidden="true" />} onClick={closeLinkForm}>
                Cancelar
              </Button>
              <Button type="submit" form={LINK_FORM_ID} variant="primary" size="sm" icon={<Save className="h-4 w-4" aria-hidden="true" />}>
                Guardar
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="ghost" size="sm" icon={<LinkIcon className="h-4 w-4" aria-hidden="true" />} aria-label="Agregar enlace" onClick={() => setIsAddingLink(true)}>
                Enlace
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={isAdding}
                icon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />}
                onClick={() => fileInputRef.current?.click()}
              >
                Agregar archivo
              </Button>
            </>
          )}
        </ModalActions>
      </div>

      <ConfirmDialog
        isOpen={toDelete !== null}
        title={toDelete?.isExternalLink ? '¿Eliminar el enlace?' : '¿Eliminar el archivo?'}
        confirmLabel="Eliminar"
        onConfirm={() => (toDelete ? handleDelete(toDelete) : undefined)}
        onCancel={() => setToDelete(null)}
      >
        {toDelete?.isExternalLink ? (
          <>
            Se quitará <strong>{toDelete.name}</strong> de esta materia. La página web no cambia.
          </>
        ) : (
          <>
            Se quitará <strong>{toDelete?.name}</strong> de la app. Si lo tienes guardado en el dispositivo, ahí no cambia.
          </>
        )}
      </ConfirmDialog>

      <ContextualToast
        message={notice?.text ?? null}
        variant={notice?.variant}
        action={notice?.action}
        // Por encima de los botones de la hoja, para no taparlos
        bottomOffset="nav"
        onClose={() => setNotice(null)}
      />
    </Modal>
  );
};
