/**
 * Enlace entre las herramientas MCP y la interfaz (App.tsx), para navegar_apartado y estado_app.
 * App registra cómo cambiar de apartado y cuál se ve; las herramientas lo usan sin conocer App.
 */
export const MCP_SECTIONS = ['horario', 'agenda', 'materias', 'docentes', 'biblioteca', 'archivos', 'estudio', 'ajustes'] as const;
export type McpSection = (typeof MCP_SECTIONS)[number];

export interface McpUiHandlers {
  /** Muestra el apartado. Lanza un Error (para el asistente) si no se puede ahora. */
  navigate: (section: McpSection) => void;
  /** Apartado visible y si hay un editor o formulario abierto. */
  current: () => { apartado: McpSection; editorAbierto: boolean };
}

let handlers: McpUiHandlers | null = null;

/** App lo llama al montarse; devuelve la función para soltarlo. */
export function registerMcpUi(next: McpUiHandlers): () => void {
  handlers = next;
  return () => {
    if (handlers === next) handlers = null;
  };
}

export function mcpUi(): McpUiHandlers {
  if (!handlers) throw new Error('La interfaz de Agenda Universitaria aún no está lista. Inténtalo de nuevo en unos segundos.');
  return handlers;
}
