import React from 'react';
import { Play, Square } from 'lucide-react';
import { agendaSoundPlayer, usePlayingSound } from '../services/agendaSoundPlayer';

interface SoundPlayButtonProps {
  /** Identifica lo que suena. */
  soundKey: string;
  blob: Blob;
  /** Qué se escucha, para el lector de pantalla. */
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

const PLAY_SIZE = { sm: 'h-10 w-10 [&>svg]:h-4 [&>svg]:w-4', md: 'h-11 w-11 [&>svg]:h-[18px] [&>svg]:w-[18px]', lg: 'h-16 w-16 [&>svg]:h-7 [&>svg]:w-7' };

/** Botón redondo para escuchar o detener una grabación. */
export const SoundPlayButton: React.FC<SoundPlayButtonProps> = ({ soundKey, blob, name, size = 'md' }) => {
  const playing = usePlayingSound() === soundKey;
  return (
    <button
      type="button"
      onClick={() => (playing ? agendaSoundPlayer.stop() : void agendaSoundPlayer.play(soundKey, blob))}
      aria-label={playing ? `Detener ${name}` : `Escuchar ${name}`}
      className={`hit-44 flex shrink-0 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] transition-transform duration-150 active:scale-95 ${PLAY_SIZE[size]}`}
    >
      {playing ? <Square className="fill-current" aria-hidden="true" /> : <Play className="fill-current" aria-hidden="true" />}
    </button>
  );
};
