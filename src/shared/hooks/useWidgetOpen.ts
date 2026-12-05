import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { WidgetBridge, type WidgetOpenSection } from '../plugins/widgetBridge';

const SECTIONS: readonly WidgetOpenSection[] = ['schedule', 'notes', 'agenda', 'study'];

/**
 * Android: al tocar un widget de la pantalla de inicio, la app se abre en su sección (Horario,
 * Apuntes, Agenda o Estudio) y, si se tocó una fila, con ese elemento (ADR 021, decisión 60).
 * `onOpen` puede cambiar en cada render: se lee siempre la última.
 */
export function useWidgetOpen(onOpen: (section: WidgetOpenSection, id?: string) => void): void {
  const onOpenRef = useRef(onOpen);
  useEffect(() => {
    onOpenRef.current = onOpen;
  });

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;
    let remove: (() => void) | undefined;
    let isActive = true;
    void WidgetBridge.addListener('widgetOpen', ({ type, id }) => {
      if (!SECTIONS.includes(type)) return;
      onOpenRef.current(type, typeof id === 'string' && id ? id : undefined);
    }).then((handle) => {
      if (isActive) remove = () => void handle.remove();
      else void handle.remove();
    });
    return () => {
      isActive = false;
      remove?.();
    };
  }, []);
}
