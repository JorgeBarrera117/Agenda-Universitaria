import type { SubjectDocumentRecord } from '../../subjects/types/document.ts';
import { comparableName } from '../../../shared/utils/comparableName.ts';
import { fileFormatOf, type FileKind } from './fileFormats.ts';

export type DocumentSort = 'newest' | 'oldest' | 'largest' | 'name';

/** Filtro de lo que quedó sin materia (se agregó así o su materia se eliminó). */
export const NO_SUBJECT = 'none';

interface SubjectInfo {
  name: string;
  code?: string;
}

interface DocumentQuery {
  text: string;
  /** 'all', NO_SUBJECT o el id de una materia. */
  subject: string;
  kind: FileKind | 'all';
  sort: DocumentSort;
}

/** Archivos que cumplen la búsqueda y los filtros, ordenados. Se busca por nombre, tipo y materia, sin tildes. */
export function listDocuments<T extends SubjectDocumentRecord>(
  documents: readonly T[],
  { text, subject, kind, sort }: DocumentQuery,
  subjectOf: (id: string) => SubjectInfo | undefined
): T[] {
  const words = comparableName(text).split(' ').filter(Boolean);
  const matches = documents.filter((doc) => {
    const info = subjectOf(doc.subjectId);
    if (subject === NO_SUBJECT ? info !== undefined : subject !== 'all' && doc.subjectId !== subject) return false;
    const format = fileFormatOf(doc.fileExtension, doc.isExternalLink);
    if (kind !== 'all' && format.kind !== kind) return false;
    if (words.length === 0) return true;
    const haystack = comparableName([doc.name, format.label, info?.name, info?.code].filter(Boolean).join(' '));
    return words.every((word) => haystack.includes(word));
  });
  return matches.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name, 'es', { sensitivity: 'base', numeric: true });
    if (sort === 'largest') return (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0) || b.createdAt.localeCompare(a.createdAt);
    return sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt);
  });
}
