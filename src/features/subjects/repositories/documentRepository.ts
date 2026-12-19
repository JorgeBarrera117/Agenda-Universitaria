import { db } from '../../../shared/db/AppDatabase';
import { getStringPref, setStringPref } from '../../../shared/utils/uiPreferences';
import type { SubjectDocumentRecord } from '../types/document';

export const DOCUMENTS_STORAGE_KEY = 'agenda_subject_documents_metadata_v1';
export const DOCUMENTS_MIGRATED_FLAG_KEY = 'agenda_subject_documents_migrated_v10';
export const DOCUMENTS_CHANGED_EVENT = 'agenda_documents_updated';

function emitChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DOCUMENTS_CHANGED_EVENT));
  }
}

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

function toRecord(doc: SubjectDocumentRecord): SubjectDocumentRecord {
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

let migrationPromise: Promise<void> | null = null;
let migrationDone = false;

/**
 * Copia una sola vez los metadatos heredados de `localStorage` a Dexie v10 (`subjectDocuments`).
 * Es idempotente: no sobrescribe registros ya existentes en Dexie y nunca borra los binarios.
 */
export function ensureDocumentsMigrated(): Promise<void> {
  if (migrationDone) return Promise.resolve();
  if (migrationPromise) return migrationPromise;
  if (getStringPref(DOCUMENTS_MIGRATED_FLAG_KEY) === '1') {
    migrationDone = true;
    return Promise.resolve();
  }
  migrationPromise = (async () => {
    const raw = getStringPref(DOCUMENTS_STORAGE_KEY);
    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const legacy = parsed.filter(isValidRecord).map(toRecord);
          if (legacy.length > 0) {
            await db.transaction('rw', db.subjectDocuments, async () => {
              const existingIds = new Set(await db.subjectDocuments.toCollection().primaryKeys());
              const missing = legacy.filter((doc) => !existingIds.has(doc.id));
              if (missing.length > 0) {
                await db.subjectDocuments.bulkPut(missing);
              }
            });
          }
        }
      } catch {
        // Si el JSON heredado estuviera dañado, se marca migrado para no bloquear la app.
      }
    }

    setStringPref(DOCUMENTS_MIGRATED_FLAG_KEY, '1');
    migrationDone = true;
  })().catch((err) => {
    migrationPromise = null;
    throw err;
  });
  return migrationPromise;
}

/**
 * Repositorio de metadatos de Biblioteca (ADR 049).
 * Los binarios (`Blob`) siguen viviendo aparte en `AgendaDocsCacheDB` (documentStorage.ts).
 */
export const documentRepository = {
  /** Consulta directa para `useLiveQuery`: no usa `await` previo para que Dexie observe la tabla. */
  queryAll(): Promise<SubjectDocumentRecord[]> {
    if (!migrationDone) void ensureDocumentsMigrated();
    return db.subjectDocuments.toArray();
  },

  /** Conteo directo para `useLiveQuery`: no usa `await` previo para que Dexie observe la tabla. */
  queryCount(): Promise<number> {
    if (!migrationDone) void ensureDocumentsMigrated();
    return db.subjectDocuments.count();
  },

  /** Consulta directa por materia para `useLiveQuery`. */
  queryBySubject(subjectId: string): Promise<SubjectDocumentRecord[]> {
    if (!migrationDone) void ensureDocumentsMigrated();
    return db.subjectDocuments.where('subjectId').equals(subjectId).toArray();
  },

  async getAll(): Promise<SubjectDocumentRecord[]> {
    await ensureDocumentsMigrated();
    return db.subjectDocuments.toArray();
  },

  async getBySubject(subjectId: string): Promise<SubjectDocumentRecord[]> {
    await ensureDocumentsMigrated();
    return db.subjectDocuments.where('subjectId').equals(subjectId).toArray();
  },

  async getById(id: string): Promise<SubjectDocumentRecord | undefined> {
    await ensureDocumentsMigrated();
    return db.subjectDocuments.get(id);
  },

  async count(): Promise<number> {
    await ensureDocumentsMigrated();
    return db.subjectDocuments.count();
  },

  async put(doc: SubjectDocumentRecord): Promise<void> {
    await ensureDocumentsMigrated();
    await db.subjectDocuments.put(toRecord(doc));
    emitChanged();
  },

  async updateSubject(id: string, subjectId: string): Promise<void> {
    await ensureDocumentsMigrated();
    await db.subjectDocuments.update(id, { subjectId });
    emitChanged();
  },

  async delete(id: string): Promise<void> {
    await ensureDocumentsMigrated();
    await db.subjectDocuments.delete(id);
    emitChanged();
  },

  async replaceAll(docs: SubjectDocumentRecord[]): Promise<void> {
    await ensureDocumentsMigrated();
    await db.transaction('rw', db.subjectDocuments, async () => {
      await db.subjectDocuments.clear();
      if (docs.length > 0) await db.subjectDocuments.bulkPut(docs.map(toRecord));
    });
    setStringPref(DOCUMENTS_MIGRATED_FLAG_KEY, '1');
    emitChanged();
  },
};
