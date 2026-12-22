import type { AgendaEventType } from '../types';

/** Lo más largo que se graba para un aviso: un saludo, no una nota de voz (ADR 051). */
export const VOICE_MAX_MS = 10_000;

/** «0:04». */
export function voiceDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Nombre de una grabación nueva, a partir del evento (se ve al elegir una grabación). */
export function voiceNameFor(type: AgendaEventType, title: string): string {
  const clean = title.trim().slice(0, 60);
  if (!clean) return 'Mi grabación';
  return type === 'birthday' ? `Cumpleaños: ${clean}` : clean;
}
