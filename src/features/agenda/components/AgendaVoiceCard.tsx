import React, { useEffect, useState } from 'react';
import { Mic, Volume2, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Button } from '../../../shared/components/atoms/Button';
import { FormSection } from '../../../shared/components/form';
import { useAgendaSounds } from '../hooks/useAgendaSounds';
import { agendaSoundPlayer } from '../services/agendaSoundPlayer';
import type { AgendaEventType } from '../types';
import { voiceDuration, voiceNameFor } from '../utils/agendaVoice';
import { SoundPlayButton } from './SoundPlayButton';
import { VoicePickDialog } from './VoicePickDialog';
import { VoiceRecordDialog } from './VoiceRecordDialog';

interface AgendaVoiceCardProps {
  soundId: string | undefined;
  onSoundChange: (soundId: string | undefined) => void;
  type: AgendaEventType;
  title: string;
  creating: boolean;
  /** Sin ningún aviso, la grabación nunca sonaría. */
  hasAlerts: boolean;
  notificationsEnabled: boolean;
}

/** Cuándo suena la grabación en esta versión de la app. */
function whenItSounds(): string {
  if (Capacitor.isNativePlatform()) return 'En esta versión el aviso llega con el tono de siempre; tu voz suena en la app nueva de Android.';
  return window.electronAPI
    ? 'Suena con la agenda abierta, también si cerraste la ventana y sigue junto al reloj de Windows.'
    : 'El navegador no puede avisarte por su cuenta: tu voz sonará en la app de Windows o de Android cuando lleves allí tus datos.';
}

/**
 * «Sonido del aviso» (ADR 051): el estudiante graba su voz y suena al llegar el aviso, en vez del
 * tono. Al crear un cumpleaños sugiere grabar un saludo.
 */
export const AgendaVoiceCard: React.FC<AgendaVoiceCardProps> = ({
  soundId,
  onSoundChange,
  type,
  title,
  creating,
  hasAlerts,
  notificationsEnabled,
}) => {
  const { sounds, addSound, removeSound } = useAgendaSounds();
  const [dialog, setDialog] = useState<'record' | 'pick' | null>(null);
  const selected = sounds.find((sound) => sound.id === soundId);
  const others = sounds.some((sound) => sound.id !== soundId);
  const suggestBirthday = creating && type === 'birthday';

  useEffect(() => agendaSoundPlayer.stop, []);

  const open = (next: 'record' | 'pick') => {
    agendaSoundPlayer.stop();
    setDialog(next);
  };
  const choose = (id: string | undefined) => {
    agendaSoundPlayer.stop();
    onSoundChange(id);
    setDialog(null);
  };

  return (
    <FormSection title="Sonido del aviso">
      {selected ? (
        <div className="flex items-center gap-3">
          <SoundPlayButton soundKey={selected.id} blob={selected.blob} name={selected.name} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[var(--color-md-on-surface-variant)]">Con tu voz</p>
            <p className="line-clamp-2 text-sm text-[var(--color-md-on-surface)] [overflow-wrap:anywhere]">
              {selected.name} · {voiceDuration(selected.durationMs)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => choose(undefined)}
            aria-label="Volver al tono de siempre"
            title="Volver al tono de siempre"
            className="hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-surface-container-high)]"
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <p
          className={
            suggestBirthday
              ? 'text-sm font-semibold text-[var(--color-md-on-surface)]'
              : 'text-13px text-[var(--color-md-on-surface-variant)]'
          }
        >
          {suggestBirthday
            ? '¿Grabas un saludo para cuando llegue el día? Sonará con tu voz cada año.'
            : 'Graba tu voz para que suene cuando llegue el aviso, en vez del tono.'}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" icon={<Mic className="h-4 w-4" />} onClick={() => open('record')} type="button">
          {selected ? 'Grabar otra' : 'Grabar mi voz'}
        </Button>
        {others && (
          <Button variant="secondary" size="sm" icon={<Volume2 className="h-4 w-4" />} onClick={() => open('pick')} type="button">
            {selected ? 'Elegir otra' : 'Elegir una grabación'}
          </Button>
        )}
      </div>

      {selected && (
        <p className="text-xs leading-snug text-[var(--color-md-on-surface-variant)]">
          {!notificationsEnabled
            ? 'Las notificaciones están apagadas: actívalas para oírla.'
            : !hasAlerts
              ? 'Elige al menos un aviso arriba para que suene.'
              : whenItSounds()}
        </p>
      )}

      {dialog === 'record' && (
        <VoiceRecordDialog
          onUse={async (recording) => {
            const saved = await addSound(voiceNameFor(type, title), recording.blob, recording.mimeType, Math.min(recording.durationMs, 60_000));
            choose(saved.id);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'pick' && (
        <VoicePickDialog
          sounds={sounds}
          selectedId={soundId}
          onPick={choose}
          onDelete={async (id) => {
            await removeSound(id);
            if (id === soundId) onSoundChange(undefined);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </FormSection>
  );
};
