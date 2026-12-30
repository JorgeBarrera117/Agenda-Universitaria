import { isPrivateIPv4, parseInviteText, type TransferInvite } from '../../transfer/services/transferProtocol.ts';
import type { RoomInvite } from '../../localRoom/types/room.ts';

/**
 * Contrato compartido de intercambio rápido 1-a-1 por QR (`agenda-share://v1`, ADR 046 §3)
 * y despacho del Escáner QR Universal entre `agenda-share://v1`, `agenda-room://v1` y
 * `agenda-transfer://v1`.
 */
export const QUICK_SHARE_BASE_PATH = '/agenda-share/v1';
export const QUICK_SHARE_CHUNK_BYTES = 524_288; // 512 KiB
export const QUICK_SHARE_INLINE_MAX_BUILD = 1_400;
export const QUICK_SHARE_INLINE_MAX_PARSE = 2_048;
export const QUICK_SHARE_INLINE_MAX_DECOMPRESSED = 131_072; // 128 KiB
export const QUICK_SHARE_MAX_BYTES = 300 * 1024 * 1024; // 300 MB

const SHARE_INVITE_PREFIX = 'agenda-share://v1?';
const ROOM_INVITE_PREFIX = 'agenda-room://v1?';
const TRANSFER_INVITE_PREFIX = 'agenda-transfer://v1?';
const MAX_HOSTS = 4;
const MAX_TITLE_IN_URI = 60;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
const KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const ROOM_PIN_PATTERN = /^(?:\d{4}|\d{6})$/;

export const QUICK_SHARE_KINDS = [
  'schedule',
  'agenda_event',
  'subject',
  'contact',
  'note',
  'document',
  'link',
] as const;

export type QuickShareKind = (typeof QUICK_SHARE_KINDS)[number];

export interface QuickShareInlineInvite {
  mode: 'inline';
  kind: Exclude<QuickShareKind, 'document'>;
  payload: string;
}

export interface QuickShareLanInvite {
  mode: 'lan';
  kind: QuickShareKind;
  hosts: string[];
  port: number;
  token: string;
  key: string;
  title?: string;
}

export interface QuickShareUploadInvite {
  mode: 'lan-upload';
  hosts: string[];
  port: number;
  token: string;
  key: string;
  deviceName?: string;
}

export type QuickShareInvite = QuickShareInlineInvite | QuickShareLanInvite | QuickShareUploadInvite;

export interface QuickShareHello {
  app: 'agenda-universitaria';
  v: 1;
  kind: QuickShareKind;
  title: string;
  subtitle?: string;
  fileName?: string;
  mimeType?: string;
  subjectName?: string;
  size: number;
  compressed: boolean;
  chunkSize: number;
  chunks: number;
  deviceName?: string;
}

export type UniversalQrResult =
  | { type: 'quick-share'; invite: QuickShareInvite }
  | { type: 'room'; invite: RoomInvite }
  | { type: 'transfer'; invite: TransferInvite }
  | { type: 'unknown' };

function isQuickShareKind(value: string | null): value is QuickShareKind {
  return value !== null && (QUICK_SHARE_KINDS as readonly string[]).includes(value);
}

function cleanTitle(value: string | null): string | undefined {
  if (!value) return undefined;
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_IN_URI).trim();
  return cleaned || undefined;
}

/** AAD exacto exigido por ADR 046 §3B para ligar cada bloque a su tipo, índice y total. */
export function quickShareChunkAad(kind: QuickShareKind, index: number, chunks: number): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(`agenda-share-v1:${kind}:${index}:${chunks}`) as Uint8Array<ArrayBuffer>;
}

export function buildQuickShareInlineUri(kind: Exclude<QuickShareKind, 'document'>, encodedPayload: string): string {
  if (encodedPayload.length < 1 || encodedPayload.length > QUICK_SHARE_INLINE_MAX_BUILD || !BASE64URL_PATTERN.test(encodedPayload)) {
    throw new Error('El contenido excede el límite permitido para QR directo.');
  }
  const params = new URLSearchParams({
    m: 'inline',
    k: kind,
    d: encodedPayload,
  });
  return SHARE_INVITE_PREFIX + params.toString();
}

export function buildQuickShareLanUri(invite: QuickShareLanInvite): string {
  if (invite.hosts.length === 0 || invite.hosts.length > MAX_HOSTS || !invite.hosts.every(isPrivateIPv4)) {
    throw new Error('Las direcciones IP de la invitación deben ser IPv4 privadas.');
  }
  if (!Number.isInteger(invite.port) || invite.port < 1024 || invite.port > 65535) {
    throw new Error('El puerto de la invitación no es válido.');
  }
  if (!TOKEN_PATTERN.test(invite.token) || !KEY_PATTERN.test(invite.key)) {
    throw new Error('El token o la clave de cifrado no son válidos.');
  }
  const params = new URLSearchParams({
    m: 'lan',
    k: invite.kind,
    h: invite.hosts.join(','),
    p: String(invite.port),
    t: invite.token,
    key: invite.key,
  });
  const title = cleanTitle(invite.title ?? null);
  if (title) params.set('n', title);
  return SHARE_INVITE_PREFIX + params.toString();
}

export function buildQuickShareUploadUri(invite: QuickShareUploadInvite): string {
  if (invite.hosts.length === 0 || invite.hosts.length > MAX_HOSTS || !invite.hosts.every(isPrivateIPv4)) {
    throw new Error('Las direcciones IP de la invitación deben ser IPv4 privadas.');
  }
  if (!Number.isInteger(invite.port) || invite.port < 1024 || invite.port > 65535) {
    throw new Error('El puerto de la invitación no es válido.');
  }
  if (!TOKEN_PATTERN.test(invite.token) || !KEY_PATTERN.test(invite.key)) {
    throw new Error('El token o la clave de cifrado no son válidos.');
  }
  const params = new URLSearchParams({
    m: 'lan',
    d: 'up',
    h: invite.hosts.join(','),
    p: String(invite.port),
    t: invite.token,
    key: invite.key,
  });
  const deviceName = cleanTitle(invite.deviceName ?? null);
  if (deviceName) params.set('n', deviceName);
  return SHARE_INVITE_PREFIX + params.toString();
}

export function parseQuickShareUri(text: string): QuickShareInvite | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith(SHARE_INVITE_PREFIX)) return null;
  const params = new URLSearchParams(trimmed.slice(SHARE_INVITE_PREFIX.length));
  const mode = params.get('m');

  if (mode === 'lan' && params.get('d') === 'up') {
    const hosts = (params.get('h') ?? '').split(',').filter(Boolean);
    const port = Number(params.get('p'));
    const token = params.get('t') ?? '';
    const key = params.get('key') ?? '';
    if (hosts.length === 0 || hosts.length > MAX_HOSTS || !hosts.every(isPrivateIPv4)) return null;
    if (!Number.isInteger(port) || port < 1024 || port > 65535) return null;
    if (!TOKEN_PATTERN.test(token) || !KEY_PATTERN.test(key)) return null;
    const deviceName = cleanTitle(params.get('n'));
    return { mode: 'lan-upload', hosts, port, token, key, ...(deviceName ? { deviceName } : {}) };
  }

  const kind = params.get('k');
  if (!isQuickShareKind(kind)) return null;

  if (mode === 'inline') {
    if (kind === 'document') return null;
    const payload = params.get('d') ?? '';
    if (payload.length < 1 || payload.length > QUICK_SHARE_INLINE_MAX_PARSE) return null;
    if (!BASE64URL_PATTERN.test(payload)) return null;
    return { mode: 'inline', kind, payload };
  }

  if (mode === 'lan') {
    const hosts = (params.get('h') ?? '').split(',').filter(Boolean);
    const port = Number(params.get('p'));
    const token = params.get('t') ?? '';
    const key = params.get('key') ?? '';
    if (hosts.length === 0 || hosts.length > MAX_HOSTS || !hosts.every(isPrivateIPv4)) return null;
    if (!Number.isInteger(port) || port < 1024 || port > 65535) return null;
    if (!TOKEN_PATTERN.test(token) || !KEY_PATTERN.test(key)) return null;
    const title = cleanTitle(params.get('n'));
    return { mode: 'lan', kind, hosts, port, token, key, ...(title ? { title } : {}) };
  }

  return null;
}

function parseRoomInviteSafe(text: string): RoomInvite | null {
  if (!text.startsWith(ROOM_INVITE_PREFIX)) return null;
  const params = new URLSearchParams(text.slice(ROOM_INVITE_PREFIX.length));
  const hosts = (params.get('h') ?? '')
    .split(',')
    .map((h) => h.trim())
    .filter((h) => isPrivateIPv4(h) || h === 'dev' || h === 'nearby')
    .slice(0, MAX_HOSTS);
  const port = Number(params.get('p'));
  const pin = params.get('pin') ?? '';
  if (hosts.length === 0 || !Number.isInteger(port) || port < 0 || port > 65535 || !ROOM_PIN_PATTERN.test(pin)) {
    return null;
  }
  const name = params.get('n')?.slice(0, 40) || undefined;
  return { hosts, port, pin, ...(name ? { name } : {}) };
}

/** Clasifica cualquier QR leído en la cámara antes de iniciar conexiones de red. */
export function classifyUniversalQr(text: string): UniversalQrResult {
  const trimmed = text.trim();
  if (trimmed.startsWith(SHARE_INVITE_PREFIX)) {
    const invite = parseQuickShareUri(trimmed);
    return invite ? { type: 'quick-share', invite } : { type: 'unknown' };
  }
  if (trimmed.startsWith(ROOM_INVITE_PREFIX)) {
    const invite = parseRoomInviteSafe(trimmed);
    return invite ? { type: 'room', invite } : { type: 'unknown' };
  }
  if (trimmed.startsWith(TRANSFER_INVITE_PREFIX)) {
    const invite = parseInviteText(trimmed);
    return invite ? { type: 'transfer', invite } : { type: 'unknown' };
  }
  return { type: 'unknown' };
}

/** Dónde corre la app: de eso depende qué códigos QR puede atender. */
export type QrDevice = 'android' | 'windows' | 'browser';

/**
 * Por qué este dispositivo no puede atender un código que sí es de la agenda, o null si puede. Un
 * navegador no abre conexiones a la red wifi: solo recibe lo que cabe entero en el código (ADR 063).
 */
export function unsupportedQrHint(classified: UniversalQrResult, device: QrDevice): string | null {
  if (device === 'android' || classified.type === 'unknown') return null;
  if (classified.type === 'transfer') return 'Ese código pasa una agenda completa. Léelo con la app de tu teléfono.';
  if (classified.type === 'room') {
    return device === 'browser' ? 'Ese código es de una Sala Local. Entra con la app de Android o de Windows.' : null;
  }
  if (classified.invite.mode === 'lan-upload') return 'Ese código lo lee un teléfono, para enviarle algo a esa PC.';
  if (classified.invite.mode === 'lan' && device === 'browser') {
    return 'Ese contenido viaja por wifi y el navegador no puede recibirlo. Pídelo como archivo, o léelo con la app de Android o de Windows.';
  }
  return null;
}
