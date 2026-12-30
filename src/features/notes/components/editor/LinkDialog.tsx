import React, { useState } from 'react';
import type { Editor } from '@tiptap/react';
import { Check, ExternalLink, X, Unlink } from 'lucide-react';
import { Button } from '../../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../../shared/components/Modal';
import { applyLinkDraft, type LinkDraft } from '../../utils/editorLink';
import { looksLikeLink, normalizeLinkUrl } from '../../utils/editorText';

interface LinkDialogProps {
  editor: Editor;
  /** Enlace en edición: null = cuadro cerrado. */
  linkDraft: LinkDraft | null;
  setLinkDraft: (draft: LinkDraft | null) => void;
}

/** Cuadro del enlace: dirección (y el texto, si no había nada seleccionado). Vaciar la dirección lo quita. */
export const LinkDialog: React.FC<LinkDialogProps> = ({ editor, linkDraft, setLinkDraft }) => {
  const [checked, setChecked] = useState(false);
  const editing = editor.isActive('link');
  const url = linkDraft?.url.trim() ?? '';
  const invalid = url !== '' && !looksLikeLink(url);
  const close = () => {
    setChecked(false);
    setLinkDraft(null);
  };
  return (
  <Modal isOpen={linkDraft !== null} onClose={close} title={editing ? 'Editar enlace' : 'Agregar enlace'} maxWidth="sm">
    {linkDraft && (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (invalid) {
            setChecked(true);
            return;
          }
          close();
          applyLinkDraft(editor, linkDraft);
        }}
        noValidate
        className="space-y-3"
      >
        <label className="block text-xs font-bold text-[var(--color-md-on-surface-variant)]">
          Dirección
          <input
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            value={linkDraft.url}
            onChange={(event) => setLinkDraft({ ...linkDraft, url: event.target.value })}
            placeholder="ejemplo.com o https://…"
            aria-invalid={checked && invalid}
            aria-describedby={checked && invalid ? 'note-link-error' : undefined}
            className="mt-1 h-11 w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-3 text-sm font-medium text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
          />
          {checked && invalid && (
            <span id="note-link-error" role="alert" className="mt-1 block font-medium text-[var(--color-md-error)]">
              Eso no parece una dirección. Escríbela como «ejemplo.com».
            </span>
          )}
        </label>
        {linkDraft.needsText && (
          <label className="block text-xs font-bold text-[var(--color-md-on-surface-variant)]">
            Texto que se verá (opcional)
            <input
              type="text"
              value={linkDraft.text}
              onChange={(event) => setLinkDraft({ ...linkDraft, text: event.target.value })}
              placeholder="Si lo dejas vacío, se verá la dirección"
              className="mt-1 h-11 w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-3 text-sm font-medium text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
            />
          </label>
        )}
        {editing && url !== '' && !invalid && (
          <a
            href={normalizeLinkUrl(url) ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container)]"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Abrir el enlace
          </a>
        )}
        <ModalActions>
          {editing && (
            <Button icon={<Unlink className="h-4 w-4" aria-hidden="true" />}
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                close();
                editor.chain().focus().extendMarkRange('link').unsetLink().run();
              }}
            >
              Quitar enlace
            </Button>
          )}
          <Button icon={<X className="h-4 w-4" aria-hidden="true" />} type="button" variant="outline" size="sm" onClick={close}>
            Cancelar
          </Button>
          <Button icon={<Check className="h-4 w-4" aria-hidden="true" />} type="submit" variant="primary" size="sm" disabled={url === ''}>
            {editing ? 'Guardar' : 'Agregar'}
          </Button>
        </ModalActions>
      </form>
    )}
  </Modal>
  );
};
