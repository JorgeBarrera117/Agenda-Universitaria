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
 * Herramientas de escritura (crear_evento, editar_evento, marcar_tarea_hecha, crear_apunte): la app
 * las rechaza si el estudiante no activó «Permitir que el asistente haga cambios» y, si lo activó,
 * le pregunta en la ventana antes de guardar. Mientras espera, el puente manda avisos de progreso
 * (si el cliente dio un progressToken) para que el cliente no corte la llamada.
 */
const fs = require('fs');
const http = require('http');
const readline = require('readline');

const SERVER_INFO = { name: 'agenda-universitaria', title: 'Agenda Universitaria', version: '1.0.0' };
const SUPPORTED_PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const CALL_TIMEOUT_MS = 20000;
/** Las de escritura esperan la aprobación del estudiante (la app corta a los 150 s). */
const WRITE_CALL_TIMEOUT_MS = 160000;
const PROGRESS_INTERVAL_MS = 10000;

const endpointArg = process.argv.indexOf('--endpoint');
const ENDPOINT_FILE = endpointArg > 0 ? process.argv[endpointArg + 1] : null;

const INSTRUCTIONS =
  'Datos del estudiante en Agenda Universitaria (horario de clases, agenda de tareas y exámenes, apuntes). ' +
  'Solo lectura. Las fechas son AAAA-MM-DD en la hora local del estudiante. ' +
  'Para leer un apunte, búscalo primero con buscar_apuntes y usa su id en leer_apunte. ' +
  'Las herramientas que crean o editan solo funcionan si el estudiante lo permitió en Ajustes, y cada cambio ' +
  'lo aprueba o rechaza el estudiante en la app: avísale de que verá una pregunta en Agenda Universitaria. ' +
  'Para editar o marcar un evento, obtén su id con agenda_pendiente.';

const TOOLS = [
  {
    name: 'listar_materias',
    title: 'Materias en curso',
    description: 'Lista las materias que cursa el estudiante este semestre, con código, créditos, aula habitual, docente y cuántas clases tiene por semana.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'clases_del_dia',
    title: 'Clases de un día',
    description: 'Clases del horario en un día concreto, en orden, con hora, materia, aula o enlace virtual y docente. Indica si ese día es libre (vacaciones o feriado).',
    inputSchema: {
      type: 'object',
      properties: {
        fecha: { type: 'string', description: '«hoy», «mañana», «pasado mañana» o una fecha AAAA-MM-DD. Por defecto, hoy.' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'agenda_pendiente',
    title: 'Agenda pendiente',
    description: 'Tareas vencidas sin hacer y lo que viene en los próximos días (tareas, exámenes y recordatorios), más los días libres de ese período. Cada elemento trae su id (para editar_evento y marcar_tarea_hecha).',
    inputSchema: {
      type: 'object',
      properties: {
        dias: { type: 'integer', minimum: 1, maximum: 60, description: 'Cuántos días hacia adelante mirar. Por defecto 7.' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'buscar_apuntes',
    title: 'Buscar apuntes',
    description: 'Busca apuntes que contengan un texto en el título, el contenido o las etiquetas (sin distinguir tildes ni mayúsculas). Devuelve id, título, materia y un extracto.',
    inputSchema: {
      type: 'object',
      properties: {
        texto: { type: 'string', description: 'Texto a buscar.' },
        materia: { type: 'string', description: 'Opcional: nombre (o parte) o código de la materia para filtrar.' },
      },
      required: ['texto'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'leer_apunte',
    title: 'Leer un apunte',
    description: 'Contenido completo de un apunte en texto plano (las fórmulas van en LaTeX entre $). Usa el id que devuelve buscar_apuntes.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', description: 'id del apunte.' } },
      required: ['id'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'crear_evento',
    title: 'Crear evento en la agenda',
    description:
      'Crea una tarea, un examen o un recordatorio en la agenda del estudiante. El estudiante debe aprobarlo en la app antes de que se guarde. Requiere que haya permitido cambios en Ajustes.',
    inputSchema: {
      type: 'object',
      properties: {
        tipo: { type: 'string', enum: ['tarea', 'examen', 'recordatorio'] },
        titulo: { type: 'string', description: 'Título corto (máx. 140 caracteres).' },
        fecha: { type: 'string', description: '«hoy», «mañana», «pasado mañana» o AAAA-MM-DD.' },
        hora: { type: 'string', description: 'Opcional, HH:mm en 24 h.' },
        materia: { type: 'string', description: 'Opcional: nombre (o parte) o código de una materia en curso.' },
        lugar: { type: 'string', description: 'Opcional, solo para exámenes (aula o lugar).' },
        notas: { type: 'string', description: 'Opcional (máx. 2000 caracteres).' },
        aviso: {
          type: 'string',
          enum: ['ninguno', 'a la hora', '1 hora antes', '1 día antes', '2 días antes'],
          description: 'Opcional. Por defecto: 1 día antes (tareas y exámenes) o a la hora (recordatorios).',
        },
      },
      required: ['tipo', 'titulo', 'fecha'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'editar_evento',
    title: 'Editar evento de la agenda',
    description:
      'Cambia el título, la fecha, la hora, la materia, el lugar o las notas de una tarea, examen o recordatorio existente (por su id). Solo se envían los campos que cambian. El estudiante debe aprobarlo en la app.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'id del evento (de agenda_pendiente).' },
        titulo: { type: 'string' },
        fecha: { type: 'string', description: '«hoy», «mañana», «pasado mañana» o AAAA-MM-DD.' },
        hora: { type: 'string', description: 'HH:mm en 24 h, o "" para quitar la hora.' },
        materia: { type: 'string', description: 'Nombre o código de una materia en curso, o "" para dejarlo sin materia.' },
        lugar: { type: 'string', description: 'Solo exámenes; "" para quitarlo.' },
        notas: { type: 'string', description: '"" para quitarlas.' },
      },
      required: ['id'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'marcar_tarea_hecha',
    title: 'Marcar tarea como hecha',
    description: 'Marca una tarea como hecha (o vuelve a dejarla pendiente con hecha=false). El estudiante debe aprobarlo en la app.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'id de la tarea (de agenda_pendiente).' },
        hecha: { type: 'boolean', description: 'true = hecha (por defecto), false = pendiente.' },
      },
      required: ['id'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'crear_apunte',
    title: 'Crear apunte',
    description:
      'Crea un apunte nuevo. El contenido es texto plano con Markdown sencillo: «# » título, «## » subtítulo, «- » viñetas, **negrita** y *cursiva*; una línea en blanco separa párrafos. El estudiante debe aprobarlo en la app.',
    inputSchema: {
      type: 'object',
      properties: {
        titulo: { type: 'string', description: 'Máx. 200 caracteres.' },
        contenido: { type: 'string', description: 'Máx. 20 000 caracteres.' },
        materia: { type: 'string', description: 'Opcional: nombre o código de una materia en curso. Sin materia = apunte personal.' },
        etiquetas: { type: 'array', items: { type: 'string' }, maxItems: 10, description: 'Opcional, sin «#».' },
      },
      required: ['titulo', 'contenido'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
];
const TOOL_NAMES = new Set(TOOLS.map((tool) => tool.name));
const WRITE_TOOLS = new Set(TOOLS.filter((tool) => tool.annotations.readOnlyHint === false).map((tool) => tool.name));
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
        timeout: WRITE_TOOLS.has(tool) ? WRITE_CALL_TIMEOUT_MS : CALL_TIMEOUT_MS,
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
      const requested = params && params.protocolVersion;
      reply(id, {
        protocolVersion: SUPPORTED_PROTOCOLS.includes(requested) ? requested : SUPPORTED_PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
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
      if (!TOOL_NAMES.has(name)) {
        replyError(id, -32602, `Herramienta desconocida: ${name}`);
        return;
      }
      // Mientras el estudiante decide, avisos de progreso para que el cliente no corte la llamada
      const progressToken = params && params._meta && params._meta.progressToken;
      let ticks = 0;
      const progressTimer =
        WRITE_TOOLS.has(name) && progressToken !== undefined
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
        reply(id, { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], isError: false });
      } catch (err) {
        // Error de la herramienta (no del protocolo): el modelo lo lee y puede explicárselo al estudiante
        if (cancelledIds.delete(id)) return; // cancelada: sin respuesta
        reply(id, { content: [{ type: 'text', text: err instanceof Error ? err.message : String(err) }], isError: true });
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
