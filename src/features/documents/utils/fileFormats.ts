import { File, FileText, Link, Presentation, Table, type LucideIcon } from 'lucide-react';

/** Cómo se reconoce un archivo de un vistazo: su color, su ícono y su nombre corto. */
export interface FileFormat {
  color: string;
  Icon: LucideIcon;
  label: string;
}

/** Colores de cada programa (Word azul, PDF rojo…): son su marca, no los de la paleta de la app. */
export function fileFormatOf(extension: string, isLink = false): FileFormat {
  if (isLink) return { color: '#00639B', Icon: Link, label: 'Enlace' };
  const ext = extension.toLowerCase();
  switch (ext) {
    case 'pdf':
      return { color: '#D9381E', Icon: FileText, label: 'PDF' };
    case 'doc':
    case 'docx':
      return { color: '#185ABD', Icon: FileText, label: 'Word' };
    case 'ppt':
    case 'pptx':
      return { color: '#D04423', Icon: Presentation, label: 'Presentación' };
    case 'xls':
    case 'xlsx':
      return { color: '#107C41', Icon: Table, label: 'Excel' };
    default:
      return { color: '#5E6B7A', Icon: File, label: ext && ext !== 'bin' ? ext.toUpperCase() : 'Archivo' };
  }
}
