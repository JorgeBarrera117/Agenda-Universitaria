import React from 'react';
import type { Editor } from '@tiptap/react';
import { Check, X, Unlink } from 'lucide-react';
import { Button } from '../../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../../shared/components/Modal';
import { applyLinkDraft, type LinkDraft } from '../../utils/editorLink';

interface LinkDialogProps {
  editor: Editor;
  /** Enlace en edición: null = cuadro cerrado. */
  linkDraft: LinkDraft | null;
  setLinkDraft: (draft: LinkDraft | null) => void;
}

/** Cuadro del enlace: dirección (y el texto, si no había nada seleccionado). Vaciar la dirección lo quita. */
export const LinkDialog: React.FC<LinkDialogProps> = ({ editor, linkDraft, setLinkDraft }) => (
  <Modal isOpen={linkDraft !== null} onClose={() => setLinkDraft(null)} title={editor.isActive('link') ? 'Editar enlace' : 'Agregar enlace'} maxWidth="sm">
    {linkDraft && (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setLinkDraft(null);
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
            className="mt-1 h-11 w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-3 text-sm font-medium text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
          />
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
        <ModalActions>
          {editor.isActive('link') && (
            <Button icon={<Unlink className="h-4 w-4" aria-hidden="true" />}
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setLinkDraft(null);
                editor.chain().focus().extendMarkRange('link').unsetLink().run();
              }}
            >
              Quitar enlace
            </Button>
          )}
          <Button icon={<X className="h-4 w-4" aria-hidden="true" />} type="button" variant="outline" size="sm" onClick={() => setLinkDraft(null)}>
            Cancelar
          </Button>
          <Button icon={<Check className="h-4 w-4" aria-hidden="true" />} type="submit" variant="primary" size="sm">
            Listo
          </Button>
        </ModalActions>
      </form>
    )}
  </Modal>
);
