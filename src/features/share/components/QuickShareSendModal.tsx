import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Loader2, Wifi, WifiOff, X } from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { QrCodeSvg } from '../../transfer/components/QrCodeSvg';
import {
  startQuickShareHost,
  type QuickShareHostSession,
  type QuickSharePayload,
} from '../services/quickShareService';

interface QuickShareSendModalProps {
  payload: QuickSharePayload;
  onClose: () => void;
}

type SendState =
  | { phase: 'preparing' }
  | { phase: 'ready'; session: QuickShareHostSession; statusText: string | null; progress: { done: number; total: number } | null }
  | { phase: 'sent' }
  | { phase: 'error'; message: string };

/**
 * Muestra el código QR `agenda-share://v1` generado automáticamente en modo
 * `inline` (sin Wi-Fi) o `lan` (Wi-Fi local cifrado por bloques).
 */
export const QuickShareSendModal: React.FC<QuickShareSendModalProps> = ({ payload, onClose }) => {
  const [state, setState] = useState<SendState>({ phase: 'preparing' });

  useEffect(() => {
    let activeSession: QuickShareHostSession | null = null;
    let cancelled = false;

    void startQuickShareHost(payload, (event) => {
      if (cancelled) return;
      switch (event.type) {
        case 'connected':
          setState((prev) =>
            prev.phase === 'ready' ? { ...prev, statusText: 'Dispositivo conectado, enviando…' } : prev
          );
          break;
        case 'progress':
          setState((prev) =>
            prev.phase === 'ready'
              ? { ...prev, statusText: 'Enviando bloques cifrados…', progress: { done: event.index + 1, total: event.chunks } }
              : prev
          );
          break;
        case 'sent':
          setState({ phase: 'sent' });
          break;
        case 'expired':
          setState({ phase: 'error', message: 'El código QR expiró tras 5 minutos. Vuelve a generarlo para compartir.' });
          break;
        case 'blocked':
          setState({ phase: 'error', message: 'Se cerró la sesión por seguridad tras varios intentos inválidos.' });
          break;
        case 'error':
          setState({ phase: 'error', message: event.message || 'Se interrumpió la conexión.' });
          break;
      }
    })
      .then((session) => {
        if (cancelled) {
          session.stop();
          return;
        }
        activeSession = session;
        setState({ phase: 'ready', session, statusText: null, progress: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          phase: 'error',
          message: err instanceof Error ? err.message : 'No se pudo generar el código QR.',
        });
      });

    return () => {
      cancelled = true;
      activeSession?.stop();
    };
  }, [payload]);

  return (
    <Modal isOpen onClose={onClose} title="Pasar por QR" maxWidth="md">
      <div className="space-y-4">
        <div className="rounded-2xl bg-[var(--color-md-surface-container)] px-3.5 py-2.5 text-center">
          <p className="truncate text-sm font-bold text-[var(--color-md-on-surface)]">{payload.title}</p>
          {payload.subtitle && (
            <p className="truncate text-xs text-[var(--color-md-on-surface-variant)]">{payload.subtitle}</p>
          )}
        </div>

        {state.phase === 'preparing' && (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-sm text-[var(--color-md-on-surface-variant)]">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--color-md-primary)]" aria-hidden="true" />
            <p>Preparando código QR…</p>
          </div>
        )}

        {state.phase === 'ready' && (
          <div className="flex flex-col items-center gap-3">
            <div className="rounded-3xl border border-[var(--color-md-outline-variant)]/50 bg-white p-3.5 shadow-sm">
              <QrCodeSvg value={state.session.qrText} size={320} label={`Código QR para compartir ${payload.title}`} />
            </div>

            <p className="flex items-center justify-center gap-1.5 text-center text-xs font-medium text-[var(--color-md-on-surface-variant)]">
              {state.session.mode === 'inline' ? (
                <>
                  <WifiOff className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                  <span>Sin wifi ni internet: solo apunta la cámara</span>
                </>
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                  <span>Conéctense a la misma red wifi o a la zona wifi de un teléfono</span>
                </>
              )}
            </p>

            <p className="text-balance text-center text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">
              En el otro teléfono toca «Compartir» y luego «Escanear un código QR». Lo recibido se agrega sin borrar su agenda.
            </p>

            {state.statusText && (
              <p role="status" className="text-xs font-semibold text-[var(--color-md-primary)]">
                {state.statusText}
                {state.progress ? ` (${state.progress.done}/${state.progress.total})` : ''}
              </p>
            )}

            {state.progress && (
              <div className="h-2 w-full max-w-[240px] overflow-hidden rounded-full bg-[var(--color-md-surface-container-high)]">
                <div
                  className="h-full rounded-full bg-[var(--color-md-primary)] transition-[width] duration-150"
                  style={{ width: `${Math.round((state.progress.done / state.progress.total) * 100)}%` }}
                />
              </div>
            )}
          </div>
        )}

        {state.phase === 'sent' && (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <CheckCircle2 className="h-12 w-12 text-[var(--color-md-success)]" aria-hidden="true" />
            <p className="text-base font-bold text-[var(--color-md-on-surface)]">Enviado</p>
            <p className="text-xs text-[var(--color-md-on-surface-variant)]">
              El otro dispositivo ya recibió «{payload.title}».
            </p>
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
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--color-md-secondary-container)] px-5 text-sm font-bold text-[var(--color-md-on-secondary-container)] transition-all hover:brightness-95 active:scale-[0.98]"
          >
            {state.phase === 'sent' ? <Check className="h-4 w-4" aria-hidden="true" /> : <X className="h-4 w-4" aria-hidden="true" />}
            {state.phase === 'sent' ? 'Listo' : 'Cerrar'}
          </button>
        </ModalActions>
      </div>
    </Modal>
  );
};
