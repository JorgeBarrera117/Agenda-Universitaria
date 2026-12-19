import { agendaRepository } from '../../agenda/repositories/agendaRepository';
import type { AgendaEvent } from '../../agenda/types';
import { addDaysToKey, isDateKey, longDayLabel, toDateKey } from '../../agenda/utils/agendaDates';
import { noteRepository } from '../../notes/repositories/noteRepository';
import { noteAudioRepository } from '../../notes/repositories/noteAudioRepository';
import { compressImage } from '../../notes/utils/imageCompression';
import { VOICE_NOTE_ATTR } from '../../notes/utils/voiceNoteEmbeds';
import { professorRepository } from '../../professors/repositories/professorRepository';
import type { Professor, UpdateProfessorDTO } from '../../professors/types';
import { scheduleRepository } from '../../schedule/repositories/scheduleRepository';
import { restoreSubjectSnapshot, snapshotSubject, subjectRepository } from '../../subjects/repositories/subjectRepository';
import type { Subject } from '../../subjects/types';
import { addDocument, getBlob, removeDocument, restoreDocument } from '../../subjects/services/documentStorage';
import { documentRepository } from '../../subjects/repositories/documentRepository';
import { studyRepository } from '../../study/repositories/studyRepository';
import { readStoredSettings } from '../../settings/hooks/useAppSettings';
import { generateBackupData } from '../../../shared/utils/backup';
import { blobToDataUrl } from '../../../shared/utils/dataUrl';
import { sanitizeNoteHtml } from '../../../shared/utils/sanitizeHtml';
import { fold, optionalBoolean, optionalString, optionalStringList, rejectUnknownKeys, requiredString, resolveDay, resolveSubject, type ToolArgs } from './mcpArgs';
import { findNote, mediaMarker, noteMediaEntries } from './mcpTools';
import { mcpUi, requireNoOpenEditor } from '../state/mcpUiBridge';
import type { McpChangeDetail, McpChangeProposal } from '../types';

/**
 * Herramientas MCP de la fase 4 (ADR 018 §8): imágenes, audios y archivos de esta computadora,
 * Biblioteca → Archivos, docentes, archivar y borrar materias, días libres, sesiones de estudio,
 * abrir un apunte y exportar la copia de seguridad.
 *
 * Los archivos locales los valida y lee el proceso principal: aquí llegan como `archivo` (nombre,
 * extensión, tipo y contenido en base64), nunca como ruta. Igual que el resto, las de escritura
 * devuelven una PROPUESTA con `apply` y su «Deshacer».
 */

/** Archivo de esta computadora, ya validado y leído por el proceso principal. */
interface LocalFile {
  nombre: string;
  extension: string;
  mimeType: string;
  bytes: number;
  base64: string;
}

const MB = 1024 * 1024;
const quote = (text: string) => `«${text}»`;
const sizeLabel = (bytes: number) => (bytes >= MB ? `${(bytes / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const dayLabel = (key: string) => `${longDayLabel(key)} (${key})`;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function localFile(args: ToolArgs): LocalFile {
  const file = args.archivo as Partial<LocalFile> | undefined;
  if (!file || typeof file.base64 !== 'string' || typeof file.mimeType !== 'string' || typeof file.nombre !== 'string') {
    throw new Error('Falta «filePath» (ruta absoluta del archivo).');
  }
  return file as LocalFile;
}

function fileBlob(file: LocalFile): Blob {
  const binary = atob(file.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: file.mimeType });
}

const parseHtml = (html: string) => new DOMParser().parseFromString(html, 'text/html');

/** Duración de un audio (ms); 0 si el navegador no puede leerla. */
async function audioDuration(blob: Blob): Promise<number> {
  try {
    const context = new AudioContext();
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    void context.close();
    return Math.round(buffer.duration * 1000);
  } catch {
    return 0;
  }
}

/* ─────────────────────────────── Media en apuntes ─────────────────────────────── */

async function agregarImagenApunte(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['noteId', 'archivo', 'alt', 'insertBeforeText']);
  const note = await findNote(requiredString(args, 'noteId', 100));
  requireNoOpenEditor();
  const file = localFile(args);
  const alt = optionalString(args, 'alt', 200) || file.nombre;
  const before = optionalString(args, 'insertBeforeText', 300);
  // El mismo proceso que una foto insertada en el editor (WebP o JPEG, hasta 1600 px)
  let blob: Blob;
  try {
    ({ blob } = await compressImage(new File([fileBlob(file)], file.nombre, { type: file.mimeType })));
  } catch {
    throw new Error(`No se pudo leer la imagen ${quote(file.nombre)}: puede estar dañada. Prueba con otra.`);
  }
  const src = await blobToDataUrl(blob);
  const doc = parseHtml(note.content);
  const image = doc.createElement('img');
  image.setAttribute('src', src);
  image.setAttribute('alt', alt);
  let placed = 'al final';
  const target = before ? Array.from(doc.body.children).find((block) => fold(block.textContent ?? '').includes(fold(before))) : undefined;
  if (before && !target) throw new Error(`Ningún párrafo del apunte contiene ${quote(before)}. Omite insertBeforeText para ponerla al final.`);
  if (target) {
    target.before(image);
    placed = `antes de ${quote((target.textContent ?? '').trim().slice(0, 60))}`;
  } else {
    doc.body.append(image);
  }
  const content = sanitizeNoteHtml(doc.body.innerHTML);
  return {
    tool: 'agregar_imagen_apunte',
    titulo: `Agregar una imagen a ${quote(note.title || 'Sin título')}`,
    detalles: [
      { etiqueta: 'Imagen', valor: `${file.nombre} (${sizeLabel(file.bytes)} → ${sizeLabel(blob.size)})` },
      { etiqueta: 'Descripción', valor: alt },
      { etiqueta: 'Dónde', valor: placed },
    ],
    apply: async () => {
      await noteRepository.update(note.id, { content });
      const media = await noteMediaEntries({ ...note, content }, parseHtml(content));
      const added = media.find((entry) => entry.image?.src === src);
      return {
        result: { hecho: true, accion: 'imagen agregada', id: note.id, resumen: `Se agregó la imagen${added ? ` como ${mediaMarker(added.media)}` : ''}.` },
        aviso: `Se agregó una imagen a ${quote(note.title || 'Sin título')}.`,
        undo: async () => {
          await noteRepository.update(note.id, { content: note.content });
        },
      };
    },
  };
}

async function agregarAudioApunte(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['noteId', 'archivo', 'name']);
  const note = await findNote(requiredString(args, 'noteId', 100));
  requireNoOpenEditor();
  const file = localFile(args);
  const name = (optionalString(args, 'name', 80) || file.nombre.replace(/\.[^.]+$/, '')).slice(0, 80);
  const blob = fileBlob(file);
  const durationMs = await audioDuration(blob);
  return {
    tool: 'agregar_audio_apunte',
    titulo: `Agregar una nota de voz a ${quote(note.title || 'Sin título')}`,
    detalles: [
      { etiqueta: 'Audio', valor: `${file.nombre} (${sizeLabel(file.bytes)}${durationMs ? `, ${Math.round(durationMs / 1000)} s` : ''})` },
      { etiqueta: 'Nombre', valor: name },
      { etiqueta: 'Dónde', valor: 'al final del apunte' },
    ],
    apply: async () => {
      const audio = await noteAudioRepository.add(note.id, name, blob, file.mimeType, durationMs);
      const doc = parseHtml(note.content);
      const embed = doc.createElement('div');
      embed.setAttribute(VOICE_NOTE_ATTR, audio.id);
      embed.setAttribute('data-name', audio.name);
      doc.body.append(embed);
      const content = sanitizeNoteHtml(doc.body.innerHTML);
      await noteRepository.update(note.id, { content });
      const media = await noteMediaEntries({ ...note, content }, parseHtml(content));
      const added = media.find((entry) => entry.audio?.id === audio.id);
      return {
        result: { hecho: true, accion: 'audio agregado', id: audio.id, resumen: `Se agregó la nota de voz ${quote(audio.name)}${added ? ` como ${mediaMarker(added.media)}` : ''}.` },
        aviso: `Se agregó la nota de voz ${quote(audio.name)}.`,
        undo: async () => {
          await noteRepository.update(note.id, { content: note.content });
          await noteAudioRepository.delete(audio.id);
        },
      };
    },
  };
}

async function copiarMediaApunte(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['fromNoteId', 'toNoteId', 'tipos', 'indices']);
  const from = await findNote(requiredString(args, 'fromNoteId', 100));
  const to = await findNote(requiredString(args, 'toNoteId', 100));
  if (from.id === to.id) throw new Error('El apunte de origen y el de destino son el mismo.');
  requireNoOpenEditor();
  const types = optionalStringList(args, 'tipos', 2, 10);
  if (types.some((type) => type !== 'imagen' && type !== 'audio')) throw new Error('«tipos» admite «imagen» y «audio».');
  const rawIndices = args.indices;
  if (rawIndices !== undefined && (!Array.isArray(rawIndices) || rawIndices.some((n) => !Number.isInteger(n) || (n as number) < 1))) {
    throw new Error('«indices» debe ser una lista de números enteros (los N de leer_apunte).');
  }
  const indices = rawIndices as number[] | undefined;
  const entries = (await noteMediaEntries(from, parseHtml(from.content))).filter(
    (entry) => (types.length === 0 || types.includes(entry.media.tipo)) && (!indices || indices.includes(entry.media.index))
  );
  if (indices) {
    const missing = indices.filter((index) => !entries.some((entry) => entry.media.index === index));
    if (missing.length) throw new Error(`El apunte de origen no tiene ${missing.map((n) => `[${n}]`).join(', ')} de ese tipo. Revisa la lista «media» de leer_apunte.`);
  }
  const copyable = entries.filter((entry) => entry.image?.src.startsWith('data:') || entry.attached || entry.audio);
  if (copyable.length === 0) throw new Error('No hay imágenes ni audios para copiar con esos filtros.');
  return {
    tool: 'copiar_media_apunte',
    titulo: `Copiar ${copyable.length} ${copyable.length === 1 ? 'elemento' : 'elementos'} a ${quote(to.title || 'Sin título')}`,
    detalles: [
      { etiqueta: 'Desde', valor: from.title || 'Sin título' },
      { etiqueta: 'Hacia', valor: to.title || 'Sin título' },
      { etiqueta: 'Copia', valor: copyable.map((entry) => mediaMarker(entry.media)).join(', ') },
    ],
    apply: async () => {
      const doc = parseHtml(to.content);
      const newAudioIds: string[] = [];
      const newSrcs: string[] = [];
      for (const entry of copyable) {
        if (entry.audio) {
          const audio = await noteAudioRepository.add(to.id, entry.audio.name, entry.audio.blob, entry.audio.mimeType, entry.audio.durationMs);
          newAudioIds.push(audio.id);
          const embed = doc.createElement('div');
          embed.setAttribute(VOICE_NOTE_ATTR, audio.id);
          embed.setAttribute('data-name', audio.name);
          doc.body.append(embed);
        } else {
          const src = entry.image?.src.startsWith('data:') ? entry.image.src : await blobToDataUrl((entry.attached as { blob: Blob }).blob);
          newSrcs.push(src);
          const image = doc.createElement('img');
          image.setAttribute('src', src);
          image.setAttribute('alt', entry.media.tipo === 'imagen' ? entry.media.alt : '');
          doc.body.append(image);
        }
      }
      const content = sanitizeNoteHtml(doc.body.innerHTML);
      await noteRepository.update(to.id, { content });
      // Marcadores nuevos en el destino: los últimos de su lista
      const media = await noteMediaEntries({ ...to, content }, parseHtml(content));
      const markers = media.slice(-copyable.length).map((entry) => mediaMarker(entry.media));
      return {
        result: { hecho: true, accion: 'copiado', id: to.id, resumen: `Se copiaron ${copyable.length} elementos. En el destino: ${markers.join(', ')}.` },
        aviso: `Se copiaron imágenes o audios a ${quote(to.title || 'Sin título')}.`,
        undo: async () => {
          await noteRepository.update(to.id, { content: to.content });
          for (const id of newAudioIds) await noteAudioRepository.delete(id);
        },
      };
    },
  };
}

/* ─────────────────────────────── Biblioteca → Archivos ─────────────────────────────── */

async function listarArchivos(args: ToolArgs) {
  rejectUnknownKeys(args, ['subjectId', 'query']);
  const subjectId = optionalString(args, 'subjectId', 100);
  const query = optionalString(args, 'query', 200);
  const subjects = new Map((await subjectRepository.getAll()).map((subject) => [subject.id, subject]));
  if (subjectId && !subjects.has(subjectId)) throw new Error('No existe una materia con ese subjectId. Consulta los id con listar_materias.');
  const docs = (await documentRepository.getAll())
    .filter((doc) => !subjectId || doc.subjectId === subjectId)
    .filter((doc) => !query || fold(doc.name).includes(fold(query)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    total: docs.length,
    archivos: docs.map((doc) => ({
      id: doc.id,
      nombre: doc.name,
      extension: doc.fileExtension,
      mimeType: doc.mimeType,
      tamano: doc.sizeBytes !== undefined ? sizeLabel(doc.sizeBytes) : undefined,
      bytes: doc.sizeBytes,
      materia: subjects.get(doc.subjectId)?.name ?? 'Materia eliminada',
      subjectId: doc.subjectId,
      fecha: toDateKey(new Date(doc.createdAt)),
      enlace: doc.isExternalLink ? doc.externalUrl : undefined,
    })),
  };
}

async function findDocument(id: string) {
  const doc = await documentRepository.getById(id);
  if (!doc) throw new Error('No existe un archivo con ese id. Consulta los id con listar_archivos.');
  return doc;
}

/** Contenido del archivo (DataURL) para que el proceso principal lo guarde en la carpeta temporal. */
async function exportarArchivo(args: ToolArgs) {
  rejectUnknownKeys(args, ['id']);
  const doc = await findDocument(requiredString(args, 'id', 100));
  if (doc.isExternalLink) return { id: doc.id, nombre: doc.name, enlace: doc.externalUrl, nota: 'Es un enlace externo: no hay archivo que copiar.' };
  const blob = await getBlob(doc.id);
  if (!blob) throw new Error('El contenido de ese archivo ya no está en este dispositivo.');
  return { id: doc.id, nombre: doc.name, extension: doc.fileExtension, mimeType: doc.mimeType, dataUrl: await blobToDataUrl(blob) };
}

async function agregarArchivoBiblioteca(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['archivo', 'subjectId', 'nombre']);
  const subject = await subjectRepository.getById(requiredString(args, 'subjectId', 100));
  if (!subject) throw new Error('No existe una materia con ese subjectId. Consulta los id con listar_materias.');
  const file = localFile(args);
  const requested = optionalString(args, 'nombre', 120);
  const name = requested ? (requested.toLowerCase().endsWith(`.${file.extension}`) ? requested : `${requested}.${file.extension}`) : file.nombre;
  const blob = fileBlob(file);
  return {
    tool: 'agregar_archivo_biblioteca',
    titulo: 'Agregar archivo a la Biblioteca',
    detalles: [
      { etiqueta: 'Archivo', valor: `${name} (${sizeLabel(file.bytes)})` },
      { etiqueta: 'Materia', valor: subject.name },
    ],
    apply: async () => {
      const item = await addDocument(subject.id, name, file.extension, file.mimeType, blob);
      return {
        result: { hecho: true, accion: 'archivo agregado', id: item.id, resumen: `Se agregó ${quote(name)} a ${subject.name}.` },
        aviso: `Se agregó ${quote(name)} a la Biblioteca.`,
        undo: () => removeDocument(item.id),
      };
    },
  };
}

async function eliminarArchivo(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id']);
  const doc = await findDocument(requiredString(args, 'id', 100));
  const [subject, blob] = await Promise.all([subjectRepository.getById(doc.subjectId), doc.isExternalLink ? Promise.resolve(null) : getBlob(doc.id)]);
  return {
    tool: 'eliminar_archivo',
    titulo: 'Eliminar archivo',
    destructive: true,
    detalles: [
      { etiqueta: 'Archivo', valor: `${doc.name}${doc.sizeBytes !== undefined ? ` (${sizeLabel(doc.sizeBytes)})` : ''}` },
      { etiqueta: 'Materia', valor: subject?.name ?? 'Materia eliminada' },
    ],
    apply: async () => {
      await removeDocument(doc.id);
      return {
        result: { hecho: true, accion: 'eliminado', id: doc.id, resumen: `Se eliminó ${quote(doc.name)}.` },
        aviso: `Se eliminó ${quote(doc.name)} de la Biblioteca.`,
        undo: () => restoreDocument(doc, blob),
      };
    },
  };
}

/* ─────────────────────────────── Docentes ─────────────────────────────── */

async function subjectIdsFor(names: string[]): Promise<{ ids: string[]; labels: string[] }> {
  const subjects = await subjectRepository.getAll();
  const resolved = names.map((name) => resolveSubject(name, subjects));
  const unique = [...new Map(resolved.map((subject) => [subject.id, subject])).values()];
  return { ids: unique.map((subject) => subject.id), labels: unique.map((subject) => subject.name) };
}

async function crearProfesor(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['nombre', 'correo', 'telefono', 'oficina', 'notas', 'materias']);
  const name = requiredString(args, 'nombre', 80);
  const email = optionalString(args, 'correo', 120) || undefined;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('«correo» no parece un correo válido.');
  const phone = optionalString(args, 'telefono', 40) || undefined;
  const office = optionalString(args, 'oficina', 80) || undefined;
  const notes = optionalString(args, 'notas', 2000) || undefined;
  const { ids, labels } = await subjectIdsFor(optionalStringList(args, 'materias', 20, 80));
  if ((await professorRepository.getAll()).some((p) => p.name.trim().toLowerCase() === name.toLowerCase())) throw new Error(`Ya hay un docente llamado ${quote(name)}.`);
  return {
    tool: 'crear_profesor',
    titulo: 'Crear docente',
    detalles: [
      { etiqueta: 'Nombre', valor: name },
      ...(email ? [{ etiqueta: 'Correo', valor: email }] : []),
      ...(phone ? [{ etiqueta: 'Teléfono', valor: phone }] : []),
      ...(office ? [{ etiqueta: 'Oficina', valor: office }] : []),
      ...(labels.length ? [{ etiqueta: 'Materias', valor: labels.join(', ') }] : []),
    ],
    apply: async () => {
      const created = await professorRepository.create({ name, email, phone, office, notes, subjectIds: ids });
      return {
        result: { hecho: true, accion: 'creado', id: created.id, resumen: `Se creó el docente ${quote(name)}.` },
        aviso: `Se creó el docente ${quote(name)}.`,
        undo: () => professorRepository.delete(created.id),
      };
    },
  };
}

async function findProfessor(id: string): Promise<Professor> {
  const professor = await professorRepository.getById(id);
  if (!professor) throw new Error('No existe un docente con ese id. Consulta los id con listar_profesores.');
  return professor;
}

async function actualizarProfesor(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id', 'nombre', 'correo', 'telefono', 'oficina', 'notas', 'materias']);
  const professor = await findProfessor(requiredString(args, 'id', 100));
  const subjects = await subjectRepository.getAll();
  const subjectNames = (ids: string[]) => ids.map((id) => subjects.find((s) => s.id === id)?.name).filter(Boolean).join(', ') || '—';
  const changes: UpdateProfessorDTO = {};
  const previous: UpdateProfessorDTO = {};
  const detalles: McpChangeDetail[] = [];
  const field = (key: 'name' | 'email' | 'phone' | 'office' | 'notes', arg: string, etiqueta: string, max: number) => {
    const value = optionalString(args, arg, max);
    if (value === undefined) return;
    if (key === 'name' && !value) throw new Error('El nombre no puede quedar vacío.');
    const next = value || undefined;
    if (next === professor[key]) return;
    changes[key] = next;
    previous[key] = professor[key];
    detalles.push({ etiqueta, antes: professor[key] || '—', valor: next || '—' });
  };
  field('name', 'nombre', 'Nombre', 80);
  field('email', 'correo', 'Correo', 120);
  field('phone', 'telefono', 'Teléfono', 40);
  field('office', 'oficina', 'Oficina', 80);
  field('notes', 'notas', 'Notas', 2000);
  if (args.materias !== undefined) {
    const { ids } = await subjectIdsFor(optionalStringList(args, 'materias', 20, 80));
    if (ids.slice().sort().join() !== (professor.subjectIds || []).slice().sort().join()) {
      changes.subjectIds = ids;
      previous.subjectIds = professor.subjectIds || [];
      detalles.push({ etiqueta: 'Materias', antes: subjectNames(professor.subjectIds || []), valor: subjectNames(ids) });
    }
  }
  if (detalles.length === 0) throw new Error('No hay nada que cambiar: los valores enviados son iguales a los actuales.');
  return {
    tool: 'actualizar_profesor',
    titulo: `Editar el docente ${quote(professor.name)}`,
    detalles,
    apply: async () => {
      await professorRepository.update(professor.id, changes);
      return {
        result: { hecho: true, accion: 'editado', id: professor.id, resumen: `Se editó el docente ${quote(changes.name ?? professor.name)}.` },
        aviso: `Se editó el docente ${quote(changes.name ?? professor.name)}.`,
        undo: () => professorRepository.update(professor.id, previous),
      };
    },
  };
}

async function eliminarProfesor(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id']);
  const professor = await findProfessor(requiredString(args, 'id', 100));
  const [slots, subjects] = await Promise.all([scheduleRepository.getAll(), subjectRepository.getAll()]);
  const slotIds = slots.filter((slot) => slot.professorId === professor.id).map((slot) => slot.id);
  const subjectIds = subjects.filter((subject) => subject.professorId === professor.id).map((subject) => subject.id);
  return {
    tool: 'eliminar_profesor',
    titulo: 'Eliminar docente',
    destructive: true,
    detalles: [
      { etiqueta: 'Docente', valor: professor.name },
      { etiqueta: 'Quedan sin docente', valor: `${subjectIds.length} ${subjectIds.length === 1 ? 'materia' : 'materias'} y ${slotIds.length} ${slotIds.length === 1 ? 'clase' : 'clases'}` },
    ],
    apply: async () => {
      await professorRepository.delete(professor.id);
      return {
        result: { hecho: true, accion: 'eliminado', id: professor.id, resumen: `Se eliminó el docente ${quote(professor.name)}.` },
        aviso: `Se eliminó el docente ${quote(professor.name)}.`,
        undo: () => professorRepository.restore(professor, slotIds, subjectIds),
      };
    },
  };
}

/* ─────────────────────────────── Materias ─────────────────────────────── */

async function findSubject(id: string): Promise<Subject> {
  const subject = await subjectRepository.getById(id);
  if (!subject) throw new Error('No existe una materia con ese id. Consulta los id con listar_materias (incluirArchivadas=true para las archivadas).');
  return subject;
}

async function archivarMateria(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id', 'archivada']);
  const subject = await findSubject(requiredString(args, 'id', 100));
  const archived = optionalBoolean(args, 'archivada');
  if (archived === undefined) throw new Error('Falta «archivada» (true para archivar, false para recuperarla).');
  if (Boolean(subject.isArchived) === archived) throw new Error(`La materia ya está ${archived ? 'archivada' : 'en curso'}.`);
  const semester = archived ? readStoredSettings().semesterName : subject.semester;
  return {
    tool: 'archivar_materia',
    titulo: archived ? `Archivar la materia ${quote(subject.name)}` : `Recuperar la materia ${quote(subject.name)}`,
    detalles: [
      { etiqueta: 'Materia', valor: subject.name },
      { etiqueta: 'Estado', antes: subject.isArchived ? 'Archivada' : 'En curso', valor: archived ? `Archivada (${semester})` : 'En curso' },
    ],
    nota: archived ? 'Sus apuntes y archivos se conservan para consulta; sale del horario y de las listas del semestre.' : undefined,
    apply: async () => {
      await subjectRepository.update(subject.id, { isArchived: archived, semester });
      return {
        result: { hecho: true, accion: archived ? 'archivada' : 'recuperada', id: subject.id, resumen: `${quote(subject.name)} quedó ${archived ? 'archivada' : 'en curso'}.` },
        aviso: `${quote(subject.name)} quedó ${archived ? 'archivada' : 'en curso'}.`,
        undo: () => subjectRepository.update(subject.id, { isArchived: subject.isArchived, semester: subject.semester }),
      };
    },
  };
}

async function eliminarMateria(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id']);
  const id = requiredString(args, 'id', 100);
  await findSubject(id);
  requireNoOpenEditor();
  const snapshot = await snapshotSubject(id);
  if (!snapshot) throw new Error('No existe una materia con ese id.');
  const inlineImages = snapshot.notes.reduce((sum, note) => sum + parseHtml(note.content).body.querySelectorAll('img').length, 0);
  return {
    tool: 'eliminar_materia',
    titulo: `Eliminar la materia ${quote(snapshot.subject.name)}`,
    destructive: true,
    detalles: [
      { etiqueta: 'Materia', valor: snapshot.subject.name },
      { etiqueta: 'Se borran', valor: `${count(snapshot.slots.length, 'clase', 'clases')}, ${count(snapshot.notes.length, 'apunte', 'apuntes')}, ${count(inlineImages + snapshot.images.length, 'imagen', 'imágenes')} y ${count(snapshot.audios.length, 'nota de voz', 'notas de voz')}` },
      ...(snapshot.eventIds.length ? [{ etiqueta: 'Agenda', valor: `${snapshot.eventIds.length} eventos quedan sin materia` }] : []),
    ],
    nota: 'Para conservarla, rechaza y pide archivarla. Podrás deshacer el borrado justo después.',
    apply: async () => {
      await subjectRepository.delete(id);
      return {
        result: { hecho: true, accion: 'eliminada', id, resumen: `Se eliminó la materia ${quote(snapshot.subject.name)} con sus clases y apuntes.` },
        aviso: `Se eliminó la materia ${quote(snapshot.subject.name)}.`,
        undo: () => restoreSubjectSnapshot(snapshot),
      };
    },
  };
}

/* ─────────────────────────────── Días libres ─────────────────────────────── */

async function listarDiasLibres(args: ToolArgs) {
  rejectUnknownKeys(args, ['from', 'to']);
  const todayKey = toDateKey(new Date());
  const fromInput = optionalString(args, 'from');
  const toInput = optionalString(args, 'to');
  const from = fromInput ? resolveDay(fromInput, todayKey) : addDaysToKey(todayKey, -30);
  const to = toInput ? resolveDay(toInput, todayKey) : addDaysToKey(todayKey, 365);
  if (to < from) throw new Error('«to» debe ser igual o posterior a «from».');
  const holidays = (await agendaRepository.getAll())
    .filter((event) => event.type === 'holiday' && (event.endDate ?? event.date) >= from && event.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    desde: from,
    hasta: to,
    diasLibres: holidays.map((event) => ({ id: event.id, motivo: event.title, desde: event.date, hasta: event.endDate && event.endDate > event.date ? event.endDate : event.date })),
  };
}

async function crearDiaLibre(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['fecha', 'hasta', 'motivo']);
  const todayKey = toDateKey(new Date());
  const date = resolveDay(requiredString(args, 'fecha'), todayKey);
  const untilInput = optionalString(args, 'hasta');
  if (untilInput && !isDateKey(untilInput)) throw new Error('«hasta» debe ser una fecha AAAA-MM-DD.');
  const until = untilInput && untilInput > date ? untilInput : undefined;
  if (untilInput && untilInput < date) throw new Error('«hasta» debe ser igual o posterior a «fecha».');
  const title = optionalString(args, 'motivo', 140) || 'Día libre';
  return {
    tool: 'crear_dia_libre',
    titulo: until ? 'Crear período libre' : 'Crear día libre',
    detalles: [
      { etiqueta: 'Motivo', valor: title },
      { etiqueta: until ? 'Desde' : 'Día', valor: dayLabel(date) },
      ...(until ? [{ etiqueta: 'Hasta', valor: dayLabel(until) }] : []),
    ],
    nota: 'Esos días no hay clases ni avisos de clase.',
    apply: async () => {
      const created = await agendaRepository.create({ type: 'holiday', title, date, endDate: until, remind: 'none' });
      return {
        result: { hecho: true, accion: 'creado', id: created.id, resumen: `Se marcó como libre ${until ? `del ${date} al ${until}` : `el ${longDayLabel(date).toLowerCase()}`}.` },
        aviso: `Se marcó ${quote(title)} como día libre.`,
        undo: () => agendaRepository.delete(created.id),
      };
    },
  };
}

async function eliminarDiaLibre(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id']);
  const id = requiredString(args, 'id', 100);
  const event: AgendaEvent | undefined = (await agendaRepository.getAll()).find((item) => item.id === id);
  if (!event || event.type !== 'holiday') throw new Error('No existe un día libre con ese id. Consulta los id con listar_dias_libres.');
  return {
    tool: 'eliminar_dia_libre',
    titulo: 'Eliminar día libre',
    destructive: true,
    detalles: [
      { etiqueta: 'Motivo', valor: event.title },
      { etiqueta: 'Fecha', valor: event.endDate && event.endDate > event.date ? `${dayLabel(event.date)} – ${dayLabel(event.endDate)}` : dayLabel(event.date) },
    ],
    apply: async () => {
      await agendaRepository.delete(event.id);
      return {
        result: { hecho: true, accion: 'eliminado', id: event.id, resumen: `Se quitó el día libre ${quote(event.title)}.` },
        aviso: `Se quitó el día libre ${quote(event.title)}.`,
        undo: () => agendaRepository.restore(event),
      };
    },
  };
}

/* ─────────────────────────────── Estudio ─────────────────────────────── */

async function eliminarSesionEstudio(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id']);
  const session = await studyRepository.getById(requiredString(args, 'id', 100));
  if (!session) throw new Error('No existe una sesión con ese id. Consulta los id con listar_sesiones_estudio.');
  const subject = session.subjectId ? await subjectRepository.getById(session.subjectId) : undefined;
  const day = toDateKey(new Date(session.startedAt));
  return {
    tool: 'eliminar_sesion_estudio',
    titulo: 'Eliminar sesión de estudio',
    destructive: true,
    detalles: [
      { etiqueta: 'Día', valor: dayLabel(day) },
      { etiqueta: 'Minutos', valor: String(session.minutes) },
      { etiqueta: 'Materia', valor: subject?.name ?? 'Sin materia' },
    ],
    apply: async () => {
      await studyRepository.delete(session.id);
      return {
        result: { hecho: true, accion: 'eliminada', id: session.id, resumen: `Se quitó la sesión de ${session.minutes} min del ${day}.` },
        aviso: `Se quitó una sesión de ${session.minutes} min.`,
        undo: () => studyRepository.restore(session),
      };
    },
  };
}

/* ─────────────────────────────── Navegación y respaldo ─────────────────────────────── */

/** abrir_apunte: muestra el apunte en el editor (no cambia datos). */
export async function abrirApunte(args: ToolArgs) {
  rejectUnknownKeys(args, ['noteId']);
  const note = await findNote(requiredString(args, 'noteId', 100));
  mcpUi().openNote(note.id);
  return { hecho: true, abierto: note.title || 'Sin título' };
}

/** Copia de seguridad en JSON; el proceso principal la escribe en un archivo nuevo. */
async function exportarRespaldo(args: ToolArgs) {
  rejectUnknownKeys(args, ['outputPath', 'completa']);
  const full = optionalBoolean(args, 'completa') ?? true;
  const scope = full ? 'full' : 'data';
  const { jsonString } = await generateBackupData({ scope });
  return { scope, json: jsonString };
}

/* ─────────────────────────────── Comunes ─────────────────────────────── */

export const EXTRA_READ_TOOLS = ['listar_archivos', 'exportar_archivo', 'listar_dias_libres', 'exportar_respaldo'] as const;
export const EXTRA_WRITE_TOOLS = [
  'agregar_imagen_apunte',
  'agregar_audio_apunte',
  'copiar_media_apunte',
  'agregar_archivo_biblioteca',
  'eliminar_archivo',
  'crear_profesor',
  'actualizar_profesor',
  'eliminar_profesor',
  'archivar_materia',
  'eliminar_materia',
  'crear_dia_libre',
  'eliminar_dia_libre',
  'eliminar_sesion_estudio',
] as const;
export type ExtraReadTool = (typeof EXTRA_READ_TOOLS)[number];
export type ExtraWriteTool = (typeof EXTRA_WRITE_TOOLS)[number];

export async function runExtraReadTool(tool: ExtraReadTool, args: ToolArgs): Promise<unknown> {
  switch (tool) {
    case 'listar_archivos':
      return listarArchivos(args);
    case 'exportar_archivo':
      return exportarArchivo(args);
    case 'listar_dias_libres':
      return listarDiasLibres(args);
    case 'exportar_respaldo':
      return exportarRespaldo(args);
  }
}

export async function prepareExtraChange(tool: ExtraWriteTool, args: ToolArgs): Promise<McpChangeProposal> {
  switch (tool) {
    case 'agregar_imagen_apunte':
      return agregarImagenApunte(args);
    case 'agregar_audio_apunte':
      return agregarAudioApunte(args);
    case 'copiar_media_apunte':
      return copiarMediaApunte(args);
    case 'agregar_archivo_biblioteca':
      return agregarArchivoBiblioteca(args);
    case 'eliminar_archivo':
      return eliminarArchivo(args);
    case 'crear_profesor':
      return crearProfesor(args);
    case 'actualizar_profesor':
      return actualizarProfesor(args);
    case 'eliminar_profesor':
      return eliminarProfesor(args);
    case 'archivar_materia':
      return archivarMateria(args);
    case 'eliminar_materia':
      return eliminarMateria(args);
    case 'crear_dia_libre':
      return crearDiaLibre(args);
    case 'eliminar_dia_libre':
      return eliminarDiaLibre(args);
    case 'eliminar_sesion_estudio':
      return eliminarSesionEstudio(args);
  }
}
