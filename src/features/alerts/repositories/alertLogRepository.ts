import { db } from '../../../shared/db/AppDatabase';
import type { AlertLogEntry } from '../types';

export interface IAlertLogRepository {
  /** Del más nuevo al más viejo. */
  getAll(): Promise<AlertLogEntry[]>;
  /** Guarda los avisos que llegaron. El mismo aviso no se repite: queda su momento más reciente. */
  record(entries: readonly AlertLogEntry[]): Promise<void>;
  /** Borra lo que llegó antes de `iso`. */
  prune(iso: string): Promise<void>;
}

/** Avisos que ya llegaron, solo de este equipo: no van en copias ni en transferencias (ADR 054). */
export class DexieAlertLogRepository implements IAlertLogRepository {
  async getAll(): Promise<AlertLogEntry[]> {
    return db.alertLog.orderBy('at').reverse().toArray();
  }

  async record(entries: readonly AlertLogEntry[]): Promise<void> {
    if (entries.length === 0) return;
    await db.transaction('rw', db.alertLog, async () => {
      for (const entry of entries) {
        const saved = await db.alertLog.get(entry.id);
        if (!saved || saved.at < entry.at) await db.alertLog.put(entry);
      }
    });
  }

  async prune(iso: string): Promise<void> {
    await db.alertLog.where('at').below(iso).delete();
  }
}

export const alertLogRepository = new DexieAlertLogRepository();
