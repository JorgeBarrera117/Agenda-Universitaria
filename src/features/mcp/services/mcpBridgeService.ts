import { isReadTool, runMcpTool } from './mcpTools';
import { isWriteTool, prepareMcpChange } from './mcpWriteTools';
import { abrirApunte, EXTRA_READ_TOOLS, runExtraReadTool, type ExtraReadTool } from './mcpExtraTools';
import { optionalString, rejectUnknownKeys } from './mcpArgs';
import { announceMcpApplied, cancelMcpChange, requestMcpApproval, type McpDecision } from '../state/mcpApprovalStore';
import { MCP_SECTIONS, mcpUi, type McpSection } from '../state/mcpUiBridge';
import type { ElectronMcpRequest } from '../../../electron';

const DECISION_MESSAGE: Record<Exclude<McpDecision, 'aprobado'>, string> = {
  rechazado: 'El estudiante rechazó el cambio en Agenda Universitaria. No se guardó nada.',
  tiempo: 'El estudiante no respondió a tiempo en Agenda Universitaria. No se guardó nada.',
  cancelado: 'La petición se canceló antes de que el estudiante decidiera. No se guardó nada.',
};
const READ_ONLY_MESSAGE = 'Modo solo lectura: el estudiante no permitió modificaciones en Agenda Universitaria.';

/** navegar_apartado: cambia la pestaña visible (no toca datos). */
function navigate(args: Record<string, unknown>) {
  rejectUnknownKeys(args, ['section']);
  const section = optionalString(args, 'section');
  if (!section || !(MCP_SECTIONS as readonly string[]).includes(section)) throw new Error(`«section» debe ser: ${MCP_SECTIONS.join(', ')}.`);
  mcpUi().navigate(section as McpSection);
  return { hecho: true, apartado: section };
}

/**
 * - Lectura: responde enseguida.
 * - Navegar: necesita el permiso de modificaciones, sin pregunta.
 * - Cambios: valida y arma la propuesta; si `approval` es «ask» (siempre al borrar) pregunta al
 *   estudiante y solo guarda si aprueba; con «auto» guarda directo. En los dos casos ofrece «Deshacer».
 * El permiso ya lo comprobó el proceso principal (`allowWrite`); aquí se vuelve a exigir.
 */
async function handleRequest(request: ElectronMcpRequest): Promise<unknown> {
  const args = request.args ?? {};
  if (isReadTool(request.tool)) return runMcpTool(request.tool, args, { permissions: request.permissions });
  if ((EXTRA_READ_TOOLS as readonly string[]).includes(request.tool)) return runExtraReadTool(request.tool as ExtraReadTool, args);
  if (request.allowWrite !== true) throw new Error(READ_ONLY_MESSAGE);
  if (request.tool === 'navegar_apartado') return navigate(args);
  if (request.tool === 'abrir_apunte') return abrirApunte(args);
  if (!isWriteTool(request.tool)) throw new Error(`Herramienta desconocida: ${request.tool}`);

  const proposal = await prepareMcpChange(request.tool, args);
  // Borrar siempre pregunta, aunque el proceso principal mande «auto» por error
  const mustAsk = request.approval !== 'auto' || proposal.destructive === true;
  if (mustAsk) {
    const decision = await requestMcpApproval(request.id, proposal);
    if (decision !== 'aprobado') throw new Error(DECISION_MESSAGE[decision]);
  }
  const outcome = await proposal.apply();
  announceMcpApplied(mustAsk ? outcome.aviso : `El asistente: ${outcome.aviso}`, outcome.undo);
  return outcome.result;
}

/**
 * Escucha en la ventana las llamadas que llegan por MCP (vía el proceso principal) y responde con
 * el resultado de la herramienta. Solo en la app de escritorio; en Android y la web no hace nada.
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
