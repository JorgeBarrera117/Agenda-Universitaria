import React, { useEffect, useState } from 'react';
import { Check, Copy, Fingerprint, KeyRound, LifeBuoy, LockKeyhole, LockOpen, LogOut, ShieldCheck, Timer } from 'lucide-react';
import { SettingsActionTile, SettingsPaperBlock, SettingsStack, SettingsSwitchRow } from '../../settings/components/SettingsPrimitives';
import { AlertBanner, Button } from '../../../shared/components/atoms';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { NewPinFlow } from './NewPinFlow';
import { VerifyPin } from './VerifyPin';
import {
  LOCK_AFTER_OPTIONS,
  changePin,
  disableLock,
  enableLock,
  getLockConfig,
  renewRecoveryCode,
  updateLockOptions,
  type LockAfterMinutes,
} from '../services/appLockService';
import { isBiometricAvailable } from '../services/biometricService';

interface SecuritySettingsProps {
  onShowToast: (message: string) => void;
}

/** Lo que se hace tras comprobar el PIN actual. */
type VerifiedAction = 'change' | 'disable' | 'renew';

type Step = { kind: 'setup' } | { kind: 'verify'; action: VerifiedAction } | { kind: 'change' } | { kind: 'code'; code: string; isNew: boolean };

const LOCK_AFTER_LABELS: Record<LockAfterMinutes, string> = {
  0: 'Siempre',
  1: '1 min',
  5: '5 min',
  15: '15 min',
};

const VERIFY_TEXTS: Record<VerifiedAction, { title: string; reason: string }> = {
  change: { title: 'Cambiar PIN', reason: 'para elegir otro' },
  disable: { title: 'Desactivar bloqueo', reason: 'para desactivarlo' },
  renew: { title: 'Nuevo código de recuperación', reason: 'para crear otro código' },
};

const stepTitle = (step: Step): string =>
  step.kind === 'setup' ? 'Activar bloqueo' : step.kind === 'change' ? 'Cambiar PIN' : step.kind === 'code' ? 'Tu código de recuperación' : VERIFY_TEXTS[step.action].title;

/** Ajustes → Bloqueo de la app: PIN, código de recuperación, huella y cuándo volver a pedirlo. */
export const SecuritySettings: React.FC<SecuritySettingsProps> = ({ onShowToast }) => {
  const [config, setConfig] = useState(getLockConfig);
  const [step, setStep] = useState<Step | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmCloseCode, setConfirmCloseCode] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  useEffect(() => {
    void isBiometricAvailable().then(setBiometricAvailable);
  }, []);

  const refresh = () => setConfig(getLockConfig());

  const showCode = (code: string, isNew: boolean) => {
    setCopied(false);
    setStep({ kind: 'code', code, isNew });
  };

  const finishCode = () => {
    if (step?.kind === 'code') onShowToast(step.isNew ? 'Código nuevo guardado. El anterior ya no sirve.' : 'Bloqueo activado.');
    setConfirmCloseCode(false);
    setStep(null);
  };

  // El código solo se muestra una vez: Atrás, Escape o la X preguntan antes de perderlo
  const closeStep = () => {
    if (step?.kind === 'code' && !copied) setConfirmCloseCode(true);
    else if (step?.kind === 'code') finishCode();
    else setStep(null);
  };

  const handleVerified = async (action: VerifiedAction) => {
    if (action === 'change') {
      setStep({ kind: 'change' });
    } else if (action === 'renew') {
      showCode(await renewRecoveryCode(), true);
      refresh();
    } else {
      disableLock();
      refresh();
      setStep(null);
      onShowToast('Bloqueo desactivado.');
    }
  };

  return (
    <SettingsStack>
      <SettingsPaperBlock
        icon={config ? <ShieldCheck /> : <LockKeyhole />}
        title={config ? 'Bloqueo activo' : 'Protege tu agenda con un PIN'}
        subtitle={`Al abrir la app se pide tu PIN${biometricAvailable ? ' o tu huella' : ''}, así nadie más ve tus apuntes en este dispositivo. No cifra tus datos.`}
      >
        {!config ? (
          <Button variant="primary" icon={<LockKeyhole className="h-4 w-4" aria-hidden="true" />} onClick={() => setStep({ kind: 'setup' })} className="min-h-11 w-full sm:w-auto">
            Activar bloqueo con PIN
          </Button>
        ) : (
          biometricAvailable && (
            <SettingsSwitchRow
              icon={<Fingerprint />}
              title="Desbloquear con huella"
              description="O con el bloqueo de pantalla del teléfono."
              checked={config.biometric}
              onChange={(biometric) => {
                updateLockOptions({ biometric });
                refresh();
              }}
            />
          )
        )}
      </SettingsPaperBlock>

      {config && (
        <>
          <SettingsPaperBlock
            icon={<Timer />}
            title="Volver a pedir el PIN"
            subtitle={
              config.lockAfterMinutes === 0
                ? 'Cada vez que sales de la app, también al tomar una foto o compartir un archivo.'
                : `Si pasas ${config.lockAfterMinutes === 1 ? '1 minuto' : `${config.lockAfterMinutes} minutos`} fuera de la app.`
            }
          >
            <div role="radiogroup" aria-label="Volver a pedir el PIN" className="flex flex-wrap gap-2">
              {LOCK_AFTER_OPTIONS.map((minutes) => (
                <ChoiceChip
                  key={minutes}
                  role="radio"
                  on="card"
                  selected={config.lockAfterMinutes === minutes}
                  onClick={() => {
                    updateLockOptions({ lockAfterMinutes: minutes });
                    refresh();
                  }}
                >
                  {LOCK_AFTER_LABELS[minutes]}
                </ChoiceChip>
              ))}
            </div>
          </SettingsPaperBlock>

          <SettingsPaperBlock icon={<KeyRound />} title="PIN y código" subtitle="Para cualquiera de estos cambios se pide primero tu PIN actual.">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <SettingsActionTile
                icon={<KeyRound />}
                title="Cambiar PIN"
                subtitle="De 4 a 6 números"
                onClick={() => setStep({ kind: 'verify', action: 'change' })}
              />
              <SettingsActionTile
                icon={<LifeBuoy />}
                title="Nuevo código de recuperación"
                subtitle="Si perdiste el que anotaste"
                onClick={() => setStep({ kind: 'verify', action: 'renew' })}
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              icon={<LockOpen className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setStep({ kind: 'verify', action: 'disable' })}
              className="text-[var(--color-md-error)]!"
            >
              Desactivar bloqueo
            </Button>
          </SettingsPaperBlock>
        </>
      )}

      {/* En ventana: Atrás cierra el paso, no toda la página, y nada de lo escrito queda a medias */}
      {step && (
        <Modal isOpen onClose={closeStep} title={stepTitle(step)} maxWidth="md">
          {step.kind === 'verify' && config && (
            <VerifyPin pinLength={config.pinLength} reason={VERIFY_TEXTS[step.action].reason} onVerified={() => void handleVerified(step.action)} />
          )}

          {step.kind === 'setup' && (
            <NewPinFlow
              onCancel={() => setStep(null)}
              onDone={async (pin) => {
                showCode(await enableLock(pin), false);
                refresh();
              }}
            />
          )}

          {step.kind === 'change' && (
            <NewPinFlow
              onCancel={() => setStep(null)}
              onDone={async (pin) => {
                await changePin(pin);
                refresh();
                setStep(null);
                onShowToast('PIN cambiado.');
              }}
            />
          )}

          {step.kind === 'code' && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-[var(--color-md-on-surface-variant)]">
                Si olvidas el PIN, este código te deja entrar y elegir otro. Anótalo fuera de este dispositivo.
                {step.isNew ? ' El código anterior ya no sirve.' : ''}
              </p>
              <p className="select-all rounded-2xl bg-[var(--color-md-surface-container-high)] px-4 py-4 text-center font-mono text-xl font-bold tracking-widest text-[var(--color-md-on-surface)]">
                {step.code}
              </p>
              <AlertBanner tone="warning">Solo se muestra esta vez.</AlertBanner>
              <ModalActions layout="equal">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => void navigator.clipboard?.writeText(step.code).then(() => setCopied(true))}
                >
                  {copied ? 'Copiado' : 'Copiar'}
                </Button>
                <Button variant="primary" size="sm" icon={<Check className="h-4 w-4" aria-hidden="true" />} onClick={finishCode}>
                  Ya lo anoté
                </Button>
              </ModalActions>
            </div>
          )}
        </Modal>
      )}

      <ConfirmDialog
        isOpen={confirmCloseCode}
        title="¿Cerrar sin anotar el código?"
        cancelLabel="Volver al código"
        confirmLabel="Cerrar"
        confirmIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
        onConfirm={finishCode}
        onCancel={() => setConfirmCloseCode(false)}
      >
        No se volverá a mostrar. Sin él, si olvidas el PIN no podrás entrar. Mientras recuerdes el PIN, aquí puedes crear otro código.
      </ConfirmDialog>
    </SettingsStack>
  );
};
