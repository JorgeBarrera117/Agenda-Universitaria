import type { RoomMessage } from '../types/room.ts';

/** Mensajes seguidos de la misma persona con menos de esto entre uno y otro se leen como uno solo. */
const GROUP_MS = 5 * 60_000;

export interface ThreadRow {
  message: RoomMessage;
  /** Primero de su grupo: lleva el nombre. */
  first: boolean;
  /** Último de su grupo: lleva el avatar y la hora. */
  last: boolean;
}

/** Ley de proximidad: el nombre, el avatar y la hora van una vez por grupo, no en cada mensaje. */
export function threadRows(messages: readonly RoomMessage[]): ThreadRow[] {
  const joins = (a: RoomMessage | undefined, b: RoomMessage | undefined) =>
    Boolean(a && b && !a.system && !b.system && a.authorId === b.authorId && b.createdAt - a.createdAt < GROUP_MS);
  return messages.map((message, index) => ({
    message,
    first: !joins(messages[index - 1], message),
    last: !joins(message, messages[index + 1]),
  }));
}

export interface TextPiece {
  text: string;
  /** Enlace web que contiene ese trozo. */
  url?: string;
}

/** Separa los enlaces http(s) de un mensaje. Se muestran completos: nadie toca un enlace sin ver adónde va. */
export function textPieces(text: string): TextPiece[] {
  const pieces: TextPiece[] = [];
  let from = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>«»"]+/gi)) {
    // El punto o el paréntesis del final son de la frase, no del enlace
    const url = match[0].replace(/[.,;:!?)\]]+$/, '');
    if (match.index > from) pieces.push({ text: text.slice(from, match.index) });
    pieces.push({ text: url, url });
    from = match.index + url.length;
  }
  if (from < text.length) pieces.push({ text: text.slice(from) });
  return pieces;
}
