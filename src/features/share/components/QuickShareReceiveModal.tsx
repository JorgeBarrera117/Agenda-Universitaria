import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, TriangleAlert, Wifi, X } from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { QrCodeSvg } from '../../transfer/components/QrCodeSvg';
import {
  startQuickShareReceiveHost,
  type QuickShareReceiveHostSession,
  type QuickShareReceiveResult,
} from '../services/quickShareService';

interface QuickShareReceiveModalProps {
  onClose: () => void;
  onReceived: (result: QuickShareReceiveResult) => void;
}

type ReceivePhase =
  | { kind: 'preparing' }
  | {
      kind: 'waiting';
      session: QuickShareReceiveHostSession;
      connected: boolean;
      title: string | null;
      progress: { done: number; total: number } | null;
    }
  | { kind: 'error'; message: string };

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Modal en PC (Windows Electron) que muestra un QR `agenda-share://v1` con `d=up`
 * para recibir un solo elemento o archivo del teléfono sin abrir Sala Local ni usar webcam.
 */
export const QuickShareReceiveModal: React.FC<QuickShareReceiveModalProps> = ({ onClose, onReceived }) => {
  const [phase, setPhase] = useState<ReceivePhase>({ kind: 'preparing' });
  const [now, setNow] = useState(() => Date.now());
  const sessionRef = useRef<QuickShareReceiveHostSession | null>(null);
  const onReceivedRef = useRef(onReceived);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    onReceivedRef.current = onReceived;
  }, [onReceived]);

  const retry = useCallback(() => {
    setPhase({ kind: 'preparing' });
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    sessionRef.current?.stop();
    sessionRef.current = null;

    void startQuickShareReceiveHost({
      onConnected: () => {
        if (cancelled) return;
        setPhase((prev) => (prev.kind === 'waiting' ? { ...prev, connected: true } : prev));
      },
      onInit: (meta) => {
        if (cancelled) return;
        setPhase((prev) =>
          prev.kind === 'waiting'
            ? { ...prev, connected: true, title: meta.title, progress: { done: 0, total: meta.chunks } }
            : prev
        );
      },
      onProgress: (done, total) => {
        if (cancelled) return;
        setPhase((prev) =>
          prev.kind === 'waiting' ? { ...prev, connected: true, progress: { done, total } } : prev
        );
      },
      onReceived: (result) => {
        if (cancelled) return;
        sessionRef.current = null;
        onReceivedRef.current(result);
      },
      onError: (message) => {
        if (cancelled) return;
        sessionRef.current = null;
        setPhase({ kind: 'error', message });
      },
    })
      .then((session) => {
        if (cancelled) {
          session.stop();
          return;
        }
        sessionRef.current = session;
        setNow(Date.now());
        setPhase({ kind: 'waiting', session, connected: false, title: null, progress: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const raw = err instanceof Error ? err.message : 'No se pudo preparar la recepción por QR.';
        setPhase({
          kind: 'error',
          message: raw.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''),
        });
      });

    return () => {
      cancelled = true;
      sessionRef.current?.stop();
      sessionRef.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    if (phase.kind !== 'waiting') return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [phase.kind]);

  return (
    <Modal isOpen onClose={onClose} title="Recibir un elemento del teléfono" maxWidth="md">
      <div className="space-y-4">
        {phase.kind === 'preparing' && (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--color-md-primary)]" aria-hidden="true" />
            <p className="text-sm text-[var(--color-md-on-surface-variant)]">Preparando código QR seguro…</p>
          </div>
        )}

        {phase.kind === 'waiting' && (
          <>
            {!phase.progress ? (
              <>
                <div className="flex justify-center">
                  <div className="rounded-3xl border border-black/10 bg-white p-3.5 shadow-sm">
                    <QrCodeSvg value={phase.session.qrText} size={236} label="Código QR para enviar un elemento a esta PC" />
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-2xl bg-[var(--color-md-surface-container)] p-3 text-xs text-[var(--color-md-on-surface-variant)]">
                  <Wifi className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                  <p>
                    <span className="font-semibold text-[var(--color-md-on-surface)]">
                      {phase.connected
                        ? 'Teléfono conectado · Elige qué enviar en tu teléfono…'
                        : 'En tu teléfono: toca ⋮ → Compartir → Enviar a mi PC (o Escanear un código QR).'}
                    </span>{' '}
                    Ambos deben estar en el mismo Wi-Fi. Se agregará sin borrar tu agenda.
                  </p>
                </div>
                <p role="status" className="text-center text-xs text-[var(--color-md-on-surface-variant)]">
                  Válido {formatRemaining(phase.session.expiresAt - now)} · Cifrado AES-256-GCM
                </p>
              </>
            ) : (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-[var(--color-md-primary)]" aria-hidden="true" />
                <p className="text-sm font-bold text-[var(--color-md-on-surface)]">
                  {phase.title ? `Recibiendo «${phase.title}»…` : 'Recibiendo elemento…'}
                </p>
                <p className="text-xs text-[var(--color-md-on-surface-variant)]">
                  Bloque {phase.progress.done} de {phase.progress.total}
                </p>
                <div className="h-2 w-full max-w-[240px] overflow-hidden rounded-full bg-[var(--color-md-surface-container-high)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-md-primary)] transition-[width] duration-150"
                    style={{
                      width: `${phase.progress.total > 0 ? Math.round((phase.progress.done / phase.progress.total) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {phase.kind === 'error' && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-[var(--color-md-error-container)] p-3.5 text-sm text-[var(--color-md-on-error-container)]"
          >
            <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p>{phase.message}</p>
          </div>
        )}

        <ModalActions>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Cancelar
          </button>
          {phase.kind === 'error' && (
            <button
              type="button"
              onClick={retry}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--color-md-primary)] px-5 text-sm font-bold text-[var(--color-md-on-primary)]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Generar otro código
            </button>
          )}
        </ModalActions>
      </div>
    </Modal>
  );
};
