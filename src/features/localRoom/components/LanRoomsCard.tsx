import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, History, KeyRound, LoaderCircle, Lock, Wifi } from 'lucide-react';
import { watchLanRooms } from '../services/roomLan';
import { findRejoinable, type RejoinEntry } from '../services/roomRejoin';
import type { LanRoom, RoomContact } from '../types/room';
import { ROOM_FILLED_BUTTON, ROOM_INPUT_INLINE, ROOM_TEXT_BUTTON } from './roomStyles';

interface LanRoomsCardProps {
  disabled: boolean;
  joining: boolean;
  /** Compañeros guardados: si el anfitrión es uno de ellos, se marca la sala. */
  contacts: readonly RoomContact[];
  /** Volver a una sala recordada (sin preguntar el PIN). */
  onRejoin: (entry: RejoinEntry, room: LanRoom) => Promise<void>;
  /** Entrar por primera vez con el PIN que dice el anfitrión. */
  onJoin: (room: LanRoom, pin: string) => Promise<void>;
}

/**
 * «Salas en esta red»: las salas que se anuncian en la red wifi (ver roomLan.ts). Busca sola mientras
 * la recepción está abierta (por wifi no hace falta ningún permiso). Las salas en las que ya estuviste
 * van primero y ofrecen «Volver a entrar», sin volver a preguntar el PIN.
 */
export const LanRoomsCard: React.FC<LanRoomsCardProps> = ({ disabled, joining, contacts, onRejoin, onJoin }) => {
  const [rooms, setRooms] = useState<LanRoom[]>([]);
  const [selected, setSelected] = useState<LanRoom | null>(null);
  const [pin, setPin] = useState('');

  useEffect(() => watchLanRooms(setRooms), []);

  // Recordadas primero; dentro de cada grupo, por nombre (ya vienen ordenadas)
  const list = useMemo(
    () =>
      rooms
        .map((room) => ({ room, rejoin: findRejoinable(room.tag), companion: Boolean(room.hostTag && contacts.some((c) => c.deviceId.startsWith(room.hostTag ?? ''))) }))
        .sort((a, b) => Number(Boolean(b.rejoin)) - Number(Boolean(a.rejoin))),
    [rooms, contacts]
  );

  // Si la sala elegida deja de anunciarse, se vuelve a la lista
  const selectedVisible = selected && rooms.some((room) => room.tag === selected.tag);

  const join = async () => {
    if (!selected || !/^(\d{4}|\d{6})$/.test(pin)) return;
    try {
      await onJoin(selected, pin);
    } catch {
      // El error lo muestra la recepción
    }
  };

  if (selected && selectedVisible) {
    return (
      <div className="rounded-2xl bg-[var(--color-md-surface-container-high)] p-3" aria-label="Entrar a una sala de esta red">
        <div className="flex items-center gap-1">
          <button type="button" className={`${ROOM_TEXT_BUTTON} -ml-2 min-h-9 px-2`} onClick={() => setSelected(null)} aria-label="Volver a las salas de esta red">
            <ChevronLeft aria-hidden="true" />
          </button>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-[var(--color-md-on-surface)]">{selected.roomName}</span>
            <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">Anfitrión: {selected.hostName} · pídele el PIN</span>
          </span>
        </div>
        <div className="mt-2 flex gap-2">
          <input
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="PIN"
            aria-label={`PIN de ${selected.roomName}`}
            inputMode="numeric"
            autoComplete="off"
            className={`${ROOM_INPUT_INLINE} min-w-0 flex-1 py-2.5 font-mono tracking-[0.3em]`}
          />
          <button type="button" className={`${ROOM_FILLED_BUTTON} shrink-0 px-4`} disabled={disabled || joining || pin.length < 4} onClick={() => void join()}>
            {joining ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
            Entrar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[var(--color-md-surface-container-high)] p-3" aria-label="Salas en esta red wifi">
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
          <Wifi className={`h-4 w-4 ${rooms.length === 0 ? 'animate-pulse motion-reduce:animate-none' : ''}`} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">Salas en esta red</span>
          <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]" role="status">
            {rooms.length === 0 ? 'Buscando en tu wifi…' : `${rooms.length} ${rooms.length === 1 ? 'sala abierta' : 'salas abiertas'} en tu wifi`}
          </span>
        </span>
      </div>
      {list.length > 0 && (
        <ul className="mt-2 space-y-1" aria-label="Salas encontradas en esta red">
          {list.map(({ room, rejoin, companion }) => (
            <li key={room.tag} className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-1.5">
              {rejoin ? (
                <History className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
              ) : (
                <Wifi className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-[var(--color-md-on-surface)]">{room.roomName}</span>
                <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">
                  {rejoin ? 'Estuviste aquí · ' : ''}Anfitrión: {room.hostName}
                  {companion ? ' · Compañero' : ''}
                </span>
              </span>
              {room.locked ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-md-on-surface-variant)]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Entrada cerrada
                </span>
              ) : rejoin ? (
                <button
                  type="button"
                  className={`${ROOM_FILLED_BUTTON} min-h-9 shrink-0 px-3 text-sm`}
                  disabled={disabled || joining}
                  onClick={() => void onRejoin(rejoin, room).catch(() => undefined)}
                >
                  {joining ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <History aria-hidden="true" />}
                  Volver a entrar
                </button>
              ) : (
                <button
                  type="button"
                  className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-secondary-container)] px-3 text-sm font-bold text-[var(--color-md-on-secondary-container)] disabled:opacity-50 [&>svg]:h-4 [&>svg]:w-4"
                  disabled={disabled || joining}
                  onClick={() => {
                    setSelected(room);
                    setPin('');
                  }}
                >
                  <KeyRound aria-hidden="true" />
                  Entrar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
