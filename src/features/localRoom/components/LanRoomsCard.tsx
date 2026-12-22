import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, DoorOpen, History, LoaderCircle, Lock, Wifi } from 'lucide-react';
import { findRejoinable, type RejoinEntry } from '../services/roomRejoin';
import type { LanRoom, RoomContact } from '../types/room';
import { CompanionTag } from './CompanionTag';
import { PinForm } from './PinForm';
import { ROOM_FILLED_BUTTON, ROOM_TONAL_BUTTON } from './roomStyles';

interface LanRoomsCardProps {
  /** Salas que se anuncian ahora en la red wifi (las escucha la recepción). */
  rooms: LanRoom[];
  /** Etiqueta de la sala elegida para escribir su PIN. */
  selectedTag: string | null;
  onSelect: (tag: string | null) => void;
  disabled: boolean;
  joining: boolean;
  /** Compañeros guardados: si el anfitrión es uno de ellos, se marca la sala. */
  contacts: readonly RoomContact[];
  /** Volver a una sala recordada (sin preguntar el PIN). */
  onRejoin: (entry: RejoinEntry, room: LanRoom) => Promise<void>;
  /** Entrar por primera vez con el PIN que dice el anfitrión. */
  onJoin: (room: LanRoom, pin: string) => Promise<void>;
  onCreate: () => void;
}

/** Pasado este tiempo sin salas, la búsqueda sigue pero ya se dice qué hacer. */
const PATIENCE_MS = 6_000;

/**
 * «Salas en esta red»: las salas que se anuncian en la red wifi (ver roomLan.ts). Busca sola mientras
 * la recepción está abierta (por wifi no hace falta ningún permiso). Las salas en las que ya estuviste
 * van primero y ofrecen «Volver a entrar», sin volver a preguntar el PIN.
 */
export const LanRoomsCard: React.FC<LanRoomsCardProps> = ({ rooms, selectedTag, onSelect, disabled, joining, contacts, onRejoin, onJoin, onCreate }) => {
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  // Recordadas primero; dentro de cada grupo, por nombre (ya vienen ordenadas)
  const list = useMemo(
    () =>
      rooms
        .map((room) => ({ room, rejoin: findRejoinable(room.tag), companion: Boolean(room.hostTag && contacts.some((c) => c.deviceId.startsWith(room.hostTag ?? ''))) }))
        .sort((a, b) => Number(Boolean(b.rejoin)) - Number(Boolean(a.rejoin))),
    [rooms, contacts]
  );

  // Si la sala elegida deja de anunciarse, se vuelve a la lista
  const selected = rooms.find((room) => room.tag === selectedTag);
  if (selected) {
    return (
      <PinForm
        key={selected.tag}
        roomName={selected.roomName}
        hostName={selected.hostName}
        disabled={disabled}
        joining={joining}
        onJoin={(pin) => onJoin(selected, pin)}
        onBack={() => onSelect(null)}
      />
    );
  }

  const guide = rooms.length === 0 && waited;
  return (
    <section className="rounded-2xl bg-[var(--color-md-surface-container-high)] p-3" aria-label="Salas en esta red wifi">
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
          <Wifi className={`h-4 w-4 ${rooms.length === 0 ? 'animate-pulse motion-reduce:animate-none' : ''}`} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">Salas en esta red</span>
          <span className="block text-xs text-[var(--color-md-on-surface-variant)]" role="status">
            {rooms.length > 0 ? `${rooms.length} ${rooms.length === 1 ? 'sala abierta' : 'salas abiertas'} en tu wifi` : guide ? 'Ninguna por ahora. Seguimos buscando.' : 'Buscando en tu wifi…'}
          </span>
        </span>
      </div>
      {guide && (
        <div className="mt-3 flex flex-col gap-3 border-t border-[var(--color-md-outline-variant)]/40 pt-3 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 text-xs text-[var(--color-md-on-surface-variant)]">Revisa que estén en la misma red wifi. Si nadie ha abierto una sala, abre la tuya.</p>
          <button type="button" className={`hit-44 ${ROOM_TONAL_BUTTON} min-h-10 shrink-0`} onClick={onCreate}>
            <DoorOpen aria-hidden="true" />
            Crear una sala
          </button>
        </div>
      )}
      {list.length > 0 && (
        <ul className="mt-2 divide-y divide-[var(--color-md-outline-variant)]/40" aria-label="Salas encontradas en esta red">
          {list.map(({ room, rejoin, companion }) => {
            const text = (
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-bold text-[var(--color-md-on-surface)]">{room.roomName}</span>
                <span className="flex flex-wrap items-center gap-x-0 gap-y-1 text-xs text-[var(--color-md-on-surface-variant)]">
                  {rejoin ? 'Ya estuviste aquí · ' : ''}De {room.hostName}
                  {companion && <CompanionTag />}
                </span>
              </span>
            );
            if (room.locked) {
              return (
                <li key={room.tag} className="flex min-h-14 items-center gap-3 px-1 py-2">
                  {text}
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-md-on-surface-variant)]">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    Entrada cerrada
                  </span>
                </li>
              );
            }
            if (rejoin) {
              return (
                <li key={room.tag} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-1 py-2">
                  {text}
                  <button
                    type="button"
                    className={`hit-44 ${ROOM_FILLED_BUTTON} min-h-10 shrink-0 px-4`}
                    disabled={disabled || joining}
                    onClick={() => void onRejoin(rejoin, room).catch(() => undefined)}
                  >
                    {joining ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <History aria-hidden="true" />}
                    Volver a entrar
                  </button>
                </li>
              );
            }
            // Toda la fila abre el paso del PIN (Fitts)
            return (
              <li key={room.tag}>
                <button
                  type="button"
                  disabled={disabled || joining}
                  onClick={() => onSelect(room.tag)}
                  aria-label={`Entrar a ${room.roomName}, de ${room.hostName}`}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl px-1 py-2 text-left transition-colors hover:bg-[var(--color-md-on-surface)]/5 active:scale-[0.98] disabled:opacity-40"
                >
                  {text}
                  <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[var(--color-md-primary)]">
                    Entrar
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
