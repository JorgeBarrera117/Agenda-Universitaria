import { runMcpTool } from './mcpTools';

/**
 * Escucha en la ventana las llamadas que llegan del puente MCP (vía el proceso principal) y responde
 * con el resultado de la herramienta. Solo en la app de escritorio; en Android y la web no hace nada.
 * Con la app bloqueada (PIN o huella) no responde: el asistente no puede saltarse el bloqueo.
 * Devuelve la función para dejar de escuchar.
 */
export function startMcpBridge(isLocked: () => boolean): () => void {
  const desktop = window.electronAPI;
  if (!desktop?.onMcpRequest) return () => undefined;
  return desktop.onMcpRequest((request) => {
    if (isLocked()) {
      void desktop.mcpRespond({ id: request.id, ok: false, error: 'Agenda Universitaria está bloqueada. Desbloquéala en la computadora para consultarla.' });
      return;
    }
    void runMcpTool(request.tool, request.args ?? {})
      .then((result) => desktop.mcpRespond({ id: request.id, ok: true, result }))
      .catch((error: unknown) =>
        desktop.mcpRespond({ id: request.id, ok: false, error: error instanceof Error ? error.message : String(error) })
      );
  });
}
