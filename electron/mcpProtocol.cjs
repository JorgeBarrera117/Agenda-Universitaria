/**
 * Protocolo MCP de Agenda Universitaria (ADR 015 y ADR 018), compartido por los dos transportes:
 * - stdio: mcpBridge.cjs, que lanza Claude Desktop;
 * - Streamable HTTP: mcpServer.cjs, en http://127.0.0.1:<puerto>/mcp (Antigravity y otros clientes).
 *
 * Aquí viven la lista de herramientas (nombre, descripción, JSON Schema de sus argumentos y
 * anotaciones) y las respuestas de initialize. No tiene datos: cada herramienta la resuelve la
 * ventana de la app (src/features/mcp/), que valida los argumentos otra vez.
 *
 * Sin librerías npm: el paquete de la app no lleva node_modules.
 */
const SERVER_INFO = { name: 'agenda-universitaria', title: 'Agenda Universitaria', version: '2.0.0' };
const SUPPORTED_PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const INSTRUCTIONS =
  'Datos del estudiante en Agenda Universitaria: horario de clases, agenda de tareas y exámenes, materias, docentes, ' +
  'apuntes (con imágenes y notas de voz), sesiones de estudio y ajustes. Las fechas son AAAA-MM-DD en la hora local. ' +
  'Busca antes de leer: listar_apuntes da los id que usan leer_apunte y exportar_media_apunte; listar_eventos o ' +
  'agenda_pendiente dan los id de los eventos; listar_materias y obtener_horario, los de materias y clases. ' +
  'leer_apunte nunca devuelve imágenes ni audios: devuelve marcadores [imagen N] y [audio N] y la lista «media»; ' +
  'para verlos o escucharlos usa exportar_media_apunte, que los guarda en archivos y devuelve sus rutas. ' +
  'Para cambiar algo, el estudiante debe haber permitido modificaciones en Ajustes; según su elección, cada cambio ' +
  'lo aprueba en la app (avísale de que verá una pregunta) y borrar siempre lo pregunta. ' +
  'Al editar un apunte, conserva los marcadores [imagen N] y [audio N] donde quieras que sigan las imágenes y audios.';

const READ = { readOnlyHint: true, openWorldHint: false };
const CREATE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const EDIT = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };
const DELETE = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };

const obj = (properties, required = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}), additionalProperties: false });
const str = (description) => ({ type: 'string', ...(description ? { description } : {}) });
const DATE = str('«hoy», «mañana», «pasado mañana» o AAAA-MM-DD.');
const TIME = str('HH:mm en 24 h, por ejemplo 08:30.');
const TAGS = { type: 'array', items: { type: 'string' }, maxItems: 10, description: 'Etiquetas, sin «#».' };
const SUBJECT_REF = str('Nombre (o parte) o código de una materia en curso.');
const EVENT_FIELDS = {
  titulo: str('Máx. 140 caracteres.'),
  fecha: DATE,
  hora: str('HH:mm en 24 h. En actualizar_evento, "" la quita.'),
  materia: str('Nombre o código de una materia en curso. En actualizar_evento, "" la quita.'),
  lugar: str('Solo exámenes (aula o lugar).'),
  notas: str('Máx. 2000 caracteres.'),
};
const NOTE_CONTENT = {
  contentHtml: str('Contenido en HTML sencillo (p, h2, h3, ul, ol, li, strong, em, a, table…). Se limpia antes de guardar.'),
  contentMarkdown: str('Alternativa a contentHtml: Markdown sencillo («# » título, «- » viñetas, **negrita**, *cursiva*).'),
};
const SECTIONS = ['horario', 'agenda', 'materias', 'docentes', 'biblioteca', 'archivos', 'estudio', 'ajustes'];

/**
 * kind:
 * - read: solo lee (también exportar_media_apunte, que escribe copias en la carpeta temporal);
 * - write: cambia datos; necesita «Permitir modificaciones» y, según los ajustes, la aprobación;
 * - delete: borra; además del permiso, SIEMPRE pide la aprobación del estudiante;
 * - ui: mueve la interfaz (no datos); necesita «Permitir modificaciones», sin aprobación.
 */
const TOOL_DEFS = [
  // ── Estado y navegación ──
  { kind: 'read', name: 'estado_app', title: 'Estado de la app', description: 'Versión, apartado visible, cuántas materias, apuntes y eventos hay, y si las modificaciones están permitidas (y si piden aprobación).', inputSchema: obj({}), annotations: READ },
  { kind: 'ui', name: 'navegar_apartado', title: 'Cambiar de apartado', description: `Muestra un apartado de la app al estudiante: ${SECTIONS.join(', ')}.`, inputSchema: obj({ section: { type: 'string', enum: SECTIONS } }, ['section']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },

  // ── Materias y docentes ──
  { kind: 'read', name: 'listar_materias', title: 'Materias', description: 'Materias con su id, código, créditos, color, aula habitual, docente y clases por semana. Por defecto solo las del semestre en curso.', inputSchema: obj({ incluirArchivadas: { type: 'boolean', description: 'true para incluir las de semestres anteriores.' } }), annotations: READ },
  { kind: 'write', name: 'crear_materia', title: 'Crear materia', description: 'Crea una materia del semestre en curso.', inputSchema: obj({ nombre: str('Máx. 80 caracteres.'), codigo: str(), creditos: { type: 'integer', minimum: 0, maximum: 60 }, aula: str('Aula habitual.'), color: str('#RRGGBB. Por defecto, azul.'), docenteId: str('id de un docente (de listar_profesores).') }, ['nombre']), annotations: CREATE },
  { kind: 'write', name: 'actualizar_materia', title: 'Actualizar materia', description: 'Cambia nombre, código, créditos, aula, color o docente de una materia (por id). "" quita un campo opcional.', inputSchema: obj({ id: str('id de la materia.'), nombre: str(), codigo: str(), creditos: { type: 'integer', minimum: 0, maximum: 60 }, aula: str(), color: str('#RRGGBB.'), docenteId: str('id del docente, o "" para quitarlo.') }, ['id']), annotations: EDIT },
  { kind: 'read', name: 'listar_profesores', title: 'Docentes', description: 'Docentes con id, correo, teléfono, oficina y las materias que dictan.', inputSchema: obj({}), annotations: READ },

  // ── Horario ──
  { kind: 'read', name: 'obtener_horario', title: 'Horario semanal', description: 'Todas las clases de la semana por día (1 = lunes … 7 = domingo), con id, hora, materia, modalidad, aula o enlace y docente.', inputSchema: obj({}), annotations: READ },
  { kind: 'read', name: 'clases_del_dia', title: 'Clases de un día', description: 'Clases de un día concreto, en orden; indica si es día libre (vacaciones o feriado).', inputSchema: obj({ fecha: DATE }), annotations: READ },
  { kind: 'write', name: 'crear_bloque_horario', title: 'Agregar clase al horario', description: 'Agrega una clase semanal. No puede cruzarse con otra clase del mismo día.', inputSchema: obj({ materia: SUBJECT_REF, dia: { type: 'integer', minimum: 1, maximum: 7, description: '1 = lunes … 7 = domingo.' }, inicio: TIME, fin: TIME, modalidad: { type: 'string', enum: ['presencial', 'virtual'] }, aula: str(), edificio: str(), enlace: str('Enlace de la clase virtual (https://…).') }, ['materia', 'dia', 'inicio', 'fin']), annotations: CREATE },
  { kind: 'delete', name: 'eliminar_bloque_horario', title: 'Quitar clase del horario', description: 'Quita una clase del horario (por su id, de obtener_horario). Siempre pide aprobación.', inputSchema: obj({ id: str('id de la clase.') }, ['id']), annotations: DELETE },

  // ── Agenda ──
  { kind: 'read', name: 'listar_eventos', title: 'Eventos de la agenda', description: 'Tareas, exámenes, recordatorios y días libres entre dos fechas (por defecto, desde hoy hasta 30 días después), con su id.', inputSchema: obj({ from: DATE, to: DATE }), annotations: READ },
  { kind: 'read', name: 'agenda_pendiente', title: 'Agenda pendiente', description: 'Tareas vencidas sin hacer y lo que viene en los próximos días, más los días libres.', inputSchema: obj({ dias: { type: 'integer', minimum: 1, maximum: 60, description: 'Días hacia adelante. Por defecto 7.' } }), annotations: READ },
  { kind: 'write', name: 'crear_evento', title: 'Crear evento', description: 'Crea una tarea, un examen o un recordatorio.', inputSchema: obj({ tipo: { type: 'string', enum: ['tarea', 'examen', 'recordatorio'] }, ...EVENT_FIELDS, aviso: { type: 'string', enum: ['ninguno', 'a la hora', '1 hora antes', '1 día antes', '2 días antes'] } }, ['tipo', 'titulo', 'fecha']), annotations: CREATE },
  { kind: 'write', name: 'actualizar_evento', title: 'Actualizar evento', description: 'Cambia título, fecha, hora, materia, lugar o notas de un evento (por id). Solo se envían los campos que cambian.', inputSchema: obj({ id: str('id del evento.'), ...EVENT_FIELDS }, ['id']), annotations: EDIT },
  { kind: 'write', name: 'marcar_tarea_hecha', title: 'Marcar tarea', description: 'Marca una tarea como hecha (o pendiente con hecha=false).', inputSchema: obj({ id: str('id de la tarea.'), hecha: { type: 'boolean' } }, ['id']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { kind: 'delete', name: 'eliminar_evento', title: 'Eliminar evento', description: 'Elimina un evento de la agenda (por id). Siempre pide aprobación.', inputSchema: obj({ id: str('id del evento.') }, ['id']), annotations: DELETE },

  // ── Biblioteca ──
  { kind: 'read', name: 'listar_apuntes', title: 'Apuntes', description: 'Apuntes con id, materia, etiquetas, fechas, extracto y cuántas imágenes y audios tienen. Filtra por materia (subjectId) o por texto (query, sin distinguir tildes). Nunca devuelve imágenes ni audios.', inputSchema: obj({ subjectId: str('id de la materia, o "" para los personales.'), query: str('Texto a buscar en título, contenido o etiquetas.') }), annotations: READ },
  { kind: 'read', name: 'leer_apunte', title: 'Leer apunte', description: 'Título, materia, etiquetas, fechas y el texto del apunte, con marcadores [imagen N] y [audio N] donde van, más la lista «media» con los datos de cada uno (sin contenido binario).', inputSchema: obj({ noteId: str('id del apunte.') }, ['noteId']), annotations: READ },
  { kind: 'read', name: 'exportar_media_apunte', title: 'Exportar imágenes y audios', description: 'Guarda las imágenes y audios del apunte, en orden, en una carpeta temporal del sistema y devuelve la ruta absoluta de cada archivo para abrirlos o escucharlos.', inputSchema: obj({ noteId: str('id del apunte.') }, ['noteId']), annotations: { readOnlyHint: true, openWorldHint: false } },
  { kind: 'write', name: 'crear_apunte', title: 'Crear apunte', description: 'Crea un apunte. subjectId vacío u omitido = apunte personal.', inputSchema: obj({ subjectId: str('id de la materia (de listar_materias).'), title: str('Máx. 200 caracteres.'), ...NOTE_CONTENT, tags: TAGS }, ['title']), annotations: CREATE },
  { kind: 'write', name: 'actualizar_apunte', title: 'Actualizar apunte', description: 'Cambia título, materia, etiquetas o el contenido de un apunte. El contenido nuevo reemplaza al anterior: deja los marcadores [imagen N] y [audio N] (de leer_apunte) donde deban seguir las imágenes y audios; los que falten se quitan del texto.', inputSchema: obj({ noteId: str('id del apunte.'), title: str(), subjectId: str('id de la materia, o "" para personal.'), ...NOTE_CONTENT, tags: TAGS }, ['noteId']), annotations: EDIT },
  { kind: 'delete', name: 'eliminar_apunte', title: 'Eliminar apunte', description: 'Elimina un apunte con sus imágenes y audios. Siempre pide aprobación.', inputSchema: obj({ noteId: str('id del apunte.') }, ['noteId']), annotations: DELETE },

  // ── Estudio ──
  { kind: 'read', name: 'listar_sesiones_estudio', title: 'Sesiones de estudio', description: 'Sesiones del modo estudio (minutos de concentración) entre dos fechas (por defecto, los últimos 30 días), con totales por día y por materia.', inputSchema: obj({ from: DATE, to: DATE }), annotations: READ },
  { kind: 'write', name: 'registrar_sesion_estudio', title: 'Registrar sesión de estudio', description: 'Anota minutos de estudio (por ejemplo, de una sesión hecha fuera de la app).', inputSchema: obj({ minutes: { type: 'integer', minimum: 1, maximum: 600 }, materia: SUBJECT_REF, fecha: DATE }, ['minutes']), annotations: CREATE },

  // ── Ajustes ──
  { kind: 'read', name: 'leer_ajustes', title: 'Ajustes', description: 'Preferencias del estudiante: tema y colores, papel tapiz, tamaño de texto, avisos y tonos, horario visible y perfil (sin la foto).', inputSchema: obj({}), annotations: READ },
  { kind: 'write', name: 'actualizar_ajustes', title: 'Cambiar ajustes', description: 'Cambia preferencias (por ejemplo theme, colorPalette, textScale, notificationsEnabled, notificationSound, reminderLeadMinutes, visibleDays, timeFormat). Usa los nombres y valores de leer_ajustes. Los permisos de esta conexión no se pueden cambiar desde aquí.', inputSchema: obj({ patch: { type: 'object', description: 'Solo los ajustes que cambian, p. ej. {"theme":"dark"}.' } }, ['patch']), annotations: EDIT },
];

const TOOLS = TOOL_DEFS.map(({ kind: _kind, ...tool }) => tool);
const TOOL_KIND = new Map(TOOL_DEFS.map((tool) => [tool.name, tool.kind]));
const toolKind = (name) => TOOL_KIND.get(name) || null;

function initializeResult(requested) {
  return {
    protocolVersion: SUPPORTED_PROTOCOLS.includes(requested) ? requested : SUPPORTED_PROTOCOLS[0],
    capabilities: { tools: { listChanged: false } },
    serverInfo: SERVER_INFO,
    instructions: INSTRUCTIONS,
  };
}

const toolResult = (result) => ({ content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], isError: false });
/** Error de la herramienta (no del protocolo): el modelo lo lee y puede corregirse o explicarlo. */
const toolError = (message) => ({ content: [{ type: 'text', text: message }], isError: true });

module.exports = { SERVER_INFO, SUPPORTED_PROTOCOLS, TOOLS, toolKind, initializeResult, toolResult, toolError };
