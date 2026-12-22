import React from 'react';
import { MessageCircle, Send, UserRoundCheck, UsersRound, X } from 'lucide-react';
import { CARD_SURFACE_CLASS } from '../../../shared/styles/surfaces';
import type { RoomItemDraft, RoomMember } from '../types/room';
import { firstName, waitingText } from '../utils/roomText';
import { RoomAvatar } from './RoomAvatar';
import { ROOM_FILLED_BUTTON, ROOM_ICON_BUTTON, ROOM_ITEM_ICON, ROOM_TONAL_BUTTON } from './roomStyles';

const SMALL = 'hit-44 min-h-10 shrink-0 px-4';

const Notice: React.FC<{ leading: React.ReactNode; title: string; detail?: string; children: React.ReactNode }> = ({ leading, title, detail, children }) => (
  <div className={`${CARD_SURFACE_CLASS} flex items-center gap-3 p-2.5 pl-3`} role="status">
    {leading}
    <span className="min-w-0 flex-1">
      <span className="line-clamp-2 block break-words text-sm font-bold text-[var(--color-md-on-surface)]">{title}</span>
      {detail && <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">{detail}</span>}
    </span>
    {children}
  </div>
);

interface PendingShareNoticeProps {
  draft: RoomItemDraft;
  /** Sin él, aún no hay sala: solo se recuerda que está listo. */
  onSend?: () => void;
  onDiscard: () => void;
}

/** Lo que se eligió en «Compartir → Sala Local»: se recuerda en la recepción y se envía ya dentro. */
export const PendingShareNotice: React.FC<PendingShareNoticeProps> = ({ draft, onSend, onDiscard }) => (
  <Notice
    leading={
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] [&>svg]:h-5 [&>svg]:w-5">
        {ROOM_ITEM_ICON[draft.kind]}
      </span>
    }
    title={draft.title}
    detail={onSend ? 'Listo para enviar' : 'Se envía cuando entres a una sala'}
  >
    <button type="button" className={ROOM_ICON_BUTTON} onClick={onDiscard} aria-label={`No enviar «${draft.title}»`} title="No enviar">
      <X aria-hidden="true" />
    </button>
    {onSend && (
      <button type="button" className={`${ROOM_FILLED_BUTTON} ${SMALL}`} onClick={onSend}>
        <Send aria-hidden="true" />
        Enviar
      </button>
    )}
  </Notice>
);

interface RoomNoticesProps {
  /** Quienes esperan para entrar (solo los ve el anfitrión). */
  pending: RoomMember[];
  avatars: Readonly<Record<string, string>>;
  onApprove: (memberId: string) => void;
  onSeeMembers: () => void;
  /** Persona con mensajes privados sin leer. */
  privateFrom?: { member: RoomMember; count: number };
  onOpenChat: (memberId: string) => void;
}

/**
 * Teléfono: lo que pide atención, encima de la conversación. Antes solo se notaba en el número del
 * botón de participantes, y quien esperaba quedaba debajo del código QR.
 */
export const RoomNotices: React.FC<RoomNoticesProps> = ({ pending, avatars, onApprove, onSeeMembers, privateFrom, onOpenChat }) => {
  const [first] = pending;
  return (
    <>
      {first && (
        <Notice leading={<RoomAvatar name={first.name} color={first.color} photo={avatars[first.id]} />} title={waitingText(pending.map((m) => m.name))} detail={pending.length === 1 && first.returning ? 'Ya estuvo en la sala' : undefined}>
          {pending.length === 1 ? (
            <button type="button" className={`${ROOM_FILLED_BUTTON} ${SMALL}`} onClick={() => onApprove(first.id)} aria-label={`Aceptar a ${first.name}`}>
              <UserRoundCheck aria-hidden="true" />
              Aceptar
            </button>
          ) : (
            <button type="button" className={`${ROOM_FILLED_BUTTON} ${SMALL}`} onClick={onSeeMembers} aria-label="Ver quiénes esperan">
              <UsersRound aria-hidden="true" />
              Ver
            </button>
          )}
        </Notice>
      )}
      {privateFrom && (
        <Notice
          leading={<RoomAvatar name={privateFrom.member.name} color={privateFrom.member.color} photo={avatars[privateFrom.member.id]} />}
          title={`${firstName(privateFrom.member.name)} te escribió en privado`}
          detail={privateFrom.count > 1 ? `${privateFrom.count} mensajes sin leer` : undefined}
        >
          <button type="button" className={`${ROOM_TONAL_BUTTON} ${SMALL}`} onClick={() => onOpenChat(privateFrom.member.id)} aria-label={`Leer el mensaje privado de ${privateFrom.member.name}`}>
            <MessageCircle aria-hidden="true" />
            Leer
          </button>
        </Notice>
      )}
    </>
  );
};
