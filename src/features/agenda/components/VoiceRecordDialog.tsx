import React, { useEffect, useState } from 'react';
import { Check, Mic, Square, X } from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms/AlertBanner';
import { Button } from '../../../shared/components/atoms/Button';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { useVoiceRecorder, type VoiceRecording } from '../../notes/hooks/useVoiceRecorder';
import { agendaSoundPlayer } from '../services/agendaSoundPlayer';
import { VOICE_MAX_MS, voiceDuration } from '../utils/agendaVoice';
import { SoundPlayButton } from './SoundPlayButton';

/** Menos que esto es un toque por error, no un mensaje. */
const MIN_MS = 500;

interface VoiceRecordDialogProps {
  onUse: (recording: VoiceRecording) => Promise<void>;
  onClose: () => void;
}

/** Grabar la voz: tocar para empezar, tocar para terminar (o se corta sola a los 10 s), escuchar y usar. */
export const VoiceRecordDialog: React.FC<VoiceRecordDialogProps> = ({ onUse, onClose }) => {
  const { status, elapsedMs, error, recording, start, stop, discard } = useVoiceRecorder();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const isRecording = status === 'recording';
  const tooShort = recording !== null && recording.durationMs < MIN_MS;
  const ready = recording !== null && !tooShort;

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setTimeout(stop, VOICE_MAX_MS);
    return () => window.clearTimeout(timer);
  }, [isRecording, stop]);
  useEffect(() => agendaSoundPlayer.stop, []);

  const begin = () => {
    agendaSoundPlayer.stop();
    setSaveError(null);
    void start();
  };

  const use = async () => {
    if (!recording) return;
    setSaving(true);
    try {
      await onUse(recording);
    } catch {
      setSaveError('No se pudo guardar la grabación.');
      setSaving(false);
    }
  };

  const problem = saveError ?? error ?? (tooShort ? 'No se oyó nada. Habla cerca del micrófono y vuelve a intentarlo.' : null);

  return (
    <Modal isOpen onClose={onClose} title="Grabar mi voz" titleIcon={<Mic />} maxWidth="sm" centered>
      <div className="flex flex-col items-center gap-3.5 text-center">
        <p className="text-sm text-[var(--color-md-on-surface-variant)]">
          {ready
            ? 'Escúchala. Si te gusta, úsala para este aviso.'
            : isRecording
              ? 'Grabando… Toca para terminar.'
              : 'Toca el micrófono y di tu mensaje. Por ejemplo: «¡Oyeee, hoy es el cumpleaños de Ana!»'}
        </p>
        {ready ? (
          <>
            <div className="flex items-center gap-3">
              <SoundPlayButton soundKey="nueva" blob={recording.blob} name="tu grabación" size="lg" />
              <span className="text-base font-semibold tabular-nums">{voiceDuration(recording.durationMs)}</span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Mic className="h-4 w-4" />}
              onClick={() => {
                discard();
                begin();
              }}
            >
              Grabar otra vez
            </Button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={isRecording ? stop : begin}
              disabled={status === 'requesting'}
              aria-label={isRecording ? 'Terminar la grabación' : 'Empezar a grabar'}
              className={`flex h-[88px] w-[88px] items-center justify-center rounded-full transition-[background-color,transform] duration-150 active:scale-95 disabled:opacity-40 ${
                isRecording
                  ? 'bg-[var(--color-md-error)] text-[var(--color-md-on-error)]'
                  : 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
              }`}
            >
              {isRecording ? <Square className="h-9 w-9 fill-current" aria-hidden="true" /> : <Mic className="h-9 w-9" aria-hidden="true" />}
            </button>
            <p className="text-base font-semibold tabular-nums" role="timer">
              {/* Cuánto queda de los 10 s: se ve acercarse el final (gradiente de objetivo) */}
              <span aria-hidden="true" className="mb-1.5 block h-1.5 w-40 overflow-hidden rounded-full bg-[var(--color-md-on-surface)]/10">
                <span
                  className="block h-full rounded-full bg-[var(--color-md-error)] transition-[width] duration-200 ease-linear"
                  style={{ width: `${isRecording ? Math.min(100, (elapsedMs / VOICE_MAX_MS) * 100) : 0}%` }}
                />
              </span>
              {voiceDuration(isRecording ? Math.min(elapsedMs, VOICE_MAX_MS) : 0)} / {voiceDuration(VOICE_MAX_MS)}
            </p>
          </>
        )}
        {problem && (
          <AlertBanner tone="error" className="w-full text-left">
            {problem}
          </AlertBanner>
        )}
      </div>
      <ModalActions layout="equal">
        <Button type="button" variant="outline" icon={<X className="h-4 w-4" />} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="button" icon={<Check className="h-4 w-4" />} onClick={() => void use()} disabled={!ready} isLoading={saving}>
          Usar
        </Button>
      </ModalActions>
    </Modal>
  );
};
