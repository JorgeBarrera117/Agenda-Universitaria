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
  buildQuickShareUploadUri,
  type QuickShareHello,
  type QuickShareInvite,
  type QuickShareKind,
  type QuickShareLanInvite,
  type QuickShareUploadInvite,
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

export function canReceiveQuickShareOnPc(): boolean {
  return typeof window !== 'undefined' && typeof window.electronAPI?.startQuickShareReceive === 'function';
}

export interface QuickShareReceiveHostSession {
  qrText: string;
  expiresAt: number;
  deviceName: string;
  stop: () => void;
}

export interface QuickShareReceiveHostCallbacks {
  onConnected?: () => void;
  onInit?: (meta: ElectronQuickShareMeta) => void;
  onProgress?: (done: number, total: number) => void;
  onReceived: (result: QuickShareReceiveResult) => void;
  onError: (message: string) => void;
}

/**
 * Abre una sesión receptora en PC (Electron) que muestra un QR `d=up` para recibir
 * un único elemento cifrado por bloques desde el teléfono sin abrir Sala Local.
 */
export async function startQuickShareReceiveHost(
  callbacks: QuickShareReceiveHostCallbacks
): Promise<QuickShareReceiveHostSession> {
  const api = typeof window !== 'undefined' ? window.electronAPI : undefined;
  if (!api?.startQuickShareReceive) {
    throw new Error('Recibir elementos por QR está disponible en la app de Windows.');
  }

  const key = createQuickShareKey();
  let activeMeta: ElectronQuickShareMeta | null = null;
  let parts: (Uint8Array<ArrayBuffer> | undefined)[] = [];
  let finished = false;
  let unsubEvent: () => void = () => undefined;
  let unsubChunk: () => void = () => undefined;

  const stop = () => {
    if (finished) return;
    finished = true;
    unsubEvent();
    unsubChunk();
    void api.stopQuickShare?.();
  };

  const fail = (message: string) => {
    if (finished) return;
    stop();
    callbacks.onError(message);
  };

  const assembleAndEmit = async () => {
    const meta = activeMeta;
    if (!meta || parts.length !== meta.chunks || parts.some((p) => !p)) {
      fail('No se recibieron todos los bloques del elemento. Vuelve a intentarlo.');
      return;
    }
    const ordered = parts as Uint8Array<ArrayBuffer>[];
    if (meta.kind === 'document') {
      const mimeType = meta.mimeType || 'application/octet-stream';
      const blob = new Blob(ordered, { type: mimeType });
      callbacks.onReceived({
        kind: 'document',
        blob,
        fileName: meta.fileName || meta.title || 'archivo',
        mimeType,
        subjectName: meta.subjectName,
        sizeBytes: blob.size,
      });
      return;
    }
    const totalLength = ordered.reduce((sum, p) => sum + p.byteLength, 0);
    const combined = new Uint8Array(totalLength);
    let offset = 0;
    for (const part of ordered) {
      combined.set(part, offset);
      offset += part.byteLength;
    }
    const plainBytes = meta.compressed ? await decompressGzipBounded(combined, QUICK_SHARE_MAX_BYTES) : combined;
    const json = new TextDecoder().decode(plainBytes);
    const parsed = await parseSharedFileContent(json);
    callbacks.onReceived({ kind: 'package', parsed });
  };

  unsubEvent =
    api.onQuickShareEvent?.((event) => {
      if (finished) return;
      switch (event.type) {
        case 'connected':
          callbacks.onConnected?.();
          break;
        case 'upload-init':
          activeMeta = event.meta;
          parts = new Array(event.meta.chunks);
          callbacks.onInit?.(event.meta);
          break;
        case 'progress':
          callbacks.onProgress?.(event.index + 1, event.chunks);
          break;
        case 'received':
          finished = true;
          unsubEvent();
          unsubChunk();
          void api.stopQuickShare?.();
          void assembleAndEmit().catch((err: unknown) => {
            callbacks.onError(err instanceof Error ? err.message : 'No se pudo procesar el elemento recibido.');
          });
          break;
        case 'expired':
          fail('El código QR expiró tras 5 minutos. Genera uno nuevo para recibir.');
          break;
        case 'blocked':
          fail('Se cerró la sesión por seguridad tras varios intentos inválidos.');
          break;
        case 'error':
          fail(event.message || 'Se interrumpió la conexión.');
          break;
        default:
          break;
      }
    }) ?? (() => undefined);

  unsubChunk =
    api.onQuickShareUploadChunk?.((req) => {
      if (finished) {
        void api.ackQuickShareUploadChunk?.({ requestId: req.requestId, error: 'session-closed' });
        return;
      }
      const meta = activeMeta;
      if (!meta || req.index < 0 || req.index >= meta.chunks) {
        void api.ackQuickShareUploadChunk?.({ requestId: req.requestId, error: 'invalid-chunk' });
        return;
      }
      void openQuickShareChunk(req.data, key, meta.kind, req.index, meta.chunks)
        .then((plain) => {
          parts[req.index] = plain;
          void api.ackQuickShareUploadChunk?.({ requestId: req.requestId });
        })
        .catch((err: unknown) => {
          void api.ackQuickShareUploadChunk?.({
            requestId: req.requestId,
            error: err instanceof Error ? err.message : 'decrypt-failed',
          });
        });
    }) ?? (() => undefined);

  try {
    const info = await api.startQuickShareReceive();
    const qrText = buildQuickShareUploadUri({
      mode: 'lan-upload',
      hosts: info.hosts,
      port: info.port,
      token: info.token,
      key,
      deviceName: info.deviceName,
    });
    return { qrText, expiresAt: info.expiresAt, deviceName: info.deviceName, stop };
  } catch (error) {
    unsubEvent();
    unsubChunk();
    finished = true;
    throw error;
  }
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
  timeoutMs: number,
  body?: string
): Promise<{ status: number; data: string }> {
  if (isElectronQuickShare() && window.electronAPI?.quickShareHttp && body === undefined) {
    return window.electronAPI.quickShareHttp({ url, method, token, timeoutMs });
  }
  if (isAndroidPlatform()) {
    const response = await CapacitorHttp.request({
      method,
      url,
      headers: {
        'X-Agenda-Token': token,
        ...(body !== undefined ? { 'Content-Type': 'text/plain; charset=utf-8' } : {}),
      },
      ...(body !== undefined ? { data: body } : {}),
      responseType: 'text',
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    return {
      status: response.status,
      data: typeof response.data === 'string' ? response.data : JSON.stringify(response.data ?? ''),
    };
  }
  throw new Error('Recibir o enviar archivos por QR requiere la app de Android o Windows.');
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

async function connectUploadHost(invite: QuickShareUploadInvite): Promise<string> {
  const attempts = invite.hosts.map(async (host) => {
    const baseUrl = `http://${host}:${invite.port}${QUICK_SHARE_BASE_PATH}`;
    const res = await localHttp('GET', `${baseUrl}/hello`, invite.token, HELLO_TIMEOUT_MS);
    if (res.status === 403 || res.status === 410) {
      throw new Error('El código QR de la computadora ya expiró. Genera uno nuevo en la PC.');
    }
    if (res.status !== 200) {
      throw new Error(`La computadora respondió con un error (${res.status}).`);
    }
    let obj: Record<string, unknown> | null = null;
    try {
      const parsed: unknown = JSON.parse(res.data);
      if (parsed && typeof parsed === 'object') obj = parsed as Record<string, unknown>;
    } catch {
      obj = null;
    }
    if (!obj || obj.app !== 'agenda-universitaria' || obj.v !== 1 || obj.mode !== 'upload') {
      throw new Error('Ese código QR no está esperando recibir un elemento.');
    }
    return baseUrl;
  });

  try {
    return await Promise.any(attempts);
  } catch (err: unknown) {
    const reasons = err instanceof AggregateError ? err.errors : [err];
    const specific = reasons.find((r): r is Error => r instanceof Error && r.message.includes('código QR'));
    if (specific) throw specific;
    throw new Error('No se pudo conectar con tu PC. Revisa que ambos estén en la misma red Wi-Fi.');
  }
}

/**
 * Sube un único elemento (archivo o JSON) desde el teléfono hacia el QR `d=up` mostrado en la PC.
 */
export async function uploadQuickShare(
  invite: QuickShareUploadInvite,
  payload: QuickSharePayload,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<void> {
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

  const baseUrl = await connectUploadHost(invite);
  if (signal?.aborted) throw new Error('Envío cancelado.');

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

  const initRes = await localHttp('POST', `${baseUrl}/upload-init`, invite.token, HELLO_TIMEOUT_MS, JSON.stringify(meta));
  if (initRes.status !== 200) {
    throw new Error('La computadora no aceptó iniciar el envío. Genera otro código QR en la PC.');
  }

  onProgress?.(0, chunks);
  for (let i = 0; i < chunks; i += 1) {
    if (signal?.aborted) throw new Error('Envío cancelado.');
    const start = i * QUICK_SHARE_CHUNK_BYTES;
    const end = Math.min(sourceBlob.size, start + QUICK_SHARE_CHUNK_BYTES);
    const slice = new Uint8Array(await sourceBlob.slice(start, end).arrayBuffer());
    const sealed = await sealQuickShareChunk(slice, invite.key, payload.kind, i, chunks);
    const chunkRes = await localHttp('POST', `${baseUrl}/upload-chunk?i=${i}`, invite.token, CHUNK_TIMEOUT_MS, sealed);
    if (chunkRes.status !== 200) {
      throw new Error('Se interrumpió el envío hacia la PC. Vuelve a intentarlo.');
    }
    onProgress?.(i + 1, chunks);
  }

  const doneRes = await localHttp('POST', `${baseUrl}/upload-done`, invite.token, HELLO_TIMEOUT_MS, '');
  if (doneRes.status !== 200) {
    throw new Error('La computadora no pudo confirmar el final del envío.');
  }
}

export async function receiveQuickShare(
  invite: QuickShareInvite,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<QuickShareReceiveResult> {
  if (invite.mode === 'lan-upload') {
    throw new Error('Este código QR es para enviar un elemento desde el teléfono a la PC.');
  }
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
