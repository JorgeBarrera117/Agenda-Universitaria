import { useState } from 'react';
import { WIDE_EDITOR_QUERY } from '../features/notes/utils/editorLayout';
import { useMediaQuery } from '../shared/hooks/useMediaQuery';

/** ¿La isla usa el diseño de tableta? Mismo corte que la variante `wide:` de index.css. */
export function useWideEditor(): boolean {
  return useMediaQuery(WIDE_EDITOR_QUERY);
}

/** Pasos del zoom de la hoja, como en la PWA. */
export const ZOOM_STEPS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2] as const;
const ZOOM_KEY = 'agenda_note_sheet_zoom';

/** Zoom elegido en la barra de estado (se recuerda); `null` = ajustar al ancho. */
export function useSheetZoom() {
  const [userZoom, setUserZoom] = useState<number | null>(() => {
    try {
      const saved = Number(localStorage.getItem(ZOOM_KEY));
      return saved >= ZOOM_STEPS[0] && saved <= ZOOM_STEPS[ZOOM_STEPS.length - 1] ? saved : null;
    } catch {
      return null;
    }
  });
  const [shownZoom, setShownZoom] = useState(1);
  const change = (next: number | null) => {
    setUserZoom(next);
    try {
      if (next === null) localStorage.removeItem(ZOOM_KEY);
      else localStorage.setItem(ZOOM_KEY, String(next));
    } catch {
      // El zoom dura hasta cerrar el apunte.
    }
  };
  const step = (direction: 1 | -1) => {
    const current = shownZoom;
    const next = direction === 1
      ? ZOOM_STEPS.find((value) => value > current + 0.001)
      : [...ZOOM_STEPS].reverse().find((value) => value < current - 0.001);
    if (next !== undefined) change(next);
  };
  return { userZoom, shownZoom, setShownZoom, change, step };
}
