import React, { useState } from 'react';
import { Settings2, UserRoundX, UsersRound } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { useCompanionActions } from '../hooks/useCompanionActions';
import type { RoomContact } from '../types/room';
import type { RoomToast } from '../types/toast';
import { firstName } from '../utils/roomText';
import { RoomAvatar } from './RoomAvatar';
import { ROOM_ICON_BUTTON, ROOM_SECTION_TITLE, ROOM_TEXT_BUTTON } from './roomStyles';

interface SavedCompanionsRowProps {
  contacts: RoomContact[];
  /** Huellas de compañeros que tienen una sala abierta a la vista (en la red o por Bluetooth). */
  openIds: ReadonlySet<string>;
  onPick: (contact: RoomContact) => void;
  onShowToast: RoomToast;
}

const lastSeenFormatter = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });

/**
 * Fila horizontal de «Compañeros guardados» en la recepción. El punto verde indica que ese
 * compañero tiene una sala abierta a la vista; tocarlo la elige.
 */
export const SavedCompanionsRow: React.FC<SavedCompanionsRowProps> = ({ contacts, openIds, onPick, onShowToast }) => {
  const [managing, setManaging] = useState(false);
  const { remove } = useCompanionActions(onShowToast);
  // Al quitar al último la ventana sigue abierta: ahí está su «Deshacer»
  if (contacts.length === 0 && !managing) return null;
  // Primero los que tienen una sala abierta
  const ordered = [...contacts].sort((a, b) => Number(openIds.has(b.deviceId)) - Number(openIds.has(a.deviceId)));

  return (
    <section aria-labelledby="room-companions-title">
      <div className="flex items-center justify-between gap-2">
        <h3 id="room-companions-title" className={`${ROOM_SECTION_TITLE} flex min-w-0 items-center gap-1.5`}>
          <UsersRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Compañeros guardados
        </h3>
        <button type="button" className={`${ROOM_TEXT_BUTTON} shrink-0`} onClick={() => setManaging(true)}>
          <Settings2 aria-hidden="true" />
          Administrar
        </button>
      </div>
      <ScrollRow as="ul" className="-mx-1 mt-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Compañeros guardados">
        {ordered.map((contact) => {
          const open = openIds.has(contact.deviceId);
          return (
            <li key={contact.deviceId} className="shrink-0">
              <button
                type="button"
                onClick={() => onPick(contact)}
                aria-label={`${contact.name}${open ? ', tiene una sala abierta' : ''}`}
                className="flex w-[72px] flex-col items-center gap-1 rounded-2xl px-1 py-1.5 transition-colors hover:bg-[var(--color-md-on-surface)]/5 active:scale-95"
              >
                <RoomAvatar name={contact.name} color={contact.color} photo={contact.avatarThumb} size="lg" online={open ? true : undefined} />
                <span className="w-full truncate text-center text-11px font-semibold text-[var(--color-md-on-surface)]">{firstName(contact.name)}</span>
              </button>
            </li>
          );
        })}
      </ScrollRow>

      {managing && (
        <Modal isOpen onClose={() => setManaging(false)} title="Compañeros guardados" maxWidth="sm">
          <p className="text-sm text-[var(--color-md-on-surface-variant)]">Se guardan solo en este dispositivo. En tus salas pueden entrar sin esperar, si activas «Compañeros sin espera».</p>
          {contacts.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-[var(--color-md-surface-container-high)] p-4 text-sm text-[var(--color-md-on-surface)]">No te queda ninguno. Los guardas desde la lista de participantes de una sala.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--color-md-outline-variant)]/40">
              {contacts.map((contact) => (
                <li key={contact.deviceId} className="flex min-h-14 items-center gap-3 py-1.5">
                  <RoomAvatar name={contact.name} color={contact.color} photo={contact.avatarThumb} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-bold text-[var(--color-md-on-surface)]">{contact.name}</span>
                    <span className="block text-xs text-[var(--color-md-on-surface-variant)]">Coincidieron el {lastSeenFormatter.format(new Date(contact.lastSeen))}</span>
                  </span>
                  <button type="button" className={ROOM_ICON_BUTTON} aria-label={`Quitar a ${contact.name} de compañeros`} title="Quitar" onClick={() => void remove(contact.deviceId, contact.name)}>
                    <UserRoundX aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </section>
  );
};
