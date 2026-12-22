import type { RoomInvite, RoomMessage, RoomRules } from '../types/room.ts';

/**
 * Textos y cuentas de la Sala Local (ADR 053). Sin React ni navegador, para poder probarlos
 * (`npm run test:sala`).
 */

export function count(total: number, one: string, many: string): string {
  return `${total} ${total === 1 ? one : many}`;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

/** Iniciales del avatar: primera y última palabra que empiecen con una letra («Ana Torres (2.º)» → «AT»). */
export function avatarInitials(name: string): string {
  const letters = name.split(/\s+/).flatMap((word) => /^[^\p{L}\d]*(\p{L})/u.exec(word)?.[1] ?? []);
  if (letters.length === 0) return '?';
  return (letters[0] + (letters.length > 1 ? letters[letters.length - 1] : '')).toUpperCase();
}

/** «Ana quiere entrar», «Ana y Bruno quieren entrar», «Ana y 2 más quieren entrar». */
export function waitingText(names: readonly string[]): string {
  const [first = '', second = ''] = names.map(firstName);
  if (names.length === 1) return `${first} quiere entrar`;
  return names.length === 2 ? `${first} y ${second} quieren entrar` : `${first} y ${names.length - 1} más quieren entrar`;
}

function sentence(parts: readonly string[]): string {
  const text = parts.filter(Boolean).join(' · ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface RoomOptions {
  pinLength: 4 | 6;
  waitingRoom: boolean;
  /** Se anuncia en «Salas en esta red». */
  lan: boolean;
  /** También por Bluetooth (Android). */
  nearby: boolean;
}

export const DEFAULT_ROOM_OPTIONS: RoomOptions = { pinLength: 4, waitingRoom: true, lan: true, nearby: true };

/** Las opciones de la última sala que se abrió; lo que falte o no valga, por defecto. */
export function parseRoomOptions(raw: string | null): RoomOptions {
  let stored: Record<string, unknown> = {};
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') stored = parsed as Record<string, unknown>;
  } catch {
    // Texto dañado: por defecto
  }
  const flag = (key: 'waitingRoom' | 'lan' | 'nearby') => (typeof stored[key] === 'boolean' ? (stored[key] as boolean) : DEFAULT_ROOM_OPTIONS[key]);
  return { pinLength: stored.pinLength === 6 ? 6 : 4, waitingRoom: flag('waitingRoom'), lan: flag('lan'), nearby: flag('nearby') };
}

/** Resumen de las opciones plegadas: lo elegido se reconoce sin abrirlas. */
export function optionsSummary(options: RoomOptions, available: { lan: boolean; nearby: boolean }): string {
  return sentence([
    `PIN de ${options.pinLength} cifras`,
    options.waitingRoom ? 'apruebas quién entra' : 'entran sin esperar',
    available.lan ? (options.lan ? 'visible en esta red' : 'oculta en esta red') : '',
    available.nearby && options.nearby ? 'también por Bluetooth' : '',
  ]);
}

/** Resumen de los controles del anfitrión. */
export function rulesSummary(rules: RoomRules): string {
  return sentence([
    rules.locked ? 'entrada cerrada' : rules.waitingRoom ? 'apruebas quién entra' : 'entran sin esperar',
    rules.readOnly ? 'solo tú publicas' : rules.textEnabled ? 'todos escriben' : 'sin texto',
    rules.privateChat ? 'con chats privados' : 'sin chats privados',
  ]);
}

/** Direcciones que se pueden escribir a mano («192.168.1.20:43210»). */
export function inviteAddresses(invite: Pick<RoomInvite, 'hosts' | 'port'>): string[] {
  return invite.hosts.filter((host) => host !== 'dev').map((host) => `${host}:${invite.port}`);
}

/** Invitación para pegar en un chat. `readInvitation` la vuelve a leer. */
export function invitationText(invite: RoomInvite): string {
  const [address] = inviteAddresses(invite);
  return [
    `Únete a mi sala «${invite.name ?? 'Sala Local'}» en Agenda Universitaria.`,
    address ? `Dirección: ${address}` : '',
    `PIN: ${invite.pin}`,
    'Abre Sala Local, conectado a la misma red wifi.',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Saca la dirección y el PIN de un texto pegado (la invitación entera, o solo «192.168.1.20:43210»). */
export function readInvitation(text: string): { address?: string; pin?: string } {
  const address = /(\d{1,3}(?:\.\d{1,3}){3})\s*:\s*(\d{1,5})/.exec(text);
  const rest = address ? text.replace(address[0], ' ') : text;
  // Junto a la palabra PIN si está: «Cálculo 2026» también tiene cuatro cifras
  const pin = /PIN\D{0,3}(\d{6}|\d{4})(?!\d)/i.exec(rest) ?? /(?:^|\D)(\d{6}|\d{4})(?!\d)/.exec(rest);
  return { address: address ? `${address[1]}:${address[2]}` : undefined, pin: pin?.[1] };
}

/** Lo que compartieron otros y este dispositivo no guardó: se pierde al salir. */
export function unsavedItems(messages: readonly RoomMessage[], selfId: string, saved: ReadonlySet<string>): number {
  return messages.filter((message) => message.item && message.authorId !== selfId && !saved.has(message.item.id)).length;
}

/** Qué pasa al cerrar la sala o salir, con sus cantidades. */
export function leaveText(isHost: boolean, others: number, unsaved: number): string {
  const lost = unsaved > 0 ? ` No guardaste ${count(unsaved, 'elemento', 'elementos')} que te compartieron.` : '';
  if (!isHost) return `Dejarás de ver la conversación.${lost} Lo que ya guardaste se queda en tu agenda.`;
  const who = others > 0 ? `${others === 1 ? 'Sale la otra persona' : `Salen las otras ${others} personas`} y se borra la conversación.` : 'Se borra la conversación.';
  return `${who}${lost} Lo que cada quien ya guardó se queda en su agenda.`;
}

export interface TodayClass {
  name: string;
  start: number;
  end: number;
}

/** Nombres para la sala según las clases de hoy: primero la que está en curso, después las que faltan. */
export function roomNameIdeas(classes: readonly TodayClass[], nowMinutes: number, max = 2): string[] {
  const left = classes.filter((item) => item.end > nowMinutes).sort((a, b) => a.start - b.start);
  return [...new Set(left.map((item) => item.name.slice(0, 60)))].slice(0, max);
}
