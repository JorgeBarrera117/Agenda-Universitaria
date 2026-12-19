/**
 * Metadatos de un archivo o enlace guardado en la Biblioteca de una materia (Dexie v10, ADR 049).
 * El binario (`Blob`) vive aparte en la base IndexedDB `AgendaDocsCacheDB`.
 */
export interface SubjectDocumentRecord {
  id: string;
  subjectId: string;
  name: string;
  fileExtension: string;
  mimeType: string;
  sizeBytes?: number;
  createdAt: string;
  isExternalLink?: boolean;
  externalUrl?: string;
}
