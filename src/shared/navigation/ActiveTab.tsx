import React from 'react';
import type { SectionId } from './sections';
import { useBackButton } from '../hooks/useBackButton';
import type { BackHandlerFn } from '../services/backButtonManager';
import { useIsTabVisible } from './activeTabStore';

/* Piezas que dependen de la pestaña visible (ver activeTabStore.ts, decisión 58) */

/** Muestra su contenido (el botón flotante de agregar, por ejemplo) solo mientras su pestaña se ve. */
export const WhenTabVisible: React.FC<{ tab: SectionId; when?: boolean; children: React.ReactNode }> = ({
  tab,
  when = true,
  children,
}) => (useIsTabVisible(tab) && when ? <>{children}</> : null);

/** Botón Atrás de Android que solo actúa mientras su pestaña se ve, sin redibujar la vista al cambiar. */
export const TabBackButton: React.FC<{ tab: SectionId; handler: BackHandlerFn; priority: number; enabled: boolean }> = ({
  tab,
  handler,
  priority,
  enabled,
}) => {
  const visible = useIsTabVisible(tab);
  useBackButton(handler, priority, visible && enabled);
  return null;
};
