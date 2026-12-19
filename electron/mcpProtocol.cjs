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
const SERVER_INFO = { name: 'agenda-universitaria', title: 'Agenda Universitaria', version: '3.0.0' };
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
  'Al editar un apunte, conserva los marcadores [imagen N] y [audio N] donde quieras que sigan las imágenes y audios. ' +
  'Para adjuntar una imagen, un audio o un archivo de esta computadora usa agregar_imagen_apunte, agregar_audio_apunte o ' +
  'agregar_archivo_biblioteca con la ruta absoluta del archivo (filePath); copiar_media_apunte reutiliza los de otro apunte. ' +
  'Biblioteca → Archivos: listar_archivos y exportar_archivo (devuelve la ruta de una copia temporal). ' +
  'Cada área (apuntes, archivos, horario y agenda, materias y docentes, ajustes y navegación) puede estar desactivada por ' +
  'el estudiante: estado_app dice cuáles están activas. exportar_respaldo guarda una copia de seguridad en un archivo nuevo.';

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
  lugar: str('Solo exámenes (aula o lugar). Máx. 200 caracteres.'),
  notas: str('Máx. 4000 caracteres.'),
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
 * area: grupo de permisos por área (ver AREAS) de las que no son de lectura.
 */
const TOOL_DEFS = [
  // ── Estado y navegación ──
  { kind: 'read', name: 'estado_app', title: 'Estado de la app', description: 'Versión, apartado visible, cuántas materias, apuntes y eventos hay, y si las modificaciones están permitidas (y si piden aprobación).', inputSchema: obj({}), annotations: READ },
  { kind: 'ui', area: 'ajustes', name: 'navegar_apartado', title: 'Cambiar de apartado', description: `Muestra un apartado de la app al estudiante: ${SECTIONS.join(', ')}.`, inputSchema: obj({ section: { type: 'string', enum: SECTIONS } }, ['section']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },

  // ── Materias y docentes ──
  { kind: 'read', name: 'listar_materias', title: 'Materias', description: 'Materias con su id, código, créditos, color, aula habitual, docente y clases por semana. Por defecto solo las del semestre en curso.', inputSchema: obj({ incluirArchivadas: { type: 'boolean', description: 'true para incluir las de semestres anteriores.' } }), annotations: READ },
  { kind: 'write', area: 'materias', name: 'crear_materia', title: 'Crear materia', description: 'Crea una materia del semestre en curso.', inputSchema: obj({ nombre: str('Máx. 80 caracteres.'), codigo: str(), creditos: { type: 'integer', minimum: 0, maximum: 60 }, aula: str('Aula habitual.'), color: str('#RRGGBB. Por defecto, azul.'), docenteId: str('id de un docente (de listar_profesores).') }, ['nombre']), annotations: CREATE },
  { kind: 'write', area: 'materias', name: 'actualizar_materia', title: 'Actualizar materia', description: 'Cambia nombre, código, créditos, aula, color o docente de una materia (por id). "" quita un campo opcional.', inputSchema: obj({ id: str('id de la materia.'), nombre: str(), codigo: str(), creditos: { type: 'integer', minimum: 0, maximum: 60 }, aula: str(), color: str('#RRGGBB.'), docenteId: str('id del docente, o "" para quitarlo.') }, ['id']), annotations: EDIT },
  { kind: 'read', name: 'listar_profesores', title: 'Docentes', description: 'Docentes con id, correo, teléfono, oficina y las materias que dictan.', inputSchema: obj({}), annotations: READ },

  // ── Horario ──
  { kind: 'read', name: 'obtener_horario', title: 'Horario semanal', description: 'Todas las clases de la semana por día (1 = lunes … 7 = domingo), con id, hora, materia, modalidad, aula o enlace y docente.', inputSchema: obj({}), annotations: READ },
  { kind: 'read', name: 'clases_del_dia', title: 'Clases de un día', description: 'Clases de un día concreto, en orden; indica si es día libre (vacaciones o feriado).', inputSchema: obj({ fecha: DATE }), annotations: READ },
  { kind: 'write', area: 'horario', name: 'crear_bloque_horario', title: 'Agregar clase al horario', description: 'Agrega una clase semanal. No puede cruzarse con otra clase del mismo día.', inputSchema: obj({ materia: SUBJECT_REF, dia: { type: 'integer', minimum: 1, maximum: 7, description: '1 = lunes … 7 = domingo.' }, inicio: TIME, fin: TIME, modalidad: { type: 'string', enum: ['presencial', 'virtual'] }, aula: str(), edificio: str(), enlace: str('Enlace de la clase virtual (https://…).') }, ['materia', 'dia', 'inicio', 'fin']), annotations: CREATE },
  { kind: 'delete', area: 'horario', name: 'eliminar_bloque_horario', title: 'Quitar clase del horario', description: 'Quita una clase del horario (por su id, de obtener_horario). Siempre pide aprobación.', inputSchema: obj({ id: str('id de la clase.') }, ['id']), annotations: DELETE },

  // ── Agenda ──
  { kind: 'read', name: 'listar_eventos', title: 'Eventos de la agenda', description: 'Tareas, exámenes, recordatorios y días libres entre dos fechas (por defecto, desde hoy hasta 30 días después), con su id.', inputSchema: obj({ from: DATE, to: DATE }), annotations: READ },
  { kind: 'read', name: 'agenda_pendiente', title: 'Agenda pendiente', description: 'Tareas vencidas sin hacer y lo que viene en los próximos días, más los días libres.', inputSchema: obj({ dias: { type: 'integer', minimum: 1, maximum: 60, description: 'Días hacia adelante. Por defecto 7.' } }), annotations: READ },
  { kind: 'write', area: 'horario', name: 'crear_evento', title: 'Crear evento', description: 'Crea una tarea, un examen, una lección, un foro, un cumpleaños o un recordatorio.', inputSchema: obj({ tipo: { type: 'string', enum: ['tarea', 'examen', 'lección', 'foro', 'cumpleaños', 'recordatorio'] }, ...EVENT_FIELDS, aviso: { type: 'string', enum: ['ninguno', 'a la hora', '1 hora antes', '1 día antes', '2 días antes'] } }, ['tipo', 'titulo', 'fecha']), annotations: CREATE },
  { kind: 'write', area: 'horario', name: 'actualizar_evento', title: 'Actualizar evento', description: 'Cambia título, fecha, hora, materia, lugar o notas de un evento (por id). Solo se envían los campos que cambian.', inputSchema: obj({ id: str('id del evento.'), ...EVENT_FIELDS }, ['id']), annotations: EDIT },
  { kind: 'write', area: 'horario', name: 'marcar_tarea_hecha', title: 'Marcar como hecho', description: 'Marca como hecha una tarea, un examen rendido, una lección, un foro o un recordatorio (o pendiente con hecha=false).', inputSchema: obj({ id: str('id del evento.'), hecha: { type: 'boolean' } }, ['id']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { kind: 'delete', area: 'horario', name: 'eliminar_evento', title: 'Eliminar evento', description: 'Elimina un evento de la agenda (por id). Siempre pide aprobación.', inputSchema: obj({ id: str('id del evento.') }, ['id']), annotations: DELETE },

  // ── Biblioteca ──
  { kind: 'read', name: 'listar_apuntes', title: 'Apuntes', description: 'Apuntes con id, materia, etiquetas, fechas, extracto y cuántas imágenes y audios tienen. Filtra por materia (subjectId) o por texto (query, sin distinguir tildes). Nunca devuelve imágenes ni audios.', inputSchema: obj({ subjectId: str('id de la materia, o "" para los personales.'), query: str('Texto a buscar en título, contenido o etiquetas.') }), annotations: READ },
  { kind: 'read', name: 'leer_apunte', title: 'Leer apunte', description: 'Título, materia, etiquetas, fechas y el texto del apunte, con marcadores [imagen N] y [audio N] donde van, más la lista «media» con los datos de cada uno (sin contenido binario).', inputSchema: obj({ noteId: str('id del apunte.') }, ['noteId']), annotations: READ },
  { kind: 'read', name: 'exportar_media_apunte', title: 'Exportar imágenes y audios', description: 'Guarda las imágenes y audios del apunte, en orden, en una carpeta temporal del sistema y devuelve la ruta absoluta de cada archivo para abrirlos o escucharlos.', inputSchema: obj({ noteId: str('id del apunte.') }, ['noteId']), annotations: { readOnlyHint: true, openWorldHint: false } },
  { kind: 'write', area: 'apuntes', name: 'crear_apunte', title: 'Crear apunte', description: 'Crea un apunte. subjectId vacío u omitido = apunte personal.', inputSchema: obj({ subjectId: str('id de la materia (de listar_materias).'), title: str('Máx. 200 caracteres.'), ...NOTE_CONTENT, tags: TAGS }, ['title']), annotations: CREATE },
  { kind: 'write', area: 'apuntes', name: 'actualizar_apunte', title: 'Actualizar apunte', description: 'Cambia título, materia, etiquetas o el contenido de un apunte. El contenido nuevo reemplaza al anterior: deja los marcadores [imagen N] y [audio N] (de leer_apunte) donde deban seguir las imágenes y audios; los que falten se quitan del texto.', inputSchema: obj({ noteId: str('id del apunte.'), title: str(), subjectId: str('id de la materia, o "" para personal.'), ...NOTE_CONTENT, tags: TAGS }, ['noteId']), annotations: EDIT },
  { kind: 'delete', area: 'apuntes', name: 'eliminar_apunte', title: 'Eliminar apunte', description: 'Elimina un apunte con sus imágenes y audios. Siempre pide aprobación.', inputSchema: obj({ noteId: str('id del apunte.') }, ['noteId']), annotations: DELETE },

  // ── Estudio ──
  { kind: 'read', name: 'listar_sesiones_estudio', title: 'Sesiones de estudio', description: 'Sesiones del modo estudio (minutos de concentración) entre dos fechas (por defecto, los últimos 30 días), con totales por día y por materia.', inputSchema: obj({ from: DATE, to: DATE }), annotations: READ },
  { kind: 'write', area: 'horario', name: 'registrar_sesion_estudio', title: 'Registrar sesión de estudio', description: 'Anota minutos de estudio (por ejemplo, de una sesión hecha fuera de la app).', inputSchema: obj({ minutes: { type: 'integer', minimum: 1, maximum: 600 }, materia: SUBJECT_REF, fecha: DATE }, ['minutes']), annotations: CREATE },

  // ── Ajustes ──
  { kind: 'read', name: 'leer_ajustes', title: 'Ajustes', description: 'Preferencias del estudiante: tema y colores, papel tapiz, tamaño de texto, avisos y tonos, horario visible y perfil (sin la foto).', inputSchema: obj({}), annotations: READ },
  { kind: 'write', area: 'ajustes', name: 'actualizar_ajustes', title: 'Cambiar ajustes', description: 'Cambia preferencias (por ejemplo theme, colorPalette, textScale, notificationsEnabled, notificationSound, reminderLeadMinutes, visibleDays, timeFormat). Usa los nombres y valores de leer_ajustes. Los permisos de esta conexión no se pueden cambiar desde aquí.', inputSchema: obj({ patch: { type: 'object', description: 'Solo los ajustes que cambian, p. ej. {"theme":"dark"}.' } }, ['patch']), annotations: EDIT },
  // ── Fase 4 (ADR 018 §8): media, Archivos, docentes, días libres, navegación y respaldo ──
  { kind: 'write', area: 'apuntes', name: 'agregar_imagen_apunte', title: 'Agregar imagen a un apunte', description: 'Inserta una imagen de esta computadora (.jpg, .jpeg, .png o .webp, hasta 10 MB) en un apunte, comprimida como las fotos del editor. Va al final, o antes del primer párrafo que contenga insertBeforeText.', inputSchema: obj({ noteId: str('id del apunte.'), filePath: str('Ruta absoluta del archivo.'), alt: str('Descripción de la imagen.'), insertBeforeText: str('Texto de un párrafo: la imagen va justo antes.') }, ['noteId', 'filePath']), annotations: CREATE },
  { kind: 'write', area: 'apuntes', name: 'agregar_audio_apunte', title: 'Agregar audio a un apunte', description: 'Guarda un audio de esta computadora (.webm, .ogg, .mp3, .wav o .m4a, hasta 25 MB) como nota de voz del apunte y lo inserta al final del texto.', inputSchema: obj({ noteId: str('id del apunte.'), filePath: str('Ruta absoluta del archivo.'), name: str('Nombre de la nota de voz.') }, ['noteId', 'filePath']), annotations: CREATE },
  { kind: 'write', area: 'apuntes', name: 'copiar_media_apunte', title: 'Copiar imágenes y audios entre apuntes', description: 'Copia imágenes y/o audios de un apunte a otro (al final del texto). Sin «indices» copia todos los de los tipos indicados. Devuelve los marcadores nuevos en el apunte destino.', inputSchema: obj({ fromNoteId: str('Apunte de origen.'), toNoteId: str('Apunte de destino.'), tipos: { type: 'array', items: { type: 'string', enum: ['imagen', 'audio'] }, description: 'Por defecto, los dos.' }, indices: { type: 'array', items: { type: 'integer', minimum: 1 }, description: 'Índices N de leer_apunte del origen.' } }, ['fromNoteId', 'toNoteId']), annotations: CREATE },
  { kind: 'read', name: 'listar_archivos', title: 'Archivos de la Biblioteca', description: 'Documentos guardados en Biblioteca → Archivos (id, nombre, tipo, tamaño, materia, fecha, o el enlace si es externo). Sin contenido binario.', inputSchema: obj({ subjectId: str('id de la materia.'), query: str('Texto a buscar en el nombre.') }), annotations: READ },
  { kind: 'read', name: 'exportar_archivo', title: 'Exportar un archivo', description: 'Guarda una copia del archivo en la carpeta temporal del sistema y devuelve su ruta absoluta para leerlo.', inputSchema: obj({ id: str('id del archivo (de listar_archivos).') }, ['id']), annotations: READ },
  { kind: 'write', area: 'archivos', name: 'agregar_archivo_biblioteca', title: 'Agregar archivo a la Biblioteca', description: 'Importa un archivo de esta computadora (.pdf, .docx, .pptx, .xlsx, .txt, .md o imagen, hasta 25 MB) a Biblioteca → Archivos de una materia.', inputSchema: obj({ filePath: str('Ruta absoluta del archivo.'), subjectId: str('id de la materia (los archivos van en una materia).'), nombre: str('Nombre a mostrar (con o sin extensión).') }, ['filePath', 'subjectId']), annotations: CREATE },
  { kind: 'delete', area: 'archivos', name: 'eliminar_archivo', title: 'Eliminar archivo', description: 'Elimina un archivo de Biblioteca → Archivos. Siempre pide aprobación.', inputSchema: obj({ id: str('id del archivo.') }, ['id']), annotations: DELETE },
  { kind: 'write', area: 'materias', name: 'crear_profesor', title: 'Crear docente', description: 'Crea un docente y, si se indican, lo asigna a materias (por nombre o código).', inputSchema: obj({ nombre: str('Máx. 80 caracteres.'), correo: str(), telefono: str(), oficina: str(), notas: str(), materias: { type: 'array', items: { type: 'string' }, maxItems: 20, description: 'Nombres o códigos de materias en curso.' } }, ['nombre']), annotations: CREATE },
  { kind: 'write', area: 'materias', name: 'actualizar_profesor', title: 'Actualizar docente', description: 'Cambia los datos de un docente (por id). "" quita un campo opcional; «materias» reemplaza la lista de materias que dicta.', inputSchema: obj({ id: str('id del docente.'), nombre: str(), correo: str(), telefono: str(), oficina: str(), notas: str(), materias: { type: 'array', items: { type: 'string' }, maxItems: 20 } }, ['id']), annotations: EDIT },
  { kind: 'delete', area: 'materias', name: 'eliminar_profesor', title: 'Eliminar docente', description: 'Elimina un docente (sus materias y clases quedan sin docente). Siempre pide aprobación.', inputSchema: obj({ id: str('id del docente.') }, ['id']), annotations: DELETE },
  { kind: 'write', area: 'materias', name: 'archivar_materia', title: 'Archivar o recuperar materia', description: 'Archiva una materia de un semestre terminado (archivada=true) o la devuelve al semestre en curso (false). Conserva apuntes y archivos.', inputSchema: obj({ id: str('id de la materia.'), archivada: { type: 'boolean' } }, ['id', 'archivada']), annotations: EDIT },
  { kind: 'delete', area: 'materias', name: 'eliminar_materia', title: 'Eliminar materia', description: 'Elimina una materia con sus clases, apuntes, imágenes y audios (los eventos de la agenda quedan sin materia). Siempre pide aprobación; para conservarla, usa archivar_materia.', inputSchema: obj({ id: str('id de la materia.') }, ['id']), annotations: DELETE },
  { kind: 'read', name: 'listar_dias_libres', title: 'Días libres', description: 'Feriados y vacaciones entre dos fechas (por defecto, desde hace 30 días hasta dentro de un año), con su id.', inputSchema: obj({ from: DATE, to: DATE }), annotations: READ },
  { kind: 'write', area: 'horario', name: 'crear_dia_libre', title: 'Crear día libre', description: 'Marca un día (o un período con «hasta») como libre: ese día no hay clases ni avisos de clase.', inputSchema: obj({ fecha: DATE, hasta: str('Último día, AAAA-MM-DD (vacaciones).'), motivo: str('Por ejemplo «Feriado nacional».') }, ['fecha']), annotations: CREATE },
  { kind: 'delete', area: 'horario', name: 'eliminar_dia_libre', title: 'Eliminar día libre', description: 'Quita un día libre (por id). Siempre pide aprobación.', inputSchema: obj({ id: str('id del día libre.') }, ['id']), annotations: DELETE },
  { kind: 'delete', area: 'horario', name: 'eliminar_sesion_estudio', title: 'Eliminar sesión de estudio', description: 'Quita una sesión del modo estudio (por id, de listar_sesiones_estudio). Siempre pide aprobación.', inputSchema: obj({ id: str('id de la sesión.') }, ['id']), annotations: DELETE },
  { kind: 'ui', area: 'ajustes', name: 'abrir_apunte', title: 'Abrir apunte', description: 'Muestra al estudiante un apunte en el editor (Biblioteca).', inputSchema: obj({ noteId: str('id del apunte.') }, ['noteId']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { kind: 'read', name: 'exportar_respaldo', title: 'Exportar copia de seguridad', description: 'Guarda una copia de seguridad (JSON) en un archivo nuevo, sin sobrescribir nada, y devuelve su ruta. Por defecto en Documentos\\Agenda Universitaria\\Respaldos. No se pueden importar copias por esta vía.', inputSchema: obj({ outputPath: str('Carpeta existente donde guardarla (ruta absoluta).'), completa: { type: 'boolean', description: 'true (por defecto) incluye perfil, colores, fondo y archivos; false, solo los datos.' } }), annotations: { readOnlyHint: true, openWorldHint: false } },
];

const TOOLS = TOOL_DEFS.map(({ kind: _kind, area: _area, ...tool }) => tool);
const TOOL_KIND = new Map(TOOL_DEFS.map((tool) => [tool.name, tool.kind]));
const toolKind = (name) => TOOL_KIND.get(name) || null;

/**
 * Permisos por área (Ajustes → Integración MCP): cada herramienta que cambia algo pertenece a una.
 * El estudiante puede apagar un área entera; solo se cambian en Ajustes, nunca desde MCP.
 */
const AREAS = {
  apuntes: 'Apuntes y media',
  archivos: 'Archivos de Biblioteca',
  horario: 'Horario, Agenda y Estudio',
  materias: 'Materias y Docentes',
  ajustes: 'Ajustes y navegación',
};
const TOOL_AREA = new Map(TOOL_DEFS.filter((tool) => tool.area).map((tool) => [tool.name, tool.area]));
const toolArea = (name) => TOOL_AREA.get(name) || null;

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

module.exports = { SERVER_INFO, SUPPORTED_PROTOCOLS, TOOLS, AREAS, toolKind, toolArea, initializeResult, toolResult, toolError };
