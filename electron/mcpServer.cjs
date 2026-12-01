/**
 * Punto de acceso local para asistentes de IA (MCP). Ver ADR 015 y ADR 018.
 *
 * Un servidor HTTP mínimo, solo en 127.0.0.1, con dos entradas:
 * - `POST /mcp`: MCP por **Streamable HTTP**, sin sesiones (*stateless*). Cada petición JSON-RPC se
 *   responde en `application/json` (el estándar lo permite aunque el cliente acepte también
 *   `text/event-stream`). Sin estado entre peticiones: nada que limpiar ni que se acumule.
 *   `GET` y `DELETE /mcp` responden 405 (no hay flujo SSE ni sesiones que cerrar).
 * - `POST /mcp/v1/call`: `{ tool, args }` para el puente stdio de Claude Desktop (mcpBridge.cjs).
 * Las dos entregan la herramienta a `onCall` (el proceso principal la reenvía a la ventana).
 *
 * Seguridad:
 * - Escucha en 127.0.0.1 (nunca en la red local).
 * - `Authorization: Bearer <token>` comparado en tiempo constante; sin él, 401.
 * - `Host` debe ser 127.0.0.1:<puerto> o localhost:<puerto>, y `Origin` (si viene) de esos mismos
 *   orígenes: protección contra DNS rebinding, como pide el estándar.
 * - No responde OPTIONS: una página web no puede mandar Authorization a otro origen sin preflight.
 * - Cuerpo de hasta 1 MB.
 */
const http = require('http');
const crypto = require('crypto');
const { SUPPORTED_PROTOCOLS, TOOLS, toolKind, initializeResult, toolResult, toolError } = require('./mcpProtocol.cjs');

const MAX_BODY_BYTES = 1024 * 1024;

function send(res, status, payload, extraHeaders = {}) {
  if (res.writableEnded || res.destroyed) return;
  const body = payload === undefined ? '' : JSON.stringify(payload);
  res.writeHead(status, {
    ...(body ? { 'Content-Type': 'application/json; charset=utf-8' } : {}),
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function tokenMatches(header, token) {
  const match = /^Bearer\s+(\S+)$/.exec(header || '');
  if (!match) return false;
  const given = Buffer.from(match[1]);
  const expected = Buffer.from(token);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Petición demasiado grande'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id: id === undefined ? null : id, error: { code, message } });

/**
 * Responde un mensaje JSON-RPC de MCP. Devuelve la respuesta, o null si era una notificación.
 * `signal` se aborta si el cliente cierra la conexión (la ventana retira la pregunta pendiente).
 */
async function handleRpc(message, onCall, signal) {
  if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return message && message.id !== undefined ? rpcError(message.id, -32600, 'Petición JSON-RPC inválida') : null;
  }
  const { id, method, params } = message;
  const isRequest = id !== undefined && id !== null;
  if (!isRequest) return null; // notificaciones (initialized, cancelled…): sin respuesta

  switch (method) {
    case 'initialize':
      return { jsonrpc: '2.0', id, result: initializeResult(params && params.protocolVersion) };
    case 'ping':
      return { jsonrpc: '2.0', id, result: {} };
    case 'tools/list':
      return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    case 'tools/call': {
      const name = params && params.name;
      if (!toolKind(name)) return rpcError(id, -32602, `Herramienta desconocida: ${name}`);
      const args = params && params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments) ? params.arguments : {};
      try {
        return { jsonrpc: '2.0', id, result: toolResult(await onCall(name, args, signal)) };
      } catch (err) {
        return { jsonrpc: '2.0', id, result: toolError(err instanceof Error ? err.message : String(err)) };
      }
    }
    default:
      return rpcError(id, -32601, `Método no soportado: ${method}`);
  }
}

/**
 * Abre el punto de acceso en `port` (127.0.0.1). `onCall(tool, args, signal)` devuelve una promesa
 * con el resultado o se rechaza con un Error cuyo mensaje ve el asistente.
 * @returns {Promise<{ port: number, stop: () => void }>}
 */
function createMcpEndpoint({ port, token, onCall }) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const listening = server.address() && server.address().port;
      const allowedHosts = [`127.0.0.1:${listening}`, `localhost:${listening}`];
      const host = String(req.headers.host || '').toLowerCase();
      if (!allowedHosts.includes(host)) return send(res, 403, { error: 'Host no permitido' });
      const origin = req.headers.origin;
      if (origin && !allowedHosts.some((allowed) => origin.toLowerCase() === `http://${allowed}`)) return send(res, 403, { error: 'Origen no permitido' });

      const path = String(req.url || '').split('?')[0];
      if (path !== '/mcp' && path !== '/mcp/v1/call') return send(res, 404, { error: 'No encontrado' });
      if (!tokenMatches(req.headers.authorization, token)) {
        return send(res, 401, { error: 'Token inválido o ausente. Copia la configuración en Agenda Universitaria → Ajustes → General.' }, { 'WWW-Authenticate': 'Bearer realm="agenda-universitaria"' });
      }
      if (req.method !== 'POST') return send(res, 405, { error: 'Método no permitido: usa POST.' }, { Allow: 'POST' });
      if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) return send(res, 415, { error: 'Se espera Content-Type: application/json' });

      // Conexión cerrada antes de responder: la llamada ya no le interesa a nadie (p. ej. una aprobación pendiente)
      const controller = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) controller.abort();
      });

      let raw;
      try {
        raw = await readBody(req);
      } catch (err) {
        return send(res, err.status || 400, { error: err.message });
      }
      let payload;
      try {
        payload = JSON.parse(raw);
      } catch {
        return send(res, 400, path === '/mcp' ? rpcError(null, -32700, 'JSON inválido') : { ok: false, error: 'JSON inválido' });
      }

      // ── Puente stdio de Claude Desktop ──
      if (path === '/mcp/v1/call') {
        if (!payload || typeof payload.tool !== 'string') return send(res, 400, { ok: false, error: 'Falta la herramienta' });
        try {
          const result = await onCall(payload.tool, payload.args && typeof payload.args === 'object' ? payload.args : {}, controller.signal);
          return send(res, 200, { ok: true, result });
        } catch (err) {
          return send(res, 200, { ok: false, error: err instanceof Error ? err.message : String(err) });
        }
      }

      // ── Streamable HTTP ──
      const accept = String(req.headers.accept || '').toLowerCase();
      if (accept && !accept.includes('application/json') && !accept.includes('*/*')) return send(res, 406, rpcError(null, -32000, 'El cliente debe aceptar application/json'));
      const protocolHeader = req.headers['mcp-protocol-version'];
      if (protocolHeader && !SUPPORTED_PROTOCOLS.includes(String(protocolHeader))) {
        return send(res, 400, rpcError(null, -32000, `Versión de MCP no soportada: ${protocolHeader}. Soportadas: ${SUPPORTED_PROTOCOLS.join(', ')}.`));
      }
      const batch = Array.isArray(payload);
      const messages = batch ? payload : [payload];
      if (messages.length === 0) return send(res, 400, rpcError(null, -32600, 'Lote vacío'));
      const responses = (await Promise.all(messages.map((message) => handleRpc(message, onCall, controller.signal)))).filter(Boolean);
      if (controller.signal.aborted) return; // el cliente ya se fue
      // Solo notificaciones o respuestas: 202 sin cuerpo, como pide el estándar
      if (responses.length === 0) return send(res, 202, undefined);
      return send(res, 200, batch ? responses : responses[0]);
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.removeListener('error', reject);
      server.on('error', (err) => console.warn('Servidor MCP:', err));
      resolve({
        port: server.address().port,
        // Deja libre el puerto al momento (también las conexiones en reposo), para reabrirlo enseguida
        stop: () => {
          server.close();
          server.closeAllConnections();
        },
      });
    });
  });
}

module.exports = { createMcpEndpoint };
