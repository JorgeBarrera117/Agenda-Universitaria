import { File, FileText, Image, Link, Presentation, Table, type LucideIcon } from 'lucide-react';

/** Grupo por el que se filtra en Archivos. */
export type FileKind = 'pdf' | 'slides' | 'docs' | 'sheets' | 'photos' | 'links' | 'other';

/** Cómo se reconoce un archivo de un vistazo: su color, su ícono y su nombre corto. */
export interface FileFormat {
  kind: FileKind;
  color: string;
  Icon: LucideIcon;
  label: string;
}

const PHOTO_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'bmp']);

/** Colores de cada programa (Word azul, PDF rojo…): son su marca, no los de la paleta de la app. */
export function fileFormatOf(extension: string, isLink = false): FileFormat {
  if (isLink) return { kind: 'links', color: '#00639B', Icon: Link, label: 'Enlace' };
  const ext = extension.toLowerCase();
  if (PHOTO_EXTENSIONS.has(ext)) return { kind: 'photos', color: '#7A4E9F', Icon: Image, label: 'Foto' };
  switch (ext) {
    case 'pdf':
      return { kind: 'pdf', color: '#D9381E', Icon: FileText, label: 'PDF' };
    case 'doc':
    case 'docx':
      return { kind: 'docs', color: '#185ABD', Icon: FileText, label: 'Word' };
    case 'ppt':
    case 'pptx':
      return { kind: 'slides', color: '#D04423', Icon: Presentation, label: 'Presentación' };
    case 'xls':
    case 'xlsx':
      return { kind: 'sheets', color: '#107C41', Icon: Table, label: 'Excel' };
    case 'txt':
      return { kind: 'other', color: '#5E6B7A', Icon: FileText, label: 'Texto' };
    default:
      // «bin» y las extensiones larguísimas (un nombre sin punto) no le dicen nada a nadie
      return { kind: 'other', color: '#5E6B7A', Icon: File, label: ext && ext !== 'bin' && ext.length <= 5 ? ext.toUpperCase() : 'Archivo' };
  }
}
