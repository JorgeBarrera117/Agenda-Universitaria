import { useEffect, useState } from 'react';
import { readNavOpen, saveNavOpen } from '../utils/editorPreferences';

/** PC: panel de navegación (títulos del apunte): abierto o cerrado, recordado en el dispositivo. */
export function useNavigationPane(docked: boolean, toolbarHost: HTMLElement | null) {
  const [navOpen, setNavOpen] = useState(readNavOpen);
  const [chromeBottom, setChromeBottom] = useState(0);

  // PC: el panel de navegación ocupa 16rem a la izquierda y el lienzo se corre (NoteEditor)
  useEffect(() => {
    const root = document.documentElement;
    if (docked && navOpen) root.style.setProperty('--note-nav-w', '16rem');
    else root.style.removeProperty('--note-nav-w');
    return () => {
      root.style.removeProperty('--note-nav-w');
    };
  }, [docked, navOpen]);

  // PC: el panel empieza bajo la barra de título y la cinta
  useEffect(() => {
    const host = toolbarHost;
    if (!host) return;
    const measure = () => setChromeBottom(Math.round(host.getBoundingClientRect().bottom));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [toolbarHost]);

  const toggleNav = () => {
    setNavOpen((open) => {
      const next = !open;
      saveNavOpen(next);
      return next;
    });
  };

  return { navOpen, chromeBottom, toggleNav };
}
