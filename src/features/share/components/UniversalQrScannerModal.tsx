import React, { useCallback, useRef, useState } from 'react';
import { Loader2, ScanLine, X } from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { QrScanner } from '../../transfer/components/QrScanner';
import type { RoomInvite } from '../../localRoom/types/room';
import type { TransferInvite } from '../../transfer/services/transferProtocol';
import { qrDevice } from '../services/qrImport';
import { classifyUniversalQr, unsupportedQrHint, type QuickShareUploadInvite } from '../services/quickShareProtocol';
import {
  receiveQuickShare,
  uploadQuickShare,
  type QuickSharePayload,
  type QuickShareReceiveResult,
} from '../services/quickShareService';

interface UniversalQrScannerModalProps {
  uploadPayload?: QuickSharePayload | null;
  onClose: () => void;
  onReceived: (result: QuickShareReceiveResult) => void;
  onUploaded?: (title: string) => void;
  onOpenUploadInvite?: (invite: QuickShareUploadInvite) => void;
  onOpenRoomInvite: (invite: RoomInvite) => void;
  onOpenTransferInvite: (invite: TransferInvite) => void;
}

type ScanState =
  | { phase: 'scanning'; hint: string | null }
  | { phase: 'receiving'; done: number; total: number; title?: string; uploading?: boolean }
  | { phase: 'error'; message: string };

/**
 * Escáner QR Universal (ADR 046 §2): clasifica el código antes de iniciar tráfico de red
 * y despacha a `agenda-share://v1` (recepción o subida inversa `d=up`), `agenda-room://v1`
 * o `agenda-transfer://v1`.
 */
export const UniversalQrScannerModal: React.FC<UniversalQrScannerModalProps> = ({
  uploadPayload = null,
  onClose,
  onReceived,
  onUploaded,
  onOpenUploadInvite,
  onOpenRoomInvite,
  onOpenTransferInvite,
}) => {
  const [state, setState] = useState<ScanState>({ phase: 'scanning', hint: null });
  const abortRef = useRef<AbortController | null>(null);

  const handleClose = () => {
    abortRef.current?.abort();
    onClose();
  };

  const handleDetected = useCallback(
    (text: string): boolean => {
      const classified = classifyUniversalQr(text);
      if (classified.type === 'unknown') {
        setState({ phase: 'scanning', hint: 'Ese código QR no pertenece a Agenda Universitaria.' });
        return false;
      }

      if (uploadPayload) {
        if (classified.type !== 'quick-share' || classified.invite.mode !== 'lan-upload') {
          setState({
            phase: 'scanning',
            hint: 'En tu PC toca Compartir → Recibir un elemento del teléfono y escanea ese QR.',
          });
          return false;
        }
        const invite = classified.invite;
        const controller = new AbortController();
        abortRef.current = controller;
        setState({ phase: 'receiving', done: 0, total: 0, title: uploadPayload.title, uploading: true });
        void uploadQuickShare(
          invite,
          uploadPayload,
          (done, total) => setState({ phase: 'receiving', done, total, title: uploadPayload.title, uploading: true }),
          controller.signal
        )
          .then(() => {
            if (!controller.signal.aborted) onUploaded?.(uploadPayload.title);
          })
          .catch((err: unknown) => {
            if (!controller.signal.aborted) {
              setState({ phase: 'error', message: err instanceof Error ? err.message : 'No se pudo enviar a tu PC.' });
            }
          });
        return true;
      }

      const unsupported = unsupportedQrHint(classified, qrDevice());
      if (unsupported) {
        setState({ phase: 'scanning', hint: unsupported });
        return false;
      }

      if (classified.type === 'room') {
        onOpenRoomInvite(classified.invite);
        return true;
      }
      if (classified.type === 'transfer') {
        onOpenTransferInvite(classified.invite);
        return true;
      }

      const invite = classified.invite;
      if (invite.mode === 'lan-upload') {
        onOpenUploadInvite?.(invite);
        return true;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setState({
        phase: 'receiving',
        done: 0,
        total: 0,
        title: invite.mode === 'lan' ? invite.title : undefined,
      });

      void receiveQuickShare(
        invite,
        (done, total) => setState({ phase: 'receiving', done, total, title: invite.mode === 'lan' ? invite.title : undefined }),
        controller.signal
      )
        .then((result) => {
          if (!controller.signal.aborted) onReceived(result);
        })
        .catch((err: unknown) => {
          if (!controller.signal.aborted) {
            setState({ phase: 'error', message: err instanceof Error ? err.message : 'No se pudo recibir el elemento.' });
          }
        });

      return true;
    },
    [onOpenRoomInvite, onOpenTransferInvite, onOpenUploadInvite, onReceived, onUploaded, uploadPayload]
  );

  return (
    <Modal isOpen onClose={handleClose} title={uploadPayload ? 'Enviar a mi PC' : 'Escanear código QR'} maxWidth="md">
      <div className="space-y-4">
        {state.phase === 'scanning' && (
          <>
            <QrScanner onDetected={handleDetected} />
            <p role="status" className="min-h-[2.5rem] text-center text-sm text-[var(--color-md-on-surface-variant)]">
              {state.hint ??
                (uploadPayload
                  ? `En tu PC toca Compartir → Recibir un elemento del teléfono y apunta al QR para enviar «${uploadPayload.title}».`
                  : qrDevice() === 'android'
                    ? 'Apunta al QR de un elemento, horario, Sala Local, copia completa o recepción de tu PC.'
                    : 'Muéstrale a la cámara el código QR de una materia, un docente, un apunte, una tarea o un horario.')}
            </p>
          </>
        )}

        {state.phase === 'receiving' && (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--color-md-primary)]" aria-hidden="true" />
            <p className="text-sm font-bold text-[var(--color-md-on-surface)]">
              {state.uploading
                ? `Enviando «${state.title ?? 'elemento'}» a tu PC…`
                : state.title
                  ? `Recibiendo «${state.title}»…`
                  : 'Recibiendo datos…'}
            </p>
            {state.total > 0 && (
              <>
                <p className="text-xs text-[var(--color-md-on-surface-variant)]">
                  Bloque {state.done} de {state.total}
                </p>
                <div className="h-2 w-full max-w-[240px] overflow-hidden rounded-full bg-[var(--color-md-surface-container-high)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-md-primary)] transition-[width] duration-150"
                    style={{ width: `${Math.round((state.done / state.total) * 100)}%` }}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {state.phase === 'error' && (
          <AlertBanner tone="error" size="md">
            {state.message}
          </AlertBanner>
        )}

        <ModalActions>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            {state.phase === 'receiving' ? 'Cancelar' : 'Cerrar'}
          </button>
          {state.phase === 'error' && (
            <button
              type="button"
              onClick={() => setState({ phase: 'scanning', hint: null })}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--color-md-primary)] px-5 text-sm font-bold text-[var(--color-md-on-primary)]"
            >
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              Volver a escanear
            </button>
          )}
        </ModalActions>
      </div>
    </Modal>
  );
};
