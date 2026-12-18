import { useSyncExternalStore } from 'react';
import type { AgendaEvent } from '../../agenda/types';
import type { Note } from '../../notes/types';
import type { Professor } from '../../professors/types';
import type { Subject } from '../../subjects/types';
import type { SubjectDocumentItem } from '../../subjects/hooks/useSubjectDocuments';
import type { TransferAction } from '../../transfer/components/TransferLauncher';
import type { TransferInvite } from '../../transfer/services/transferProtocol';
import type { IncomingSharedFile } from '../../../shared/hooks/useIncomingSharedFile';
import type { RoomReceivedItem } from '../../localRoom/types/room';
import type { QuickShareUploadInvite } from '../services/quickShareProtocol';
import type { QuickSharePayload } from '../services/quickShareService';

/**
 * Estado global del hub de compartir (ADR 046).
 * Sigue el mismo patrón `useSyncExternalStore` que `roomStore.ts` para poder abrir
 * hojas de compartir o el escáner universal desde cualquier tarjeta, ficha o barra sin prop drilling.
 */
export type ShareTarget =
  | { kind: 'event'; event: AgendaEvent }
  | { kind: 'subject'; subject: Subject }
  | { kind: 'professor'; professor: Professor }
  | {
      kind: 'note';
      note: Note;
      overrideHtml?: string;
      onExportDocument?: () => void;
    }
  | { kind: 'document'; document: SubjectDocumentItem };

export interface ShareHubState {
  scheduleSheetOpen: boolean;
  itemTarget: ShareTarget | null;
  quickShareSend: QuickSharePayload | null;
  quickShareReceiveOpen: boolean;
  universalScannerOpen: boolean;
  scannerUploadPayload: QuickSharePayload | null;
  pendingUploadInvite: QuickShareUploadInvite | null;
  fullTransferOpen: { action: TransferAction; initialInvite?: TransferInvite } | null;
  pendingImport: IncomingSharedFile | null;
  pendingDocumentSave: RoomReceivedItem | null;
}

const INITIAL: ShareHubState = {
  scheduleSheetOpen: false,
  itemTarget: null,
  quickShareSend: null,
  quickShareReceiveOpen: false,
  universalScannerOpen: false,
  scannerUploadPayload: null,
  pendingUploadInvite: null,
  fullTransferOpen: null,
  pendingImport: null,
  pendingDocumentSave: null,
};

let state: ShareHubState = INITIAL;
const listeners = new Set<() => void>();

function emit(patch: Partial<ShareHubState>): void {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

export function subscribeShareHub(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getShareHubState(): ShareHubState {
  return state;
}

export function useShareHub(): ShareHubState {
  return useSyncExternalStore(subscribeShareHub, getShareHubState, getShareHubState);
}

export const shareHub = {
  openScheduleMenu: () => emit({ scheduleSheetOpen: true }),
  closeScheduleMenu: () => emit({ scheduleSheetOpen: false }),

  openEvent: (event: AgendaEvent) => emit({ itemTarget: { kind: 'event', event } }),
  openSubject: (subject: Subject) => emit({ itemTarget: { kind: 'subject', subject } }),
  openProfessor: (professor: Professor) => emit({ itemTarget: { kind: 'professor', professor } }),
  openNote: (opts: { note: Note; overrideHtml?: string; onExportDocument?: () => void }) =>
    emit({ itemTarget: { kind: 'note', ...opts } }),
  openDocument: (document: SubjectDocumentItem) => emit({ itemTarget: { kind: 'document', document } }),
  closeItemSheet: () => emit({ itemTarget: null }),

  openQuickShareSend: (payload: QuickSharePayload) => emit({ quickShareSend: payload }),
  closeQuickShareSend: () => emit({ quickShareSend: null }),

  openQuickShareReceive: () => emit({ quickShareReceiveOpen: true }),
  closeQuickShareReceive: () => emit({ quickShareReceiveOpen: false }),

  openScanner: () => emit({ universalScannerOpen: true, scannerUploadPayload: null }),
  openScannerForUpload: (payload: QuickSharePayload) =>
    emit({ universalScannerOpen: true, scannerUploadPayload: payload }),
  closeScanner: () => emit({ universalScannerOpen: false, scannerUploadPayload: null }),

  setPendingUploadInvite: (invite: QuickShareUploadInvite | null) => emit({ pendingUploadInvite: invite }),

  openFullTransfer: (action: TransferAction = 'choose', initialInvite?: TransferInvite) =>
    emit({ fullTransferOpen: { action, ...(initialInvite ? { initialInvite } : {}) } }),
  closeFullTransfer: () => emit({ fullTransferOpen: null }),

  setPendingImport: (incoming: IncomingSharedFile | null) => emit({ pendingImport: incoming }),
  setPendingDocumentSave: (item: RoomReceivedItem | null) => emit({ pendingDocumentSave: item }),
};
