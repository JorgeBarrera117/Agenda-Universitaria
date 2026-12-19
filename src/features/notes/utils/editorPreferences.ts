import { DEFAULT_HIGHLIGHT, isHighlightColor, type HighlightColor } from '../extensions/NoteHighlight';
import { getBoolPref, getStringPref, setBoolPref, setStringPref } from '../../../shared/utils/uiPreferences';

/** PC: el panel de navegación abierto o cerrado se recuerda en el dispositivo. */
const NAV_OPEN_KEY = 'agenda_note_nav_open';
export function readNavOpen(): boolean {
  return getBoolPref(NAV_OPEN_KEY, false);
}

export function saveNavOpen(open: boolean): void {
  setBoolPref(NAV_OPEN_KEY, open);
}

/** El último color del resaltador se recuerda entre apuntes. */
const LAST_HIGHLIGHT_KEY = 'agenda_last_highlight';
export function readLastHighlight(): HighlightColor {
  const saved = getStringPref(LAST_HIGHLIGHT_KEY);
  return isHighlightColor(saved) ? saved : DEFAULT_HIGHLIGHT;
}

export function saveLastHighlight(color: HighlightColor): void {
  setStringPref(LAST_HIGHLIGHT_KEY, color);
}
