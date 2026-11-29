import { useSyncExternalStore } from 'react';
import type { McpChangeProposal } from '../types';

/**
 * Cola de cambios que el asistente de IA pide y el estudiante debe aprobar. El servicio del puente
 * añade una petición y espera la decisión; el diálogo (McpApprovalHost) muestra la primera de la cola.
 * Fuera de React (almacén externo con useSyncExternalStore): el servicio no es un componente.
 */
export type McpDecision = 'aprobado' | 'rechazado' | 'tiempo' | 'cancelado';

export interface McpPendingApproval {
  id: string;
  proposal: McpChangeProposal;
  /** Momento (ms) en que se rechaza solo si nadie responde. */
  expiresAt: number;
}

/** Tiempo para decidir (el proceso principal corta a los 150 s). */
export const MCP_APPROVAL_TIMEOUT_MS = 120_000;

interface StoreState {
  queue: McpPendingApproval[];
  /** Último cambio guardado: el diálogo muestra el aviso con «Deshacer». */
  lastApplied: { key: number; text: string; undo: () => Promise<void> } | null;
}

let state: StoreState = { queue: [], lastApplied: null };
const listeners = new Set<() => void>();
const resolvers = new Map<string, (decision: McpDecision) => void>();
const timers = new Map<string, number>();

function setState(next: Partial<StoreState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function settle(id: string, decision: McpDecision) {
  const resolve = resolvers.get(id);
  if (!resolve) return;
  resolvers.delete(id);
  window.clearTimeout(timers.get(id));
  timers.delete(id);
  setState({ queue: state.queue.filter((item) => item.id !== id) });
  resolve(decision);
}

/** Pone el cambio en la cola y espera la decisión del estudiante. */
export function requestMcpApproval(id: string, proposal: McpChangeProposal): Promise<McpDecision> {
  return new Promise((resolve) => {
    resolvers.set(id, resolve);
    timers.set(id, window.setTimeout(() => settle(id, 'tiempo'), MCP_APPROVAL_TIMEOUT_MS));
    setState({ queue: [...state.queue, { id, proposal, expiresAt: Date.now() + MCP_APPROVAL_TIMEOUT_MS }] });
  });
}

export const approveMcpChange = (id: string) => settle(id, 'aprobado');
export const rejectMcpChange = (id: string) => settle(id, 'rechazado');
/** El asistente abandonó la llamada (o se agotó su tiempo): se retira la pregunta. */
export const cancelMcpChange = (id: string) => settle(id, 'cancelado');

export function announceMcpApplied(text: string, undo: () => Promise<void>) {
  setState({ lastApplied: { key: (state.lastApplied?.key ?? 0) + 1, text, undo } });
}

export const clearMcpApplied = () => setState({ lastApplied: null });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useMcpApprovals(): StoreState {
  return useSyncExternalStore(subscribe, () => state);
}
