import { useSyncExternalStore } from 'react';
import { agendaSoundRepository } from '../repositories/agendaSoundRepository';

/** Reproduce las grabaciones de los avisos. Una sola a la vez: empezar otra corta la anterior. */
let current: { key: string; audio: HTMLAudioElement; url: string } | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function stop(): void {
  if (!current) return;
  current.audio.pause();
  URL.revokeObjectURL(current.url);
  current = null;
  notify();
}

/** `key` identifica lo que suena, para que su botón muestre «Detener». Devuelve si empezó a sonar. */
async function play(key: string, blob: Blob): Promise<boolean> {
  stop();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  current = { key, audio, url };
  const release = () => {
    if (current?.audio === audio) stop();
  };
  audio.onended = release;
  audio.onerror = release;
  notify();
  try {
    await audio.play();
    return true;
  } catch {
    release();
    return false;
  }
}

export const agendaSoundPlayer = {
  play,
  stop,
  /** La grabación de un aviso que acaba de llegar. false si ya no existe o no se pudo reproducir. */
  async playById(id: string): Promise<boolean> {
    const sound = await agendaSoundRepository.getById(id);
    return sound ? play(id, sound.blob) : false;
  },
};

/** Clave de la grabación que suena ahora, o null. */
export function usePlayingSound(): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current?.key ?? null
  );
}
