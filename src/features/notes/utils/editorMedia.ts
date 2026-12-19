import type { Node as PMNode } from '@tiptap/pm/model';
import type { EditorView } from '@tiptap/pm/view';
import { isImageFile } from '../../../shared/utils/imageFormats';
import type { ImageCopyResult } from '../../../shared/utils/imageClipboard';
import { insertBlockNodeInView } from './editorInsert';

/** Foto copiada o cortada dentro del editor. */
export interface ImageClip {
  src: string;
  alt?: string;
}

/** Archivos de imagen de un pegado o arrastre (algunos WebView solo los exponen en items). */
export function imageFilesFrom(data: DataTransfer | null): File[] {
  if (!data) return [];
  // Los archivos vacíos (0 bytes) se descartan: no hay imagen que insertar
  const files = Array.from(data.files).filter((file) => isImageFile(file) && file.size > 0);
  if (files.length > 0) return files;
  return Array.from(data.items)
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null && file.size > 0);
}

/**
 * ¿El pegado trae una imagen del portapapeles de Android? Puede llegar como archivo, como lista
 * de URI o como el texto "content://…" del FileProvider, según la versión del WebView.
 */
export function pasteLooksLikeImage(data: DataTransfer | null): boolean {
  if (!data) return false;
  if (Array.from(data.items).some((item) => item.type.startsWith('image/'))) return true;
  if (data.types.includes('text/uri-list')) return true;
  return /^content:\/\/\S+$/i.test(data.getData('text/plain').trim());
}

/** Inserta una foto en la selección (o en `pos`, al soltar un arrastre) con el cursor debajo. */
export function insertImageInView(view: EditorView, src: string, alt: string, pos?: number): void {
  const imageType = view.state.schema.nodes.image;
  if (imageType) insertBlockNodeInView(view, imageType.create({ src, alt }), pos);
}

/** Bloques que se seleccionan enteros y tienen su propia barra de acciones. */
export type MediaKind = 'image' | 'voiceNote';

export function mediaKindOf(node: PMNode): MediaKind | null {
  return node.type.name === 'image' || node.type.name === 'voiceNote' ? node.type.name : null;
}

export const MEDIA_LABEL: Record<MediaKind, string> = { image: 'Imagen', voiceNote: 'Nota de voz' };

/** Aviso tras copiar/cortar: dice dónde quedó la foto y, si falló, por qué. */
export function copyNoticeText(verb: string, result: ImageCopyResult): string {
  return result.ok
    ? `Imagen ${verb}. Ya puedes pegarla en WhatsApp u otra app.`
    : `Imagen ${verb} solo en el apunte (${result.error ?? "error desconocido"}). Usa «Pegar imagen».`;
}
