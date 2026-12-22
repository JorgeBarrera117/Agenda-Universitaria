import React, { useState } from 'react';
import {
  Ban,
  Check,
  Crown,
  Eye,
  LockKeyhole,
  LogOut,
  MessageCircle,
  MessageSquareOff,
  Power,
  SlidersHorizontal,
  UserMinus,
  UserPlus,
  UserRoundCheck,
  UserRoundX,
  UsersRound,
} from 'lucide-react';
import { CARD_SURFACE_CLASS } from '../../../shared/styles/surfaces';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { M3KebabMenu, type KebabMenuItem } from '../../../shared/components/M3KebabMenu';
import { roomModeration } from '../services/roomStore';
import type { RoomInvite, RoomMember, RoomSnapshot } from '../types/room';
import type { RoomToast } from '../types/toast';
import { firstName, leaveText, rulesSummary, unsavedItems } from '../utils/roomText';
import { ROOM_DANGER_BUTTON, ROOM_FILLED_BUTTON, ROOM_ICON_BUTTON, ROOM_SECTION_TITLE, ROOM_TONAL_BUTTON } from './roomStyles';
import { RoomAvatar } from './RoomAvatar';
import { CompanionTag } from './CompanionTag';
import { RoomInviteCard } from './RoomInviteCard';
import { SwitchGroup, SwitchRow } from './SwitchRow';
import { useCompanionActions } from '../hooks/useCompanionActions';
import { useRoomContacts } from '../hooks/useRoomContacts';
import { Disclosure } from '../../../shared/components/Disclosure';

interface RoomSidebarProps {
  snapshot: RoomSnapshot;
  /** Solo el anfitrión: datos para invitar. */
  invite?: RoomInvite;
  onLeave: () => void;
  /** Elementos que este dispositivo ya guardó. */
  saved: ReadonlySet<string>;
  onShowToast: RoomToast;
  /** Mensajes privados sin leer por compañero (insignia sobre su avatar). */
  privateUnread: Readonly<Record<string, number>>;
  /** Tocar a un participante abre el chat privado con él. */
  onOpenChat: (memberId: string) => void;
  /** Chat privado que se está viendo (PC): su fila va marcada. */
  activeChat: string | null;
}

/**
 * Columna izquierda en la PC (y hoja de «Participantes» en el teléfono). De lo urgente a lo ocasional:
 * quien espera en la puerta, los datos para invitar, los participantes y los controles del anfitrión.
 */
export const RoomSidebar: React.FC<RoomSidebarProps> = ({ snapshot, invite, saved, onLeave, onShowToast, privateUnread, onOpenChat, activeChat }) => {
  const { savedIds } = useRoomContacts();
  const { toggle } = useCompanionActions(onShowToast);
  const isSaved = (member: RoomMember) => Boolean(member.peerId && savedIds.has(member.peerId));
  const isHost = Boolean(invite);
  const [toKick, setToKick] = useState<RoomMember | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  // Los seis controles del anfitrión van plegados; el resumen dice cuáles están activos
  const [rulesOpen, setRulesOpen] = useState(false);
  const pending = snapshot.members.filter((m) => m.status === 'pending');
  const active = snapshot.members.filter((m) => m.status === 'active');
  const { rules } = snapshot;
  // El anfitrión siempre puede escribir en privado; los demás, si lo permite
  const canChat = isHost || rules.privateChat;

  const setRules = roomModeration.setRules;

  const memberMenu = (member: RoomMember): KebabMenuItem[] => {
    const items: KebabMenuItem[] = [];
    if (canChat) items.push({ id: 'chat', label: 'Escribir en privado', icon: <MessageCircle className="h-4 w-4" />, onClick: () => onOpenChat(member.id) });
    if (member.peerId) {
      const known = isSaved(member);
      items.push({
        id: 'companion',
        label: known ? 'Quitar de compañeros' : 'Guardar compañero',
        icon: known ? <UserMinus className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />,
        onClick: () => void toggle(member, snapshot.avatars[member.id], known),
      });
    }
    if (isHost && !member.isHost) {
      items.push({ id: 'kick', label: 'Retirar de la sala', icon: <Ban className="h-4 w-4" />, variant: 'destructive', onClick: () => setToKick(member) });
    }
    return items;
  };

  return (
    <div className="space-y-4">
      {/* Sala de espera: primero, porque alguien está esperando una respuesta */}
      {isHost && pending.length > 0 && (
        <section className={`${CARD_SURFACE_CLASS} p-4`} aria-labelledby="room-pending-title">
          <h3 id="room-pending-title" className={ROOM_SECTION_TITLE}>
            Esperan para entrar · {pending.length}
          </h3>
          <ul className="mt-1 divide-y divide-[var(--color-md-outline-variant)]/40">
            {pending.map((member) => (
              <li key={member.id} className="flex min-h-14 items-center gap-2.5 py-2">
                <RoomAvatar name={member.name} color={member.color} photo={snapshot.avatars[member.id]} online={member.online} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words text-sm font-bold leading-snug text-[var(--color-md-on-surface)]">{member.name}</span>
                  {isSaved(member) && <CompanionTag standalone />}
                  {/* Salió y pidió volver desde «Salas en esta red» */}
                  {member.returning && <span className="block text-xs text-[var(--color-md-on-surface-variant)]">Ya estuvo en la sala</span>}
                </span>
                <button type="button" className={ROOM_ICON_BUTTON} onClick={() => roomModeration.reject(member.id)} aria-label={`Rechazar a ${member.name}`} title="Rechazar">
                  <UserRoundX aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`hit-44 ${pending.length > 1 ? ROOM_TONAL_BUTTON : ROOM_FILLED_BUTTON} min-h-10 shrink-0 px-3.5 [&>svg]:hidden sm:[&>svg]:block`}
                  onClick={() => roomModeration.approve(member.id)}
                  aria-label={`Aceptar a ${member.name}`}
                >
                  <Check aria-hidden="true" />
                  Aceptar
                </button>
              </li>
            ))}
          </ul>
          {pending.length > 1 && (
            <button type="button" className={`${ROOM_FILLED_BUTTON} mt-2 w-full`} onClick={() => pending.forEach((member) => roomModeration.approve(member.id))}>
              <UserRoundCheck aria-hidden="true" />
              Aceptar a las {pending.length} personas
            </button>
          )}
        </section>
      )}

      {invite && <RoomInviteCard invite={invite} onShowToast={onShowToast} />}

      {/* Participantes */}
      <section className={`${CARD_SURFACE_CLASS} p-4`} aria-labelledby="room-members-title">
        <h3 id="room-members-title" className={`${ROOM_SECTION_TITLE} flex items-center gap-1.5`}>
          <UsersRound className="h-3.5 w-3.5" aria-hidden="true" />
          Participantes · {active.length}
        </h3>
        <ul className="mt-1 divide-y divide-[var(--color-md-outline-variant)]/40">
          {active.map((member) => {
            const self = member.id === snapshot.selfId;
            const unread = privateUnread[member.id] ?? 0;
            const chatEnabled = !self && (canChat || unread > 0);
            const menu = self ? [] : memberMenu(member);
            const viewing = member.id === activeChat;
            const content = (
              <>
                <span className="relative shrink-0">
                  <RoomAvatar name={member.name} color={member.color} photo={snapshot.avatars[member.id]} online={member.online} />
                  {unread > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-md-badge)] px-1 text-11px font-bold text-[var(--color-md-on-badge)]" aria-hidden="true">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words text-sm font-bold leading-snug text-[var(--color-md-on-surface)]">
                    {member.name}
                    {self && <span className="font-medium text-[var(--color-md-on-surface-variant)]"> (tú)</span>}
                  </span>
                  {(member.isHost || (!self && isSaved(member))) && (
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {member.isHost && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-md-primary)]">
                          <Crown className="h-3 w-3" aria-hidden="true" />
                          Anfitrión
                        </span>
                      )}
                      {!self && isSaved(member) && <CompanionTag standalone />}
                    </span>
                  )}
                  {!member.isHost && !member.online && <span className="block text-xs text-[var(--color-md-on-surface-variant)]">Reconectando…</span>}
                </span>
                {chatEnabled && <MessageCircle className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />}
              </>
            );
            return (
            <li key={member.id} className="flex min-h-14 items-center gap-2 py-1">
              {chatEnabled ? (
                <button
                  type="button"
                  onClick={() => onOpenChat(member.id)}
                  aria-label={`Chat privado con ${member.name}${unread > 0 ? `, ${unread} sin leer` : ''}`}
                  aria-current={viewing || undefined}
                  className={`-ml-2 flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-1 text-left transition-colors active:scale-[0.98] ${
                    viewing ? 'bg-[var(--color-md-primary-container)]' : 'hover:bg-[var(--color-md-on-surface)]/5'
                  }`}
                >
                  {content}
                </button>
              ) : (
                <div className="flex min-h-12 min-w-0 flex-1 items-center gap-3">{content}</div>
              )}
              {menu.length > 0 && (
                <M3KebabMenu
                  items={menu}
                  ariaLabel={`Opciones de ${member.name}`}
                  title={member.name}
                  subtitle={member.isHost ? 'Anfitrión' : isSaved(member) ? 'Compañero guardado' : 'En la sala'}
                  accent={member.color}
                />
              )}
            </li>
            );
          })}
        </ul>
        {canChat && active.length > 1 && <p className="mt-2 text-xs text-[var(--color-md-on-surface-variant)]">Toca a una persona para escribirle en privado.</p>}
      </section>

      {/* Reglas */}
      {isHost ? (
        <section className={`${CARD_SURFACE_CLASS} p-2`} aria-label="Controles del anfitrión">
          <Disclosure title="Controles del anfitrión" summary={rulesSummary(rules)} icon={<SlidersHorizontal />} open={rulesOpen} onToggle={() => setRulesOpen((value) => !value)}>
            <div className="space-y-2 px-2 pb-1">
              <SwitchGroup title="Entrada">
                <SwitchRow title="Sala de espera" description="Apruebas a cada persona antes de que entre" checked={rules.waitingRoom} onChange={(waitingRoom) => setRules({ waitingRoom })} />
                <SwitchRow
                  title="Compañeros sin espera"
                  description={rules.waitingRoom ? 'Los que guardaste entran sin que los apruebes' : 'Sin sala de espera, ya entran todos'}
                  checked={rules.trustedAutoAdmit}
                  onChange={(trustedAutoAdmit) => setRules({ trustedAutoAdmit })}
                  disabled={!rules.waitingRoom}
                />
                <SwitchRow title="Cerrar la entrada" description="Nadie más puede unirse" checked={rules.locked} onChange={(locked) => setRules({ locked })} />
              </SwitchGroup>
              <SwitchGroup title="Conversación">
                <SwitchRow title="Solo lectura" description="Solo tú publicas; los demás miran y guardan" checked={rules.readOnly} onChange={(readOnly) => setRules({ readOnly })} />
                <SwitchRow
                  title="Mensajes de texto"
                  description={rules.readOnly ? 'En solo lectura, solo escribes tú' : 'Si lo apagas, solo se comparten elementos'}
                  checked={rules.textEnabled}
                  onChange={(textEnabled) => setRules({ textEnabled })}
                  disabled={rules.readOnly}
                />
                <SwitchRow title="Chats privados" description="Pueden escribirse de uno a uno" checked={rules.privateChat} onChange={(privateChat) => setRules({ privateChat })} />
              </SwitchGroup>
            </div>
          </Disclosure>
        </section>
      ) : (
        (rules.readOnly || !rules.textEnabled || rules.locked || !rules.privateChat) && (
          <section className={`${CARD_SURFACE_CLASS} space-y-2 p-4`} aria-label="Reglas de la sala">
            {rules.readOnly && <RuleNote icon={<Eye className="h-4 w-4" />} text="Solo lectura: solo el anfitrión publica." />}
            {!rules.textEnabled && <RuleNote icon={<MessageSquareOff className="h-4 w-4" />} text="El texto está desactivado: solo se comparten elementos." />}
            {rules.locked && <RuleNote icon={<LockKeyhole className="h-4 w-4" />} text="La entrada está cerrada para nuevas personas." />}
            {!rules.privateChat && <RuleNote icon={<MessageCircle className="h-4 w-4" />} text="Los chats privados están desactivados." />}
          </section>
        )
      )}

      <button type="button" className={`${ROOM_DANGER_BUTTON} w-full`} onClick={() => setConfirmLeave(true)}>
        {isHost ? <Power aria-hidden="true" /> : <LogOut aria-hidden="true" />}
        {isHost ? 'Cerrar sala para todos' : 'Salir de la sala'}
      </button>

      {toKick && (
        <ConfirmDialog
          isOpen
          title={`¿Retirar a ${toKick.name}?`}
          confirmLabel="Retirar"
          confirmIcon={<Ban className="h-4 w-4" aria-hidden="true" />}
          onConfirm={() => {
            const { id, name } = toKick;
            roomModeration.kick(id);
            setToKick(null);
            onShowToast(`${firstName(name)} salió de la sala.`, { label: 'Dejar que vuelva', onClick: () => roomModeration.allowBack(id) });
          }}
          onCancel={() => setToKick(null)}
        >
          Sale ahora y no podrá volver a entrar mientras la sala siga abierta. Lo que ya guardó se queda en su agenda.
        </ConfirmDialog>
      )}

      {confirmLeave && (
        <ConfirmDialog
          isOpen
          title={isHost ? '¿Cerrar la sala para todos?' : '¿Salir de la sala?'}
          confirmLabel={isHost ? 'Cerrar sala' : 'Salir'}
          confirmIcon={isHost ? <Power className="h-4 w-4" aria-hidden="true" /> : <LogOut className="h-4 w-4" aria-hidden="true" />}
          onConfirm={() => {
            setConfirmLeave(false);
            onLeave();
          }}
          onCancel={() => setConfirmLeave(false)}
        >
          {leaveText(isHost, active.length - 1, unsavedItems(snapshot.messages, snapshot.selfId, saved))}
        </ConfirmDialog>
      )}
    </div>
  );
};

const RuleNote: React.FC<{ icon: React.ReactNode; text: string }> = ({ icon, text }) => (
  <p className="flex items-center gap-2 text-sm text-[var(--color-md-on-surface-variant)]">
    <span className="text-[var(--color-md-primary)]">{icon}</span>
    {text}
  </p>
);
