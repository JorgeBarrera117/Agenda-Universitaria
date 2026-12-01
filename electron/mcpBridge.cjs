/**
 * Puente MCP de Agenda Universitaria (ADR 015). Claude Desktop (u otro cliente MCP) lo lanza así:
 *
 *   command: "<carpeta de la app>\\Agenda Universitaria.exe"
 *   args:    ["<...>\\mcpBridge.cjs", "--endpoint", "<datos de la app>\\mcp-endpoint.json"]
 *   env:     { "ELECTRON_RUN_AS_NODE": "1" }   ← el .exe se comporta como Node: no hace falta instalarlo
 *
 * Habla MCP por stdio: mensajes JSON-RPC 2.0, uno por línea. stdout es SOLO para el protocolo; los
 * registros van a stderr. No tiene datos: cada herramienta se reenvía a la app abierta por HTTP en
 * 127.0.0.1 con el token de mcp-endpoint.json (se lee en cada llamada: cambia al reabrir la app).
 *
 * Implementado sin el SDK: el paquete de la app no lleva node_modules y, para un servidor que solo
 * ofrece herramientas, el protocolo son cinco mensajes (initialize, initialized, ping, tools/list,
 * tools/call), más los avisos de progreso y de cancelación.
 *
 * La lista de herramientas y las respuestas de initialize están en mcpProtocol.cjs (compartidas con
 * el transporte Streamable HTTP de mcpServer.cjs). Las que cambian o borran datos las rechaza la app
 * si el estudiante no permitió modificaciones y, según sus ajustes, le preguntan antes de guardar
 * (borrar siempre). Mientras espera, el puente manda avisos de progreso (si el cliente dio un
 * progressToken) para que el cliente no corte la llamada.
 */
const fs = require('fs');
const http = require('http');
const readline = require('readline');

const { TOOLS, toolKind, initializeResult, toolResult, toolError } = require('./mcpProtocol.cjs');

const CALL_TIMEOUT_MS = 20000;
/** Las de escritura pueden esperar la aprobación del estudiante (la app corta a los 150 s). */
const WRITE_CALL_TIMEOUT_MS = 160000;
const PROGRESS_INTERVAL_MS = 10000;
/** Cambios y borrados: pueden esperar la aprobación del estudiante. */
const mayWaitApproval = (tool) => toolKind(tool) === 'write' || toolKind(tool) === 'delete';

const endpointArg = process.argv.indexOf('--endpoint');
const ENDPOINT_FILE = endpointArg > 0 ? process.argv[endpointArg + 1] : null;

/** Llamadas en curso por id de JSON-RPC, para poder cancelarlas (notifications/cancelled). */
const inFlight = new Map();
/** Peticiones canceladas: según MCP, no se les envía respuesta. */
const cancelledIds = new Set();

const log = (...parts) => process.stderr.write(`[agenda-mcp] ${parts.join(' ')}\n`);

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function reply(id, result) {
  send({ jsonrpc: '2.0', id, result });
}

function replyError(id, code, message) {
  send({ jsonrpc: '2.0', id, error: { code, message } });
}

function readEndpoint() {
  if (!ENDPOINT_FILE) throw new Error('Falta --endpoint en la configuración del servidor MCP. Vuelve a copiarla desde Agenda Universitaria → Ajustes → General.');
  let raw;
  try {
    raw = fs.readFileSync(ENDPOINT_FILE, 'utf8');
  } catch {
    throw new Error('Agenda Universitaria no está abierta o la conexión con asistentes de IA está desactivada. Ábrela en la computadora y actívala en Ajustes → General.');
  }
  const endpoint = JSON.parse(raw);
  if (!Number.isInteger(endpoint.port) || typeof endpoint.token !== 'string') throw new Error('El archivo de conexión de Agenda Universitaria no es válido.');
  return endpoint;
}

/** Reenvía la herramienta a la app abierta y devuelve su resultado. `requestId` permite cancelarla. */
function callApp(tool, args, requestId) {
  const { port, token } = readEndpoint();
  const body = JSON.stringify({ tool, args });
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: '/mcp/v1/call',
        method: 'POST',
        headers: {
          Host: `127.0.0.1:${port}`,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: mayWaitApproval(tool) ? WRITE_CALL_TIMEOUT_MS : CALL_TIMEOUT_MS,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          try {
            const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            if (payload.ok) resolve(payload.result);
            else reject(new Error(payload.error || `La agenda respondió ${res.statusCode}`));
          } catch {
            reject(new Error(`Respuesta inválida de la agenda (${res.statusCode}).`));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Agenda Universitaria no respondió a tiempo.')));
    if (requestId !== undefined && requestId !== null) {
      inFlight.set(requestId, req);
      req.on('close', () => inFlight.delete(requestId));
    }
    req.on('error', (err) => {
      // Archivo viejo de una sesión que se cerró mal: la app no está escuchando en ese puerto
      if (err.code === 'ECONNREFUSED') reject(new Error('Agenda Universitaria no está abierta. Ábrela en la computadora y vuelve a intentarlo.'));
      else reject(err);
    });
    req.end(body);
  });
}

async function handle(message) {
  const { id, method, params } = message;
  const isRequest = id !== undefined && id !== null;

  switch (method) {
    case 'initialize': {
      reply(id, initializeResult(params && params.protocolVersion));
      return;
    }
    case 'notifications/initialized':
      return;
    case 'notifications/cancelled': {
      // Cerrar la conexión hace que la app retire la pregunta de aprobación
      const req = params && inFlight.get(params.requestId);
      if (req) {
        cancelledIds.add(params.requestId);
        req.destroy(new Error('Cancelado por el asistente.'));
      }
      return;
    }
    case 'ping':
      reply(id, {});
      return;
    case 'tools/list':
      reply(id, { tools: TOOLS });
      return;
    case 'tools/call': {
      const name = params && params.name;
      if (!toolKind(name)) {
        replyError(id, -32602, `Herramienta desconocida: ${name}`);
        return;
      }
      // Mientras el estudiante decide, avisos de progreso para que el cliente no corte la llamada
      const progressToken = params && params._meta && params._meta.progressToken;
      let ticks = 0;
      const progressTimer =
        mayWaitApproval(name) && progressToken !== undefined
          ? setInterval(() => {
              ticks += 1;
              send({
                jsonrpc: '2.0',
                method: 'notifications/progress',
                params: { progressToken, progress: ticks, message: 'Esperando que el estudiante apruebe el cambio en Agenda Universitaria…' },
              });
            }, PROGRESS_INTERVAL_MS)
          : null;
      try {
        const result = await callApp(name, (params && params.arguments) || {}, id);
        reply(id, toolResult(result));
      } catch (err) {
        // Error de la herramienta (no del protocolo): el modelo lo lee y puede explicárselo al estudiante
        if (cancelledIds.delete(id)) return; // cancelada: sin respuesta
        reply(id, toolError(err instanceof Error ? err.message : String(err)));
      } finally {
        if (progressTimer) clearInterval(progressTimer);
      }
      return;
    }
    default:
      if (isRequest) replyError(id, -32601, `Método no soportado: ${method}`);
  }
}

const lines = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
lines.on('line', (line) => {
  if (!line.trim()) return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    replyError(null, -32700, 'JSON inválido');
    return;
  }
  handle(message).catch((err) => {
    log('error', err && err.stack ? err.stack : String(err));
    if (message.id !== undefined && message.id !== null) replyError(message.id, -32603, 'Error interno');
  });
});
lines.on('close', () => process.exit(0));
log('listo', ENDPOINT_FILE ? `endpoint=${ENDPOINT_FILE}` : 'sin --endpoint');
