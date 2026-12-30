import type { Editor } from '@tiptap/react';
import { looksLikeLink, normalizeLinkUrl } from './editorText';

/** Enlace en edición: la dirección y, si no había texto seleccionado, el que se verá. */
export interface LinkDraft {
  url: string;
  text: string;
  needsText: boolean;
}

/** Lo que muestra el cuadro del enlace al abrirse (si el cursor está en un enlace, para editarlo). */
export function readLinkDraft(editor: Editor): LinkDraft {
  const href: unknown = editor.getAttributes('link').href;
  // Si lo seleccionado ya es una dirección, no hay que volver a escribirla
  const { from, to } = editor.state.selection;
  const selected = editor.state.doc.textBetween(from, to, ' ').trim();
  const needsText = editor.state.selection.empty && !editor.isActive('link');
  return { url: typeof href === 'string' ? href : looksLikeLink(selected) ? selected : '', text: '', needsText };
}

/** Aplica el enlace del cuadro; con la dirección vacía, lo quita. */
export function applyLinkDraft(editor: Editor, linkDraft: LinkDraft): void {
  const chain = () => editor.chain().focus();
  const href = normalizeLinkUrl(linkDraft.url);
  if (!href) {
    chain().extendMarkRange('link').unsetLink().run();
    return;
  }
  if (linkDraft.needsText) {
    // Sin texto seleccionado: se escribe el texto (o la dirección) ya enlazado
    const text = linkDraft.text.trim() || href.replace(/^(mailto:|tel:)/i, '');
    chain().insertContent({ type: 'text', text, marks: [{ type: 'link', attrs: { href } }] }).run();
  } else {
    chain().extendMarkRange('link').setLink({ href }).run();
  }
}
