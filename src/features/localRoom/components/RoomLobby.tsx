import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  DoorOpen,
  KeyRound,
  LoaderCircle,
  LogIn,
  MonitorSmartphone,
  Edit2,
  ScanQrCode,
  SlidersHorizontal,
  UserRound,
  Wifi,
  Save,
  X,
} from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms';
import { CARD_SURFACE_CLASS } from '../../../shared/styles/surfaces';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { SegmentedControl } from '../../../shared/components/form';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { canScanTransfer, hostKind } from '../../transfer/services/transferAvailability';
import { parseManualInvite, parseRoomInviteText } from '../services/roomProtocol';
import { ROOM_COLOR_NAMES, ROOM_DEFAULT_NAME, ROOM_PROFILE_COLORS, createRoom, joinNearbyRoom, joinRoom, rejoinRoom, saveRoomProfile } from '../services/roomStore';
import { isLanDiscoveryAvailable, watchLanRooms } from '../services/roomLan';
import { findRejoinable, type RejoinEntry } from '../services/roomRejoin';
import { NEARBY_TAG_LENGTH, getNearbyStatus, isNearbyPlatform, requestNearbyPermission, type NearbyRoom, type NearbyStatus } from '../services/nearbyTransports';
import { makeAvatarThumb } from '../services/roomAvatar';
import { useRoomContacts } from '../hooks/useRoomContacts';
import { useRoomNameIdeas } from '../hooks/useRoomNameIdeas';
import type { LanRoom, RoomContact, RoomInvite, RoomItemDraft, RoomProfile } from '../types/room';
import type { RoomToast } from '../types/toast';
import { firstName, optionsSummary, parseRoomOptions, readInvitation, type RoomOptions } from '../utils/roomText';
import { ROOM_FILLED_BUTTON, ROOM_INPUT, ROOM_INPUT_INLINE, ROOM_TEXT_BUTTON, ROOM_TONAL_BUTTON } from './roomStyles';
import { RoomAvatar } from './RoomAvatar';
import { NearbyPermissionDialog } from './NearbyPermissionDialog';
import { NearbyRoomsCard } from './NearbyRoomsCard';
import { LanRoomsCard } from './LanRoomsCard';
import { PendingShareNotice } from './RoomNotices';
import { SavedCompanionsRow } from './SavedCompanionsRow';
import { SwitchGroup, SwitchRow } from './SwitchRow';
import { Disclosure } from '../../../shared/components/Disclosure';
import { echoSurface, useWallpaperEcho } from '../../../shared/wallpapers/useWallpaperEcho';
import { WallpaperEchoLayer } from '../../../shared/components/WallpaperEchoLayer';
import { fillWithInk } from '../../../shared/utils/ink';
import { getStringPref, setStringPref } from '../../../shared/utils/uiPreferences';

const QrScanner = lazy(() => import('../../transfer/components/QrScanner').then((m) => ({ default: m.QrScanner })));
const TransferLauncher = lazy(() => import('../../transfer/components/TransferLauncher').then((m) => ({ default: m.TransferLauncher })));

/** Opciones de la última sala abierta: la próxima empieza igual (ley de Tesler). */
const OPTIONS_KEY = 'agenda_room_options_v1';

interface RoomLobbyProps {
  initialProfile: RoomProfile;
  /** Nombre de Mi perfil: si el de la sala es igual, no cuenta como escrito a mano. */
  studentName: string;
  /** Foto de Mi perfil (data URL); se envía como miniatura de 96 px. */
  studentPhoto?: string;
  busy: 'host' | 'guest' | null;
  onShowToast: RoomToast;
  /** Abre Ajustes → Mi perfil (para cambiar el nombre y la foto). */
  onOpenProfile: () => void;
  /** Invitación pre-escaneada desde el Escáner QR Universal. */
  pendingInvite?: RoomInvite | null;
  onConsumeInvite?: () => void;
  /** Lo elegido en «Compartir → Sala Local», a la espera de una sala. */
  pendingShareDraft: RoomItemDraft | null;
  onDiscardShare: () => void;
}

type LobbyTab = 'join' | 'create';

/**
 * Recepción compacta (cabe en una pantalla de teléfono): identidad en una fila, compañeros
 * guardados y dos pestañas, «Unirse a sala» (por defecto) y «Crear sala». En la PC, dos columnas.
 */
export const RoomLobby: React.FC<RoomLobbyProps> = ({
  initialProfile,
  studentName,
  studentPhoto,
  busy,
  onShowToast,
  onOpenProfile,
  pendingInvite,
  onConsumeInvite,
  pendingShareDraft,
  onDiscardShare,
}) => {
  const [profile, setProfile] = useState<RoomProfile>(initialProfile);
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<LobbyTab>('join');
  // Tu nombre en la sala es el de Ajustes → Mi perfil (el mismo usuario en toda la app)
  const hasProfileName = studentName.trim().length > 0;
  const displayName = studentName.trim().slice(0, 40) || ROOM_DEFAULT_NAME;
  const [ownRoomName] = useState(() => `Sala de ${hasProfileName ? firstName(displayName) : 'clase'}`);
  const [roomName, setRoomName] = useState(ownRoomName);
  const nameIdeas = [ownRoomName, ...useRoomNameIdeas()];
  const [options, setOptions] = useState<RoomOptions>(() => parseRoomOptions(getStringPref(OPTIONS_KEY)));
  const changeOptions = (patch: Partial<RoomOptions>) => {
    const next = { ...options, ...patch };
    setOptions(next);
    setStringPref(OPTIONS_KEY, JSON.stringify(next));
  };
  // Salas en esta red: anunciar la sala propia y buscar las de los demás (wifi, sin permisos)
  const [lanAvailable] = useState(isLanDiscoveryAvailable);
  const [lanRooms, setLanRooms] = useState<LanRoom[]>([]);
  const [lanSelected, setLanSelected] = useState<string | null>(null);
  useEffect(() => (lanAvailable ? watchLanRooms(setLanRooms) : undefined), [lanAvailable]);
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [fullCopyOpen, setFullCopyOpen] = useState(false);
  // Divulgación progresiva: las opciones de la sala y la entrada a mano (si hay cámara) van plegadas
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [canScan] = useState(canScanTransfer);
  const [canFullCopy] = useState(() => hostKind() !== null);
  const { contacts } = useRoomContacts();

  // Por cercanía (solo Android): disponibilidad, permisos y la explicación previa al permiso
  const [nearbyPlatform] = useState(isNearbyPlatform);
  const [nearbyStatus, setNearbyStatus] = useState<NearbyStatus | null>(null);
  const [permissionAsk, setPermissionAsk] = useState<{ denied: boolean; purpose: 'host' | 'guest'; resolve: (proceed: boolean) => void } | null>(null);
  const [nearbyRooms, setNearbyRooms] = useState<NearbyRoom[]>([]);
  const [selectRequest, setSelectRequest] = useState<{ endpointId: string; nonce: number } | null>(null);

  useEffect(() => {
    let alive = true;
    void makeAvatarThumb(studentPhoto).then((thumb) => {
      if (alive) setPhoto(thumb);
    });
    if (nearbyPlatform) {
      void getNearbyStatus().then((status) => {
        if (alive) setNearbyStatus(status);
      });
    }
    return () => {
      alive = false;
    };
  }, [studentPhoto, nearbyPlatform]);

  const nearbyAvailable = nearbyPlatform ? (nearbyStatus?.available ?? null) : false;
  const profileReady = displayName.length > 0;
  const fullProfile: RoomProfile = { ...profile, name: displayName, avatar: photo };

  /** Compañeros con una sala a la vista, en la red o por Bluetooth (su huella empieza con la etiqueta anunciada). */
  const openIds = useMemo(() => {
    const ids = new Set<string>();
    for (const { hostTag } of [...lanRooms, ...nearbyRooms]) {
      if (!hostTag || hostTag.length < NEARBY_TAG_LENGTH) continue;
      for (const contact of contacts) if (contact.deviceId.startsWith(hostTag)) ids.add(contact.deviceId);
    }
    return ids;
  }, [lanRooms, nearbyRooms, contacts]);

  const updateProfile = (next: RoomProfile) => {
    setProfile(next);
    saveRoomProfile(next);
  };

  /** Explica para qué es el permiso y, si acepta, lo pide al sistema. true = concedido. */
  const ensureNearbyPermission = async (purpose: 'host' | 'guest'): Promise<boolean> => {
    const status = await getNearbyStatus();
    const current = purpose === 'guest' ? status.discoveryPermission : status.permission;
    if (current === 'granted') return true;
    const proceed = await new Promise<boolean>((resolve) => setPermissionAsk({ denied: current === 'denied', purpose, resolve }));
    setPermissionAsk(null);
    if (!proceed) return false;
    const permission = await requestNearbyPermission(purpose);
    setNearbyStatus(await getNearbyStatus());
    if (permission !== 'granted') {
      onShowToast('Sin el permiso de dispositivos cercanos no se pueden usar las salas sin wifi.');
      return false;
    }
    return true;
  };

  const create = async () => {
    setError(null);
    try {
      // Por cercanía solo si el teléfono puede y el estudiante da el permiso; si no, solo por wifi
      const nearby = nearbyAvailable === true && options.nearby ? await ensureNearbyPermission('host') : false;
      await createRoom({ roomName, pinLength: options.pinLength, profile: fullProfile, rules: { waitingRoom: options.waitingRoom }, nearby, lan: options.lan });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo abrir la sala.');
    }
  };

  const join = async (invite: RoomInvite) => {
    setError(null);
    try {
      await joinRoom(invite, fullProfile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo entrar a la sala.');
    }
  };

  useEffect(() => {
    if (!pendingInvite || busy !== null) return;
    onConsumeInvite?.();
    void joinRoom(pendingInvite, fullProfile).catch((err: unknown) => {
      onShowToast(err instanceof Error ? err.message : 'No se pudo entrar a la sala.');
    });
    // Solo cuando llega una invitación pre-escaneada
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingInvite]);

  /** Volver a una sala en la que ya estuviste (sin el PIN): entras directo o esperas a que te acepte. */
  const rejoinLan = async (entry: RejoinEntry, room: LanRoom) => {
    setError(null);
    try {
      await rejoinRoom(entry, fullProfile, room.hosts, room.port);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo volver a la sala.');
      throw err;
    }
  };

  const joinLan = (room: LanRoom, roomPin: string) => {
    setError(null);
    return joinRoom({ hosts: room.hosts, port: room.port, pin: roomPin, name: room.roomName }, fullProfile);
  };

  const joinNearby = (room: NearbyRoom, roomPin: string) => {
    setError(null);
    return joinNearbyRoom(room, roomPin, fullProfile);
  };

  const joinManual = (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled) return;
    const invite = parseManualInvite(address, pin);
    if (!invite) {
      setError('Copia la dirección como la ve el anfitrión, con los dos puntos (192.168.1.20:43210), y su PIN de 4 o 6 cifras.');
      return;
    }
    void join(invite);
  };

  const handleScan = (text: string): boolean => {
    const invite = parseRoomInviteText(text);
    if (!invite) {
      onShowToast('Ese código no es de una Sala Local.');
      return false;
    }
    setScanning(false);
    void join(invite);
    return true;
  };

  /** Dirección pegada con la invitación entera: se reparte en sus dos campos. */
  const changeAddress = (value: string) => {
    const found = readInvitation(value);
    setAddress(found.address ?? value.replace(/[^\d.:]/g, '').slice(0, 21));
    if (found.address && found.pin) setPin(found.pin);
  };

  const pickCompanion = (contact: RoomContact) => {
    const inLan = lanRooms.find((r) => r.hostTag && contact.deviceId.startsWith(r.hostTag));
    if (inLan) {
      setTab('join');
      const rejoin = findRejoinable(inLan.tag);
      if (inLan.locked) onShowToast(`${firstName(contact.name)} cerró la entrada a su sala.`);
      else if (rejoin && busy === null) void rejoinLan(rejoin, inLan).catch(() => undefined);
      else setLanSelected(inLan.tag);
      return;
    }
    const room = nearbyRooms.find((r) => r.hostTag && contact.deviceId.startsWith(r.hostTag));
    if (room) {
      setTab('join');
      setSelectRequest({ endpointId: room.endpointId, nonce: Date.now() });
      return;
    }
    onShowToast(`No se ve ninguna sala de ${firstName(contact.name)}. Pídele que la abra o que te pase la invitación.`);
  };

  const disabled = !profileReady || busy !== null;
  const canHostNearby = nearbyAvailable === true;
  // La dirección a mano es el último recurso: plegada si hay lista de salas o cámara
  const manualFolds = canScan || lanAvailable;
  // Suave (ADR 021): la tarjeta de identidad repite el papel tapiz, como la tarjeta del día del Horario
  const echo = useWallpaperEcho();
  const identitySurface = echoSurface(echo, `${CARD_SURFACE_CLASS} p-3`);

  const manualForm = (
    <form onSubmit={joinManual} className="space-y-3 pt-1">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="room-address" className="block text-xs font-bold text-[var(--color-md-on-surface-variant)]">
            Dirección
          </label>
          <input
            id="room-address"
            value={address}
            onChange={(e) => changeAddress(e.target.value)}
            onPaste={(e) => {
              // El navegador quita los saltos de línea al pegar: se lee la invitación tal como venía
              const text = e.clipboardData.getData('text');
              if (!readInvitation(text).address) return;
              e.preventDefault();
              changeAddress(text);
            }}
            placeholder="Ej.: 192.168.1.20:43210"
            inputMode="decimal"
            enterKeyHint="next"
            autoComplete="off"
            className={`${ROOM_INPUT} mt-1 px-3 py-2.5`}
          />
        </div>
        <div className="w-28 shrink-0">
          <label htmlFor="room-pin" className="block text-xs font-bold text-[var(--color-md-on-surface-variant)]">
            PIN
          </label>
          <input
            id="room-pin"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="Ej.: 4821"
            inputMode="numeric"
            enterKeyHint="go"
            autoComplete="off"
            className={`${ROOM_INPUT_INLINE} mt-1 w-full px-3 py-2.5 font-mono placeholder:font-sans`}
          />
        </div>
      </div>
      <p className="text-xs text-[var(--color-md-on-surface-variant)]">El anfitrión los ve en «Invitar». También puedes pegar aquí su invitación completa.</p>
      <button type="submit" className={`${canScan ? ROOM_TONAL_BUTTON : ROOM_FILLED_BUTTON} w-full`} disabled={disabled || !address || pin.length < 4}>
        {busy === 'guest' ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <LogIn aria-hidden="true" />}
        {busy === 'guest' ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  );

  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-3 px-4 pb-6 pt-3 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-5 lg:gap-y-3 lg:pt-5">
      {/* grid-cols-1 (minmax(0,1fr)): la columna no crece con el contenido y nada se sale por la derecha */}
      {/* Columna de identidad (PC: izquierda) */}
      <div className="space-y-3">
        <section
          style={identitySurface.style}
          className={`flex items-center gap-3 ${
            echo ? 'relative isolate overflow-hidden rounded-[24px] p-4 shadow-[var(--md-elevation-soft)] sm:p-4.5' : ''
          } ${identitySurface.className}`}
          aria-label="Cómo te verán en la sala"
        >
          <WallpaperEchoLayer echo={echo} />
          <RoomAvatar name={displayName} color={profile.color} photo={photo} size="lg" />
          <span className="min-w-0 flex-1">
            {echo && <span className="block text-11px font-bold uppercase tracking-wide opacity-80">Así te verán</span>}
            <span className={`line-clamp-2 break-words font-bold ${echo ? 'text-lg leading-tight' : 'text-base text-[var(--color-md-on-surface)]'}`}>
              {displayName}
            </span>
            <span className={`block text-xs leading-snug ${echo ? 'opacity-85' : 'text-[var(--color-md-on-surface-variant)]'}`}>
              {hasProfileName ? (photo ? 'Tu nombre y foto de Mi perfil' : 'Tu nombre de Mi perfil') : 'Ponle tu nombre en Mi perfil'}
            </span>
          </span>
          <button type="button" className={`hit-44 ${ROOM_TONAL_BUTTON} min-h-10 px-3`} onClick={() => setEditing(true)}>
            <Edit2 aria-hidden="true" />
            Editar
          </button>
        </section>

        {pendingShareDraft && <PendingShareNotice draft={pendingShareDraft} onDiscard={onDiscardShare} />}

        <div className={`${CARD_SURFACE_CLASS} p-3 empty:hidden`}>
          <SavedCompanionsRow contacts={contacts} openIds={openIds} onPick={pickCompanion} onShowToast={onShowToast} />
        </div>
      </div>

      {/* Acciones (PC: derecha) */}
      <section className={`${CARD_SURFACE_CLASS} p-3 sm:p-4 lg:col-start-2 lg:row-span-2 lg:row-start-1`} aria-label="Unirse o crear una sala">
        <SegmentedControl
          tone="tonal"
          ariaLabel="Unirse o crear una sala"
          value={tab}
          onChange={(next) => {
            setTab(next);
            setError(null);
          }}
          options={[
            { value: 'join', label: 'Unirse a sala', icon: <LogIn className="h-4 w-4" /> },
            { value: 'create', label: 'Crear sala', icon: <DoorOpen className="h-4 w-4" /> },
          ]}
        />

        {tab === 'join' ? (
          <div className="mt-3 space-y-3">
            {lanAvailable && (
              <LanRoomsCard
                rooms={lanRooms}
                selectedTag={lanSelected}
                onSelect={setLanSelected}
                disabled={disabled}
                joining={busy === 'guest'}
                contacts={contacts}
                onRejoin={rejoinLan}
                onJoin={joinLan}
                onCreate={() => setTab('create')}
              />
            )}
            {nearbyPlatform && (
              <NearbyRoomsCard
                available={nearbyAvailable}
                canSearchSilently={nearbyStatus?.discoveryPermission === 'granted'}
                autoSearch={contacts.length > 0}
                disabled={disabled}
                joining={busy === 'guest'}
                ensurePermission={() => ensureNearbyPermission('guest')}
                onJoin={joinNearby}
                onShowToast={onShowToast}
                onRoomsChange={setNearbyRooms}
                selectRequest={selectRequest}
              />
            )}
            {canScan && (
              <button type="button" className={`${ROOM_FILLED_BUTTON} w-full`} disabled={disabled} onClick={() => setScanning(true)}>
                <ScanQrCode aria-hidden="true" />
                Escanear código QR
              </button>
            )}
            {manualFolds ? (
              <Disclosure title="Escribir la dirección y el PIN" summary="Si no ves la sala en la lista" icon={<KeyRound />} open={manualOpen} onToggle={() => setManualOpen((value) => !value)} className="bg-[var(--color-md-surface-container-high)]">
                {manualForm}
              </Disclosure>
            ) : (
              manualForm
            )}
          </div>
        ) : (
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!disabled) void create();
            }}
          >
            <div>
              <label className="block text-xs font-bold text-[var(--color-md-on-surface-variant)]" htmlFor="room-name">
                Nombre de la sala
              </label>
              <input
                id="room-name"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value.slice(0, 60))}
                placeholder="Ej.: Cálculo, grupo B"
                enterKeyHint="go"
                autoComplete="off"
                className={`${ROOM_INPUT} mt-1 py-2.5`}
              />
              {/* Con clases hoy, un toque le pone el nombre de la materia */}
              {nameIdeas.length > 1 && (
                <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Nombres sugeridos">
                  {nameIdeas.map((idea) => (
                    <ChoiceChip key={idea} on="card" role="radio" selected={roomName.trim() === idea} onClick={() => setRoomName(idea)}>
                      {idea}
                    </ChoiceChip>
                  ))}
                </div>
              )}
            </div>
            <Disclosure
              title="Opciones de la sala"
              summary={optionsSummary(options, { lan: lanAvailable, nearby: canHostNearby })}
              icon={<SlidersHorizontal />}
              open={optionsOpen}
              onToggle={() => setOptionsOpen((value) => !value)}
              className="bg-[var(--color-md-surface-container-high)]"
            >
              <div className="px-1">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[var(--color-md-outline-variant)]/40 py-2">
                  <span className="text-sm font-bold text-[var(--color-md-on-surface)]">PIN de entrada</span>
                  <div className="flex gap-2" role="radiogroup" aria-label="Largo del PIN">
                    {([4, 6] as const).map((length) => (
                      <ChoiceChip key={length} on="card" role="radio" selected={options.pinLength === length} onClick={() => changeOptions({ pinLength: length })}>
                        {length} cifras
                      </ChoiceChip>
                    ))}
                  </div>
                </div>
                <SwitchGroup>
                  <SwitchRow title="Sala de espera" description="Apruebas a cada persona antes de que entre" checked={options.waitingRoom} onChange={(waitingRoom) => changeOptions({ waitingRoom })} />
                  {lanAvailable && (
                    <SwitchRow title="Visible en esta red" description="Aparece en la lista de salas de quien está en tu wifi" checked={options.lan} onChange={(lan) => changeOptions({ lan })} />
                  )}
                  {canHostNearby && (
                    <SwitchRow title="También por cercanía" description="Bluetooth, para teléfonos Android sin tu wifi" checked={options.nearby} onChange={(nearby) => changeOptions({ nearby })} />
                  )}
                </SwitchGroup>
              </div>
            </Disclosure>
            <button type="submit" className={`${ROOM_FILLED_BUTTON} w-full`} disabled={disabled}>
              {busy === 'host' ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <DoorOpen aria-hidden="true" />}
              {busy === 'host' ? 'Abriendo la sala…' : 'Abrir sala'}
            </button>
          </form>
        )}

        {error && (
          <AlertBanner tone="error" className="mt-3">
            {error}
          </AlertBanner>
        )}

        <p className="mt-3 flex items-start gap-2 px-1 text-xs text-[var(--color-md-on-surface-variant)]">
          <Wifi className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Todos en la misma red wifi, o conectados al punto de acceso del anfitrión. Lo que comparten viaja cifrado.
        </p>
      </section>

      {/* Pie: copia completa, discreta */}
      {canFullCopy && (
        <button
          type="button"
          onClick={() => setFullCopyOpen(true)}
          className={`${CARD_SURFACE_CLASS} flex min-h-14 items-center gap-3 p-3 text-left text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-on-surface)]/5 lg:col-start-1 lg:row-start-2`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-surface-container-high)] text-[var(--color-md-primary)]">
            <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">Pasar todos mis datos a otro dispositivo</span>
            <span className="block text-xs">Copia completa con un código QR, sin abrir una sala</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      )}

      {editing && (
        <IdentityEditor
          profile={profile}
          name={displayName}
          hasProfileName={hasProfileName}
          photo={photo}
          onOpenProfile={() => {
            setEditing(false);
            onOpenProfile();
          }}
          onClose={() => setEditing(false)}
          onSave={(next) => {
            updateProfile(next);
            setEditing(false);
          }}
        />
      )}
      {permissionAsk && (
        <NearbyPermissionDialog
          denied={permissionAsk.denied}
          purpose={permissionAsk.purpose}
          onContinue={() => permissionAsk.resolve(true)}
          onClose={() => permissionAsk.resolve(false)}
        />
      )}
      {scanning && (
        <Modal isOpen onClose={() => setScanning(false)} title="Escanear el código de la sala" maxWidth="md">
          <Suspense fallback={null}>
            <QrScanner onDetected={handleScan} />
          </Suspense>
        </Modal>
      )}
      {fullCopyOpen && (
        <Suspense fallback={null}>
          <TransferLauncher onClose={() => setFullCopyOpen(false)} onShowToast={onShowToast} />
        </Suspense>
      )}
    </div>
  );
};

interface IdentityEditorProps {
  profile: RoomProfile;
  /** Nombre de Mi perfil (o el predeterminado si aún no hay). */
  name: string;
  hasProfileName: boolean;
  photo?: string;
  onOpenProfile: () => void;
  onClose: () => void;
  onSave: (profile: RoomProfile) => void;
}

/**
 * Cómo te ven en la sala: el nombre y la foto son los de Ajustes → Mi perfil (se cambian allí, con
 * el botón); aquí solo se elige el color del borde o de las iniciales, que es propio de la sala.
 */
const IdentityEditor: React.FC<IdentityEditorProps> = ({ profile, name, hasProfileName, photo, onOpenProfile, onClose, onSave }) => {
  const [color, setColor] = useState(profile.color);
  return (
    <Modal isOpen onClose={onClose} title="Cómo te verán" maxWidth="sm">
      <div className="flex items-center gap-3">
        <RoomAvatar name={name} color={color} photo={photo} size="lg" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words text-base font-bold text-[var(--color-md-on-surface)]">{name}</span>
          <span className="block text-xs text-[var(--color-md-on-surface-variant)]">{hasProfileName ? 'De Ajustes, en Mi perfil' : 'Aún no pusiste tu nombre en Mi perfil'}</span>
        </span>
      </div>
      <button type="button" className={`hit-44 ${ROOM_TONAL_BUTTON} mt-3 min-h-10 w-full justify-center px-3`} onClick={onOpenProfile}>
        <UserRound aria-hidden="true" />
        Cambiar nombre y foto en Mi perfil
      </button>
      <p className="mt-3 text-xs font-bold text-[var(--color-md-on-surface-variant)]">{photo ? 'Color del borde' : 'Color'}</p>
      <div className="mt-1 grid max-w-sm grid-cols-4 gap-2 sm:grid-cols-8" role="radiogroup" aria-label="Color de tu avatar">
        {ROOM_PROFILE_COLORS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={color === option}
            aria-label={ROOM_COLOR_NAMES[option]}
            title={ROOM_COLOR_NAMES[option]}
            onClick={() => setColor(option)}
            className="flex h-11 w-full max-w-11 items-center justify-center justify-self-center rounded-full ring-offset-2 ring-offset-[var(--color-md-surface-container)] transition-transform active:scale-95 aria-checked:ring-2 aria-checked:ring-[var(--color-md-primary)]"
            style={fillWithInk(option)}
          >
            {color === option && <Check className="h-4 w-4" aria-hidden="true" />}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-[var(--color-md-on-surface-variant)]">El color vale solo para la Sala Local.</p>
      <ModalActions>
        <button type="button" className={ROOM_TEXT_BUTTON} onClick={onClose}><X className="h-4 w-4 shrink-0" aria-hidden="true" />
          Cancelar
        </button>
        <button type="button" className={ROOM_FILLED_BUTTON} onClick={() => onSave({ ...profile, name, color })}><Save className="h-4 w-4 shrink-0" aria-hidden="true" />
          Guardar
        </button>
      </ModalActions>
    </Modal>
  );
};
