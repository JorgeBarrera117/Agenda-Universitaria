import type { NoteAudio } from '../features/notes/types';
import type { AudioShareOutcome } from '../features/notes/services/noteAudioShareService';
import { postToNative } from './bridge';

/**
 * Compartir una nota de voz desde la isla (ADR 030). En la compilación de la isla reemplaza a
 * `features/notes/services/noteAudioShareService.ts`: la WebView no tiene `navigator.share` ni
 * descargas, así que la app nativa abre su hoja de compartir con la grabación guardada.
 */

export type { AudioShareOutcome };
export { noteAudioFileName } from '../features/notes/services/noteAudioShareService';

export function canShareNoteAudio(audio: NoteAudio): boolean {
  return audio.id.length > 0;
}

/** «Guardar» (descargar) no existe en la isla: la hoja de compartir ya ofrece guardar en Archivos. */
export function canSaveNoteAudio(): boolean {
  return false;
}

export async function shareNoteAudio(audio: NoteAudio): Promise<AudioShareOutcome> {
  postToNative({ type: 'audioShare', id: audio.id });
  return 'shared';
}

export async function saveNoteAudio(audio: NoteAudio): Promise<AudioShareOutcome> {
  return shareNoteAudio(audio);
}
