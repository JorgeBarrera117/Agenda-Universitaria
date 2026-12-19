import type { SubjectDocumentRecord } from '../types/document';

/**
 * Traslado de los metadatos de Biblioteca de `localStorage` a Dexie (ADR 049).
 *
 * Sin Dexie ni DOM, para poder probarlo en Node (`npm run test:biblioteca`).
 */

function isValidRecord(value: unknown): value is SubjectDocumentRecord {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.subjectId === 'string' &&
    typeof item.name === 'string' &&
    typeof item.createdAt === 'string'
  );
}

export function toRecord(doc: SubjectDocumentRecord): SubjectDocumentRecord {
  return {
    id: doc.id,
    subjectId: doc.subjectId,
    name: doc.name,
    fileExtension: typeof doc.fileExtension === 'string' ? doc.fileExtension : 'bin',
    mimeType: typeof doc.mimeType === 'string' ? doc.mimeType : 'application/octet-stream',
    sizeBytes: typeof doc.sizeBytes === 'number' ? doc.sizeBytes : undefined,
    createdAt: doc.createdAt,
    isExternalLink: doc.isExternalLink || undefined,
    externalUrl: doc.isExternalLink ? doc.externalUrl : undefined,
  };
}

/** Lee la lista heredada; si el texto está dañado no hay nada que trasladar. */
export function parseLegacyDocuments(raw: string | null): SubjectDocumentRecord[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidRecord).map(toRecord) : [];
  } catch {
    return [];
  }
}

export interface DocumentsMigrationOptions {
  readLegacy: () => string | null;
  isMarkedDone: () => boolean;
  markDone: () => void;
  /** Guarda los que falten, sin pisar los que ya existan. */
  saveMissing: (docs: SubjectDocumentRecord[]) => Promise<void>;
}

export interface DocumentsMigration {
  /** Espera a que el traslado termine. Si falla, rechaza y se vuelve a intentar en la siguiente llamada. */
  ensure: () => Promise<void>;
  /** Pide el traslado desde una consulta de `useLiveQuery`: Dexie no deja escribir dentro de ella. */
  schedule: () => void;
}

export function createDocumentsMigration({ readLegacy, isMarkedDone, markDone, saveMissing }: DocumentsMigrationOptions): DocumentsMigration {
  let done = false;
  let running: Promise<void> | null = null;

  const migrate = async (): Promise<void> => {
    const legacy = parseLegacyDocuments(readLegacy());
    // Si el guardado falla no se marca: los datos siguen en localStorage y se reintenta
    if (legacy.length > 0) await saveMissing(legacy);
    markDone();
    done = true;
  };

  const ensure = (): Promise<void> => {
    if (!done && isMarkedDone()) done = true;
    if (done) return Promise.resolve();
    running ??= migrate().finally(() => {
      running = null;
    });
    return running;
  };

  const schedule = (): void => {
    if (done || running) return;
    setTimeout(() => {
      ensure().catch((err: unknown) => console.warn('No se pudo trasladar la lista de archivos de la Biblioteca:', err));
    }, 0);
  };

  return { ensure, schedule };
}
