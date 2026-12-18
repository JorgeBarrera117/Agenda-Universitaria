'use strict';

/**
 * Servidor HTTP efímero para `agenda-share://v1` (ADR 046 §3B).
 * Sirve elementos por bloques de 512 KiB ya cifrados en la interfaz (AES-256-GCM con AAD):
 * este proceso nunca ve el contenido en claro y solo usa módulos estándar de Node.
 */
const http = require('http');
const os = require('os');
const crypto = require('crypto');
const { lanAddresses, isPrivateIPv4 } = require('./transferServer.cjs');

const BASE_PATH = '/agenda-share/v1';
const SESSION_TTL_MS = 5 * 60_000;
const CHUNK_TIMEOUT_MS = 30_000;
const MAX_BAD_REQUESTS = 20;
const MAX_HTTP_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_INIT_BYTES = 16 * 1024;
const MAX_UPLOAD_CHUNK_BYTES = 2 * 1024 * 1024;
const QUICK_SHARE_MAX_BYTES = 300 * 1024 * 1024;
const QUICK_SHARE_CHUNK_BYTES = 524_288;
const ALLOWED_KINDS = new Set(['schedule', 'agenda_event', 'subject', 'contact', 'note', 'document', 'link']);

function readRequestBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let total = 0;
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        const err = new Error('payload-too-large');
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        req.destroy();
        return;
      }
      parts.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(parts).toString('utf8'));
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function tokensMatch(expected, received) {
  if (typeof received !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

function sanitizeMeta(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Metadatos de envío no válidos.');
  const kind = typeof raw.kind === 'string' && ALLOWED_KINDS.has(raw.kind) ? raw.kind : null;
  if (!kind) throw new Error('Tipo de elemento no válido.');
  const chunks = Number(raw.chunks);
  const size = Number(raw.size);
  const chunkSize = Number(raw.chunkSize);
  if (!Number.isInteger(chunks) || chunks < 1 || chunks > 2000) throw new Error('Cantidad de bloques no válida.');
  if (!Number.isFinite(size) || size < 0 || size > 300 * 1024 * 1024) throw new Error('Tamaño de envío no válido.');
  if (!Number.isInteger(chunkSize) || chunkSize < 1024 || chunkSize > 1024 * 1024) throw new Error('Tamaño de bloque no válido.');
  return {
    app: 'agenda-universitaria',
    v: 1,
    kind,
    title: String(raw.title || 'Elemento').slice(0, 120),
    ...(typeof raw.subtitle === 'string' && raw.subtitle ? { subtitle: raw.subtitle.slice(0, 160) } : {}),
    ...(typeof raw.fileName === 'string' && raw.fileName ? { fileName: raw.fileName.slice(0, 160) } : {}),
    ...(typeof raw.mimeType === 'string' && raw.mimeType ? { mimeType: raw.mimeType.slice(0, 120) } : {}),
    ...(typeof raw.subjectName === 'string' && raw.subjectName ? { subjectName: raw.subjectName.slice(0, 120) } : {}),
    size,
    compressed: Boolean(raw.compressed),
    chunkSize,
    chunks,
  };
}

/**
 * Abre una sesión efímera para compartir un elemento por bloques cifrados.
 * @param {{ meta: object, requestChunk: (index: number) => Promise<string>, onEvent: (event: object) => void }} options
 */
function createQuickShareSession({ meta, requestChunk, onEvent }) {
  const cleanMeta = sanitizeMeta(meta);
  const hosts = lanAddresses();
  if (hosts.length === 0) {
    const err = new Error('Esta computadora no está conectada a una red local (wifi o cable).');
    err.code = 'NO_LAN';
    throw err;
  }

  const token = crypto.randomBytes(18).toString('hex'); // 36 caracteres hex
  const deviceName = os.hostname();
  let finished = false;
  let badRequests = 0;
  let expiryTimer = null;

  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (finished) {
      sendJson(res, 410, { error: 'closed' });
      return;
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
    } catch {
      sendJson(res, 400, { error: 'bad-request' });
      return;
    }
    const pathname = parsedUrl.pathname;
    if (!pathname.startsWith(BASE_PATH + '/')) {
      sendJson(res, 404, { error: 'not-found' });
      return;
    }
    if (!tokensMatch(token, req.headers['x-agenda-token'])) {
      badRequests += 1;
      sendJson(res, 403, { error: 'forbidden' });
      if (badRequests >= MAX_BAD_REQUESTS) finish({ type: 'blocked' });
      return;
    }

    const route = pathname.slice(BASE_PATH.length);

    if (route === '/hello' && req.method === 'GET') {
      sendJson(res, 200, { ...cleanMeta, deviceName });
      onEvent({ type: 'connected' });
      return;
    }

    if (route === '/chunk' && req.method === 'GET') {
      const indexParam = parsedUrl.searchParams.get('i');
      const index = indexParam === null ? NaN : Number(indexParam);
      if (!Number.isInteger(index) || index < 0 || index >= cleanMeta.chunks) {
        sendJson(res, 400, { error: 'invalid-chunk' });
        return;
      }
      try {
        const chunkText = await Promise.race([
          requestChunk(index),
          new Promise((_, reject) => setTimeout(() => reject(new Error('chunk-timeout')), CHUNK_TIMEOUT_MS)),
        ]);
        if (finished) {
          sendJson(res, 410, { error: 'closed' });
          return;
        }
        if (typeof chunkText !== 'string' || chunkText.length === 0) {
          sendJson(res, 500, { error: 'empty-chunk' });
          return;
        }
        const buf = Buffer.from(chunkText, 'utf8');
        res.writeHead(200, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Length': buf.length,
          'Cache-Control': 'no-store',
        });
        res.end(buf);
        onEvent({ type: 'progress', index, chunks: cleanMeta.chunks });
      } catch {
        if (!res.headersSent) sendJson(res, 500, { error: 'chunk-failed' });
      }
      return;
    }

    if (route === '/done' && req.method === 'POST') {
      sendJson(res, 200, { ok: true });
      finish({ type: 'sent' });
      return;
    }

    sendJson(res, 404, { error: 'not-found' });
  });

  function finish(event) {
    if (finished) return;
    finished = true;
    if (expiryTimer) clearTimeout(expiryTimer);
    server.close();
    setTimeout(() => server.closeAllConnections?.(), 1000).unref?.();
    if (event) onEvent(event);
  }

  return new Promise((resolve, reject) => {
    server.once('error', (err) => {
      if (!finished) reject(err);
    });
    server.listen(0, '0.0.0.0', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      const expiresAt = Date.now() + SESSION_TTL_MS;
      expiryTimer = setTimeout(() => finish({ type: 'expired' }), SESSION_TTL_MS);
      server.on('error', (err) => finish({ type: 'error', message: String(err && err.message) }));
      resolve({
        info: { port, hosts, token, deviceName, expiresAt },
        stop: () => finish(null),
      });
    });
  });
}

/**
 * Abre una sesión efímera para RECIBIR un elemento desde el teléfono por bloques cifrados (`d=up`).
 * @param {{ onInit: (meta: object) => void, onChunk: (index: number, data: string) => Promise<void>, onEvent: (event: object) => void }} options
 */
function createQuickShareReceiveSession({ onInit, onChunk, onEvent }) {
  const hosts = lanAddresses();
  if (hosts.length === 0) {
    const err = new Error('Esta computadora no está conectada a una red local (wifi o cable).');
    err.code = 'NO_LAN';
    throw err;
  }

  const token = crypto.randomBytes(18).toString('hex');
  const deviceName = os.hostname();
  let finished = false;
  let badRequests = 0;
  let expiryTimer = null;
  let meta = null;
  const receivedIndices = new Set();

  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (finished) {
      sendJson(res, 410, { error: 'closed' });
      return;
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
    } catch {
      sendJson(res, 400, { error: 'bad-request' });
      return;
    }
    const pathname = parsedUrl.pathname;
    if (!pathname.startsWith(BASE_PATH + '/')) {
      sendJson(res, 404, { error: 'not-found' });
      return;
    }
    if (!tokensMatch(token, req.headers['x-agenda-token'])) {
      badRequests += 1;
      sendJson(res, 403, { error: 'forbidden' });
      if (badRequests >= MAX_BAD_REQUESTS) finish({ type: 'blocked' });
      return;
    }

    const route = pathname.slice(BASE_PATH.length);

    if (route === '/hello' && req.method === 'GET') {
      sendJson(res, 200, {
        app: 'agenda-universitaria',
        v: 1,
        mode: 'upload',
        deviceName,
        maxBytes: QUICK_SHARE_MAX_BYTES,
        chunkSize: QUICK_SHARE_CHUNK_BYTES,
      });
      onEvent({ type: 'connected' });
      return;
    }

    if (route === '/upload-init' && req.method === 'POST') {
      if (meta) {
        sendJson(res, 409, { error: 'already-initialized' });
        return;
      }
      let rawBody;
      try {
        rawBody = await readRequestBody(req, MAX_UPLOAD_INIT_BYTES);
      } catch (err) {
        if (!res.headersSent) {
          sendJson(res, err && err.code === 'PAYLOAD_TOO_LARGE' ? 413 : 400, { error: 'bad-body' });
        }
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(rawBody);
        meta = sanitizeMeta(parsed);
      } catch {
        sendJson(res, 400, { error: 'invalid-meta' });
        return;
      }
      onInit(meta);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (route === '/upload-chunk' && req.method === 'POST') {
      if (!meta) {
        sendJson(res, 409, { error: 'not-initialized' });
        return;
      }
      const indexParam = parsedUrl.searchParams.get('i');
      const index = indexParam === null ? NaN : Number(indexParam);
      if (!Number.isInteger(index) || index < 0 || index >= meta.chunks || receivedIndices.has(index)) {
        sendJson(res, 400, { error: 'invalid-chunk' });
        return;
      }
      let chunkText;
      try {
        chunkText = await readRequestBody(req, MAX_UPLOAD_CHUNK_BYTES);
      } catch (err) {
        if (!res.headersSent) {
          sendJson(res, err && err.code === 'PAYLOAD_TOO_LARGE' ? 413 : 400, { error: 'bad-chunk' });
        }
        return;
      }
      if (!chunkText || chunkText.trim().length === 0) {
        sendJson(res, 400, { error: 'empty-chunk' });
        return;
      }
      try {
        await Promise.race([
          onChunk(index, chunkText),
          new Promise((_, reject) => setTimeout(() => reject(new Error('chunk-timeout')), CHUNK_TIMEOUT_MS)),
        ]);
        if (finished) {
          sendJson(res, 410, { error: 'closed' });
          return;
        }
        receivedIndices.add(index);
        onEvent({ type: 'progress', index, chunks: meta.chunks });
        sendJson(res, 200, { ok: true });
      } catch {
        if (!res.headersSent) sendJson(res, 500, { error: 'chunk-rejected' });
      }
      return;
    }

    if (route === '/upload-done' && req.method === 'POST') {
      if (!meta || receivedIndices.size !== meta.chunks) {
        sendJson(res, 400, { error: 'incomplete-upload' });
        return;
      }
      sendJson(res, 200, { ok: true });
      finish({ type: 'received' });
      return;
    }

    sendJson(res, 404, { error: 'not-found' });
  });

  function finish(event) {
    if (finished) return;
    finished = true;
    if (expiryTimer) clearTimeout(expiryTimer);
    server.close();
    setTimeout(() => server.closeAllConnections?.(), 1000).unref?.();
    if (event) onEvent(event);
  }

  return new Promise((resolve, reject) => {
    server.once('error', (err) => {
      if (!finished) reject(err);
    });
    server.listen(0, '0.0.0.0', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      const expiresAt = Date.now() + SESSION_TTL_MS;
      expiryTimer = setTimeout(() => finish({ type: 'expired' }), SESSION_TTL_MS);
      server.on('error', (err) => finish({ type: 'error', message: String(err && err.message) }));
      resolve({
        info: { port, hosts, token, deviceName, expiresAt },
        stop: () => finish(null),
      });
    });
  });
}

/**
 * Cliente HTTP restringido exclusivamente a IPv4 privadas y rutas `/agenda-share/v1/...`
 * para que la interfaz de Electron pueda recibir bloques sin saltarse CSP ni abrir SSRF.
 */
function quickShareHttpRequest({ url, method = 'GET', token, timeoutMs = 15_000 }) {
  return new Promise((resolve, reject) => {
    let target;
    try {
      target = new URL(url);
    } catch {
      reject(new Error('Dirección de intercambio no válida.'));
      return;
    }
    if (target.protocol !== 'http:') {
      reject(new Error('Protocolo no permitido.'));
      return;
    }
    if (!isPrivateIPv4(target.hostname)) {
      reject(new Error('Solo se permiten conexiones en la red local privada.'));
      return;
    }
    const port = Number(target.port);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
      reject(new Error('Puerto no permitido.'));
      return;
    }
    if (!target.pathname.startsWith(BASE_PATH + '/')) {
      reject(new Error('Ruta de intercambio no válida.'));
      return;
    }
    const safeMethod = method === 'POST' ? 'POST' : 'GET';
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) {
      reject(new Error('Token de intercambio no válido.'));
      return;
    }
    const clampedTimeout = Math.min(Math.max(Number(timeoutMs) || 15_000, 1000), 60_000);

    const req = http.request(
      {
        hostname: target.hostname,
        port,
        path: target.pathname + target.search,
        method: safeMethod,
        headers: {
          'X-Agenda-Token': token,
          ...(safeMethod === 'POST' ? { 'Content-Length': '0' } : {}),
        },
        timeout: clampedTimeout,
      },
      (res) => {
        const chunks = [];
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > MAX_HTTP_RESPONSE_BYTES) {
            req.destroy(new Error('Respuesta demasiado grande.'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            data: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );

    req.on('timeout', () => req.destroy(new Error('Tiempo de espera agotado.')));
    req.on('error', (err) => reject(err));
    req.end();
  });
}

module.exports = { createQuickShareSession, createQuickShareReceiveSession, quickShareHttpRequest, BASE_PATH };
