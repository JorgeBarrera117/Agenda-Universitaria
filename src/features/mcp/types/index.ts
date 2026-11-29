/**
 * Herramientas que la app ofrece a asistentes de IA por MCP (ADR 015). Todas son de solo lectura.
 * Los nombres y los esquemas de argumentos que ve el asistente están en electron/mcpBridge.cjs;
 * aquí viven los tipos de lo que devuelve cada una.
 */
export const MCP_TOOL_NAMES = ['listar_materias', 'clases_del_dia', 'agenda_pendiente', 'buscar_apuntes', 'leer_apunte'] as const;
export type McpToolName = (typeof MCP_TOOL_NAMES)[number];

export interface McpSubjectInfo {
  nombre: string;
  codigo?: string;
  creditos?: number;
  aula?: string;
  docente?: string;
  clasesPorSemana: number;
}

export interface McpClassInfo {
  materia: string;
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
  etiquetas: string[];
  actualizado: string;
  extracto: string;
}

export interface McpNoteContent {
  id: string;
  titulo: string;
  materia: string;
  etiquetas: string[];
  actualizado: string;
  contenido: string;
  /** El contenido se recortó al máximo permitido. */
  recortado: boolean;
}

/** Herramientas que cambian datos: requieren el permiso de cambios y la aprobación del estudiante. */
export const MCP_WRITE_TOOL_NAMES = ['crear_evento', 'editar_evento', 'marcar_tarea_hecha', 'crear_apunte'] as const;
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
  apply: () => Promise<McpChangeOutcome>;
}
