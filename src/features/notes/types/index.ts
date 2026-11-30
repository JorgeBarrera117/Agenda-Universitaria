/** Formato del documento: 'apa' = normas APA 7 (fuente, interlineado, márgenes, sangría y títulos). */
export type NoteDocFormat = 'apa';

/** Tamaño de la hoja (Disposición › Tamaño). */
export type NotePaperSize = 'a4' | 'carta';
/** Márgenes (Disposición › Márgenes); con APA siempre son 2,54 cm. */
export type NoteMargins = 'normal' | 'estrecho' | 'moderado' | 'ancho';

/** Configuración de página del apunte (ver utils/pageSetup.ts). Sin valor = A4, márgenes normales. */
export interface NotePageSetup {
  size?: NotePaperSize;
  margins?: NoteMargins;
  /** Número de página en el pie de cada hoja. */
  pageNumbers?: boolean;
}

export interface Note {
  id: string;
  /** Materia del apunte; '' = apunte personal, sin materia (ver utils/personalNotes.ts). */
  subjectId: string;
  title: string;
  content: string; // Markdown
  tags: string[];
  /** Sin valor = formato normal de la app. */
  docFormat?: NoteDocFormat;
  /** Tamaño, márgenes y número de página (sin valor = lo de fábrica). */
  pageSetup?: NotePageSetup;
  createdAt: string;
  updatedAt: string;
}

export interface NoteImage {
  id: string;
  noteId: string;
  name: string;
  mimeType: string;
  blob: Blob;
  createdAt: string;
}

/** Nota de voz grabada dentro de un apunte (tabla noteAudios). */
export interface NoteAudio {
  id: string;
  noteId: string;
  name: string;
  /** p. ej. "audio/webm;codecs=opus" (Android/Chrome/Windows) o "audio/mp4" (Safari). */
  mimeType: string;
  blob: Blob;
  /** Medida al grabar: los WebM de MediaRecorder no traen la duración en sus metadatos. */
  durationMs: number;
  createdAt: string;
}

export type CreateNoteDTO = Omit<Note, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateNoteDTO = Partial<CreateNoteDTO>;
export type CreateNoteImageDTO = Omit<NoteImage, 'id' | 'createdAt'>;
