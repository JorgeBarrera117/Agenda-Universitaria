import React, { useEffect, useState } from 'react';
import { Trash2, Volume2 } from 'lucide-react';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { Modal } from '../../../shared/components/Modal';
import { agendaSoundPlayer } from '../services/agendaSoundPlayer';
import type { AgendaSound } from '../types';
import { voiceDuration } from '../utils/agendaVoice';
import { SoundPlayButton } from './SoundPlayButton';

interface VoicePickDialogProps {
  sounds: readonly AgendaSound[];
  selectedId: string | undefined;
  onPick: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

/** Elegir una grabación ya hecha (la misma sirve para varios eventos) o borrar las que sobran. */
export const VoicePickDialog: React.FC<VoicePickDialogProps> = ({ sounds, selectedId, onPick, onDelete, onClose }) => {
  const [deleting, setDeleting] = useState<AgendaSound | null>(null);
  useEffect(() => agendaSoundPlayer.stop, []);

  return (
    <>
      <Modal isOpen onClose={onClose} title="Mis grabaciones" titleIcon={<Volume2 />} maxWidth="sm" dismissOnBackdrop>
        {sounds.length === 0 ? (
          <p className="text-sm text-[var(--color-md-on-surface-variant)]">Aún no tienes grabaciones.</p>
        ) : (
          <ul className="space-y-1">
            {sounds.map((sound) => (
              <li
                key={sound.id}
                className={`flex min-h-14 items-center gap-2.5 rounded-full px-1.5 ${
                  sound.id === selectedId ? 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]' : ''
                }`}
              >
                <SoundPlayButton soundKey={sound.id} blob={sound.blob} name={sound.name} size="sm" />
                <button
                  type="button"
                  onClick={() => onPick(sound.id)}
                  aria-pressed={sound.id === selectedId}
                  className="min-h-12 min-w-0 flex-1 text-left"
                >
                  <span className="line-clamp-2 text-sm [overflow-wrap:anywhere]">{sound.name}</span>
                  <span className="block text-xs tabular-nums opacity-80">{voiceDuration(sound.durationMs)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    agendaSoundPlayer.stop();
                    setDeleting(sound);
                  }}
                  aria-label={`Borrar ${sound.name}`}
                  className="hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-md-on-surface)]/[0.08]"
                >
                  <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
      <ConfirmDialog
        isOpen={deleting !== null}
        title={`¿Borrar «${deleting?.name ?? ''}»?`}
        confirmLabel="Borrar"
        onConfirm={async () => {
          if (deleting) await onDelete(deleting.id);
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      >
        Los eventos que la usan volverán a sonar con el tono de siempre.
      </ConfirmDialog>
    </>
  );
};
