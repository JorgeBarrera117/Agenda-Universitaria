import { Capacitor } from '@capacitor/core';
import { deliverSharedBlob, shareFileBaseName } from '../../../shared/utils/sharePackage';
import { isShareCanceled } from '../../../shared/utils/shareText';
import { toDateKey } from '../../../shared/utils/calendarDates';
import type { NoteAudio } from '../types';

/**
 * Sacar una nota de voz de la app, en su formato original (WebM/Opus en Android, Chrome y
 * Windows; MP4 en Safari): liviano y sin convertir. WhatsApp y Telegram lo reciben como archivo de
 * audio (no como «nota de voz» con burbuja: ninguna app externa puede mandarlas así).
 */

/** Cómo terminó: compartido por la hoja del sistema, descargado o cancelado por el usuario. */
export type AudioShareOutcome = 'shared' | 'saved' | 'canceled';

/** Tipo MIME sin parámetros ("audio/webm;codecs=opus" → "audio/webm"): así lo esperan las apps. */
function baseMimeType(mimeType: string): string {
  return mimeType.split(';')[0].trim().toLowerCase() || 'audio/webm';
}

function audioExtension(mimeType: string): string {
  const base = baseMimeType(mimeType);
  if (base === 'audio/mp4' || base === 'audio/x-m4a' || base === 'audio/aac') return 'm4a';
  if (base === 'audio/ogg') return 'ogg';
  if (base === 'audio/mpeg') return 'mp3';
  if (base === 'audio/wav' || base === 'audio/x-wav') return 'wav';
  return 'webm';
}

/** «Explicación del parcial» grabada el 30/11/2026 → "Explicacion_del_parcial_2026-11-30.webm". */
export function noteAudioFileName(audio: NoteAudio): string {
  const created = new Date(audio.createdAt);
  const date = Number.isNaN(created.getTime()) ? '' : `_${toDateKey(created)}`;
  return `${shareFileBaseName(audio.name, 'Nota_de_voz')}${date}.${audioExtension(audio.mimeType)}`;
}

function audioFile(audio: NoteAudio): File {
  return new File([audio.blob], noteAudioFileName(audio), { type: baseMimeType(audio.mimeType) });
}

/**
 * ¿Hay hoja de compartir para archivos? En Android siempre (nativa); en el navegador, si permite
 * compartir este archivo (Chrome en el teléfono sí; la app de Windows no).
 */
export function canShareNoteAudio(audio: NoteAudio): boolean {
  if (Capacitor.isNativePlatform()) return true;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files: [audioFile(audio)] });
  } catch {
    return false;
  }
}

/** En Android, la hoja de compartir también trae «Guardar en Drive» o «Archivos»: no hace falta otra opción. */
export function canSaveNoteAudio(): boolean {
  return !Capacitor.isNativePlatform();
}

/** Abre la hoja de compartir (WhatsApp, Telegram, correo, Drive…) con el audio. */
export async function shareNoteAudio(audio: NoteAudio): Promise<AudioShareOutcome> {
  if (Capacitor.isNativePlatform()) {
    await deliverSharedBlob(audio.blob, noteAudioFileName(audio), baseMimeType(audio.mimeType));
    return 'shared';
  }
  try {
    await navigator.share({ files: [audioFile(audio)], title: audio.name });
    return 'shared';
  } catch (err) {
    if (isShareCanceled(err)) return 'canceled';
    throw err;
  }
}

/** Guarda el audio como archivo (descarga en el navegador; en la PC, a la carpeta de descargas o donde elijas). */
export async function saveNoteAudio(audio: NoteAudio): Promise<AudioShareOutcome> {
  await deliverSharedBlob(audio.blob, noteAudioFileName(audio), baseMimeType(audio.mimeType));
  return 'saved';
}
