import { useEffect, useRef } from 'react';
import type { NavTabId } from '../../shared/navigation/sections';
import { runCreateAction } from '../../shared/navigation/createAction';

const NAV_TABS: readonly NavTabId[] = ['schedule', 'agenda', 'courses', 'library', 'study'];

interface AppShortcuts {
  /** App bloqueada con PIN: no se atiende ninguno. */
  locked: boolean;
  /** Por qué no se puede salir de donde se está (un formulario o un apunte abierto); null si se puede. */
  blockedReason: () => string | null;
  onSearch: () => void;
  onNavTab: (tab: NavTabId) => void;
  onBlocked: (reason: string) => void;
}

/**
 * Atajos de teclado de la PC: `Ctrl + K` buscar, `Ctrl + N` crear en el apartado visible y `Ctrl + 1` a
 * `5` cambiar de apartado. En el navegador, `Ctrl + N` y `Ctrl + número` son suyos y no se pueden usar:
 * ahí valen los mismos con `Alt`.
 */
export function useAppShortcuts(shortcuts: AppShortcuts): void {
  const latest = useRef(shortcuts);
  useEffect(() => {
    latest.current = shortcuts;
  }, [shortcuts]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const { locked, blockedReason, onSearch, onNavTab, onBlocked } = latest.current;
      // Ctrl o Alt, no los dos: juntos son AltGr, con el que se escriben @, #, { en el teclado español
      const command = event.ctrlKey || event.metaKey;
      if (locked || event.defaultPrevented || event.repeat || event.shiftKey || command === event.altKey) return;

      const key = event.key.toLowerCase();
      const isSearch = command && key === 'k';
      const isCreate = key === 'n';
      const tab = NAV_TABS[['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(event.code)];
      if (!isSearch && !isCreate && !tab) return;
      // Con un diálogo o un menú encima, el teclado es suyo
      if (document.querySelector('[aria-modal="true"], [role="menu"]')) return;

      event.preventDefault();
      const reason = blockedReason();
      if (reason) onBlocked(reason);
      else if (isSearch) onSearch();
      else if (isCreate) runCreateAction();
      else onNavTab(tab);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
