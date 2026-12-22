import React, { Suspense, lazy, useState } from 'react';
import { Bluetooth, Copy, Maximize2 } from 'lucide-react';
import { CARD_SURFACE_CLASS } from '../../../shared/styles/surfaces';
import { Modal } from '../../../shared/components/Modal';
import { buildRoomInviteText } from '../services/roomProtocol';
import type { RoomInvite } from '../types/room';
import type { RoomToast } from '../types/toast';
import { invitationText, inviteAddresses } from '../utils/roomText';
import { ROOM_SECTION_TITLE, ROOM_TEXT_BUTTON, ROOM_TONAL_BUTTON } from './roomStyles';

const QrCodeSvg = lazy(() => import('../../transfer/components/QrCodeSvg').then((m) => ({ default: m.QrCodeSvg })));

const Pin: React.FC<{ pin: string; className: string }> = ({ pin, className }) => (
  <p className={`font-mono font-extrabold tabular-nums text-[var(--color-md-on-surface)] ${className}`} aria-label={`PIN ${pin.split('').join(' ')}`}>
    {pin}
  </p>
);

/**
 * Lo que necesita quien va a entrar: el código QR y el PIN lado a lado, la dirección para entrar sin
 * cámara y la invitación lista para pegar. Tocar el código lo amplía (para mostrarlo a toda la clase).
 */
export const RoomInviteCard: React.FC<{ invite: RoomInvite; onShowToast: RoomToast }> = ({ invite, onShowToast }) => {
  const [enlarged, setEnlarged] = useState(false);
  const addresses = inviteAddresses(invite);
  // Sin red local (solo por Bluetooth) no hay QR ni dirección: se entra desde «Salas cercanas»
  const hasQr = invite.hosts.length > 0;
  const qrText = buildRoomInviteText(invite);

  const copy = async (value: string, done: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onShowToast(done);
    } catch {
      onShowToast(value);
    }
  };

  return (
    <section className={`${CARD_SURFACE_CLASS} p-4`} aria-labelledby="room-invite-title">
      <h3 id="room-invite-title" className={ROOM_SECTION_TITLE}>
        Invitar
      </h3>
      <div className="mt-3 flex items-center justify-center gap-4">
        {hasQr && (
          <button
            type="button"
            onClick={() => setEnlarged(true)}
            aria-label="Ampliar el código QR y el PIN"
            title="Ampliar"
            className="relative shrink-0 rounded-2xl bg-white p-1.5 shadow-2xs transition-transform duration-150 active:scale-[0.98]"
          >
            <Suspense fallback={<span className="block h-[128px] w-[128px]" />}>
              <QrCodeSvg value={qrText} size={128} label="Código QR para unirse a la sala" />
            </Suspense>
            <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)] shadow-xs">
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        )}
        <div className="min-w-0">
          <p className="text-xs font-bold text-[var(--color-md-on-surface-variant)]">PIN</p>
          <Pin pin={invite.pin} className={invite.pin.length > 4 ? 'text-2xl tracking-[0.12em]' : 'text-3xl tracking-[0.2em]'} />
          <p className="mt-1 text-xs text-[var(--color-md-on-surface-variant)]">{hasQr ? 'Escanean el código o escriben el PIN.' : 'Lo escriben al elegir tu sala.'}</p>
        </div>
      </div>

      {addresses.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-bold text-[var(--color-md-on-surface-variant)]">Dirección, para entrar sin cámara</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {addresses.map((value) => (
              <li key={value}>
                <button type="button" className={`${ROOM_TEXT_BUTTON} max-w-full font-mono`} onClick={() => void copy(value, 'Dirección copiada.')} aria-label={`Copiar dirección ${value}`}>
                  {value}
                  <Copy aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {hasQr && (
        <button type="button" className={`${ROOM_TONAL_BUTTON} mt-4 w-full`} onClick={() => void copy(invitationText(invite), 'Invitación copiada. Pégala en el chat de tu clase.')}>
          <Copy aria-hidden="true" />
          Copiar invitación
        </button>
      )}

      {invite.nearby && (
        <p className="mt-3 flex items-start gap-2 text-xs text-[var(--color-md-on-surface-variant)]">
          <Bluetooth className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {hasQr ? 'Los teléfonos Android sin tu wifi la encuentran en «Salas cercanas».' : 'Sin wifi: los teléfonos Android la encuentran en «Salas cercanas», por Bluetooth.'}
        </p>
      )}

      {enlarged && (
        <Modal isOpen onClose={() => setEnlarged(false)} title={invite.name ?? 'Únete a la sala'} maxWidth="sm" dismissOnBackdrop>
          <div className="flex flex-col items-center gap-3 pb-2 text-center">
            <div className="rounded-3xl bg-white p-3">
              <Suspense fallback={<span className="block h-[260px] w-[260px]" />}>
                <QrCodeSvg value={qrText} size={260} label="Código QR para unirse a la sala" />
              </Suspense>
            </div>
            <p className="text-sm text-[var(--color-md-on-surface-variant)]">Escanéalo desde Sala Local, o elige la sala y escribe el PIN:</p>
            <Pin pin={invite.pin} className="text-5xl tracking-[0.15em]" />
          </div>
        </Modal>
      )}
    </section>
  );
};
