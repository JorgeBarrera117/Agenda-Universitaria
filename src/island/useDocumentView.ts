import { useState } from 'react';
import { FileText, Maximize2, Minimize2, StickyNote } from 'lucide-react';
import type { EditorCommand } from '../features/notes/components/RichTextEditor';

// Las vistas se recuerdan en el dispositivo. El modo enfoque dura hasta cerrar el apunte.
function useViewPreference(key: string, on: string, off: string, initial: boolean) {
  const [enabled, setEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved === on) return true;
      if (saved === off) return false;
    } catch {
      // Si el almacenamiento no está disponible se usa la vista inicial.
    }
    return initial;
  });
  const set = (next: boolean) => {
    setEnabled(next);
    try {
      localStorage.setItem(key, next ? on : off);
    } catch {
      // La vista sigue activa hasta cerrar el editor.
    }
  };
  return [enabled, () => set(!enabled), set] as const;
}

/**
 * Vistas del apunte. En pantalla ancha (tableta, ADR 042) la vista de hoja se recuerda aparte y
 * empieza encendida, como en la PWA de escritorio; en el teléfono empieza apagada.
 */
export function useDocumentView(wide = false) {
  const [phoneSheet, togglePhoneSheet, setPhoneSheet] = useViewPreference('agenda_note_view_phone', 'sheet', 'normal', false);
  const [wideSheet, toggleWideSheet, setWideSheet] = useViewPreference('agenda_note_view_wide', 'sheet', 'normal', true);
  const [whitePaper, togglePaper] = useViewPreference('agenda_note_paper', 'white', 'theme', true);
  const [focus, setFocus] = useState(false);
  const sheet = wide ? wideSheet : phoneSheet;
  const toggleSheet = wide ? toggleWideSheet : togglePhoneSheet;
  const setSheet = wide ? setWideSheet : setPhoneSheet;
  const commands: EditorCommand[] = [
    { id: 'sheet', label: 'Vista de hoja', shortLabel: 'Hoja', icon: FileText, run: toggleSheet, isActive: sheet, group: 'Vistas' },
    { id: 'focus', label: 'Modo enfoque', shortLabel: 'Enfoque', icon: focus ? Minimize2 : Maximize2, run: () => setFocus(!focus), isActive: focus, group: 'Vistas' },
    { id: 'paper', label: 'Hoja blanca', icon: StickyNote, run: togglePaper, isActive: whitePaper, group: 'Mostrar' },
  ];
  return { sheet, toggleSheet, setSheet, whitePaper, focus, setFocus, commands };
}
