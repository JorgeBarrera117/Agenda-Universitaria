import React from 'react';
import { Check, UserPlus } from 'lucide-react';
import { useCompanionActions } from '../hooks/useCompanionActions';
import type { RoomMember } from '../types/room';
import type { RoomToast } from '../types/toast';

interface SaveCompanionButtonProps {
  member: RoomMember;
  photo?: string;
  saved: boolean;
  onShowToast: RoomToast;
}

/**
 * «Guardar compañero» → «Guardado», en la cabecera del chat privado (en el teléfono, solo el ícono).
 * Volver a tocarlo lo quita, con «Deshacer». Solo se ofrece si la persona firmó su entrada (tiene
 * huella verificada).
 */
export const SaveCompanionButton: React.FC<SaveCompanionButtonProps> = ({ member, photo, saved, onShowToast }) => {
  const { toggle } = useCompanionActions(onShowToast);
  if (!member.peerId) return null;

  return (
    <button
      type="button"
      onClick={() => void toggle(member, photo, saved)}
      aria-pressed={saved}
      aria-label={saved ? `${member.name} está en tus compañeros (tocar para quitar)` : `Guardar a ${member.name} como compañero`}
      title={saved ? 'Guardado (tocar para quitar)' : 'Guardar compañero'}
      className={`hit-44 inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-[background-color,transform] active:scale-95 sm:w-auto sm:px-4 [&>svg]:h-4 [&>svg]:w-4 ${
        saved
          ? 'bg-[var(--color-md-success-container)] text-[var(--color-md-on-success-container)]'
          : 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)] hover:brightness-95'
      }`}
    >
      {saved ? <Check aria-hidden="true" /> : <UserPlus aria-hidden="true" />}
      <span className="hidden sm:inline">{saved ? 'Guardado' : 'Guardar compañero'}</span>
    </button>
  );
};
