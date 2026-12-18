import {
  QUICK_SHARE_INLINE_MAX_DECOMPRESSED,
  quickShareChunkAad,
  type QuickShareKind,
} from './quickShareProtocol.ts';

/**
 * Compresión gzip acotada (anti zip-bomb) y cifrado AES-256-GCM por bloques de `agenda-share://v1`.
 * Módulo puro WebCrypto + CompressionStream: funciona igual en navegador, Android WebView, Electron y Node 24.
 */
const KEY_BYTES = 32;
const IV_BYTES = 12;
const BASE64_CHUNK = 0x6000;

export class QuickShareCryptoError extends Error {}

export function createQuickShareKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(KEY_BYTES));
  return bytesToBase64Url(bytes);
}

async function importAesKey(keyBase64Url: string): Promise<CryptoKey> {
  const raw = base64UrlToBytes(keyBase64Url);
  if (raw.length !== KEY_BYTES) throw new QuickShareCryptoError('Clave de intercambio no válida.');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function compressGzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Descomprime gzip leyendo bloque a bloque y abortando inmediatamente si supera `maxBytes`
 * (protección obligatoria contra zip-bomb de ADR 046 §3A).
 */
export async function decompressGzipBounded(
  bytes: Uint8Array<ArrayBuffer>,
  maxBytes: number
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel('zip-bomb-guard').catch(() => undefined);
        throw new QuickShareCryptoError('El contenido recibido supera el tamaño máximo permitido.');
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof QuickShareCryptoError) throw error;
    throw new QuickShareCryptoError('No se pudo descomprimir el contenido recibido.');
  }

  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

export async function encodeInlineJson(json: string): Promise<string> {
  const compressed = await compressGzip(new TextEncoder().encode(json) as Uint8Array<ArrayBuffer>);
  return bytesToBase64Url(compressed);
}

export async function decodeInlineJson(encoded: string): Promise<string> {
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = base64UrlToBytes(encoded);
  } catch {
    throw new QuickShareCryptoError('El código QR está dañado o incompleto.');
  }
  const plain = await decompressGzipBounded(bytes, QUICK_SHARE_INLINE_MAX_DECOMPRESSED);
  return new TextDecoder().decode(plain);
}

export async function sealQuickShareChunk(
  plain: Uint8Array<ArrayBuffer>,
  keyBase64Url: string,
  kind: QuickShareKind,
  index: number,
  chunks: number
): Promise<string> {
  const key = await importAesKey(keyBase64Url);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const aad = quickShareChunkAad(kind, index, chunks);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, plain)
  );
  const sealed = new Uint8Array(IV_BYTES + cipher.byteLength);
  sealed.set(iv, 0);
  sealed.set(cipher, IV_BYTES);
  return bytesToBase64(sealed);
}

export async function openQuickShareChunk(
  sealedBase64: string,
  keyBase64Url: string,
  kind: QuickShareKind,
  index: number,
  chunks: number
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await importAesKey(keyBase64Url);
  let sealed: Uint8Array<ArrayBuffer>;
  try {
    sealed = base64ToBytes(sealedBase64.trim());
  } catch {
    throw new QuickShareCryptoError('Un bloque recibido llegó incompleto.');
  }
  if (sealed.byteLength <= IV_BYTES) {
    throw new QuickShareCryptoError('Un bloque recibido está vacío o dañado.');
  }
  const iv = sealed.subarray(0, IV_BYTES);
  const cipher = sealed.subarray(IV_BYTES);
  const aad = quickShareChunkAad(kind, index, chunks);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, cipher));
  } catch {
    throw new QuickShareCryptoError('No se pudo verificar la integridad de un bloque recibido.');
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) {
    const chunk = bytes.subarray(offset, offset + BASE64_CHUNK);
    let binary = '';
    for (let i = 0; i < chunk.length; i += 1) binary += String.fromCharCode(chunk[i]);
    parts.push(btoa(binary));
  }
  return parts.join('');
}

export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const clean = base64.replace(/\s+/g, '');
  const step = (BASE64_CHUNK / 3) * 4;
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (let offset = 0; offset < clean.length; offset += step) {
    const binary = atob(clean.slice(offset, offset + step));
    const chunk = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) chunk[i] = binary.charCodeAt(i);
    chunks.push(chunk);
    total += chunk.length;
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  return base64ToBytes(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
}
