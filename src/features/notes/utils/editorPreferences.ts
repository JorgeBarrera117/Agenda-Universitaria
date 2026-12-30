import { DEFAULT_HIGHLIGHT, isHighlightColor, type HighlightColor } from '../extensions/NoteHighlight';
import { getBoolPref, getStringPref, setBoolPref, setStringPref } from '../../../shared/utils/uiPreferences';
import { MAX_FAVORITES, MAX_RECENTS, parseOptionKeys } from './editorFavorites';

/** En Android, quién guarda además las preferencias en la app nativa (ver connectEditorPreferences). */
let nativeSaver: ((key: string, value: string) => void) | null = null;

function savePreference(key: string, value: string): void {
  setStringPref(key, value);
  nativeSaver?.(key, value);
}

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
  savePreference(LAST_HIGHLIGHT_KEY, color);
}

/** Opciones favoritas de la barra y las últimas que se usaron. */
const FAVORITE_OPTIONS_KEY = 'agenda_note_favorite_options';
const RECENT_OPTIONS_KEY = 'agenda_note_recent_options';
export function readFavoriteOptions(): string[] {
  return parseOptionKeys(getStringPref(FAVORITE_OPTIONS_KEY), MAX_FAVORITES);
}
export function saveFavoriteOptions(keys: string[]): void {
  savePreference(FAVORITE_OPTIONS_KEY, JSON.stringify(keys));
}
export function readRecentOptions(): string[] {
  return parseOptionKeys(getStringPref(RECENT_OPTIONS_KEY), MAX_RECENTS);
}
export function saveRecentOptions(keys: string[]): void {
  savePreference(RECENT_OPTIONS_KEY, JSON.stringify(keys));
}

/**
 * Android: la WebView tarda varios segundos en escribir su almacenamiento, y si el sistema cierra la
 * app antes, se pierde. La app nativa guarda estas preferencias al momento y las devuelve al abrir.
 */
export function connectEditorPreferences(saved: Record<string, string>, save: (key: string, value: string) => void): void {
  [LAST_HIGHLIGHT_KEY, FAVORITE_OPTIONS_KEY, RECENT_OPTIONS_KEY].forEach((key) => {
    if (typeof saved[key] === 'string') setStringPref(key, saved[key]);
  });
  nativeSaver = save;
}
