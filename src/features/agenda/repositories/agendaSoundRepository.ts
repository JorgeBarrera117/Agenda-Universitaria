import { db } from '../../../shared/db/AppDatabase';
import type { AgendaSound } from '../types';

const MAX_NAME_LENGTH = 80;

export interface IAgendaSoundRepository {
  /** De la más nueva a la más vieja. */
  getAll(): Promise<AgendaSound[]>;
  getById(id: string): Promise<AgendaSound | undefined>;
  getIds(): Promise<Set<string>>;
  add(name: string, blob: Blob, mimeType: string, durationMs: number): Promise<AgendaSound>;
  /** Borra una grabación; los eventos que la usaban vuelven al tono de siempre. */
  delete(id: string): Promise<void>;
}

/** Grabaciones con la voz del estudiante para los avisos de la agenda (ADR 051). */
export class DexieAgendaSoundRepository implements IAgendaSoundRepository {
  async getAll(): Promise<AgendaSound[]> {
    return db.agendaSounds.orderBy('createdAt').reverse().toArray();
  }

  async getById(id: string): Promise<AgendaSound | undefined> {
    return db.agendaSounds.get(id);
  }

  async getIds(): Promise<Set<string>> {
    return new Set(await db.agendaSounds.toCollection().primaryKeys());
  }

  async add(name: string, blob: Blob, mimeType: string, durationMs: number): Promise<AgendaSound> {
    const sound: AgendaSound = {
      id: crypto.randomUUID(),
      name: name.trim().slice(0, MAX_NAME_LENGTH) || 'Mi grabación',
      mimeType,
      blob,
      durationMs: Math.max(0, Math.round(durationMs)),
      createdAt: new Date().toISOString(),
    };
    await db.agendaSounds.add(sound);
    return sound;
  }

  async delete(id: string): Promise<void> {
    await db.transaction('rw', [db.agendaSounds, db.agendaEvents], async () => {
      await db.agendaSounds.delete(id);
      await db.agendaEvents.filter((event) => event.sound === id).modify({ sound: undefined });
    });
  }
}

export const agendaSoundRepository = new DexieAgendaSoundRepository();
