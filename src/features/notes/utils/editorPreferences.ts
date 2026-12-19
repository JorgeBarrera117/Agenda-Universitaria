import { DEFAULT_HIGHLIGHT, isHighlightColor, type HighlightColor } from '../extensions/NoteHighlight';

/** PC: el panel de navegación abierto o cerrado se recuerda en el dispositivo. */
const NAV_OPEN_KEY = 'agenda_note_nav_open';
export function readNavOpen(): boolean {
  try {
    return localStorage.getItem(NAV_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveNavOpen(open: boolean): void {
  try {
    localStorage.setItem(NAV_OPEN_KEY, open ? '1' : '0');
  } catch {
    // Sin almacenamiento: dura lo que dure la sesión
  }
}

/** El último color del resaltador se recuerda entre apuntes. */
const LAST_HIGHLIGHT_KEY = 'agenda_last_highlight';
export function readLastHighlight(): HighlightColor {
  try {
    const saved = localStorage.getItem(LAST_HIGHLIGHT_KEY);
    return isHighlightColor(saved) ? saved : DEFAULT_HIGHLIGHT;
  } catch {
    return DEFAULT_HIGHLIGHT;
  }
}

export function saveLastHighlight(color: HighlightColor): void {
  try {
    localStorage.setItem(LAST_HIGHLIGHT_KEY, color);
  } catch {
    // Sin almacenamiento: solo no se recuerda el color para la próxima vez
  }
}
