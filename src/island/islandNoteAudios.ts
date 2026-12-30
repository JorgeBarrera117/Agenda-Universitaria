import { useEffect, useSyncExternalStore } from 'react';
import type { NoteAudio } from '../features/notes/types';
import { blobToBase64 } from './blobBase64';
import { hasNativeBridge, postToNative, type IslandAudioMeta } from './bridge';

/**
 * Notas de voz de la isla (ADR 030). En la compilación de la isla reemplaza a
 * `features/notes/hooks/useNoteAudios.ts` (ver vite.island.config.ts) con la misma forma: la grabadora
 * y el reproductor de la web no cambian. Los datos los guarda la app nativa (Room); el audio se lee de
 * `/audios/<id>`, que sirve la app nativa en el mismo origen de la isla.
 */

/** null = la grabación no existe (se borró o no llegó). */
const cache = new Map<string, NoteAudio | null>();
const loading = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

const notify = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getVersion = () => version;

/** Tope de espera de una respuesta de la app nativa al guardar una grabación. */
const ADD_TIMEOUT_MS = 30_000;

async function withBlob(meta: IslandAudioMeta): Promise<NoteAudio> {
  const response = await fetch(`/audios/${encodeURIComponent(meta.id)}`);
  if (!response.ok) throw new Error('No se pudo leer la grabación.');
  const data = await response.blob();
  return { ...meta, blob: data.type ? data : new Blob([data], { type: meta.mimeType }) };
}

function requestAudio(id: string): void {
  if (!id || cache.has(id) || loading.has(id)) return;
  if (!hasNativeBridge()) {
    cache.set(id, null);
    notify();
    return;
  }
  loading.add(id);
  postToNative({ type: 'audioGet', id });
}

/** Pide de una vez las grabaciones del apunte que se abre (las que no están en el texto se listan). */
export function preloadAudios(ids: readonly string[]): void {
  ids.forEach(requestAudio);
}

/** Respuesta de la app nativa a `audioGet` (o aviso de que una grabación cambió). */
export function receiveAudio(id: string, meta: IslandAudioMeta | null): void {
  if (!meta) {
    loading.delete(id);
    cache.set(id, null);
    notify();
    return;
  }
  void withBlob(meta)
    .then((audio) => cache.set(id, audio))
    .catch(() => cache.set(id, null))
    .finally(() => {
      loading.delete(id);
      notify();
    });
}

const waiting = new Map<string, { resolve: (meta: IslandAudioMeta) => void; reject: (error: Error) => void }>();
let requestCounter = 0;

/** Respuesta de la app nativa a `audioAdd`. */
export function receiveAudioAdded(requestId: string, meta: IslandAudioMeta | null, error?: string): void {
  const pending = waiting.get(requestId);
  if (!pending) return;
  waiting.delete(requestId);
  if (meta) pending.resolve(meta);
  else pending.reject(new Error(error || 'No se pudo guardar la grabación.'));
}

async function addAudio(name: string, blob: Blob, mimeType: string, durationMs: number): Promise<NoteAudio> {
  if (!hasNativeBridge()) throw new Error('Las notas de voz se guardan desde la app.');
  requestCounter += 1;
  const requestId = `grabacion-${Date.now()}-${requestCounter}`;
  const base64 = await blobToBase64(blob);
  const meta = await new Promise<IslandAudioMeta>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      waiting.delete(requestId);
      reject(new Error('La app no respondió al guardar la grabación.'));
    }, ADD_TIMEOUT_MS);
    waiting.set(requestId, {
      resolve: (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      reject: (reason) => {
        window.clearTimeout(timer);
        reject(reason);
      },
    });
    postToNative({ type: 'audioAdd', requestId, name, mimeType, durationMs, base64 });
  });
  const audio: NoteAudio = { ...meta, blob };
  cache.set(audio.id, audio);
  notify();
  return audio;
}

async function renameAudio(id: string, name: string): Promise<void> {
  const current = cache.get(id);
  const clean = name.trim();
  if (!clean) return;
  postToNative({ type: 'audioRename', id, name: clean });
  if (current) {
    cache.set(id, { ...current, name: clean });
    notify();
  }
}

async function removeAudio(id: string): Promise<void> {
  postToNative({ type: 'audioDelete', id });
  cache.set(id, null);
  notify();
}

/** Las grabaciones del apunte abierto que la isla ya conoce (la lista completa la tiene la app nativa). */
export function useNoteAudios(noteId?: string) {
  useSyncExternalStore(subscribe, getVersion);
  const audios = [...cache.values()].filter((audio): audio is NoteAudio => audio !== null && audio.noteId === noteId);
  return {
    audios,
    isLoading: false,
    addAudio: (blob: Blob, mimeType: string, durationMs: number, name: string) => addAudio(name, blob, mimeType, durationMs),
    renameAudio,
    removeAudio,
  };
}

/** Una nota de voz por id: undefined mientras carga y null si ya no existe (como en la web). */
export function useNoteAudio(audioId: string) {
  useSyncExternalStore(subscribe, getVersion);
  useEffect(() => requestAudio(audioId), [audioId]);
  const audio = !audioId ? null : cache.has(audioId) ? (cache.get(audioId) ?? null) : undefined;
  return {
    audio,
    renameAudio: (name: string) => renameAudio(audioId, name),
    removeAudio: () => removeAudio(audioId),
  };
}

/** La isla no muestra la lista de apuntes: no hay conteos que dar. */
export function useNoteAudioCounts(): Record<string, number> {
  return {};
}
