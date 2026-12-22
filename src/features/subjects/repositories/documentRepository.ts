import { db } from '../../../shared/db/AppDatabase';
import { getStringPref, setStringPref } from '../../../shared/utils/uiPreferences';
import type { SubjectDocumentRecord } from '../types/document';
import { createDocumentsMigration, toRecord } from '../utils/legacyDocuments';

export const DOCUMENTS_STORAGE_KEY = 'agenda_subject_documents_metadata_v1';
/** La primera marca (`…_migrated_v10`) se guardaba aunque el traslado fallara: no se tiene en cuenta. */
export const DOCUMENTS_MIGRATED_FLAG_KEY = 'agenda_subject_documents_migrated_v10_b';
export const DOCUMENTS_CHANGED_EVENT = 'agenda_documents_updated';

function emitChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DOCUMENTS_CHANGED_EVENT));
  }
}

const migration = createDocumentsMigration({
  readLegacy: () => getStringPref(DOCUMENTS_STORAGE_KEY),
  isMarkedDone: () => getStringPref(DOCUMENTS_MIGRATED_FLAG_KEY) === '1',
  markDone: () => setStringPref(DOCUMENTS_MIGRATED_FLAG_KEY, '1'),
  saveMissing: (docs) =>
    db.transaction('rw', db.subjectDocuments, async () => {
      const existingIds = new Set(await db.subjectDocuments.toCollection().primaryKeys());
      const missing = docs.filter((doc) => !existingIds.has(doc.id));
      if (missing.length > 0) await db.subjectDocuments.bulkPut(missing);
    }),
});

/**
 * Copia una sola vez los metadatos heredados de `localStorage` a Dexie v10 (`subjectDocuments`).
 * Es idempotente: no sobrescribe registros ya existentes en Dexie y nunca borra los binarios.
 */
export const ensureDocumentsMigrated = migration.ensure;

/**
 * Repositorio de metadatos de Biblioteca (ADR 049).
 * Los binarios (`Blob`) siguen viviendo aparte en `AgendaDocsCacheDB` (documentStorage.ts).
 */
export const documentRepository = {
  /** Consulta directa para `useLiveQuery`: no usa `await` previo para que Dexie observe la tabla. */
  queryAll(): Promise<SubjectDocumentRecord[]> {
    migration.schedule();
    return db.subjectDocuments.toArray();
  },

  /** Conteo directo para `useLiveQuery`: no usa `await` previo para que Dexie observe la tabla. */
  queryCount(): Promise<number> {
    migration.schedule();
    return db.subjectDocuments.count();
  },

  /** Consulta directa por materia para `useLiveQuery`. */
  queryBySubject(subjectId: string): Promise<SubjectDocumentRecord[]> {
    migration.schedule();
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

  async rename(id: string, name: string): Promise<void> {
    await ensureDocumentsMigrated();
    await db.subjectDocuments.update(id, { name });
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
