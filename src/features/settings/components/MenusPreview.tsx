import React from 'react';
import { Plus } from 'lucide-react';
import { inkFor } from '../../../shared/utils/ink';
import type { AppSettings } from '../types';

interface MenusPreviewProps {
  settings: AppSettings;
  /** Qué borde del teléfono se dibuja: cada menú lleva su vista previa junto a sus opciones. */
  edge: 'top' | 'bottom';
}

/** Color de una barra: el propio, con su tinta legible, o el tono automático de la paleta. */
const barStyle = (color?: string): React.CSSProperties =>
  color ? { backgroundColor: color, color: inkFor(color) } : { backgroundColor: 'var(--bar-auto-fill)', color: 'var(--bar-auto-ink)' };

const CONTENT_CARD = (
  <div className="space-y-1.5 rounded-xl bg-[var(--color-md-card-bg)] p-2.5 shadow-2xs">
    <span className="block h-1.5 w-2/3 rounded-full bg-[var(--color-md-on-surface)]/60" />
    <span className="block h-1.5 w-1/3 rounded-full bg-[var(--color-md-on-surface)]/25" />
  </div>
);

/**
 * El borde de un teléfono con su menú como quedará. Dentro de Ajustes esas barras no se ven, así que sin
 * esto se elegía a ciegas (respuesta inmediata, Doherty), y junto a las opciones no se pierde al bajar.
 */
export const MenusPreview: React.FC<MenusPreviewProps> = ({ settings, edge }) => {
  if (edge === 'top') {
    return (
      <div
        role="img"
        aria-label="Vista previa del menú superior"
        className="mx-auto h-24 w-full max-w-72 overflow-hidden rounded-t-3xl bg-[var(--color-md-surface)] ring-1 ring-[var(--color-md-outline-variant)]"
      >
        <div className="flex h-11 items-center gap-2.5 rounded-b-2xl px-3" style={barStyle(settings.topBarColor)}>
          <span className="h-6 w-6 rounded-lg bg-current opacity-30" />
          <span className="flex-1 space-y-1.5">
            <span className="block h-1.5 w-20 rounded-full bg-current" />
            <span className="block h-1 w-12 rounded-full bg-current opacity-60" />
          </span>
          <span className="h-4 w-4 rounded-full bg-current opacity-50" />
        </div>
        <div className="p-2.5">{CONTENT_CARD}</div>
      </div>
    );
  }

  const docked = settings.navBarShape === 'docked';
  const inBar = settings.navActionInBar ?? false;
  const create = (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-2xs">
      <Plus className="h-4 w-4" />
    </span>
  );
  return (
    <div
      role="img"
      aria-label={`Vista previa del menú inferior: ${docked ? 'acoplado abajo' : 'en cápsula'}, con el botón de crear ${inBar ? 'dentro' : 'flotante'}`}
      className="relative mx-auto h-36 w-full max-w-72 overflow-hidden rounded-b-3xl bg-[var(--color-md-surface)] ring-1 ring-[var(--color-md-outline-variant)]"
    >
      <div className="p-2.5">{CONTENT_CARD}</div>
      {!inBar && <span className={`absolute right-3 ${docked ? 'bottom-[3.25rem]' : 'bottom-16'}`}>{create}</span>}
      <div
        className={`absolute flex h-11 items-center justify-around px-2 ${docked ? 'inset-x-0 bottom-0 rounded-t-2xl' : 'inset-x-3 bottom-3 rounded-full shadow-md'}`}
        style={barStyle(settings.navBarColor)}
      >
        {[0, 1, 2, 3, 4].map((index) => (
          <React.Fragment key={index}>
            {inBar && index === 2 && create}
            <span className={`h-3.5 rounded-full bg-current ${index === 0 ? 'w-7' : 'w-3.5 opacity-50'}`} />
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
