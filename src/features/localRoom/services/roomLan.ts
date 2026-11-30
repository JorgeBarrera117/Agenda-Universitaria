import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { LocalRoom } from '../../../shared/plugins/localRoom';
import { ROOM_PROTOCOL_VERSION, isRecord } from './roomProtocol';
import type { LanRoom } from '../types/room';

/**
 * «Salas en esta red»: descubrimiento de salas por wifi (ver ADR 013).
 *
 * El anfitrión anuncia su sala cada 2 s con un datagrama UDP de difusión (Android: LanBeacon.java,
 * Windows: electron/roomBeacon.cjs, puerto 47811). Los invitados con la recepción abierta lo escuchan.
 * El anuncio es público a propósito (como el de Nearby): nombre de la sala, anfitrión, puerto, si
 * está bloqueada, el inicio de la huella del anfitrión y una ETIQUETA de la sesión derivada de la sal.
 * El PIN nunca viaja en el anuncio; entrar sigue exigiendo la solicitud cifrada con él.
 */

const BEACON_APP = 'agenda-room';
/** Una sala que deja de anunciarse durante este tiempo desaparece de la lista. */
const ROOM_TTL_MS = 7_000;
const DEV_CHANNEL = 'agenda-room-lan-dev';
const DEV_INTERVAL_MS = 2_000;

type Platform = 'android' | 'electron' | 'dev' | 'none';

function lanPlatform(): Platform {
  if (Capacitor.getPlatform() === 'android') return 'android';
  if (typeof window !== 'undefined' && window.electronAPI?.roomLanBeacon) return 'electron';
  if (import.meta.env.DEV && typeof BroadcastChannel !== 'undefined') return 'dev';
  return 'none';
}

export const isLanDiscoveryAvailable = (): boolean => lanPlatform() !== 'none';

/* ------------------------------------------------------------------ Anuncio */

/** Etiqueta pública de la sesión: SHA-256 de la sal, 12 caracteres base64url (no revela la sal). */
export async function roomTagFromSalt(salt: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`agenda-room-tag|${salt}`)));
  let binary = '';
  for (const byte of digest) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 12);
}

export interface LanBeaconFields {
  tag: string;
  roomName: string;
  hostName: string;
  port: number;
  locked: boolean;
  hostTag?: string;
}

export function buildLanBeacon(fields: LanBeaconFields): string {
  return JSON.stringify({
    a: BEACON_APP,
    v: ROOM_PROTOCOL_VERSION,
    t: fields.tag,
    n: fields.roomName.slice(0, 60),
    h: fields.hostName.slice(0, 40),
    p: fields.port,
    l: fields.locked ? 1 : 0,
    ...(fields.hostTag ? { k: fields.hostTag.slice(0, 10) } : {}),
  });
}

const TAG_PATTERN = /^[A-Za-z0-9_-]{8,32}$/;
const IPV4_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/** Valida un anuncio recibido. null si no es de esta app, es de otra versión o viene mal formado. */
export function parseLanBeacon(ip: string, payload: string, now = Date.now()): LanRoom | null {
  if (payload.length > 1024) return null;
  if (ip !== 'dev' && !IPV4_PATTERN.test(ip)) return null;
  let data: unknown;
  try {
    data = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.a !== BEACON_APP || data.v !== ROOM_PROTOCOL_VERSION) return null;
  const { t, n, h, p, l, k } = data;
  if (typeof t !== 'string' || !TAG_PATTERN.test(t)) return null;
  if (typeof n !== 'string' || !n.trim() || n.length > 60) return null;
  if (typeof h !== 'string' || h.length > 40) return null;
  if (typeof p !== 'number' || !Number.isInteger(p) || p < 0 || p > 65_535) return null;
  if (k !== undefined && (typeof k !== 'string' || !/^[A-Za-z0-9_-]{1,10}$/.test(k))) return null;
  return { tag: t, hosts: [ip], port: p, roomName: n.trim(), hostName: h.trim(), hostTag: typeof k === 'string' ? k : undefined, locked: l === 1, lastSeen: now };
}

/* ------------------------------------------------------------------ Anfitrión: anunciar */

let devBeaconTimer: ReturnType<typeof setInterval> | null = null;
let devBeaconChannel: BroadcastChannel | null = null;
let devBeaconPayload = '';

/** Anuncia la sala (o cambia lo anunciado). null deja de anunciarla. */
export async function setLanBeacon(payload: string | null): Promise<void> {
  switch (lanPlatform()) {
    case 'android':
      await (payload ? LocalRoom.startLanBeacon({ payload }) : LocalRoom.stopLanBeacon()).catch(() => undefined);
      return;
    case 'electron':
      await window.electronAPI?.roomLanBeacon(payload).catch(() => undefined);
      return;
    case 'dev':
      if (!payload) {
        if (devBeaconTimer) clearInterval(devBeaconTimer);
        devBeaconTimer = null;
        devBeaconChannel?.close();
        devBeaconChannel = null;
        return;
      }
      devBeaconPayload = payload;
      if (!devBeaconChannel) {
        devBeaconChannel = new BroadcastChannel(DEV_CHANNEL);
        const send = () => devBeaconChannel?.postMessage({ payload: devBeaconPayload });
        send();
        devBeaconTimer = setInterval(send, DEV_INTERVAL_MS);
      }
      return;
    default:
      return;
  }
}

/* ------------------------------------------------------------------ Invitado: escuchar */

/** Empieza a escuchar anuncios; cada uno se entrega sin validar (lo valida watchLanRooms). */
function listen(onBeacon: (ip: string, payload: string) => void): () => void {
  switch (lanPlatform()) {
    case 'android': {
      const handle: Promise<PluginListenerHandle> = LocalRoom.addListener('lanRoom', (event) => onBeacon(event.ip, event.payload));
      void LocalRoom.startLanDiscovery().catch(() => undefined);
      return () => {
        void handle.then((h) => h.remove());
        void LocalRoom.stopLanDiscovery().catch(() => undefined);
      };
    }
    case 'electron': {
      const api = window.electronAPI;
      if (!api) return () => undefined;
      const unsubscribe = api.onRoomLanFound((room) => onBeacon(room.ip, room.payload));
      void api.roomLanDiscovery(true).catch(() => undefined);
      return () => {
        unsubscribe();
        void api.roomLanDiscovery(false).catch(() => undefined);
      };
    }
    case 'dev': {
      const channel = new BroadcastChannel(DEV_CHANNEL);
      channel.onmessage = (event: MessageEvent<unknown>) => {
        if (isRecord(event.data) && typeof event.data.payload === 'string') onBeacon('dev', event.data.payload);
      };
      return () => channel.close();
    }
    default:
      return () => undefined;
  }
}

/**
 * Lista viva de salas anunciadas en la red. onChange recibe la lista (por nombre) cada vez que
 * aparece, cambia o caduca una sala. Devuelve la función para dejar de escuchar.
 */
export function watchLanRooms(onChange: (rooms: LanRoom[]) => void): () => void {
  const rooms = new Map<string, LanRoom>();
  const publish = () => onChange([...rooms.values()].sort((a, b) => a.roomName.localeCompare(b.roomName, 'es')));
  const stop = listen((ip, payload) => {
    const room = parseLanBeacon(ip, payload);
    if (!room) return;
    // Una sala = una etiqueta, aunque llegue por varias redes: se juntan sus direcciones
    const previous = rooms.get(room.tag);
    const hosts = previous ? [...new Set([...previous.hosts, ...room.hosts])].slice(0, 4) : room.hosts;
    rooms.set(room.tag, { ...room, hosts });
    if (!previous || previous.locked !== room.locked || previous.roomName !== room.roomName || previous.hostName !== room.hostName || previous.hosts.length !== hosts.length) {
      publish();
    }
  });
  const sweep = setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const [tag, room] of rooms) {
      if (now - room.lastSeen > ROOM_TTL_MS) {
        rooms.delete(tag);
        changed = true;
      }
    }
    if (changed) publish();
  }, 2_000);
  return () => {
    clearInterval(sweep);
    stop();
  };
}
