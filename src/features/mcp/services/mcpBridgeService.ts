import { runMcpTool } from './mcpTools';
import { isWriteTool, prepareMcpChange } from './mcpWriteTools';
import { announceMcpApplied, cancelMcpChange, requestMcpApproval, type McpDecision } from '../state/mcpApprovalStore';
import type { ElectronMcpRequest } from '../../../electron';

const DECISION_MESSAGE: Record<Exclude<McpDecision, 'aprobado'>, string> = {
  rechazado: 'El estudiante rechazó el cambio en Agenda Universitaria. No se guardó nada.',
  tiempo: 'El estudiante no respondió a tiempo en Agenda Universitaria. No se guardó nada.',
  cancelado: 'La petición se canceló antes de que el estudiante decidiera. No se guardó nada.',
};

/**
 * Lectura: responde enseguida. Escritura: valida, pregunta al estudiante y, solo si aprueba,
 * guarda y le ofrece «Deshacer». El permiso de cambios ya lo comprobó el proceso principal
 * (`allowWrite`); aquí se vuelve a exigir por si algún día llegara una petición sin él.
 */
async function handleRequest(request: ElectronMcpRequest): Promise<unknown> {
  const args = request.args ?? {};
  if (!isWriteTool(request.tool)) return runMcpTool(request.tool, args);
  if (request.allowWrite !== true) throw new Error('Los cambios desde asistentes de IA están desactivados en Agenda Universitaria.');

  const proposal = await prepareMcpChange(request.tool, args);
  const decision = await requestMcpApproval(request.id, proposal);
  if (decision !== 'aprobado') throw new Error(DECISION_MESSAGE[decision]);

  const outcome = await proposal.apply();
  announceMcpApplied(outcome.aviso, outcome.undo);
  return outcome.result;
}

/**
 * Escucha en la ventana las llamadas que llegan del puente MCP (vía el proceso principal) y responde
 * con el resultado de la herramienta. Solo en la app de escritorio; en Android y la web no hace nada.
 * Con la app bloqueada (PIN o huella) no responde: el asistente no puede saltarse el bloqueo.
 * Devuelve la función para dejar de escuchar.
 */
export function startMcpBridge(isLocked: () => boolean): () => void {
  const desktop = window.electronAPI;
  if (!desktop?.onMcpRequest) return () => undefined;
  const stopRequests = desktop.onMcpRequest((request) => {
    if (isLocked()) {
      void desktop.mcpRespond({ id: request.id, ok: false, error: 'Agenda Universitaria está bloqueada. Desbloquéala en la computadora para consultarla.' });
      return;
    }
    void handleRequest(request)
      .then((result) => desktop.mcpRespond({ id: request.id, ok: true, result }))
      .catch((error: unknown) =>
        desktop.mcpRespond({ id: request.id, ok: false, error: error instanceof Error ? error.message : String(error) })
      );
  });
  // El asistente abandonó la llamada o se agotó el tiempo: se retira la pregunta pendiente
  const stopCancels = desktop.onMcpCancel ? desktop.onMcpCancel(({ id }) => cancelMcpChange(id)) : () => undefined;
  return () => {
    stopRequests();
    stopCancels();
  };
}
