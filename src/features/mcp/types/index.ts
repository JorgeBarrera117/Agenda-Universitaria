/**
 * Herramientas que la app ofrece a asistentes de IA por MCP (ADR 015 y ADR 018). Los nombres, las
 * descripciones y los esquemas que ve el asistente están en electron/mcpProtocol.cjs; aquí viven los
 * tipos de lo que devuelve cada una. Lectura: responden enseguida, sin cambiar nada.
 */
export const MCP_TOOL_NAMES = [
  'estado_app',
  'listar_materias',
  'listar_profesores',
  'obtener_horario',
  'clases_del_dia',
  'listar_eventos',
  'agenda_pendiente',
  'listar_apuntes',
  'leer_apunte',
  'exportar_media_apunte',
  'listar_sesiones_estudio',
  'leer_ajustes',
] as const;
export type McpToolName = (typeof MCP_TOOL_NAMES)[number];

export interface McpSubjectInfo {
  id: string;
  nombre: string;
  codigo?: string;
  creditos?: number;
  aula?: string;
  docente?: string;
  clasesPorSemana: number;
  color?: string;
  docenteId?: string;
  /** De un semestre anterior (solo con incluirArchivadas). */
  archivada?: boolean;
}

export interface McpClassInfo {
  /** id de la clase (para eliminar_bloque_horario). */
  id: string;
  materia: string;
  subjectId: string;
  codigo?: string;
  inicio: string;
  fin: string;
  modalidad?: string;
  aula?: string;
  edificio?: string;
  enlace?: string;
  docente?: string;
}

export interface McpDayClasses {
  fecha: string;
  dia: string;
  /** Nombre del día libre (vacaciones, feriado) si lo hay: ese día no hay clases. */
  diaLibre?: string;
  clases: McpClassInfo[];
}

export interface McpAgendaItem {
  /** Para editar_evento y marcar_tarea_hecha. */
  id: string;
  tipo: string;
  titulo: string;
  fecha: string;
  /** Último día (días libres de varios días). */
  hasta?: string;
  cuando: string;
  hora?: string;
  materia?: string;
  lugar?: string;
  notas?: string;
  /** Subtareas hechas / total, p. ej. "2/5". */
  subtareas?: string;
}

export interface McpPendingAgenda {
  hoy: string;
  hasta: string;
  vencidas: McpAgendaItem[];
  proximas: McpAgendaItem[];
  diasLibres: McpAgendaItem[];
}

export interface McpNoteSummary {
  id: string;
  titulo: string;
  materia: string;
  subjectId: string;
  etiquetas: string[];
  creado: string;
  actualizado: string;
  extracto: string;
  imagenes: number;
  audios: number;
}

/** Imagen o nota de voz de un apunte, sin su contenido binario (leer_apunte). */
export type McpNoteMedia =
  | { index: number; tipo: 'imagen'; alt: string; mimeType: string; ubicacion: 'texto' | 'adjunta'; nombre?: string }
  | { index: number; tipo: 'audio'; id: string; nombre: string; durationMs: number; createdAt: string; mimeType: string; ubicacion: 'texto' | 'suelta' | 'no encontrada' };

export interface McpNoteContent {
  id: string;
  titulo: string;
  materia: string;
  subjectId: string;
  etiquetas: string[];
  creado: string;
  actualizado: string;
  /** Texto con marcadores [imagen N] y [audio N] en su lugar. */
  contenido: string;
  /** El contenido se recortó al máximo permitido. */
  recortado: boolean;
  media: McpNoteMedia[];
}

/** Lo que la ventana entrega al proceso principal para exportar_media_apunte (él escribe los archivos). */
export interface McpMediaExport {
  noteId: string;
  titulo: string;
  items: (McpNoteMedia & { dataUrl?: string })[];
}

/** Herramientas que cambian datos (crear, editar y borrar): requieren el permiso de modificaciones. */
export const MCP_WRITE_TOOL_NAMES = [
  'crear_materia',
  'actualizar_materia',
  'crear_bloque_horario',
  'eliminar_bloque_horario',
  'crear_evento',
  'actualizar_evento',
  'marcar_tarea_hecha',
  'eliminar_evento',
  'crear_apunte',
  'actualizar_apunte',
  'eliminar_apunte',
  'registrar_sesion_estudio',
  'actualizar_ajustes',
  // Fase 4 (mcpExtraTools.ts)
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
export type McpWriteToolName = (typeof MCP_WRITE_TOOL_NAMES)[number];

/** Una línea de la pregunta de aprobación («Fecha: lunes 30 de noviembre», con su valor anterior al editar). */
export interface McpChangeDetail {
  etiqueta: string;
  valor: string;
  antes?: string;
}

/** Lo que recibe el asistente cuando el estudiante aprueba. */
export interface McpChangeResult {
  hecho: true;
  accion: string;
  id: string;
  resumen: string;
}

export interface McpChangeOutcome {
  result: McpChangeResult;
  /** Aviso en la app tras guardar, con «Deshacer». */
  aviso: string;
  undo: () => Promise<void>;
}

/** Cambio validado y listo, a la espera de que el estudiante lo apruebe. */
export interface McpChangeProposal {
  tool: McpWriteToolName;
  titulo: string;
  detalles: McpChangeDetail[];
  nota?: string;
  /** Borra algo: el botón de aprobar lo dice claro. */
  destructive?: boolean;
  apply: () => Promise<McpChangeOutcome>;
}
