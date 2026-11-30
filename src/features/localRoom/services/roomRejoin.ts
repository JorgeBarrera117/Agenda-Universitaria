import type { RoomInvite } from '../types/room';

/**
 * Salas a las que se puede volver sin preguntar el PIN otra vez (ver ADR 013, «Volver a entrar»).
 *
 * Al entrar a una sala por wifi se recuerda su invitación (direcciones, puerto y PIN) junto con la
 * ETIQUETA de su sesión. Si el teléfono cierra la app (o se corta la red), al volver la recepción la
 * reconoce en «Salas en esta red» y ofrece «Volver a entrar»: se envía la misma solicitud cifrada de
 * siempre. Si el anfitrión aún te tiene en la lista, entras directo; si saliste, esperas su permiso.
 *
 * Seguridad: el PIN de una sala solo sirve para esa sesión (la sal cambia en cada sala) y la sala es
 * efímera. Aun así se guarda poco tiempo (12 h), como máximo 5 salas, y se olvida al cerrarse la
 * sala, si te retiran o si no te aceptan. Vive solo en este dispositivo (localStorage).
 */

const STORAGE_KEY = 'agenda_room_rejoin_v1';
const MAX_ENTRIES = 5;
const TTL_MS = 12 * 60 * 60 * 1000;

export interface RejoinEntry {
  tag: string;
  roomName: string;
  hostName: string;
  hosts: string[];
  port: number;
  pin: string;
  savedAt: number;
}

function isEntry(value: unknown): value is RejoinEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.tag === 'string' &&
    typeof entry.roomName === 'string' &&
    typeof entry.hostName === 'string' &&
    Array.isArray(entry.hosts) &&
    entry.hosts.every((host) => typeof host === 'string') &&
    typeof entry.port === 'number' &&
    typeof entry.pin === 'string' &&
    /^\d{4}(\d{2})?$/.test(entry.pin) &&
    typeof entry.savedAt === 'number'
  );
}

function read(): RejoinEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    const now = Date.now();
    return Array.isArray(parsed) ? parsed.filter(isEntry).filter((entry) => now - entry.savedAt < TTL_MS) : [];
  } catch {
    return [];
  }
}

function write(entries: RejoinEntry[]): void {
  try {
    if (entries.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sin almacenamiento: no se podrá volver sin el PIN, nada más
  }
}

export function listRejoinable(): RejoinEntry[] {
  return read();
}

export function findRejoinable(tag: string): RejoinEntry | undefined {
  return read().find((entry) => entry.tag === tag);
}

/** Recuerda la sala recién visitada (la más reciente primero). */
export function rememberRoom(entry: Omit<RejoinEntry, 'savedAt'>): void {
  write([{ ...entry, savedAt: Date.now() }, ...read().filter((item) => item.tag !== entry.tag)]);
}

export function forgetRoom(tag: string): void {
  write(read().filter((entry) => entry.tag !== tag));
}

/** La invitación para volver, con las direcciones donde se ve ahora la sala (la IP pudo cambiar). */
export function rejoinInvite(entry: RejoinEntry, currentHosts: readonly string[] = [], currentPort?: number): RoomInvite {
  const hosts = [...new Set([...currentHosts, ...entry.hosts])];
  return { hosts, port: currentPort ?? entry.port, pin: entry.pin, name: entry.roomName };
}
