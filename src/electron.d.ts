export interface ElectronDocumentOpenOptions {
  fileName: string;
  base64Data: string;
  mimeType?: string;
}

export interface ElectronDocumentOpenResult {
  success: boolean;
  filePath?: string;
  error?: string;
}

/** Recordatorio semanal que el proceso principal de Electron dispara a su hora (también con la ventana cerrada). */
export interface ElectronReminder {
  id: number;
  /** 1 = lunes … 7 = domingo (como ScheduleSlot.dayOfWeek). */
  weekday: number;
  hour: number;
  minute: number;
  title: string;
  body: string;
  /** La interfaz reproduce el tono elegido (el aviso de Windows sale en silencio). */
  playTone: boolean;
  /** Tono de su sección (Horario o Agenda); sin él, el del Horario. */
  tone?: string;
  /** Grabación propia del evento (id de AgendaSound): la interfaz la reproduce en vez del tono. */
  sound?: string;
  /** Ícono de la materia como PNG (data URL); sin él, el aviso usa el ícono de la app. */
  icon?: string;
  /** Aviso de un solo día ("YYYY-MM-DD", agenda); sin él se repite cada semana en `weekday`. */
  date?: string;
  /** Días ("YYYY-MM-DD") en que un aviso semanal no sale: días libres de la agenda. */
  skipDates?: string[];
  /** Evento de la agenda: hacer clic en el aviso abre su ficha. En el resumen del día, 'resumen:hoy'. */
  eventId?: string;
}

export interface ElectronNotificationOptions {
  title: string;
  body: string;
  silent?: boolean;
  /** Evento de la agenda: hacer clic en el aviso abre su ficha. */
  eventId?: string;
}

/** Sesión de transferencia abierta en la PC: lo que el QR le dice al teléfono. */
export interface ElectronTransferSessionInfo {
  port: number;
  /** Direcciones IPv4 privadas de la PC, la más probable primero. */
  hosts: string[];
  /** Token de un solo uso (base64url). */
  token: string;
  pcName: string;
  /** Momento (ms) en que el servidor se cierra solo. */
  expiresAt: number;
}

export type ElectronTransferEvent =
  | { type: 'connected' }
  /** El teléfono subió sus datos (cifrados, en base64). */
  | { type: 'received'; payload: string }
  | { type: 'sent' }
  | { type: 'expired' }
  | { type: 'blocked' }
  | { type: 'error'; message: string };

/** Metadatos enviados en `/agenda-share/v1/hello`. */
export interface ElectronQuickShareMeta {
  kind: 'schedule' | 'agenda_event' | 'subject' | 'contact' | 'note' | 'document' | 'link';
  title: string;
  subtitle?: string;
  fileName?: string;
  mimeType?: string;
  subjectName?: string;
  size: number;
  compressed: boolean;
  chunkSize: number;
  chunks: number;
}

export interface ElectronQuickShareSessionInfo {
  port: number;
  hosts: string[];
  token: string;
  deviceName: string;
  expiresAt: number;
}

export type ElectronQuickShareEvent =
  | { type: 'connected' }
  | { type: 'upload-init'; meta: ElectronQuickShareMeta }
  | { type: 'progress'; index: number; chunks: number }
  | { type: 'sent' }
  | { type: 'received' }
  | { type: 'expired' }
  | { type: 'blocked' }
  | { type: 'error'; message: string };

/** Sala de Intercambio Local: eventos del servidor (anfitrión). Ver electron/roomServer.cjs. */
export type ElectronRoomHostEvent =
  | { type: 'request'; id: string; body: string; remote: string }
  | { type: 'streamOpen'; streamId: string; query: string; remote: string }
  | { type: 'streamClosed'; streamId: string }
  | { type: 'stopped'; reason: string };

/** Sala de Intercambio Local: eventos de la conexión SSE del invitado. */
export type ElectronRoomClientEvent =
  | { type: 'data'; streamId: string; data: string }
  | { type: 'end'; streamId: string; error?: string };

/** Asistentes de IA (MCP, ADR 015): estado y bloque para la configuración de Claude Desktop. */
export interface ElectronMcpStatus {
  /** El estudiante activó la opción (se recuerda entre aperturas). */
  enabled: boolean;
  /** Además permitió modificaciones (crear, editar, borrar, ajustes y navegar). */
  writeEnabled: boolean;
  /** Los cambios se guardan sin preguntar (borrar siempre pregunta). */
  autoApply: boolean;
  /** Permisos por área: cada grupo de herramientas de escritura se puede apagar. */
  areas: ElectronMcpAreas;
  /** El punto de acceso local está abierto ahora. */
  active: boolean;
  /** Por qué no se pudo abrir (p. ej. puerto ocupado). */
  error: string | null;
  /** Puerto en 127.0.0.1 (por defecto 3456). */
  port: number;
  /** Dirección Streamable HTTP: http://127.0.0.1:<puerto>/mcp. */
  url: string;
  /** Token Bearer (se conserva entre aperturas; se puede regenerar). */
  token: string;
  /** Bloque para claude_desktop_config.json (puente stdio). */
  config: { command: string; args: string[]; env: Record<string, string> };
}

export type ElectronMcpArea = 'apuntes' | 'archivos' | 'horario' | 'materias' | 'ajustes';
export type ElectronMcpAreas = Record<ElectronMcpArea, boolean>;

/** Llamada de una herramienta que llega desde el puente MCP. */
export interface ElectronMcpRequest {
  id: string;
  tool: string;
  args: Record<string, unknown>;
  /** El proceso principal ya comprobó el permiso de modificaciones para esta herramienta. */
  allowWrite?: boolean;
  /** ask: preguntar al estudiante · auto: guardar sin preguntar · none: no cambia datos. */
  approval?: 'ask' | 'auto' | 'none';
  /** Permisos actuales (para estado_app). */
  permissions?: { write: boolean; autoApply: boolean; areas?: ElectronMcpAreas };
}

export type ElectronMcpResponse = { id: string; ok: true; result: unknown } | { id: string; ok: false; error: string };

export interface ElectronAPI {
  isElectron: boolean;
  platform: string;
  /**
   * Clic derecho en un elemento que dibuja su propio menú (marca `<html data-own-context-menu>` en su
   * manejador de «contextmenu», sin cancelarlo): llega la palabra mal escrita (o '') y hasta cinco
   * sugerencias del corrector. Devuelve la función para dejar de escuchar.
   */
  onTextContextMenu?: (callback: (info: { misspelledWord: string; suggestions: string[] }) => void) => () => void;
  /** Agrega la palabra al diccionario del corrector. Devuelve false si no es una palabra válida. */
  addWordToDictionary?: (word: string) => Promise<boolean>;
  openDocument: (options: ElectronDocumentOpenOptions) => Promise<ElectronDocumentOpenResult>;
  showNotification: (options: ElectronNotificationOptions) => Promise<boolean>;
  syncReminders: (reminders: ElectronReminder[]) => Promise<{ scheduledCount: number }>;
  /** Clima de ahora en el ícono de la bandeja (texto corto); null lo quita. */
  setTrayWeather?: (text: string | null) => Promise<void>;
  openNotificationSettings: () => Promise<void>;
  getLaunchAtLogin: () => Promise<boolean>;
  setLaunchAtLogin: (enabled: boolean) => Promise<boolean>;
  /** Copia de seguridad automática en Documentos › Agenda Universitaria › Respaldos (guarda las 8 últimas). */
  saveBackupFile: (options: { fileName: string; content: string }) => Promise<{ success: boolean; path: string }>;
  /** Abre el servidor temporal en la red local. `send` entrega `payload` (ya cifrado) al teléfono. */
  startTransfer: (options: { mode: 'receive' | 'send'; payload?: string }) => Promise<ElectronTransferSessionInfo>;
  stopTransfer: () => Promise<void>;
  /** Devuelve la función para dejar de escuchar. */
  onTransferEvent: (callback: (event: ElectronTransferEvent) => void) => () => void;
  /** Intercambio rápido por QR y bloques cifrados (agenda-share://v1, ADR 046). */
  startQuickShare?: (options: { meta: ElectronQuickShareMeta }) => Promise<ElectronQuickShareSessionInfo>;
  startQuickShareReceive?: () => Promise<ElectronQuickShareSessionInfo>;
  stopQuickShare?: () => Promise<void>;
  replyQuickShareChunk?: (payload: { requestId: string; data?: string; error?: string }) => Promise<void>;
  ackQuickShareUploadChunk?: (payload: { requestId: string; error?: string }) => Promise<void>;
  quickShareHttp?: (options: { url: string; method?: 'GET' | 'POST'; token: string; timeoutMs?: number }) => Promise<{ status: number; data: string }>;
  onQuickShareEvent?: (callback: (event: ElectronQuickShareEvent) => void) => () => void;
  onQuickShareChunkRequest?: (callback: (request: { requestId: string; index: number }) => void) => () => void;
  onQuickShareUploadChunk?: (callback: (request: { requestId: string; index: number; data: string }) => void) => () => void;
  /** Devuelve la función para dejar de escuchar. */
  /** Avisa que salió un recordatorio, con el tono de su sección y, si tiene, la grabación propia. */
  onReminderFired: (callback: (tone?: string, sound?: string) => void) => () => void;
  /** Clic en un aviso de un evento de la agenda: abrir su ficha. */
  onOpenAgendaEvent?: (callback: (eventId: string) => void) => () => void;
  /** Descarga el instalador y comprueba su SHA-256 (rechaza enlaces fuera de los releases del repositorio). */
  downloadUpdate: (options: { url: string; sha256: string }) => Promise<{ success: boolean }>;
  /** Abre el asistente de instalación (modo actualización) y cierra la app mientras se instala. */
  installUpdate: () => Promise<{ success: boolean }>;
  /** Progreso 0-100 (o -1 si el servidor no informa el tamaño). Devuelve la función para dejar de escuchar. */
  onUpdateProgress: (callback: (percent: number) => void) => () => void;
  /** Sala local (anfitrión): abre el servidor en la red local y reenvía peticiones y conexiones SSE. */
  roomHostStart: () => Promise<{ port: number; hosts: string[] }>;
  roomHostStop: () => Promise<void>;
  roomHostRespond: (options: { id: string; status: number; body: string }) => Promise<void>;
  roomHostPush: (options: { streamId: string; data: string }) => Promise<void>;
  roomHostCloseStream: (options: { streamId: string }) => Promise<void>;
  onRoomHostEvent: (callback: (event: ElectronRoomHostEvent) => void) => () => void;
  /** Sala local (invitado): HTTP y SSE desde el proceso principal (la interfaz no puede abrir http:// de la red). */
  roomClientRequest: (options: { url: string; body: string; timeoutMs: number }) => Promise<{ status: number; body: string }>;
  /** streamId lo elige la interfaz: así ningún evento llega antes de saber a qué conexión pertenece. */
  roomClientOpenStream: (options: { url: string; streamId: string }) => Promise<void>;
  roomClientCloseStream: (options: { streamId: string }) => Promise<void>;
  /** Salas en esta red: anuncia la sala por UDP (null = dejar de anunciar). */
  roomLanBeacon: (payload: string | null) => Promise<void>;
  roomLanDiscovery: (enabled: boolean) => Promise<void>;
  /** Un anuncio recibido (sin interpretar: lo valida parseLanBeacon). Devuelve la función para dejar de escuchar. */
  onRoomLanFound: (callback: (room: { ip: string; payload: string }) => void) => () => void;
  onRoomClientEvent: (callback: (event: ElectronRoomClientEvent) => void) => () => void;
  /** Aviso de la Sala Local (solo si la ventana no está a la vista). true = se mostró. */
  roomNotify: (options: { title: string; body: string; chat?: string }) => Promise<boolean>;
  /** Clic en un aviso de la sala: abrir la sala (y el chat privado si viene). */
  onRoomOpen: (callback: (payload: { chat: string | null }) => void) => () => void;
  /** Campus virtual: calendario iCal del enlace de exportación. El texto va vacío si no es un calendario. */
  campusDownload?: (url: string) => Promise<{ status: number; text: string }>;
  /** Campus virtual: abre la página del campus para iniciar sesión y devuelve los cursos (fechas en segundos). */
  /** `eventIds`: ids de actividades ya conocidas (del .ics) para leer su página. */
  campusLogin?: (base: string, eventIds: number[]) => Promise<ElectronCampusLoginResult>;
  mcpGetStatus: () => Promise<ElectronMcpStatus>;
  mcpSetEnabled: (enabled: boolean) => Promise<ElectronMcpStatus>;
  mcpSetWriteEnabled: (enabled: boolean) => Promise<ElectronMcpStatus>;
  mcpSetAutoApply: (enabled: boolean) => Promise<ElectronMcpStatus>;
  mcpSetArea: (area: ElectronMcpArea, enabled: boolean) => Promise<ElectronMcpStatus>;
  /** Rechaza si el puerto no está entre 1024 y 65535. */
  mcpSetPort: (port: number) => Promise<ElectronMcpStatus>;
  mcpRegenerateToken: () => Promise<ElectronMcpStatus>;
  mcpRespond: (response: ElectronMcpResponse) => Promise<void>;
  /** Devuelve la función para dejar de escuchar. */
  onMcpRequest: (callback: (request: ElectronMcpRequest) => void) => () => void;
  /** Devuelve la función para dejar de escuchar. */
  onMcpCancel: (callback: (payload: { id: string }) => void) => () => void;
}

export type ElectronCampusLoginResult =
  | {
      status: 'ok';
      courses: { name: string; code: string; startDate: number; endDate: number }[];
      /** Calendario del semestre; vacío si el campus no lo entrega. */
      events: { id: number; name: string; start: number; type: string; course: string; description: string; url?: string }[];
      /** Enunciado (HTML del campus, se convierte a texto) y archivos y enlaces de cada actividad. */
      pages: { url: string; html: string; links: { name: string; url: string; kind: 'file' | 'link' }[] }[];
      /** Dirección del campus sin «https://», como en los UID del .ics. */
      uidHost: string;
    }
  /** 'closed': el estudiante cerró la ventana. 'unsupported': el campus no entrega la lista. */
  | { status: 'closed' | 'unsupported' | 'unreachable' };

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
