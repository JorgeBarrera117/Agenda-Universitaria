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
import { M3Switch } from '../../settings/components/SettingsPrimitives';
import { canScanTransfer, hostKind } from '../../transfer/services/transferAvailability';
import { parseManualInvite, parseRoomInviteText } from '../services/roomProtocol';
import { ROOM_DEFAULT_NAME, ROOM_PROFILE_COLORS, createRoom, joinNearbyRoom, joinRoom, rejoinRoom, saveRoomProfile } from '../services/roomStore';
import { isLanDiscoveryAvailable } from '../services/roomLan';
import type { RejoinEntry } from '../services/roomRejoin';
import { NEARBY_TAG_LENGTH, getNearbyStatus, isNearbyPlatform, requestNearbyPermission, type NearbyRoom, type NearbyStatus } from '../services/nearbyTransports';
import { makeAvatarThumb } from '../services/roomAvatar';
import { useRoomContacts } from '../hooks/useRoomContacts';
import type { LanRoom, RoomContact, RoomInvite, RoomProfile } from '../types/room';
import { ROOM_FILLED_BUTTON, ROOM_INPUT, ROOM_INPUT_INLINE, ROOM_TEXT_BUTTON, ROOM_TONAL_BUTTON } from './roomStyles';
import { RoomAvatar } from './RoomAvatar';
import { NearbyPermissionDialog } from './NearbyPermissionDialog';
import { NearbyRoomsCard } from './NearbyRoomsCard';
import { LanRoomsCard } from './LanRoomsCard';
import { SavedCompanionsRow } from './SavedCompanionsRow';
import { Disclosure } from '../../../shared/components/Disclosure';
import { echoSurface, useWallpaperEcho } from '../../../shared/wallpapers/useWallpaperEcho';
import { WallpaperEchoLayer } from '../../../shared/components/WallpaperEchoLayer';
import { fillWithInk } from '../../../shared/utils/ink';

const QrScanner = lazy(() => import('../../transfer/components/QrScanner').then((m) => ({ default: m.QrScanner })));
const TransferLauncher = lazy(() => import('../../transfer/components/TransferLauncher').then((m) => ({ default: m.TransferLauncher })));

interface RoomLobbyProps {
  initialProfile: RoomProfile;
  /** Nombre de Mi perfil: si el de la sala es igual, no cuenta como escrito a mano. */
  studentName: string;
  /** Foto de Mi perfil (data URL); se envía como miniatura de 96 px. */
  studentPhoto?: string;
  busy: 'host' | 'guest' | null;
  onShowToast: (message: string) => void;
  /** Abre Ajustes → Mi perfil (para cambiar el nombre y la foto). */
  onOpenProfile: () => void;
  /** Invitación pre-escaneada desde el Escáner QR Universal. */
  pendingInvite?: RoomInvite | null;
  onConsumeInvite?: () => void;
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
}) => {
  const [profile, setProfile] = useState<RoomProfile>(initialProfile);
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<LobbyTab>('join');
  // Tu nombre en la sala es el de Ajustes → Mi perfil (el mismo usuario en toda la app)
  const hasProfileName = studentName.trim().length > 0;
  const displayName = studentName.trim().slice(0, 40) || ROOM_DEFAULT_NAME;
  const [roomName, setRoomName] = useState(() => `Sala de ${hasProfileName ? displayName.split(/\s+/)[0] : 'clase'}`);
  const [pinLength, setPinLength] = useState<4 | 6>(4);
  const [waitingRoom, setWaitingRoom] = useState(true);
  // Salas en esta red: anunciar la sala propia y buscar las de los demás (wifi, sin permisos)
  const [lanAvailable] = useState(isLanDiscoveryAvailable);
  const [lanHost, setLanHost] = useState(true);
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
  const [nearbyHost, setNearbyHost] = useState(true);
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

  /** Compañeros con una sala abierta cerca (su huella empieza con la etiqueta anunciada). */
  const nearbyIds = useMemo(() => {
    const ids = new Set<string>();
    for (const room of nearbyRooms) {
      if (!room.hostTag || room.hostTag.length < NEARBY_TAG_LENGTH) continue;
      for (const contact of contacts) if (contact.deviceId.startsWith(room.hostTag)) ids.add(contact.deviceId);
    }
    return ids;
  }, [nearbyRooms, contacts]);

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
      const nearby = nearbyAvailable === true && nearbyHost ? await ensureNearbyPermission('host') : false;
      await createRoom({ roomName, pinLength, profile: fullProfile, rules: { waitingRoom }, nearby, lan: lanHost });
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

  const joinLan = async (room: LanRoom, roomPin: string) => {
    setError(null);
    try {
      await joinRoom({ hosts: room.hosts, port: room.port, pin: roomPin, name: room.roomName }, fullProfile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo entrar a la sala.');
      throw err;
    }
  };

  const joinNearby = async (room: NearbyRoom, roomPin: string) => {
    setError(null);
    try {
      await joinNearbyRoom(room, roomPin, fullProfile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo entrar a la sala cercana.');
      throw err;
    }
  };

  const joinManual = () => {
    const invite = parseManualInvite(address, pin);
    if (!invite) {
      setError('Escribe la dirección tal como la muestra el anfitrión (por ejemplo 192.168.1.20:43210) y su PIN de 4 o 6 cifras.');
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

  const pickCompanion = (contact: RoomContact) => {
    const room = nearbyRooms.find((r) => r.hostTag && contact.deviceId.startsWith(r.hostTag));
    if (room) {
      setTab('join');
      setSelectRequest({ endpointId: room.endpointId, nonce: Date.now() });
      return;
    }
    onShowToast(`${contact.name.split(/\s+/)[0]} no tiene una sala cerca ahora. Pídele su código QR, o su dirección y PIN.`);
  };

  const disabled = !profileReady || busy !== null;
  // Resumen de las opciones plegadas: lo elegido se reconoce sin abrirlas
  const optionsSummary = [
    `PIN de ${pinLength} cifras`,
    waitingRoom ? 'con sala de espera' : 'sin sala de espera',
    lanAvailable ? (lanHost ? 'visible en esta red' : 'oculta en esta red') : '',
    nearbyAvailable === true && nearbyHost ? 'también por cercanía' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  // Con cámara, el QR es la forma principal y la dirección y el PIN quedan plegados
  const manualVisible = !canScan || manualOpen;
  // Suave (ADR 021): la tarjeta de identidad repite el papel tapiz, como la tarjeta del día del Horario
  const echo = useWallpaperEcho();
  const identitySurface = echoSurface(echo, `${CARD_SURFACE_CLASS} p-3`);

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
            <span className={`block truncate font-bold ${echo ? 'text-lg leading-tight' : 'text-base text-[var(--color-md-on-surface)]'}`}>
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

        {contacts.length > 0 && (
          <div className={`${CARD_SURFACE_CLASS} p-3`}>
            <SavedCompanionsRow contacts={contacts} nearbyIds={nearbyIds} onPick={pickCompanion} onShowToast={onShowToast} />
          </div>
        )}

      </div>

      {/* Acciones (PC: derecha) */}
      <section className={`${CARD_SURFACE_CLASS} p-3 sm:p-4 lg:col-start-2 lg:row-span-2 lg:row-start-1`} aria-label="Unirse o crear una sala">
        <SegmentedControl
          tone="tonal"
          ariaLabel="Unirse o crear una sala"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'join', label: 'Unirse a sala', icon: <LogIn className="h-4 w-4" /> },
            { value: 'create', label: 'Crear sala', icon: <DoorOpen className="h-4 w-4" /> },
          ]}
        />

        {tab === 'join' ? (
          <div className="mt-3 space-y-3">
            {lanAvailable && <LanRoomsCard disabled={disabled} joining={busy === 'guest'} contacts={contacts} onRejoin={rejoinLan} onJoin={joinLan} />}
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
            {canScan && !manualOpen && (
              <button type="button" className={`${ROOM_TEXT_BUTTON} w-full`} onClick={() => setManualOpen(true)}>
                <KeyRound aria-hidden="true" />
                Escribir la dirección y el PIN
              </button>
            )}
            {manualVisible && (
              <div>
                <p className="text-xs font-bold text-[var(--color-md-on-surface-variant)]">Dirección y PIN del anfitrión</p>
                <div className="mt-1 flex gap-2">
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value.replace(/[^\d.:]/g, '').slice(0, 21))}
                    placeholder="192.168.1.20:43210"
                    aria-label="Dirección del anfitrión"
                    inputMode="decimal"
                    autoComplete="off"
                    className={`${ROOM_INPUT_INLINE} min-w-0 flex-1 py-2.5 font-mono`}
                  />
                  <input
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="PIN"
                    aria-label="PIN"
                    inputMode="numeric"
                    autoComplete="off"
                    className={`${ROOM_INPUT_INLINE} w-24 shrink-0 py-2.5 font-mono tracking-[0.2em]`}
                  />
                </div>
                <button
                  type="button"
                  className={`${canScan ? ROOM_TONAL_BUTTON : ROOM_FILLED_BUTTON} mt-2 w-full`}
                  disabled={disabled || !address || pin.length < 4}
                  onClick={joinManual}
                >
                  {busy === 'guest' ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
                  {busy === 'guest' ? 'Entrando…' : 'Entrar con PIN'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--color-md-on-surface-variant)]" htmlFor="room-name">
                Nombre de la sala
              </label>
              <input id="room-name" value={roomName} onChange={(e) => setRoomName(e.target.value.slice(0, 60))} className={`${ROOM_INPUT} mt-1 py-2.5`} />
            </div>
            <Disclosure
              title="Opciones de la sala"
              summary={optionsSummary}
              icon={<SlidersHorizontal />}
              open={optionsOpen}
              onToggle={() => setOptionsOpen((value) => !value)}
              className="-mx-1 bg-[var(--color-md-surface-container-high)]"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3 px-1">
                  <span className="text-xs font-bold text-[var(--color-md-on-surface-variant)]">PIN de acceso</span>
                  <SegmentedControl
                    className="w-44"
                    tone="tonal"
                    ariaLabel="Largo del PIN"
                    value={pinLength}
                    onChange={setPinLength}
                    options={[
                      { icon: <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 4, label: '4 cifras' },
                      { icon: <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 6, label: '6 cifras' },
                    ]}
                  />
                </div>
                <ToggleRow title="Sala de espera" description="Apruebas a cada persona antes de que entre" checked={waitingRoom} onChange={setWaitingRoom} />
                {lanAvailable && (
                  <ToggleRow title="Visible en esta red" description="Aparece en «Salas en esta red» y quien salió puede pedir volver" checked={lanHost} onChange={setLanHost} />
                )}
                {nearbyAvailable === true && (
                  <ToggleRow title="También por cercanía" description="Bluetooth, para teléfonos Android sin tu wifi" checked={nearbyHost} onChange={setNearbyHost} />
                )}
              </div>
            </Disclosure>
            <button type="button" className={`${ROOM_FILLED_BUTTON} w-full`} disabled={disabled} onClick={() => void create()}>
              {busy === 'host' ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <DoorOpen aria-hidden="true" />}
              {busy === 'host' ? 'Abriendo la sala…' : 'Abrir sala'}
            </button>
          </div>
        )}

        {error && (
          <AlertBanner tone="error" className="mt-3">
            {error}
          </AlertBanner>
        )}

        <p className="mt-3 flex items-start gap-2 px-1 text-xs text-[var(--color-md-on-surface-variant)]">
          <Wifi className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Todos en la misma red wifi o en el punto de acceso del anfitrión. Todo viaja cifrado con el PIN de la sala.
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

const ToggleRow: React.FC<{ title: string; description: string; checked: boolean; onChange: (value: boolean) => void }> = ({ title, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--color-md-surface-container-high)] px-3 py-2.5">
    <span className="min-w-0">
      <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">{title}</span>
      <span className="block text-xs text-[var(--color-md-on-surface-variant)]">{description}</span>
    </span>
    <M3Switch checked={checked} onChange={onChange} label={title} />
  </div>
);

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
          <span className="block truncate text-base font-bold text-[var(--color-md-on-surface)]">{name}</span>
          <span className="block text-xs text-[var(--color-md-on-surface-variant)]">{hasProfileName ? 'De Ajustes, en Mi perfil' : 'Aún no pusiste tu nombre en Mi perfil'}</span>
        </span>
      </div>
      <button type="button" className={`hit-44 ${ROOM_TONAL_BUTTON} mt-3 min-h-10 w-full justify-center px-3`} onClick={onOpenProfile}>
        <UserRound aria-hidden="true" />
        Cambiar nombre y foto en Mi perfil
      </button>
      <p className="mt-3 text-xs font-bold text-[var(--color-md-on-surface-variant)]">{photo ? 'Color del borde' : 'Color'}</p>
      <div className="mt-1 grid max-w-sm grid-cols-8 gap-1.5" role="radiogroup" aria-label="Color de tu avatar">
        {ROOM_PROFILE_COLORS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={color === option}
            aria-label={`Color ${option}`}
            onClick={() => setColor(option)}
            className="flex aspect-square w-full max-w-9 items-center justify-center justify-self-center rounded-full ring-offset-2 ring-offset-[var(--color-md-surface-container)] transition-transform active:scale-95 aria-checked:ring-2 aria-checked:ring-[var(--color-md-primary)]"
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
