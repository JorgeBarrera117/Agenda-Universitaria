import React, { useState } from 'react';
import { Radio } from 'lucide-react';
import { useLocalRoom } from '../hooks/useLocalRoom';
import { setRoomScreenOpen, totalPrivateUnread } from '../services/roomStore';
import { isLocalRoomAvailable } from '../services/roomTransports';

/**
 * Acceso a la Sala de Intercambio Local en la barra superior, a la izquierda de Ajustes.
 * - Teléfono, tableta y PC: botón circular tonal. Desde 2xl (1536 px): píldora tonal «Sala Local»
 *   (antes desde xl; con la campana de avisos, en 1280 px recortaba el título).
 * - Punto pulsante con una sala abierta; insignia con los mensajes nuevos sin leer.
 * Solo aparece en la app de Android y de Windows (la web no puede abrir ni unirse a salas).
 */
export const LocalRoomButton: React.FC = () => {
  const [available] = useState(isLocalRoomAvailable);
  const { session, unread: roomUnread, privateUnread } = useLocalRoom();
  const unread = roomUnread + totalPrivateUnread(privateUnread);
  if (!available) return null;

  const inRoom = session.phase === 'active' || session.phase === 'waiting';
  const label = inRoom ? `Sala Local (abierta${unread > 0 ? `, ${unread} mensajes nuevos` : ''})` : 'Sala Local';

  return (
    <button
      type="button"
      onClick={() => setRoomScreenOpen(true)}
      title="Sala de Intercambio Local"
      aria-label={label}
      className="hit-44 flex h-10 w-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)] shadow-2xs transition-all duration-200 hover:bg-[var(--color-md-secondary-container)] active:scale-95 lg:h-11 lg:w-11 xl:h-12 xl:w-12 2xl:w-auto 2xl:px-5"
    >
      <Radio className="h-4 w-4 text-[var(--color-md-on-surface-variant)] lg:h-5 lg:w-5" aria-hidden="true" />
      <span className="hidden whitespace-nowrap text-sm font-bold 2xl:inline">Sala Local</span>
      {unread > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-md-badge)] px-1 text-11px font-bold text-[var(--color-md-on-badge)]" aria-hidden="true">
          {unread > 9 ? '9+' : unread}
        </span>
      ) : (
        inRoom && (
          <span className="absolute right-0.5 top-0.5 flex h-2.5 w-2.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--color-md-success)] opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--color-md-success)]" />
          </span>
        )
      )}
    </button>
  );
};
