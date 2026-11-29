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
