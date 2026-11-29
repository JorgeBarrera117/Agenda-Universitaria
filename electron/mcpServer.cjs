/**
 * Punto de acceso local para asistentes de IA (MCP). Ver ADR 015 y mcpBridge.cjs.
 *
 * Servidor HTTP mínimo, solo en 127.0.0.1, que recibe `POST /mcp/v1/call` con `{ tool, args }` y lo
 * entrega a `onCall` (el proceso principal lo reenvía a la ventana, que tiene los datos). No conoce
 * las herramientas: solo comprueba quién llama y devuelve lo que responda la interfaz.
 *
 * Seguridad:
 * - Escucha en 127.0.0.1 (nunca en la red local) y en un puerto libre que elige el sistema.
 * - Exige `Authorization: Bearer <token>` (32 bytes aleatorios, comparado en tiempo constante).
 * - Exige `Host: 127.0.0.1:<puerto>` o `localhost:<puerto>` (contra DNS rebinding) y JSON.
 * - No responde OPTIONS: una página web no puede mandar Authorization a otro origen sin preflight.
 */
const http = require('http');
const crypto = require('crypto');

const MAX_BODY_BYTES = 64 * 1024;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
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

/**
 * Abre el punto de acceso. `onCall(tool, args, signal)` debe devolver una promesa con el resultado (o
 * rechazarse con un Error cuyo mensaje se le muestra al asistente). `signal` se aborta si el puente
 * cierra la conexión antes de la respuesta (el asistente canceló o se agotó su tiempo).
 * @returns {Promise<{ port: number, token: string, stop: () => void }>}
 */
function createMcpEndpoint(onCall) {
  const token = crypto.randomBytes(32).toString('base64url');
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const port = server.address() && server.address().port;
      const host = String(req.headers.host || '').toLowerCase();
      if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return sendJson(res, 403, { ok: false, error: 'Host no permitido' });
      if (req.method !== 'POST' || req.url !== '/mcp/v1/call') return sendJson(res, 404, { ok: false, error: 'No encontrado' });
      if (!tokenMatches(req.headers.authorization, token)) return sendJson(res, 401, { ok: false, error: 'Token inválido' });
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return sendJson(res, 415, { ok: false, error: 'Se espera JSON' });

      // Conexión cerrada sin respuesta: la llamada ya no le interesa a nadie (p. ej. una aprobación pendiente)
      const controller = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) controller.abort();
      });

      let size = 0;
      const chunks = [];
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          sendJson(res, 413, { ok: false, error: 'Petición demasiado grande' });
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', async () => {
        if (res.writableEnded) return;
        let request;
        try {
          request = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          return sendJson(res, 400, { ok: false, error: 'JSON inválido' });
        }
        if (!request || typeof request.tool !== 'string') return sendJson(res, 400, { ok: false, error: 'Falta la herramienta' });
        if (controller.signal.aborted) return;
        try {
          const result = await onCall(request.tool, request.args && typeof request.args === 'object' ? request.args : {}, controller.signal);
          if (!res.writableEnded && !res.destroyed) sendJson(res, 200, { ok: true, result });
        } catch (err) {
          if (!res.writableEnded && !res.destroyed) sendJson(res, 200, { ok: false, error: err instanceof Error ? err.message : String(err) });
        }
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({
        port: server.address().port,
        token,
        stop: () => server.close(),
      });
    });
  });
}

module.exports = { createMcpEndpoint };
