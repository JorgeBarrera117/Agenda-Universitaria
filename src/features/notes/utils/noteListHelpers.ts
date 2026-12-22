import type { Note } from '../types/index.ts';
import { notePlainText } from './notePreview.ts';

/** Fecha legible: "Hoy, 10:42", "Ayer, 18:05", "lun 3 nov, 09:15" o "3 nov 2025". */
export function formatNoteDate(iso: string, today: Date, formatTime: (time: string) => string = (time) => time): string {
  const date = new Date(iso);
  const time = formatTime(`${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = Math.round((startOfDay(today) - startOfDay(date)) / 86_400_000);
  if (daysAgo === 0) return `Hoy, ${time}`;
  if (daysAgo === 1) return `Ayer, ${time}`;
  if (date.getFullYear() === today.getFullYear()) {
    return `${date.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
  }
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Fecha corta para las tarjetas: «Hoy», «Ayer», «3 nov» o «3 nov 2025». */
export function shortNoteDate(iso: string, today: Date): string {
  const date = new Date(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = Math.round((startOfDay(today) - startOfDay(date)) / 86_400_000);
  if (daysAgo === 0) return 'Hoy';
  if (daysAgo === 1) return 'Ayer';
  const sameYear = date.getFullYear() === today.getFullYear();
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

/** «2 fotos y 1 nota de voz»; vacío si el apunte solo tiene texto. */
export function attachmentsLabel(photos: number, voices: number): string {
  return [photos > 0 && `${photos} ${photos === 1 ? 'foto' : 'fotos'}`, voices > 0 && `${voices} ${voices === 1 ? 'nota de voz' : 'notas de voz'}`]
    .filter(Boolean)
    .join(' y ');
}

/** Estadísticas rápidas de un apunte (palabras y caracteres en texto plano). */
export function getNoteStats(note: Note): { words: number; chars: number } {
  const text = notePlainText(note.content);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return { words, chars: text.length };
}
