import React, { useEffect, useState } from 'react';
import { getLockoutRemainingMs, verifyPin } from '../services/appLockService';
import { PinPad } from './PinPad';

interface VerifyPinProps {
  pinLength: number;
  /** Para qué se pide: «para cambiarlo», «para desactivar el bloqueo». */
  reason: string;
  onVerified: () => void;
}

/** Pide el PIN actual antes de cambiar algo del bloqueo; tras varios fallos cuenta lo que falta para seguir. */
export const VerifyPin: React.FC<VerifyPinProps> = ({ pinLength, reason, onVerified }) => {
  const [value, setValue] = useState('');
  const [hasError, setHasError] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [lockoutMs, setLockoutMs] = useState(getLockoutRemainingMs);

  useEffect(() => {
    if (lockoutMs <= 0) return;
    const timer = window.setInterval(() => setLockoutMs(getLockoutRemainingMs()), 500);
    return () => window.clearInterval(timer);
  }, [lockoutMs]);

  const check = async (pin: string) => {
    setIsChecking(true);
    const ok = await verifyPin(pin);
    setIsChecking(false);
    if (ok) {
      onVerified();
      return;
    }
    setHasError(true);
    setLockoutMs(getLockoutRemainingMs());
    window.setTimeout(() => {
      setValue('');
      setHasError(false);
    }, 650);
  };

  return (
    <div className="flex flex-col items-center gap-4 py-2">
      <p className="min-h-5 text-center text-sm font-medium text-[var(--color-md-on-surface)]" role="alert">
        {lockoutMs > 0 ? `Demasiados intentos. Espera ${Math.ceil(lockoutMs / 1000)} s.` : hasError ? 'PIN incorrecto' : `Escribe tu PIN actual ${reason}`}
      </p>
      <PinPad
        value={value}
        onChange={setValue}
        length={pinLength}
        hasError={hasError}
        disabled={isChecking || lockoutMs > 0}
        onComplete={(pin) => void check(pin)}
      />
    </div>
  );
};
