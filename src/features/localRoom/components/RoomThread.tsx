import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Check, Download, Eye, LoaderCircle, MessageSquareOff, Paperclip, SendHorizontal, WifiOff } from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms';
import { CARD_SURFACE_CLASS } from '../../../shared/styles/surfaces';
import { openExternalUrl } from '../../../shared/utils/openExternalUrl';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { cancelTransfer, downloadTransferId, getTextDraft, postToRoom, setTextDraft } from '../services/roomStore';
import { ROOM_ITEM_LABEL, formatRoomBytes } from '../services/roomItems';
import { ROOM_TEXT_MAX, type RoomItemInfo, type RoomMember, type RoomMessage, type RoomTransfer } from '../types/room';
import type { RoomToast } from '../types/toast';
import { count } from '../utils/roomText';
import { textPieces, threadRows, type ThreadRow } from '../utils/roomThread';
import { ROOM_FILLED_BUTTON, ROOM_ICON_BUTTON, ROOM_ITEM_ICON, ROOM_TONAL_BUTTON } from './roomStyles';
import { RoomAvatar } from './RoomAvatar';
import { CompanionTag } from './CompanionTag';
import { useRoomContacts } from '../hooks/useRoomContacts';
import { RoomTransferBar } from './RoomTransferBar';

interface RoomThreadProps {
  /** Mensajes de este hilo (sala o chat privado), ya filtrados. */
  messages: RoomMessage[];
  /** Participantes (para la etiqueta «Compañero») y sus fotos. */
  members: RoomMember[];
  avatars: Readonly<Record<string, string>>;
  selfId: string;
  /** Chat privado: destinatario de lo que se escribe. */
  postTo?: string;
  canPost: boolean;
  /** Por qué no se puede publicar (cuando canPost es false). */
  blockedNote: string;
  textAllowed: boolean;
  emptyTitle: string;
  emptyText: string;
  /** Qué va debajo del estado vacío (el anfitrión solo, en el teléfono: los datos para invitar). */
  emptyExtra?: React.ReactNode;
  reconnecting: boolean;
  saved: ReadonlySet<string>;
  transfers: Readonly<Record<string, RoomTransfer>>;
  onSave: (message: RoomMessage) => void;
  onAttach: () => void;
  /** Tocar el avatar de otra persona abre el chat privado con esa persona. */
  onOpenChat?: (memberId: string) => void;
  onShowToast: RoomToast;
}

/** Hasta aquí se considera que está al final de la conversación. */
const NEAR_BOTTOM_PX = 80;

/** Hilo (de la sala o de un chat privado) en tiempo real y caja para escribir o adjuntar. */
export const RoomThread: React.FC<RoomThreadProps> = ({
  messages,
  members,
  avatars,
  selfId,
  postTo,
  canPost,
  blockedNote,
  textAllowed,
  emptyTitle,
  emptyText,
  emptyExtra,
  reconnecting,
  saved,
  transfers,
  onSave,
  onAttach,
  onOpenChat,
  onShowToast,
}) => {
  const [text, setStoredText] = useState(() => getTextDraft(postTo));
  const setText = (value: string) => {
    setStoredText(value);
    setTextDraft(postTo, value);
  };
  const [sending, setSending] = useState(false);
  const { savedIds } = useRoomContacts();
  const rows = useMemo(() => threadRows(messages), [messages]);
  // Cuántos mensajes había al dejar el final: los que llegan después se anuncian en el botón de bajar (null = al final)
  const [leftAt, setLeftAt] = useState<number | null>(null);
  const unseen = leftAt === null ? 0 : messages.length - leftAt;
  const total = useRef(messages.length);
  useEffect(() => {
    total.current = messages.length;
  }, [messages.length]);
  const companionIds = new Set(members.filter((m) => m.peerId && savedIds.has(m.peerId)).map((m) => m.id));
  const listRef = useRef<HTMLDivElement | null>(null);
  const stickToBottom = useRef(true);
  const uploads = Object.values(transfers).filter((t) => t.direction === 'up' && t.chat === (postTo ?? null));

  // Si estaba al final, sigue al final cuando llegan mensajes o empieza un envío
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [messages.length, uploads.length]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const onScroll = () => {
      const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_BOTTOM_PX;
      stickToBottom.current = atBottom;
      setLeftAt((previous) => (atBottom ? null : (previous ?? total.current)));
    };
    list.addEventListener('scroll', onScroll, { passive: true });
    return () => list.removeEventListener('scroll', onScroll);
  }, []);

  const goToBottom = (behavior: ScrollBehavior) => {
    stickToBottom.current = true;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior });
  };

  const send = async () => {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      await postToRoom({ text: clean, to: postTo });
      setText('');
      goToBottom('auto');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'No se pudo enviar.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {reconnecting && (
        <AlertBanner tone="warning" icon={<WifiOff />} className="mx-3 mt-2">
          Reconectando con el anfitrión…
        </AlertBanner>
      )}

      <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={listRef} className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5" aria-live="polite" aria-label={postTo ? 'Chat privado' : 'Hilo de la sala'}>
        {messages.length === 0 && uploads.length === 0 ? (
          // Estado vacío en una tarjeta (se lee sobre el papel tapiz) y con la acción que lo resuelve
          <div className="mx-auto max-w-sm space-y-3">
            <div className={`${CARD_SURFACE_CLASS} flex flex-col items-center p-5 text-center sm:mt-4`}>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
                <Paperclip className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-base font-bold text-[var(--color-md-on-surface)]">{emptyTitle}</p>
              <p className="mt-1 text-sm text-[var(--color-md-on-surface-variant)]">{emptyText}</p>
              {canPost && (
                <button type="button" className={`${ROOM_TONAL_BUTTON} mt-4`} onClick={onAttach}>
                  <Paperclip aria-hidden="true" />
                  Compartir algo
                </button>
              )}
            </div>
            {emptyExtra}
          </div>
        ) : (
          <ul className="mx-auto max-w-3xl">
            {rows.map(({ message, first, last }) => (
              <MessageRow
                key={message.id}
                message={message}
                first={first}
                last={last}
                isPrivate={Boolean(postTo)}
                mine={message.authorId === selfId}
                saved={message.item ? saved.has(message.item.id) : false}
                transfer={message.item ? transfers[downloadTransferId(message.item.id)] : undefined}
                onSave={() => onSave(message)}
                onOpenChat={onOpenChat}
                photo={avatars[message.authorId]}
                companion={companionIds.has(message.authorId)}
              />
            ))}
            {uploads.map((transfer) => (
              <UploadRow key={transfer.id} transfer={transfer} />
            ))}
          </ul>
        )}
      </div>
        {leftAt !== null && (
          <button
            type="button"
            onClick={() => goToBottom('smooth')}
            aria-label={unseen > 0 ? `Bajar: ${count(unseen, 'mensaje nuevo', 'mensajes nuevos')}` : 'Bajar al último mensaje'}
            className={`${ROOM_FILLED_BUTTON} absolute bottom-3 right-3 z-10 px-3.5 shadow-md sm:right-5`}
          >
            <ArrowDown aria-hidden="true" />
            {unseen > 0 && count(unseen, 'nuevo', 'nuevos')}
          </button>
        )}
      </div>

      <div className="border-t border-[var(--color-md-outline-variant)]/60 bg-[var(--color-md-surface-container)] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pt-2 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] sm:px-5">
        {!canPost ? (
          <p className="flex items-center justify-center gap-2 py-2 text-sm font-medium text-[var(--color-md-on-surface)]">
            <Eye className="h-4 w-4" aria-hidden="true" />
            {blockedNote}
          </p>
        ) : (
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <button type="button" className={ROOM_ICON_BUTTON} onClick={onAttach} aria-label="Adjuntar horario, materia, contacto, apunte o archivo" title="Adjuntar">
              <Paperclip aria-hidden="true" />
            </button>
            {textAllowed ? (
              <div className="min-w-0 flex-1">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, ROOM_TEXT_MAX))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  rows={1}
                  placeholder={postTo ? 'Mensaje privado' : 'Mensaje para la sala'}
                  aria-label={postTo ? 'Mensaje privado' : 'Mensaje para la sala'}
                  enterKeyHint="send"
                  className="block max-h-32 min-h-11 w-full resize-none [field-sizing:content] rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] px-4 py-2.5 text-sm text-[var(--color-md-on-surface)] outline-none placeholder:text-[var(--color-md-on-surface-variant)]/70 focus:border-[var(--color-md-primary)]"
                />
                {text.length > ROOM_TEXT_MAX - 50 && (
                  <p className="mt-0.5 pr-2 text-right text-11px font-semibold text-[var(--color-md-on-surface-variant)]">
                    {text.length}/{ROOM_TEXT_MAX}
                  </p>
                )}
              </div>
            ) : (
              <p className="flex min-h-11 flex-1 items-center gap-2 text-sm text-[var(--color-md-on-surface-variant)]">
                <MessageSquareOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                El texto está desactivado: comparte con el clip.
              </p>
            )}
            {textAllowed && (
              <button
                type="button"
                onClick={() => void send()}
                disabled={!text.trim() || sending}
                aria-label="Enviar"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] transition-all active:scale-95 disabled:opacity-40"
                title="Enviar"
              >
                {sending ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> : <SendHorizontal className="h-5 w-5" aria-hidden="true" />}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const ItemHeader: React.FC<{ info: RoomItemInfo; sizeBytes: number }> = ({ info, sizeBytes }) => (
  <div className="flex items-start gap-3">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] [&>svg]:h-5 [&>svg]:w-5">
      {ROOM_ITEM_ICON[info.kind]}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-11px font-bold text-[var(--color-md-primary)]">{ROOM_ITEM_LABEL[info.kind]}</span>
      <span className="block break-words text-sm font-bold leading-snug text-[var(--color-md-on-surface)]">{info.title}</span>
      <span className="block break-words text-xs text-[var(--color-md-on-surface-variant)]">{[info.subtitle, info.kind !== 'document' && sizeBytes > 0 ? formatRoomBytes(sizeBytes) : ''].filter(Boolean).join(' · ')}</span>
    </span>
  </div>
);

/** Elemento que este dispositivo está enviando: tarjeta con la barra de progreso. */
const UploadRow: React.FC<{ transfer: RoomTransfer }> = ({ transfer }) =>
  transfer.info ? (
    <li className="mt-3 flex flex-row-reverse items-end gap-2">
      <div className="flex min-w-0 max-w-[85%] flex-col items-end gap-1 sm:max-w-[75%]">
        <div className={`${CARD_SURFACE_CLASS} w-72 max-w-full p-3`}>
          <ItemHeader info={transfer.info} sizeBytes={transfer.totalBytes} />
          <RoomTransferBar transfer={transfer} onCancel={() => cancelTransfer(transfer.id)} />
        </div>
      </div>
    </li>
  ) : null;

interface MessageRowProps extends ThreadRow {
  mine: boolean;
  /** Chat privado: solo son dos, el nombre ya está en la cabecera. */
  isPrivate: boolean;
  saved: boolean;
  transfer?: RoomTransfer;
  onSave: () => void;
  onOpenChat?: (memberId: string) => void;
  photo?: string;
  companion: boolean;
}

/** «HH:MM» local de un instante, como lo espera `useTimeFormatter`. */
function clockTime(ms: number): string {
  const date = new Date(ms);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Un mensaje: nombre, elemento, texto y hora en una sola burbuja (región común), sin letra suelta sobre el papel tapiz. */
const MessageRow: React.FC<MessageRowProps> = ({ message, first, last, mine, isPrivate, saved, transfer, onSave, onOpenChat, photo, companion }) => {
  const formatter = useTimeFormatter();
  if (message.system) {
    return (
      <li className="mt-3 text-center text-xs font-semibold text-[var(--color-md-on-surface)]">
        <span className="inline-block rounded-full border border-[var(--color-md-outline-variant)]/45 bg-[var(--color-md-card-bg)]/95 px-3 py-1 shadow-xs">{message.text}</span>
      </li>
    );
  }
  const item = message.item;
  const avatar = <RoomAvatar name={message.authorName} color={message.authorColor} photo={photo} size="sm" />;

  return (
    <li className={`flex items-end gap-2 ${first ? 'mt-3' : 'mt-1'} ${mine ? 'flex-row-reverse' : ''}`}>
      {!mine &&
        !isPrivate &&
        (!last ? (
          <span className="w-8 shrink-0" aria-hidden="true" />
        ) : onOpenChat ? (
          <button
            type="button"
            onClick={() => onOpenChat(message.authorId)}
            className="hit-44 inline-flex h-8 w-8 shrink-0 rounded-full active:scale-95"
            aria-label={`Chat privado con ${message.authorName}`}
            title="Chat privado"
          >
            {avatar}
          </button>
        ) : (
          avatar
        ))}
      <div
        className={`flex min-w-0 max-w-[85%] flex-col gap-1.5 rounded-3xl shadow-2xs sm:max-w-[75%] ${item ? 'w-80 p-2' : 'px-4 py-2'} ${
          mine
            ? `bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] ${last ? 'rounded-br-lg' : ''}`
            : `bg-[var(--md-card-surface)] text-[var(--color-md-on-surface)] ${last ? 'rounded-bl-lg' : ''}`
        }`}
      >
        {!mine && !isPrivate && first && (
          <p className={`text-xs font-bold text-[var(--color-md-primary)] ${item ? 'px-2 pt-1' : ''}`}>
            {message.authorName}
            {companion && <CompanionTag />}
          </p>
        )}
        {item && (
          <div className="rounded-2xl bg-[var(--color-md-surface-container-high)] p-3 text-[var(--color-md-on-surface)]">
            <ItemHeader info={item} sizeBytes={item.sizeBytes} />
            {!mine &&
              (transfer ? (
                <RoomTransferBar transfer={transfer} onCancel={() => cancelTransfer(transfer.id)} onRetry={onSave} />
              ) : (
                <button
                  type="button"
                  onClick={onSave}
                  disabled={saved}
                  className={`hit-44 mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-bold transition-all active:scale-[0.98] [&>svg]:h-4 [&>svg]:w-4 ${
                    saved
                      ? 'bg-[var(--color-md-success-container)] text-[var(--color-md-on-success-container)]'
                      : 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)] hover:brightness-95'
                  }`}
                >
                  {saved ? <Check aria-hidden="true" /> : <Download aria-hidden="true" />}
                  {saved ? 'Guardado' : 'Guardar en mi agenda'}
                </button>
              ))}
          </div>
        )}
        {message.text && (
          <p className={`whitespace-pre-wrap break-words text-sm ${item ? 'px-2' : ''}`}>
            {textPieces(message.text).map((piece, index) =>
              piece.url ? (
                <a
                  key={index}
                  href={piece.url}
                  rel="noreferrer"
                  className="font-semibold underline underline-offset-2 [overflow-wrap:anywhere]"
                  onClick={(event) => {
                    event.preventDefault();
                    void openExternalUrl(piece.url ?? '').catch(() => undefined);
                  }}
                >
                  {piece.text}
                </a>
              ) : (
                <React.Fragment key={index}>{piece.text}</React.Fragment>
              )
            )}
          </p>
        )}
        {last && (
          <time dateTime={new Date(message.createdAt).toISOString()} className={`-mt-1 self-end text-11px font-medium opacity-75 ${item ? 'px-2 pb-0.5' : ''}`}>
            {formatter.time(clockTime(message.createdAt))}
          </time>
        )}
      </div>
    </li>
  );
};
