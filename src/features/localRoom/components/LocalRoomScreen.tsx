import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { roomContactRepository } from '../repositories/roomContactRepository';
import { Hourglass, LoaderCircle, LogOut, Radio, UsersRound, Check } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { PageHeader } from '../../../shared/components/PageHeader';
import { AppWallpaper } from '../../../shared/components/AppWallpaper';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import type { IncomingSharedFile } from '../../../shared/hooks/useIncomingSharedFile';
import { professorImportedMessage } from '../../professors/utils/importMessage';
import { scheduleImportedMessage, subjectImportedMessage } from '../../schedule/utils/importMessages';
import { useLocalRoom } from '../hooks/useLocalRoom';
import { RoomTransferCancelled } from '../services/roomGuestClient';
import {
  dismissRoomEnd,
  downloadRoomItem,
  downloadTransferId,
  getRoomStoreState,
  leaveRoom,
  loadRoomProfile,
  markRoomItemSaved,
  setActiveChat,
  setPendingRoomInvite,
  setPendingShareDraft,
  setRoomScreenOpen,
  shareItem,
  totalPrivateUnread,
} from '../services/roomStore';
import { ROOM_ITEM_LABEL, parseRoomPackage } from '../services/roomItems';
import type { RoomMessage, RoomReceivedItem } from '../types/room';
import { PrivateChat } from './PrivateChat';
import { RoomLobby } from './RoomLobby';
import { RoomSidebar } from './RoomSidebar';
import { RoomThread } from './RoomThread';
import { ROOM_FILLED_BUTTON, ROOM_TONAL_BUTTON } from './roomStyles';

const RoomAttachSheet = lazy(() => import('./RoomAttachSheet').then((m) => ({ default: m.RoomAttachSheet })));
const RoomDocumentSaveModal = lazy(() => import('./RoomDocumentSaveModal').then((m) => ({ default: m.RoomDocumentSaveModal })));
const ImportNoteModal = lazy(() => import('../../notes/components/ImportNoteModal').then((m) => ({ default: m.ImportNoteModal })));
const ImportProfessorModal = lazy(() => import('../../professors/components/ImportProfessorModal').then((m) => ({ default: m.ImportProfessorModal })));
const ImportSubjectModal = lazy(() => import('../../subjects/components/ImportSubjectModal').then((m) => ({ default: m.ImportSubjectModal })));
const ImportScheduleModal = lazy(() => import('../../schedule/components/ImportScheduleModal').then((m) => ({ default: m.ImportScheduleModal })));
const ImportAgendaEventModal = lazy(() => import('../../share/components/ImportAgendaEventModal').then((m) => ({ default: m.ImportAgendaEventModal })));
const ImportLinkModal = lazy(() => import('../../share/components/ImportLinkModal').then((m) => ({ default: m.ImportLinkModal })));

interface LocalRoomScreenProps {
  studentName?: string;
  /** Foto de Mi perfil (se comparte como miniatura de 96 px). */
  studentPhoto?: string;
  onShowToast: (message: string) => void;
  /** Abre Ajustes → Mi perfil (cierra esta pantalla; la sala no estaba abierta). */
  onOpenProfile: () => void;
}

type SaveTarget = { itemId: string } & ({ kind: 'package'; parsed: IncomingSharedFile } | { kind: 'document'; item: RoomReceivedItem });

/**
 * Pantalla de la Sala de Intercambio Local (encima de la app; la sala sigue abierta al volver).
 * - PC: dos columnas (invitar, participantes y controles | hilo o chat privado).
 * - Teléfono: cabecera compacta e hilo a pantalla completa; los participantes en una hoja.
 */
export const LocalRoomScreen: React.FC<LocalRoomScreenProps> = ({ studentName, studentPhoto, onShowToast, onOpenProfile }) => {
  const { session, saved, transfers, activeChat, privateUnread, unread, pendingShareDraft, pendingInvite } = useLocalRoom();
  const isWide = useMediaQuery('(min-width: 1024px)');
  const [membersOpen, setMembersOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [saveTarget, setSaveTarget] = useState<SaveTarget | null>(null);
  const [profile] = useState(() => loadRoomProfile(studentName ?? ''));

  // Atrás: primero sale del chat privado; después cierra la pantalla (la sala sigue abierta)
  const back = useCallback(() => {
    if (activeChat) setActiveChat(null);
    else setRoomScreenOpen(false);
  }, [activeChat]);
  useBackButton(back, BACK_PRIORITY.SETTINGS);

  // La página de abajo no se desplaza mientras la sala ocupa la pantalla: así su barra de
  // desplazamiento no queda visible a la derecha ni le quita ancho a la sala. Va en <html> (no en
  // <body>) para no cruzarse con el bloqueo que hacen los diálogos que se abren dentro de la sala.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, []);

  // Al salir de la sala activa se cierran las hojas abiertas (ajuste durante el render, sin efecto)
  const [lastPhase, setLastPhase] = useState(session.phase);
  if (session.phase !== lastPhase) {
    setLastPhase(session.phase);
    if (session.phase !== 'active') {
      setMembersOpen(false);
      setAttachOpen(false);
    }
  }

  const save = async (message: RoomMessage) => {
    const meta = message.item;
    if (!meta) return;
    try {
      const item = await downloadRoomItem(meta);
      if (meta.kind === 'document') setSaveTarget({ itemId: meta.id, kind: 'document', item });
      else setSaveTarget({ itemId: meta.id, kind: 'package', parsed: await parseRoomPackage(item) });
    } catch (err) {
      // Cancelado por el usuario: no hace falta avisar. Un error de red queda en la tarjeta.
      const failedOnCard = getRoomStoreState().transfers[downloadTransferId(meta.id)]?.status === 'error';
      if (!(err instanceof RoomTransferCancelled) && !failedOnCard) {
        onShowToast(err instanceof Error ? err.message : 'No se pudo abrir el elemento.');
      }
    }
  };

  const finishSave = (message: string) => {
    if (saveTarget) markRoomItemSaved(saveTarget.itemId);
    setSaveTarget(null);
    onShowToast(message);
  };

  const leave = () => {
    void leaveRoom().catch((err: unknown) => onShowToast(err instanceof Error ? err.message : 'No se pudo salir.'));
  };

  const openChat = (memberId: string) => {
    setMembersOpen(false);
    setActiveChat(memberId);
  };

  const active = session.phase === 'active' ? session : null;
  const isHost = active?.role === 'host';
  const invite = active && active.role === 'host' ? active.invite : undefined;
  const snapshot = active?.snapshot;
  const activeMembers = snapshot ? snapshot.members.filter((m) => m.status === 'active').length : 0;
  const pendingCount = snapshot && isHost ? snapshot.members.filter((m) => m.status === 'pending').length : 0;
  const privateCount = totalPrivateUnread(privateUnread);
  const roomMessages = useMemo(() => snapshot?.messages.filter((m) => !m.to) ?? [], [snapshot?.messages]);
  const reconnecting = active?.connection === 'reconnecting';
  const chatOpen = Boolean(active && activeChat);

  // Coincidir en una sala actualiza nombre, foto y «visto por última vez» de los compañeros guardados
  const membersKey = snapshot ? snapshot.members.map((m) => `${m.id}:${m.name}:${m.status}:${snapshot.avatars[m.id]?.length ?? 0}`).join('|') : '';
  useEffect(() => {
    if (!snapshot || !membersKey) return;
    void roomContactRepository.touch(snapshot.members, snapshot.avatars).catch(() => undefined);
    // Solo cuando cambian los participantes (membersKey), no con cada mensaje
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [membersKey]);

  const title = active ? active.snapshot.info.name : session.phase === 'waiting' ? session.info.name : 'Sala Local';

  return (
    <div
      className="glass-legible fixed inset-0 z-[45] flex flex-col bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)]"
      // Sin margen superior: como la barra de la app, la ventana nativa ya deja el espacio de la barra de estado
      style={{ paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Sala de Intercambio Local"
    >
      {/* El papel tapiz elegido también aquí (la pantalla tapa el de la app) */}
      <AppWallpaper secondary />

      {/* Cabecera: la misma cápsula que Ajustes y los formularios (volver · título y subtítulo · acciones) */}
      <PageHeader
        title={title}
        subtitle={
          active
            ? `${isHost ? 'Eres el anfitrión' : `Anfitrión: ${active.snapshot.info.hostName}`} · ${activeMembers} ${activeMembers === 1 ? 'persona' : 'personas'}`
            : session.phase === 'waiting'
              ? 'Esperando al anfitrión'
              : 'Comparte con compañeros en la misma red'
        }
        onBack={() => setRoomScreenOpen(false)}
        backLabel="Volver (la sala sigue abierta)"
        className="shrink-0 px-4 sm:px-6"
        actions={
          active && !isWide ? (
            <button type="button" className={`hit-44 ${ROOM_TONAL_BUTTON} relative min-h-10 px-3`} onClick={() => setMembersOpen(true)} aria-label={isHost ? 'Participantes y controles' : 'Participantes'}>
              <UsersRound aria-hidden="true" />
              {activeMembers}
              {pendingCount + privateCount > 0 && (
                <span
                  className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-md-badge)] px-1 text-11px font-bold text-[var(--color-md-on-badge)]"
                  aria-label={[pendingCount > 0 ? `${pendingCount} esperando` : '', privateCount > 0 ? `${privateCount} mensajes privados` : ''].filter(Boolean).join(', ')}
                >
                  {pendingCount + privateCount}
                </span>
              )}
            </button>
          ) : undefined
        }
      />

      {/* Contenido */}
      {(session.phase === 'idle' || session.phase === 'starting') && (
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom,0px)]">
          <RoomLobby
            initialProfile={profile}
            studentName={studentName ?? ''}
            studentPhoto={studentPhoto}
            busy={session.phase === 'starting' ? session.role : null}
            onShowToast={onShowToast}
            onOpenProfile={onOpenProfile}
            pendingInvite={pendingInvite}
            onConsumeInvite={() => setPendingRoomInvite(null)}
          />
        </div>
      )}

      {session.phase === 'waiting' && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
            {session.connection === 'online' ? <Hourglass className="h-7 w-7" aria-hidden="true" /> : <LoaderCircle className="h-7 w-7 animate-spin" aria-hidden="true" />}
          </span>
          <div>
            <p className="text-lg font-bold">Esperando a que {session.info.hostName} te acepte</p>
            <p className="mt-1 text-sm text-[var(--color-md-on-surface-variant)]">Entrarás a «{session.info.name}» en cuanto el anfitrión lo apruebe.</p>
          </div>
          <button type="button" className={ROOM_TONAL_BUTTON} onClick={leave}>
            <LogOut aria-hidden="true" />
            Cancelar
          </button>
        </div>
      )}

      {active && snapshot && pendingShareDraft && (
        <div className="mx-3 mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-md-outline-variant)]/60 bg-[var(--color-md-primary-container)] px-3.5 py-2.5 text-[var(--color-md-on-primary-container)] sm:mx-5">
          <div className="min-w-0 flex-1">
            <p className="text-11px font-bold uppercase tracking-wide opacity-80">
              Listo para enviar · {ROOM_ITEM_LABEL[pendingShareDraft.kind]}
            </p>
            <p className="truncate text-sm font-bold">{pendingShareDraft.title}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingShareDraft(null)}
              className="inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold hover:bg-black/10"
            >
              Descartar
            </button>
            <button
              type="button"
              onClick={() => {
                const draft = pendingShareDraft;
                setPendingShareDraft(null);
                try {
                  shareItem(draft, { to: activeChat ?? undefined });
                  onShowToast(`«${draft.title}» enviado a la sala.`);
                } catch (err) {
                  onShowToast(err instanceof Error ? err.message : 'No se pudo enviar a la sala.');
                }
              }}
              className="inline-flex min-h-9 items-center rounded-full bg-[var(--color-md-primary)] px-4 text-xs font-bold text-[var(--color-md-on-primary)] transition-transform active:scale-95"
            >
              Enviar ahora
            </button>
          </div>
        </div>
      )}

      {active && snapshot && (
        <div className="flex min-h-0 flex-1">
          {isWide && (
            <aside className="custom-scrollbar w-[360px] shrink-0 overflow-y-auto overflow-x-hidden border-r border-[var(--color-md-outline-variant)]/50 p-4 xl:w-[400px]" aria-label="Datos de la sala">
              <RoomSidebar snapshot={snapshot} invite={invite} onLeave={leave} onShowToast={onShowToast} privateUnread={privateUnread} onOpenChat={openChat} />
            </aside>
          )}
          {chatOpen && activeChat ? (
            <PrivateChat
              peerId={activeChat}
              snapshot={snapshot}
              isHost={isHost}
              reconnecting={reconnecting}
              saved={saved}
              transfers={transfers}
              roomUnread={unread}
              onBack={() => setActiveChat(null)}
              onSave={(message) => void save(message)}
              onAttach={() => setAttachOpen(true)}
              onShowToast={onShowToast}
            />
          ) : (
            <RoomThread
              messages={roomMessages}
              members={snapshot.members}
              avatars={snapshot.avatars}
              selfId={snapshot.selfId}
              canPost={isHost || !snapshot.rules.readOnly}
              blockedNote="Solo lectura: solo el anfitrión publica."
              textAllowed={isHost || snapshot.rules.textEnabled}
              emptyTitle="Todavía no hay nada en la sala"
              emptyText={
                isHost || !snapshot.rules.readOnly
                  ? 'Comparte tu horario, una materia, un contacto, un apunte o un archivo.'
                  : 'Aquí verás lo que comparta el anfitrión.'
              }
              reconnecting={reconnecting}
              saved={saved}
              transfers={transfers}
              onSave={(message) => void save(message)}
              onAttach={() => setAttachOpen(true)}
              onOpenChat={isHost || snapshot.rules.privateChat ? openChat : undefined}
              onShowToast={onShowToast}
            />
          )}
        </div>
      )}

      {session.phase === 'ended' && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-md-surface-container-high)] text-[var(--color-md-primary)]">
            <Radio className="h-7 w-7" aria-hidden="true" />
          </span>
          <div>
            <p className="text-lg font-bold">{session.reason === 'closed' ? 'La sala se ha cerrado' : 'La sala terminó'}</p>
            <p className="mt-1 text-sm text-[var(--color-md-on-surface-variant)]">{session.message}</p>
            <p className="mt-1 text-sm text-[var(--color-md-on-surface-variant)]">Lo que guardaste sigue en tu agenda.</p>
          </div>
          <button type="button" className={ROOM_FILLED_BUTTON} onClick={dismissRoomEnd}><Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            Entendido
          </button>
        </div>
      )}

      {/* Hojas */}
      {membersOpen && active && snapshot && !isWide && (
        <Modal isOpen onClose={() => setMembersOpen(false)} title={isHost ? 'Sala y participantes' : 'Participantes'} maxWidth="md">
          <RoomSidebar
            snapshot={snapshot}
            invite={invite}
            onLeave={() => {
              setMembersOpen(false);
              leave();
            }}
            onShowToast={onShowToast}
            privateUnread={privateUnread}
            onOpenChat={openChat}
          />
        </Modal>
      )}

      {attachOpen && active && snapshot && (
        <Suspense fallback={null}>
          <RoomAttachSheet
            textAllowed={Boolean(activeChat) || isHost || snapshot.rules.textEnabled}
            to={activeChat ?? undefined}
            onClose={() => setAttachOpen(false)}
            onShowToast={onShowToast}
          />
        </Suspense>
      )}

      {saveTarget && (
        <Suspense fallback={null}>
          {saveTarget.kind === 'document' && (
            <RoomDocumentSaveModal
              item={saveTarget.item}
              onClose={() => setSaveTarget(null)}
              onSaved={({ subjectName, alreadyHad }) => finishSave(alreadyHad ? `Ya tenías este archivo en ${subjectName}.` : `Archivo guardado en ${subjectName}.`)}
            />
          )}
          {saveTarget.kind === 'package' && saveTarget.parsed.kind === 'note' && (
            <ImportNoteModal
              sharePackage={saveTarget.parsed.sharePackage}
              onClose={() => setSaveTarget(null)}
              onImported={({ title: noteTitle, subjectName }) => finishSave(`«${noteTitle}» se guardó en ${subjectName}.`)}
            />
          )}
          {saveTarget.kind === 'package' && saveTarget.parsed.kind === 'contact' && (
            <ImportProfessorModal sharePackage={saveTarget.parsed.sharePackage} onClose={() => setSaveTarget(null)} onImported={(result) => finishSave(professorImportedMessage(result))} />
          )}
          {saveTarget.kind === 'package' && saveTarget.parsed.kind === 'subject' && (
            <ImportSubjectModal
              sharePackage={saveTarget.parsed.sharePackage}
              onClose={() => setSaveTarget(null)}
              onImported={({ subjectName, summary }) => finishSave(subjectImportedMessage(subjectName, summary))}
            />
          )}
          {saveTarget.kind === 'package' && saveTarget.parsed.kind === 'schedule' && (
            <ImportScheduleModal
              sharePackage={saveTarget.parsed.sharePackage}
              onClose={() => setSaveTarget(null)}
              onImported={({ summary, mode }) => finishSave(scheduleImportedMessage(summary, mode))}
            />
          )}
          {saveTarget.kind === 'package' && saveTarget.parsed.kind === 'agenda_event' && (
            <ImportAgendaEventModal
              sharePackage={saveTarget.parsed.sharePackage}
              onClose={() => setSaveTarget(null)}
              onImported={({ title: evTitle }) => finishSave(`«${evTitle}» se agregó a tu agenda.`)}
            />
          )}
          {saveTarget.kind === 'package' && saveTarget.parsed.kind === 'link' && (
            <ImportLinkModal
              sharePackage={saveTarget.parsed.sharePackage}
              onClose={() => setSaveTarget(null)}
              onImported={({ name, subjectName }) => finishSave(`«${name}» se guardó en ${subjectName}.`)}
            />
          )}
        </Suspense>
      )}
    </div>
  );
};
