import type { Note } from '../types';
import { notePlainText } from './notePreview';

/** Fecha legible: "Hoy, 10:42", "Ayer, 18:05", "lun 3 nov, 09:15" o "3 nov 2025". */
export function formatNoteDate(iso: string, today: Date): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = Math.round((startOfDay(today) - startOfDay(date)) / 86_400_000);
  if (daysAgo === 0) return `Hoy, ${time}`;
  if (daysAgo === 1) return `Ayer, ${time}`;
  if (date.getFullYear() === today.getFullYear()) {
    return `${date.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
  }
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Estadísticas rápidas de un apunte (palabras y caracteres en texto plano). */
export function getNoteStats(note: Note): { words: number; chars: number } {
  const text = notePlainText(note.content);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return { words, chars: text.length };
}
