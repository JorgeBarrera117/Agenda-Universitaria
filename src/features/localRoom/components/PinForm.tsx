import React, { useId, useState } from 'react';
import { ChevronLeft, KeyRound, LoaderCircle } from 'lucide-react';
import { ROOM_FILLED_BUTTON, ROOM_ICON_BUTTON, ROOM_INPUT_INLINE } from './roomStyles';

interface PinFormProps {
  roomName: string;
  hostName?: string;
  joining: boolean;
  disabled: boolean;
  /** Entra a la sala; si falla, lanza el motivo y se muestra bajo el campo. */
  onJoin: (pin: string) => Promise<void>;
  onBack: () => void;
}

/** Paso del PIN de una sala encontrada (en la red o por Bluetooth): el foco ya está en el campo y basta con Intro. */
export const PinForm: React.FC<PinFormProps> = ({ roomName, hostName, joining, disabled, onJoin, onBack }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const valid = /^(\d{4}|\d{6})$/.test(pin);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || disabled || joining) return;
    setError(null);
    onJoin(pin).catch((err: unknown) => setError(err instanceof Error ? err.message : 'No se pudo entrar a la sala.'));
  };

  return (
    <form onSubmit={submit} className="rounded-2xl bg-[var(--color-md-surface-container-high)] p-3" aria-label={`Entrar a ${roomName}`}>
      <div className="flex items-center gap-2.5">
        <button type="button" className={ROOM_ICON_BUTTON} onClick={onBack} aria-label="Volver a las salas encontradas" title="Volver">
          <ChevronLeft aria-hidden="true" />
        </button>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-bold text-[var(--color-md-on-surface)]">{roomName}</span>
          {hostName && <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">De {hostName}</span>}
        </span>
      </div>
      <label htmlFor={id} className="mt-3 block text-xs font-bold text-[var(--color-md-on-surface-variant)]">
        PIN que te dio {hostName ? hostName.split(/\s+/)[0] : 'el anfitrión'}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={id}
          autoFocus
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
            setError(null);
          }}
          placeholder="4 o 6 cifras"
          inputMode="numeric"
          enterKeyHint="go"
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${ROOM_INPUT_INLINE} soft:bg-[var(--md-card-surface)] min-w-0 flex-1 py-2.5 font-mono placeholder:font-sans ${pin ? 'tracking-[0.3em]' : ''} ${error ? 'border-[var(--color-md-error)] soft:border-[var(--color-md-error)]' : ''}`}
        />
        <button type="submit" className={`${ROOM_FILLED_BUTTON} shrink-0 px-4`} disabled={disabled || joining || !valid}>
          {joining ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
          {joining ? 'Entrando…' : 'Entrar'}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-semibold text-[var(--color-md-error)]">
          {error}
        </p>
      )}
    </form>
  );
};
