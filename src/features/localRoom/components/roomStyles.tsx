import React from 'react';
import { CalendarClock, CalendarRange, Contact, FileText, NotebookPen, BookOpen } from 'lucide-react';
import type { RoomItemKind } from '../types/room';

/** Estilos compartidos de la sala (solo tokens del tema: siguen la paleta dinámica). */

export const ROOM_FILLED_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--color-md-primary)] px-5 text-sm font-bold text-[var(--color-md-on-primary)] shadow-xs transition-all duration-150 hover:brightness-110 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&>svg]:h-4 [&>svg]:w-4';

export const ROOM_TONAL_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--color-md-secondary-container)] px-4 text-sm font-bold text-[var(--color-md-on-secondary-container)] transition-all duration-150 hover:brightness-95 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&>svg]:h-4 [&>svg]:w-4';

export const ROOM_TEXT_BUTTON =
  'hit-44 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--color-md-surface-container-high)]/90 px-3 text-sm font-bold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-primary)]/14 active:scale-[0.98] disabled:opacity-50 [&>svg]:h-4 [&>svg]:w-4';

export const ROOM_DANGER_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--color-md-error-container)] px-4 text-sm font-bold text-[var(--color-md-on-error-container)] transition-all duration-150 hover:brightness-95 active:scale-[0.98] disabled:opacity-50 [&>svg]:h-4 [&>svg]:w-4';

export const ROOM_ICON_BUTTON =
  'hit-44 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--color-md-outline-variant)]/55 bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-primary-container)] hover:text-[var(--color-md-on-primary-container)] active:scale-95 disabled:opacity-40 [&>svg]:h-5 [&>svg]:w-5';

export const ROOM_INPUT =
  'w-full rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] px-4 py-3 text-sm text-[var(--color-md-on-surface)] placeholder:text-[var(--color-md-on-surface-variant)]/70 outline-none transition-colors focus:border-[var(--color-md-primary)] soft:border-transparent soft:bg-[var(--color-md-surface-container)] soft:focus:border-[var(--color-md-primary)]';

export const ROOM_SECTION_TITLE = 'text-xs font-semibold uppercase tracking-wider text-[var(--color-md-primary)]';

export const ROOM_ITEM_ICON: Record<RoomItemKind, React.ReactNode> = {
  schedule: <CalendarRange aria-hidden="true" />,
  agenda_event: <CalendarClock aria-hidden="true" />,
  subject: <BookOpen aria-hidden="true" />,
  contact: <Contact aria-hidden="true" />,
  note: <NotebookPen aria-hidden="true" />,
  document: <FileText aria-hidden="true" />,
};

/** Campo de texto sin ancho fijo, para ponerlo en fila con otros (dirección + PIN). */
export const ROOM_INPUT_INLINE = ROOM_INPUT.replace('w-full ', '');
