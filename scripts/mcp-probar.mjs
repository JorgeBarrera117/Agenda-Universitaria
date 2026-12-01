#!/usr/bin/env node
/**
 * Prueba rápida del servidor MCP de Agenda Universitaria (Streamable HTTP, ADR 018).
 *
 * Uso (PowerShell, con la agenda abierta y el servidor activo en Ajustes → General → Integración MCP):
 *   node scripts/mcp-probar.mjs --token <TOKEN> [--url http://127.0.0.1:3456/mcp]
 *        [--imagen C:\ruta\foto.png] [--archivo C:\ruta\documento.pdf] [--materia <subjectId>]
 *
 * Hace: initialize → tools/list → estado_app (permisos por área y número de archivos) →
 * listar_apuntes → (con --imagen) agregar_imagen_apunte en el apunte más reciente → leer_apunte →
 * (con --archivo) agregar_archivo_biblioteca → listar_archivos.
 * Si «Aplicar sin preguntar» está apagado, la agenda te pedirá aprobar cada cambio.
 * Sin dependencias: Node 18 o superior.
 */
const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};
const url = option('url') ?? 'http://127.0.0.1:3456/mcp';
const token = option('token') ?? process.env.AGENDA_MCP_TOKEN;
if (!token) {
  console.error('Falta --token (cópialo en Ajustes → General → Integración MCP (IA)).');
  process.exit(1);
}

let nextId = 1;
async function rpc(method, params) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
  });
  if (!response.ok) throw new Error(`${method}: HTTP ${response.status} ${await response.text()}`);
  const message = await response.json();
  if (message.error) throw new Error(`${method}: ${message.error.message}`);
  return message.result;
}

/** Llama una herramienta; devuelve { ok, data } (data es el JSON o el texto del error). */
async function tool(name, toolArgs = {}) {
  const result = await rpc('tools/call', { name, arguments: toolArgs });
  const text = result.content?.[0]?.text ?? '';
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {
    // Mensaje de error en texto
  }
  return { ok: !result.isError, data };
}

const show = (title, value) => console.log(`\n▶ ${title}\n${typeof value === 'string' ? value : JSON.stringify(value, null, 2)}`);

const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'mcp-probar', version: '1' } });
show('initialize', `${init.serverInfo.title} ${init.serverInfo.version} · protocolo ${init.protocolVersion}`);
const { tools } = await rpc('tools/list');
show('tools/list', `${tools.length} herramientas`);

const estado = await tool('estado_app');
show('estado_app (permisos y archivos)', estado.ok ? { modificaciones: estado.data.modificaciones, permisos: estado.data.permisos, archivos: estado.data.archivos } : estado.data);

const apuntes = await tool('listar_apuntes');
const reciente = apuntes.ok ? apuntes.data.apuntes[0] : undefined;
show('listar_apuntes', apuntes.ok ? `${apuntes.data.total} apuntes; el más reciente: ${reciente ? `«${reciente.titulo}» (${reciente.id})` : 'ninguno'}` : apuntes.data);

const imagen = option('imagen');
if (imagen && reciente) {
  const added = await tool('agregar_imagen_apunte', { noteId: reciente.id, filePath: imagen, alt: 'Imagen de prueba (mcp-probar)' });
  show('agregar_imagen_apunte', added.data);
  const leido = await tool('leer_apunte', { noteId: reciente.id });
  if (leido.ok) show('leer_apunte → media', leido.data.media);
}

const archivo = option('archivo');
if (archivo) {
  let subjectId = option('materia');
  if (!subjectId) {
    const materias = await tool('listar_materias');
    subjectId = materias.ok ? materias.data[0]?.id : undefined;
  }
  if (!subjectId) show('agregar_archivo_biblioteca', 'No hay materias: crea una o pasa --materia.');
  else {
    show('agregar_archivo_biblioteca', (await tool('agregar_archivo_biblioteca', { filePath: archivo, subjectId })).data);
    const lista = await tool('listar_archivos', { subjectId });
    show('listar_archivos', lista.ok ? lista.data.archivos.slice(0, 5) : lista.data);
  }
}
