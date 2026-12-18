import { Capacitor, CapacitorHttp, type PluginListenerHandle } from '@capacitor/core';
import type { ElectronQuickShareEvent, ElectronQuickShareMeta } from '../../../electron';
import { getBlob } from '../../subjects/services/documentStorage';
import { WidgetBridge } from '../../../shared/plugins/widgetBridge';
import { parseSharedFileContent, type IncomingSharedFile } from '../../../shared/hooks/useIncomingSharedFile';
import {
  QUICK_SHARE_BASE_PATH,
  QUICK_SHARE_CHUNK_BYTES,
  QUICK_SHARE_INLINE_MAX_BUILD,
  QUICK_SHARE_MAX_BYTES,
  buildQuickShareInlineUri,
  buildQuickShareLanUri,
  type QuickShareHello,
  type QuickShareInvite,
  type QuickShareKind,
  type QuickShareLanInvite,
} from './quickShareProtocol';
import {
  compressGzip,
  createQuickShareKey,
  decompressGzipBounded,
  encodeInlineJson,
  decodeInlineJson,
  openQuickShareChunk,
  sealQuickShareChunk,
} from './quickShareCrypto';

/**
 * Motor unificado de intercambio rápido 1-a-1 por QR (`agenda-share://v1`, ADR 046 §3).
 * - El emisor usa `inline` (sin red) si el JSON comprimido cabe en <= 1400 chars.
 * - Para archivos (`document`) o elementos grandes usa `lan` por bloques de 512 KiB cifrados.
 */
export type QuickSharePayload =
  | {
      kind: Exclude<QuickShareKind, 'document'>;
      title: string;
      subtitle?: string;
      json: string;
    }
  | {
      kind: 'document';
      documentId: string;
      title: string;
      subtitle?: string;
      fileName: string;
      mimeType: string;
      subjectName?: string;
      sizeBytes: number;
    };

export type QuickShareHostEvent = ElectronQuickShareEvent;

export interface QuickShareHostSession {
  mode: 'inline' | 'lan';
  qrText: string;
  expiresAt?: number;
  deviceName?: string;
  stop: () => void;
}

export type QuickShareReceiveResult =
  | { kind: 'package'; parsed: IncomingSharedFile }
  | { kind: 'document'; blob: Blob; fileName: string; mimeType: string; subjectName?: string; sizeBytes: number };

const HELLO_TIMEOUT_MS = 4_000;
const CHUNK_TIMEOUT_MS = 25_000;

function isElectronQuickShare(): boolean {
  return typeof window !== 'undefined' && typeof window.electronAPI?.startQuickShare === 'function';
}

function isAndroidPlatform(): boolean {
  return Capacitor.getPlatform() === 'android';
}

export function canUseQuickShareLan(): boolean {
  return isElectronQuickShare() || isAndroidPlatform();
}

export async function startQuickShareHost(
  payload: QuickSharePayload,
  onEvent: (event: QuickShareHostEvent) => void
): Promise<QuickShareHostSession> {
  // 1. Intento directo inline (sin Wi-Fi ni servidor)
  if (payload.kind !== 'document') {
    const encoded = await encodeInlineJson(payload.json);
    if (encoded.length <= QUICK_SHARE_INLINE_MAX_BUILD) {
      return {
        mode: 'inline',
        qrText: buildQuickShareInlineUri(payload.kind, encoded),
        stop: () => undefined,
      };
    }
  }

  // 2. Modo LAN cifrado por bloques (requiere app de Android o Windows)
  if (!canUseQuickShareLan()) {
    throw new Error(
      payload.kind === 'document'
        ? 'Para pasar archivos por QR usa la app de Android o Windows. Aquí puedes usar «Compartir por otra app» o la Sala Local.'
        : 'Este elemento es demasiado grande para un QR directo sin red. En la app de Android o Windows se enviará por Wi-Fi automáticamente.'
    );
  }

  let sourceBlob: Blob;
  let compressed = false;
  let fileName: string | undefined;
  let mimeType: string | undefined;
  let subjectName: string | undefined;

  if (payload.kind === 'document') {
    const blob = await getBlob(payload.documentId);
    if (!blob) throw new Error('No se encontró el archivo en este dispositivo.');
    if (blob.size > QUICK_SHARE_MAX_BYTES) {
      throw new Error('Ese archivo supera el límite máximo de 300 MB.');
    }
    sourceBlob = blob;
    fileName = payload.fileName;
    mimeType = payload.mimeType || blob.type || 'application/octet-stream';
    subjectName = payload.subjectName;
  } else {
    const rawBytes = new TextEncoder().encode(payload.json) as Uint8Array<ArrayBuffer>;
    const gzipped = await compressGzip(rawBytes);
    if (gzipped.byteLength > QUICK_SHARE_MAX_BYTES) {
      throw new Error('Este elemento supera el límite máximo de 300 MB.');
    }
    sourceBlob = new Blob([gzipped], { type: 'application/gzip' });
    compressed = true;
  }

  const key = createQuickShareKey();
  const chunks = Math.max(1, Math.ceil(sourceBlob.size / QUICK_SHARE_CHUNK_BYTES));
  const meta: ElectronQuickShareMeta = {
    kind: payload.kind,
    title: payload.title.slice(0, 120),
    ...(payload.subtitle ? { subtitle: payload.subtitle.slice(0, 160) } : {}),
    ...(fileName ? { fileName: fileName.slice(0, 160) } : {}),
    ...(mimeType ? { mimeType: mimeType.slice(0, 120) } : {}),
    ...(subjectName ? { subjectName: subjectName.slice(0, 120) } : {}),
    size: sourceBlob.size,
    compressed,
    chunkSize: QUICK_SHARE_CHUNK_BYTES,
    chunks,
  };

  const buildEncryptedChunk = async (index: number): Promise<string> => {
    const start = index * QUICK_SHARE_CHUNK_BYTES;
    const end = Math.min(sourceBlob.size, start + QUICK_SHARE_CHUNK_BYTES);
    const slice = new Uint8Array(await sourceBlob.slice(start, end).arrayBuffer());
    return sealQuickShareChunk(slice, key, payload.kind, index, chunks);
  };

  const startElectron = isElectronQuickShare() ? window.electronAPI?.startQuickShare : undefined;
  if (startElectron && window.electronAPI) {
    const api = window.electronAPI;
    const unsubEvent = api.onQuickShareEvent?.(onEvent) ?? (() => undefined);
    const unsubChunk =
      api.onQuickShareChunkRequest?.((req) => {
        void buildEncryptedChunk(req.index)
          .then((data) => api.replyQuickShareChunk?.({ requestId: req.requestId, data }))
          .catch((err: unknown) =>
            api.replyQuickShareChunk?.({
              requestId: req.requestId,
              error: err instanceof Error ? err.message : 'No se pudo leer el bloque.',
            })
          );
      }) ?? (() => undefined);

    try {
      const info = await startElectron({ meta });
      const qrText = buildQuickShareLanUri({
        mode: 'lan',
        kind: payload.kind,
        hosts: info.hosts,
        port: info.port,
        token: info.token,
        key,
        title: payload.title.slice(0, 60),
      });
      return {
        mode: 'lan',
        qrText,
        expiresAt: info.expiresAt,
        deviceName: info.deviceName,
        stop: () => {
          unsubEvent();
          unsubChunk();
          void api.stopQuickShare?.();
        },
      };
    } catch (error) {
      unsubEvent();
      unsubChunk();
      throw error;
    }
  }

  // Android Capacitor
  const handles: PluginListenerHandle[] = [];
  let disposed = false;
  const cleanup = () => {
    disposed = true;
    for (const h of handles) void h.remove();
    void WidgetBridge.stopQuickShareServer().catch(() => undefined);
  };

  try {
    const evHandle = await WidgetBridge.addListener('quickShareEvent', (raw) => {
      if (disposed) return;
      switch (raw.type) {
        case 'connected':
        case 'sent':
        case 'expired':
        case 'blocked':
          onEvent({ type: raw.type });
          break;
        case 'progress':
          if (typeof raw.index === 'number' && typeof raw.chunks === 'number') {
            onEvent({ type: 'progress', index: raw.index, chunks: raw.chunks });
          }
          break;
        case 'error':
          onEvent({ type: 'error', message: 'Falló la conexión local.' });
          break;
        default:
          break;
      }
    });
    handles.push(evHandle);

    const reqHandle = await WidgetBridge.addListener('quickShareChunkRequest', (req) => {
      if (disposed) return;
      void buildEncryptedChunk(req.index)
        .then((data) => WidgetBridge.respondQuickShareChunk({ requestId: req.requestId, data }))
        .catch((err: unknown) =>
          WidgetBridge.respondQuickShareChunk({
            requestId: req.requestId,
            error: err instanceof Error ? err.message : 'No se pudo leer el bloque.',
          })
        );
    });
    handles.push(reqHandle);

    const info = await WidgetBridge.startQuickShareServer({ meta });
    const qrText = buildQuickShareLanUri({
      mode: 'lan',
      kind: payload.kind,
      hosts: info.hosts,
      port: info.port,
      token: info.token,
      key,
      title: payload.title.slice(0, 60),
    });
    return {
      mode: 'lan',
      qrText,
      expiresAt: info.expiresAt,
      deviceName: info.deviceName,
      stop: cleanup,
    };
  } catch (error) {
    cleanup();
    throw error;
  }
}

async function localHttp(
  method: 'GET' | 'POST',
  url: string,
  token: string,
  timeoutMs: number
): Promise<{ status: number; data: string }> {
  if (isElectronQuickShare() && window.electronAPI?.quickShareHttp) {
    return window.electronAPI.quickShareHttp({ url, method, token, timeoutMs });
  }
  if (isAndroidPlatform()) {
    const response = await CapacitorHttp.request({
      method,
      url,
      headers: { 'X-Agenda-Token': token },
      responseType: 'text',
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    return {
      status: response.status,
      data: typeof response.data === 'string' ? response.data : JSON.stringify(response.data ?? ''),
    };
  }
  throw new Error('Recibir archivos o elementos grandes por QR requiere la app de Android o Windows.');
}

function parseHello(raw: string): QuickShareHello | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const obj = parsed as Record<string, unknown>;
    if (obj.app !== 'agenda-universitaria' || obj.v !== 1) return null;
    if (typeof obj.kind !== 'string' || typeof obj.title !== 'string') return null;
    if (typeof obj.size !== 'number' || typeof obj.chunks !== 'number' || obj.chunks < 1 || obj.chunks > 2000) return null;
    if (typeof obj.chunkSize !== 'number') return null;
    return parsed as QuickShareHello;
  } catch {
    return null;
  }
}

async function connectLan(invite: QuickShareLanInvite): Promise<{ baseUrl: string; hello: QuickShareHello }> {
  const attempts = invite.hosts.map(async (host) => {
    const baseUrl = `http://${host}:${invite.port}${QUICK_SHARE_BASE_PATH}`;
    const res = await localHttp('GET', `${baseUrl}/hello`, invite.token, HELLO_TIMEOUT_MS);
    if (res.status === 403 || res.status === 410) {
      throw new Error('El código QR ya expiró. Pide a la otra persona que genere uno nuevo.');
    }
    if (res.status !== 200) {
      throw new Error(`El otro dispositivo respondió con un error (${res.status}).`);
    }
    const hello = parseHello(res.data);
    if (!hello || hello.kind !== invite.kind) {
      throw new Error('La respuesta del otro dispositivo no coincide con el código QR.');
    }
    return { baseUrl, hello };
  });

  try {
    return await Promise.any(attempts);
  } catch (err: unknown) {
    const reasons = err instanceof AggregateError ? err.errors : [err];
    const specific = reasons.find((r): r is Error => r instanceof Error && r.message.includes('código QR'));
    if (specific) throw specific;
    throw new Error('No se pudo conectar. Revisa que ambos estén en la misma red Wi-Fi o en la zona Wi-Fi del otro teléfono.');
  }
}

export async function receiveQuickShare(
  invite: QuickShareInvite,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<QuickShareReceiveResult> {
  if (invite.mode === 'inline') {
    const json = await decodeInlineJson(invite.payload);
    const parsed = await parseSharedFileContent(json);
    return { kind: 'package', parsed };
  }

  const { baseUrl, hello } = await connectLan(invite);
  if (hello.size > QUICK_SHARE_MAX_BYTES) {
    throw new Error('El elemento supera el tamaño máximo permitido (300 MB).');
  }

  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (let i = 0; i < hello.chunks; i += 1) {
    if (signal?.aborted) throw new Error('Transferencia cancelada.');
    const res = await localHttp('GET', `${baseUrl}/chunk?i=${i}`, invite.token, CHUNK_TIMEOUT_MS);
    if (res.status !== 200) {
      throw new Error('Se interrumpió la descarga. Vuelve a escanear el código.');
    }
    const plain = await openQuickShareChunk(res.data, invite.key, invite.kind, i, hello.chunks);
    parts.push(plain);
    onProgress?.(i + 1, hello.chunks);
  }

  // Avisamos al emisor (si ya cerró, no invalida lo ya descargado)
  void localHttp('POST', `${baseUrl}/done`, invite.token, 4_000).catch(() => undefined);

  if (invite.kind === 'document') {
    const mimeType = hello.mimeType || 'application/octet-stream';
    const blob = new Blob(parts, { type: mimeType });
    return {
      kind: 'document',
      blob,
      fileName: hello.fileName || hello.title || 'archivo',
      mimeType,
      subjectName: hello.subjectName,
      sizeBytes: blob.size,
    };
  }

  const totalLength = parts.reduce((sum, p) => sum + p.byteLength, 0);
  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    combined.set(part, offset);
    offset += part.byteLength;
  }
  const plainBytes = hello.compressed ? await decompressGzipBounded(combined, QUICK_SHARE_MAX_BYTES) : combined;
  const json = new TextDecoder().decode(plainBytes);
  const parsed = await parseSharedFileContent(json);
  return { kind: 'package', parsed };
}
