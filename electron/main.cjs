const { app, BrowserWindow, shell, ipcMain, Notification, Tray, Menu, nativeImage, dialog, session, powerMonitor, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile, spawn } = require('child_process');
const { openCampusLogin } = require('./campusLogin.cjs');

const isDev = process.env.NODE_ENV === 'development';

/** Mismo id que el instalador (appId de electron-builder): Windows agrupa los avisos bajo él. */
const APP_USER_MODEL_ID = 'com.agenda.universitaria';
const APP_NAME = 'Agenda Universitaria';
/** Arranque con Windows: la app empieza oculta en la bandeja, lista para avisar de las clases. */
const START_HIDDEN_ARG = '--hidden';

// Garantizar una única instancia de la aplicación
const gotTheLock = app.requestSingleInstanceLock();

let mainWindow = null;
let tray = null;
let isQuitting = false;

// Ruta del ícono adaptada a desarrollo (public/) y producción empaquetada (dist/)
const iconPath = isDev
  ? path.join(__dirname, '../public/pwa-512x512.png')
  : path.join(__dirname, '../dist/pwa-512x512.png');

const DEV_SERVER_ORIGIN = 'http://localhost:5173';
const DIST_DIR = path.join(__dirname, '../dist');
const EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

// Debe coincidir con el atributo accept de los selectores de documentos (DocumentLinkForm,
// SubjectDocumentsModal). Cualquier otra extensión (.exe, .bat, .lnk, .hta, .svg...) se rechaza
// porque shell.openPath la ejecutaría con su programa asociado.
const OPENABLE_DOCUMENT_EXTENSIONS = new Set([
  '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt',
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.heic',
]);

function parseUrl(url) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function isAppUrl(url) {
  const parsed = parseUrl(url);
  if (!parsed) return false;
  if (isDev && parsed.origin === DEV_SERVER_ORIGIN) return true;
  if (parsed.protocol !== 'file:') return false;
  const relative = path.relative(DIST_DIR, decodeURIComponent(parsed.pathname).replace(/^\/([A-Za-z]:)/, '$1'));
  return !relative.startsWith('..') && !path.isAbsolute(relative);
}

function openExternalIfSafe(url) {
  const parsed = parseUrl(url);
  if (parsed && EXTERNAL_PROTOCOLS.has(parsed.protocol)) {
    shell.openExternal(parsed.toString());
  }
}

function appIcon(size) {
  if (!fs.existsSync(iconPath)) return undefined;
  const image = nativeImage.createFromPath(iconPath);
  return size ? image.resize({ width: size, height: size, quality: 'best' }) : image;
}

/** Ruta del ejecutable real: en la versión portable, el .exe que abrió el usuario (no la copia temporal). */
function launcherPath() {
  return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
}

function showMainWindow() {
  if (!mainWindow) {
    createWindow(true);
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

/* ------------------------------------------------------------------------------------------------
 * Permisos (como en Android): la app pregunta antes de enviar notificaciones. La decisión se guarda
 * en la carpeta de datos de la app y se puede cambiar volviendo a activarlas en Ajustes.
 * ---------------------------------------------------------------------------------------------- */
const permissionsFile = () => path.join(app.getPath('userData'), 'desktop-permissions.json');

function readPermissions() {
  try {
    return JSON.parse(fs.readFileSync(permissionsFile(), 'utf8'));
  } catch {
    return {};
  }
}

function savePermission(name, value) {
  const current = readPermissions();
  current[name] = value;
  try {
    fs.writeFileSync(permissionsFile(), JSON.stringify(current, null, 2));
  } catch (err) {
    console.warn('No se pudo guardar el permiso:', err);
  }
}

let pendingNotificationQuestion = null;

async function askNotificationPermission() {
  // Si llegan varias solicitudes a la vez, una sola pregunta
  if (pendingNotificationQuestion) return pendingNotificationQuestion;
  pendingNotificationQuestion = (async () => {
    const { response } = await dialog.showMessageBox(mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined, {
      type: 'question',
      title: APP_NAME,
      message: '¿Permitir que Agenda Universitaria te envíe notificaciones?',
      detail:
        'Te avisará 15 minutos antes y al inicio de cada clase. Al cerrar la ventana, la app sigue en la bandeja del sistema (junto al reloj) para poder avisarte.\n\nPuedes cambiarlo cuando quieras en Ajustes → Notificaciones.',
      buttons: ['Permitir', 'No permitir'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
      icon: appIcon(64),
    });
    const granted = response === 0;
    savePermission('notifications', granted ? 'granted' : 'denied');
    return granted;
  })();
  try {
    return await pendingNotificationQuestion;
  } finally {
    pendingNotificationQuestion = null;
  }
}

function setupPermissions() {
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler((_wc, permission) => {
    if (permission === 'notifications') return readPermissions().notifications === 'granted';
    return true;
  });
  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    if (permission !== 'notifications') {
      callback(true);
      return;
    }
    if (readPermissions().notifications === 'granted') {
      callback(true);
      return;
    }
    // Solo se llega aquí cuando el estudiante activa las notificaciones o pide una de prueba
    askNotificationPermission().then(callback, () => callback(false));
  });
}

/**
 * Nombre e ícono con los que Windows muestra los avisos de la versión portable (que no instala
 * accesos directos). Es la forma documentada para apps sin instalador: una clave en HKCU.
 */
function registerToastIdentity() {
  if (process.platform !== 'win32' || isDev) return;
  try {
    const iconCopy = path.join(app.getPath('userData'), 'notification-icon.png');
    const icon = appIcon(256);
    if (icon) fs.writeFileSync(iconCopy, icon.toPNG());
    const key = `HKCU\\Software\\Classes\\AppUserModelId\\${APP_USER_MODEL_ID}`;
    execFile('reg', ['add', key, '/v', 'DisplayName', '/t', 'REG_SZ', '/d', APP_NAME, '/f'], { windowsHide: true }, () => undefined);
    if (icon) {
      execFile('reg', ['add', key, '/v', 'IconUri', '/t', 'REG_SZ', '/d', iconCopy, '/f'], { windowsHide: true }, () => undefined);
    }
  } catch (err) {
    console.warn('No se pudo registrar el nombre de los avisos:', err);
  }
}

/* ------------------------------------------------------------------------------------------------
 * Recordatorios de clase en el escritorio: la interfaz envía la lista semanal y este proceso la
 * revisa cada 15 s, también con la ventana cerrada (la app vive en la bandeja).
 * ---------------------------------------------------------------------------------------------- */
let reminders = [];
const firedReminders = new Set();

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidReminder(r) {
  return (
    r &&
    Number.isInteger(r.id) &&
    (r.date === undefined || (typeof r.date === 'string' && DATE_KEY_PATTERN.test(r.date))) &&
    (r.skipDates === undefined || (Array.isArray(r.skipDates) && r.skipDates.length <= 400 && r.skipDates.every((d) => typeof d === 'string' && DATE_KEY_PATTERN.test(d)))) &&
    Number.isInteger(r.weekday) && r.weekday >= 1 && r.weekday <= 7 &&
    Number.isInteger(r.hour) && r.hour >= 0 && r.hour <= 23 &&
    Number.isInteger(r.minute) && r.minute >= 0 && r.minute <= 59 &&
    typeof r.title === 'string' && typeof r.body === 'string'
  );
}

/** Ícono de una materia que envía la interfaz: solo PNG en data URL y de tamaño razonable. */
const REMINDER_ICON_PATTERN = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
const MAX_REMINDER_ICON_CHARS = 200000;

function reminderIcon(icon) {
  if (typeof icon !== 'string' || icon.length > MAX_REMINDER_ICON_CHARS || !REMINDER_ICON_PATTERN.test(icon)) return null;
  const image = nativeImage.createFromDataURL(icon);
  return image.isEmpty() ? null : image;
}

/** Id de un evento de la agenda que llega con un aviso (los del campus llevan «@» y puntos). */
const AGENDA_EVENT_ID_PATTERN = /^[\w.@:-]{1,200}$/;

function showToast({ title, body, silent, icon, eventId }) {
  if (!Notification.isSupported()) return false;
  // El ícono de la materia del recordatorio; si no hay (o no es válido), el de la app
  const toast = new Notification({ title, body, silent: Boolean(silent), icon: reminderIcon(icon) || appIcon(256) });
  const openEvent = typeof eventId === 'string' && AGENDA_EVENT_ID_PATTERN.test(eventId) ? eventId : null;
  toast.on('click', () => {
    showMainWindow();
    // Un evento de la agenda: la interfaz abre su ficha
    if (openEvent && mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('open-agenda-event', openEvent);
  });
  toast.show();
  return true;
}

function checkReminders() {
  if (reminders.length === 0 || readPermissions().notifications !== 'granted') return;
  const now = new Date();
  const weekday = now.getDay() === 0 ? 7 : now.getDay(); // 1 = lunes … 7 = domingo (como en la app)
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  for (const reminder of reminders) {
    if (reminder.hour !== now.getHours() || reminder.minute !== now.getMinutes()) continue;
    // Con fecha (agenda): solo ese día. Sin fecha (clases): cada semana, menos los días libres
    if (reminder.date ? reminder.date !== dateKey : reminder.weekday !== weekday) continue;
    if (reminder.skipDates && reminder.skipDates.includes(dateKey)) continue;
    const key = `${reminder.id}@${dateKey}`;
    if (firedReminders.has(key)) continue;
    firedReminders.add(key);
    // El tono elegido lo reproduce la interfaz (Windows solo tiene su sonido genérico)
    showToast({ title: reminder.title, body: reminder.body, silent: reminder.playTone, icon: reminder.icon, eventId: reminder.eventId });
    if (reminder.playTone && mainWindow && !mainWindow.isDestroyed()) {
      // El tono de su sección (Horario o Agenda); solo nombres de tono simples
      const tone = typeof reminder.tone === 'string' && /^[a-z0-9_]{1,40}$/.test(reminder.tone) ? reminder.tone : undefined;
      // La grabación del estudiante (ADR 051): solo viaja su id, el audio lo tiene la interfaz
      const sound = typeof reminder.sound === 'string' && AGENDA_EVENT_ID_PATTERN.test(reminder.sound) ? reminder.sound : undefined;
      mainWindow.webContents.send('reminder-fired', tone, sound);
    }
  }
  // Limpieza: solo interesan las claves de hoy
  if (firedReminders.size > 500) {
    for (const key of firedReminders) if (!key.endsWith(`@${dateKey}`)) firedReminders.delete(key);
  }
}

ipcMain.handle('sync-reminders', (_event, list) => {
  reminders = Array.isArray(list) ? list.filter(isValidReminder).slice(0, 500) : [];
  return { scheduledCount: reminders.length };
});

ipcMain.handle('show-notification', (_event, options) => {
  if (!options || typeof options.title !== 'string' || typeof options.body !== 'string') return false;
  if (readPermissions().notifications !== 'granted') return false;
  return showToast({ title: options.title.slice(0, 200), body: options.body.slice(0, 500), silent: options.silent, eventId: options.eventId });
});

ipcMain.handle('open-notification-settings', () => shell.openExternal('ms-settings:notifications'));

/* ------------------------------------------------------------------------------------------------
 * Copia de seguridad automática (semanal, la decide la interfaz): se guarda en
 * Documentos › Agenda Universitaria › Respaldos y se conservan las 8 más recientes.
 * ---------------------------------------------------------------------------------------------- */
// Copia de solo datos («backup») o completa («copia_completa», desde 1.7.11.13: antes se rechazaba aquí)
const BACKUP_FILE_PATTERN = /^agenda_universitaria_(?:backup|copia_completa)_[0-9-]+\.json$/;
const MAX_BACKUP_CHARS = 300 * 1024 * 1024;
const KEPT_BACKUPS = 8;

ipcMain.handle('save-backup-file', (_event, options) => {
  const fileName = options && options.fileName;
  const content = options && options.content;
  if (typeof fileName !== 'string' || !BACKUP_FILE_PATTERN.test(fileName) || typeof content !== 'string' || content.length > MAX_BACKUP_CHARS) {
    throw new Error('Copia de seguridad no válida.');
  }
  const dir = path.join(app.getPath('documents'), 'Agenda Universitaria', 'Respaldos');
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, fileName);
  fs.writeFileSync(target, content, 'utf8');
  // Solo las más recientes: una por semana, unos dos meses de historial
  const backups = fs
    .readdirSync(dir)
    .filter((name) => BACKUP_FILE_PATTERN.test(name))
    .map((name) => ({ name, time: fs.statSync(path.join(dir, name)).mtimeMs }))
    .sort((a, b) => b.time - a.time);
  for (const old of backups.slice(KEPT_BACKUPS)) {
    try {
      fs.rmSync(path.join(dir, old.name), { force: true });
    } catch {
      // Si un archivo está en uso, se intentará en la próxima copia
    }
  }
  return { success: true, path: target };
});

/* ----------------------------------------------------------------------------------------------
 * Pasar datos con el teléfono por la red local (código QR). Ver transferServer.cjs.
 * ---------------------------------------------------------------------------------------------- */
const { createTransferSession } = require('./transferServer.cjs');
const MAX_TRANSFER_CHARS = 512 * 1024 * 1024;
let transferSession = null;

function stopTransferSession() {
  if (transferSession) {
    transferSession.stop();
    transferSession = null;
  }
}

ipcMain.handle('transfer-start', async (event, options) => {
  stopTransferSession();
  const mode = options && options.mode === 'send' ? 'send' : 'receive';
  const payload = mode === 'send' ? options && options.payload : undefined;
  if (mode === 'send' && (typeof payload !== 'string' || payload.length === 0 || payload.length > MAX_TRANSFER_CHARS)) {
    throw new Error('No hay datos válidos para enviar.');
  }
  const sender = event.sender;
  let session = null;
  session = await createTransferSession({
    mode,
    payload,
    onEvent: (transferEvent) => {
      if (!sender.isDestroyed()) sender.send('transfer-event', transferEvent);
      if (transferEvent.type !== 'connected' && transferSession === session) transferSession = null;
    },
  });
  transferSession = session;
  return session.info;
});

ipcMain.handle('transfer-stop', () => stopTransferSession());

/* ----------------------------------------------------------------------------------------------
 * Intercambio rápido por bloques cifrados (agenda-share://v1, ADR 046). Ver quickShareServer.cjs.
 * ---------------------------------------------------------------------------------------------- */
const { createQuickShareSession, createQuickShareReceiveSession, quickShareHttpRequest } = require('./quickShareServer.cjs');
let quickShareSession = null;
const pendingQuickShareChunks = new Map();
const pendingQuickShareUploadAcks = new Map();
let quickShareSeq = 0;

function stopQuickShareSession() {
  for (const [, waiter] of pendingQuickShareChunks) {
    waiter.reject(new Error('session-closed'));
  }
  pendingQuickShareChunks.clear();
  for (const [, waiter] of pendingQuickShareUploadAcks) {
    waiter.reject(new Error('session-closed'));
  }
  pendingQuickShareUploadAcks.clear();
  if (quickShareSession) {
    quickShareSession.stop();
    quickShareSession = null;
  }
}

ipcMain.handle('quick-share-start-receive', async (event) => {
  stopQuickShareSession();
  const sender = event.sender;
  let session = null;
  session = await createQuickShareReceiveSession({
    onInit: (meta) => {
      if (!sender.isDestroyed()) sender.send('quick-share-event', { type: 'upload-init', meta });
    },
    onChunk: (index, data) =>
      new Promise((resolve, reject) => {
        if (sender.isDestroyed()) {
          reject(new Error('window-destroyed'));
          return;
        }
        const requestId = `qs-up-${++quickShareSeq}`;
        pendingQuickShareUploadAcks.set(requestId, { resolve, reject });
        sender.send('quick-share-upload-chunk', { requestId, index, data });
      }),
    onEvent: (qsEvent) => {
      if (!sender.isDestroyed()) sender.send('quick-share-event', qsEvent);
      if (qsEvent.type !== 'connected' && qsEvent.type !== 'progress' && quickShareSession === session) {
        stopQuickShareSession();
      }
    },
  });
  quickShareSession = session;
  return session.info;
});

ipcMain.handle('quick-share-upload-chunk-ack', (_event, payload) => {
  const requestId = payload && typeof payload.requestId === 'string' ? payload.requestId : '';
  const waiter = pendingQuickShareUploadAcks.get(requestId);
  if (!waiter) return;
  pendingQuickShareUploadAcks.delete(requestId);
  if (payload && payload.error) {
    waiter.reject(new Error(String(payload.error)));
  } else {
    waiter.resolve();
  }
});

ipcMain.handle('quick-share-start', async (event, options) => {
  stopQuickShareSession();
  const sender = event.sender;
  let session = null;
  session = await createQuickShareSession({
    meta: options && options.meta,
    requestChunk: (index) =>
      new Promise((resolve, reject) => {
        if (sender.isDestroyed()) {
          reject(new Error('window-destroyed'));
          return;
        }
        const requestId = `qs-${++quickShareSeq}`;
        pendingQuickShareChunks.set(requestId, { resolve, reject });
        sender.send('quick-share-chunk-request', { requestId, index });
      }),
    onEvent: (qsEvent) => {
      if (!sender.isDestroyed()) sender.send('quick-share-event', qsEvent);
      if (qsEvent.type !== 'connected' && qsEvent.type !== 'progress' && quickShareSession === session) {
        stopQuickShareSession();
      }
    },
  });
  quickShareSession = session;
  return session.info;
});

ipcMain.handle('quick-share-stop', () => stopQuickShareSession());

ipcMain.handle('quick-share-chunk-reply', (_event, payload) => {
  const requestId = payload && typeof payload.requestId === 'string' ? payload.requestId : '';
  const waiter = pendingQuickShareChunks.get(requestId);
  if (!waiter) return;
  pendingQuickShareChunks.delete(requestId);
  if (payload && typeof payload.data === 'string' && payload.data.length > 0 && payload.data.length <= 2 * 1024 * 1024) {
    waiter.resolve(payload.data);
  } else {
    waiter.reject(new Error((payload && payload.error) || 'chunk-error'));
  }
});

ipcMain.handle('quick-share-http', async (_event, options) => {
  if (!options || typeof options !== 'object') throw new Error('Solicitud no válida.');
  return quickShareHttpRequest({
    url: options.url,
    method: options.method,
    token: options.token,
    timeoutMs: options.timeoutMs,
  });
});

/* ----------------------------------------------------------------------------------------------
 * Sala de Intercambio Local. Ver roomServer.cjs: este proceso solo reenvía; la sala vive en la interfaz.
 * ---------------------------------------------------------------------------------------------- */
const { createRoomHost, createRoomClient, clientRequest: roomClientRequest } = require('./roomServer.cjs');
let roomHost = null;
let roomClient = null;

function stopRoomHost() {
  if (roomHost) {
    roomHost.stop();
    roomHost = null;
  }
}

ipcMain.handle('room-host-start', async (event) => {
  stopRoomHost();
  const sender = event.sender;
  let host = null;
  host = await createRoomHost((roomEvent) => {
    if (!sender.isDestroyed()) sender.send('room-host-event', roomEvent);
    if (roomEvent.type === 'stopped' && roomHost === host) roomHost = null;
  });
  roomHost = host;
  // Si se cierra o recarga la ventana, la sala se apaga con ella
  sender.once('destroyed', () => {
    if (roomHost === host) stopRoomHost();
  });
  return host.info;
});
ipcMain.handle('room-host-stop', () => stopRoomHost());
ipcMain.handle('room-host-respond', (_event, o) => roomHost && o && roomHost.respond(String(o.id), Number(o.status), String(o.body)));
ipcMain.handle('room-host-push', (_event, o) => roomHost && o && roomHost.push(String(o.streamId), String(o.data)));
ipcMain.handle('room-host-close-stream', (_event, o) => roomHost && o && roomHost.closeStream(String(o.streamId)));

ipcMain.handle('room-client-request', (_event, o) => roomClientRequest(String(o && o.url), String(o && o.body), Number(o && o.timeoutMs)));
ipcMain.handle('room-client-open', (event, o) => {
  const sender = event.sender;
  if (!roomClient) {
    roomClient = createRoomClient((clientEvent) => {
      if (!sender.isDestroyed()) sender.send('room-client-event', clientEvent);
    });
    sender.once('destroyed', () => {
      if (roomClient) roomClient.closeAll();
      roomClient = null;
    });
  }
  roomClient.openStream(String(o && o.url), String(o && o.streamId));
});
ipcMain.handle('room-client-close', (_event, o) => roomClient && o && roomClient.closeStream(String(o.streamId)));

/* Salas en esta red (roomBeacon.cjs): el anfitrión se anuncia por UDP y los invitados escuchan */
const roomBeacon = require('./roomBeacon.cjs');
let lanBeacon = null;
let lanDiscovery = null;

function stopLanBeacon() {
  if (lanBeacon) lanBeacon.stop();
  lanBeacon = null;
}

function stopLanDiscovery() {
  if (lanDiscovery) lanDiscovery.stop();
  lanDiscovery = null;
}

/** payload = texto del anuncio (lo arma la interfaz); null lo apaga. */
ipcMain.handle('room-lan-beacon', (event, payload) => {
  if (typeof payload !== 'string' || payload.length === 0 || payload.length > 1024) {
    stopLanBeacon();
    return;
  }
  if (lanBeacon) {
    lanBeacon.update(payload);
    return;
  }
  lanBeacon = roomBeacon.startBeacon(payload);
  event.sender.once('destroyed', stopLanBeacon);
});

ipcMain.handle('room-lan-discovery', (event, enabled) => {
  if (enabled !== true) {
    stopLanDiscovery();
    return;
  }
  if (lanDiscovery) return;
  const sender = event.sender;
  lanDiscovery = roomBeacon.startDiscovery((room) => {
    if (!sender.isDestroyed()) sender.send('room-lan-found', room);
  });
  sender.once('destroyed', stopLanDiscovery);
});

/**
 * Avisos de la Sala Local con la ventana minimizada, oculta en la bandeja o sin foco: mensajes,
 * chats privados, elementos y el cierre de la sala. Al hacer clic se muestra la ventana y la
 * interfaz abre la sala (o el chat privado). Con la ventana a la vista no se notifica.
 */
ipcMain.handle('room-notify', (_event, o) => {
  if (!o || typeof o.title !== 'string' || typeof o.body !== 'string') return false;
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  const inView = mainWindow.isVisible() && !mainWindow.isMinimized() && mainWindow.isFocused();
  if (inView || !Notification.isSupported()) return false;
  if (readPermissions().notifications !== 'granted') return false;
  const chat = typeof o.chat === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(o.chat) ? o.chat : null;
  const toast = new Notification({ title: o.title.slice(0, 120), body: o.body.slice(0, 300), icon: appIcon(256) });
  toast.on('click', () => {
    showMainWindow();
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('room-open', { chat });
  });
  toast.show();
  return true;
});

/* ----------------------------------------------------------------------------------------------
 * Asistentes de IA (MCP, ADR 015 y ADR 018). Dos formas de conectarse, las dos a este proceso:
 * - Streamable HTTP en http://127.0.0.1:<puerto>/mcp (Antigravity y otros clientes con URL);
 * - stdio: Claude Desktop lanza mcpBridge.cjs, que llama a /mcp/v1/call.
 * Aquí se comprueban los permisos y se reenvía cada herramienta a la ventana, que responde con los
 * repositorios (IndexedDB) y refresca la interfaz al cambiar algo. Desactivado por defecto: se
 * activa en Ajustes → General → Integración MCP (IA).
 * ---------------------------------------------------------------------------------------------- */
const crypto = require('crypto');
const { createMcpEndpoint } = require('./mcpServer.cjs');
const { AREAS, toolKind, toolArea } = require('./mcpProtocol.cjs');
const MCP_DEFAULT_PORT = 3456;
const MCP_READ_TIMEOUT_MS = 15000;
const MCP_EXPORT_TIMEOUT_MS = 30000;
/** Agregar un archivo de hasta 25 MB (leerlo, comprimirlo o guardarlo) puede tardar más que una lectura. */
const MCP_FILE_TIMEOUT_MS = 60000;
/** Lo que espera una pregunta de aprobación en la ventana (2,5 min). */
const MCP_APPROVAL_TIMEOUT_MS = 150000;
const mcpEndpointFile = () => path.join(app.getPath('userData'), 'mcp-endpoint.json');
let mcpEndpoint = null;
/** Por qué no se pudo abrir el punto de acceso (p. ej. puerto ocupado), para Ajustes. */
let mcpError = null;
let mcpRequestSeq = 0;
const mcpPending = new Map();

/** Puerto elegido en Ajustes (1024–65535); por defecto 3456. */
function mcpPort() {
  const port = Number(readPermissions().mcpPort);
  return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : MCP_DEFAULT_PORT;
}

/** Token Bearer (32 bytes en hex). Se guarda para que la configuración del cliente siga sirviendo. */
function mcpToken() {
  const saved = readPermissions().mcpToken;
  if (typeof saved === 'string' && /^[0-9a-f]{64}$/.test(saved)) return saved;
  const token = crypto.randomBytes(32).toString('hex');
  savePermission('mcpToken', token);
  return token;
}

/** Permisos por área (Ajustes → Integración MCP): encendidos salvo que el estudiante apague uno. */
function mcpAreas() {
  const saved = readPermissions().mcpAreas;
  return Object.fromEntries(Object.keys(AREAS).map((area) => [area, !(saved && saved[area] === false)]));
}

/**
 * Herramientas que traen un archivo de esta computadora (filePath). El proceso principal lo valida
 * y lo lee; a la ventana solo llega su contenido (nunca la ruta), que allí se procesa como siempre.
 */
const MB = 1024 * 1024;
const LOCAL_FILE_RULES = {
  agregar_imagen_apunte: { label: 'imagen', max: 10 * MB, types: { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } },
  agregar_audio_apunte: { label: 'audio', max: 25 * MB, types: { webm: 'audio/webm', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' } },
  agregar_archivo_biblioteca: {
    label: 'archivo',
    max: 25 * MB,
    types: {
      pdf: 'application/pdf',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      txt: 'text/plain',
      md: 'text/markdown',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
    },
  },
};

/** Firma de los primeros bytes de una imagen: que el contenido sea de verdad lo que dice la extensión. */
function imageSignatureMatches(mime, buffer) {
  if (mime === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === 'image/webp') return buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP';
  if (mime === 'image/gif') return buffer.subarray(0, 4).toString('latin1') === 'GIF8';
  return true;
}

/** Valida y lee el filePath de la petición; devuelve los argumentos con el contenido en vez de la ruta. */
function readMcpLocalFile(tool, args) {
  const rules = LOCAL_FILE_RULES[tool];
  const filePath = args && args.filePath;
  if (typeof filePath !== 'string' || !filePath.trim()) throw new Error('Falta «filePath» (ruta absoluta del archivo).');
  if (!path.isAbsolute(filePath)) throw new Error('«filePath» debe ser una ruta absoluta, por ejemplo C:\\Users\\…\\foto.png.');
  const resolved = path.resolve(filePath);
  const extension = path.extname(resolved).slice(1).toLowerCase();
  const mimeType = rules.types[extension];
  if (!mimeType) throw new Error(`Tipo de ${rules.label} no admitido (.${extension || '?'}). Admitidos: ${Object.keys(rules.types).map((ext) => '.' + ext).join(', ')}.`);
  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch {
    throw new Error(`No existe el archivo ${resolved}.`);
  }
  if (!stat.isFile()) throw new Error(`${resolved} no es un archivo.`);
  if (stat.size === 0) throw new Error('El archivo está vacío.');
  if (stat.size > rules.max) throw new Error(`El ${rules.label} pesa ${(stat.size / MB).toFixed(1)} MB; el máximo es ${rules.max / MB} MB.`);
  const buffer = fs.readFileSync(resolved);
  if (mimeType.startsWith('image/') && !imageSignatureMatches(mimeType, buffer)) throw new Error('El contenido del archivo no corresponde a una imagen de ese tipo.');
  const { filePath: _filePath, ...rest } = args;
  return { ...rest, archivo: { nombre: path.basename(resolved), extension, mimeType, bytes: stat.size, base64: buffer.toString('base64') } };
}

/** Nombre de archivo nuevo en la carpeta (nunca sobrescribe: añade (2), (3)…). */
function uniqueFilePath(folder, fileName) {
  const { name, ext } = path.parse(fileName);
  let candidate = path.join(folder, fileName);
  for (let n = 2; fs.existsSync(candidate); n += 1) candidate = path.join(folder, `${name} (${n})${ext}`);
  return candidate;
}

/** exportar_archivo: copia en %TEMP%\\agenda-universitaria-mcp\\archivos\\ y devuelve la ruta. */
function writeMcpDocument(result) {
  if (!result || !result.dataUrl) return result; // enlace externo: va tal cual
  const { dataUrl, ...meta } = result;
  const match = /^data:[^,]*?(;base64)?,(.*)$/s.exec(dataUrl);
  if (!match) throw new Error('El archivo no se pudo leer.');
  const buffer = match[1] ? Buffer.from(match[2], 'base64') : Buffer.from(decodeURIComponent(match[2]), 'utf8');
  const folder = path.join(app.getPath('temp'), 'agenda-universitaria-mcp', 'archivos');
  fs.mkdirSync(folder, { recursive: true });
  const base = fileSlug(path.parse(meta.nombre || 'archivo').name) || 'archivo';
  const extension = fileSlug(meta.extension || 'bin') || 'bin';
  const target = path.join(folder, `${fileSlug(meta.id) || 'archivo'}-${base}.${extension}`);
  fs.writeFileSync(target, buffer);
  return { ...meta, ruta: target, bytes: buffer.length };
}

/** exportar_respaldo: archivo nuevo (nunca sobrescribe) en la carpeta elegida o en Documentos. */
function writeMcpBackup(result, args) {
  const content = result && result.json;
  if (typeof content !== 'string' || content.length > MAX_BACKUP_CHARS) throw new Error('La copia de seguridad no es válida.');
  const output = args && args.outputPath;
  let folder;
  if (output !== undefined && output !== null && output !== '') {
    if (typeof output !== 'string' || !path.isAbsolute(output)) throw new Error('«outputPath» debe ser la ruta absoluta de una carpeta.');
    folder = path.resolve(output);
    let stat;
    try {
      stat = fs.statSync(folder);
    } catch {
      throw new Error(`No existe la carpeta ${folder}.`);
    }
    if (!stat.isDirectory()) throw new Error(`${folder} no es una carpeta.`);
  } else {
    folder = path.join(app.getPath('documents'), 'Agenda Universitaria', 'Respaldos');
    fs.mkdirSync(folder, { recursive: true });
  }
  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  // Otro nombre que el de la copia automática: su limpieza (8 últimas) no borra estas
  const target = uniqueFilePath(folder, `agenda_universitaria_mcp_${result.scope === 'data' ? 'datos' : 'completa'}_${stamp}.json`);
  fs.writeFileSync(target, content, { encoding: 'utf8', flag: 'wx' });
  return { hecho: true, ruta: target, bytes: Buffer.byteLength(content), tipo: result.scope === 'data' ? 'solo datos' : 'completa' };
}

/** Un cambio espera aprobación: si la ventana no está a la vista, se avisa (sin robar el foco). */
function notifyMcpApproval(tool) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const inView = mainWindow.isVisible() && !mainWindow.isMinimized() && mainWindow.isFocused();
  if (inView) return;
  if (mainWindow.isVisible()) mainWindow.flashFrame(true);
  if (Notification.isSupported() && readPermissions().notifications === 'granted') {
    const toast = new Notification({
      title: 'El asistente de IA quiere hacer un cambio',
      body: `${toolKind(tool) === 'delete' ? 'Pide borrar algo' : 'Pide cambiar tu agenda'}. Abre la agenda para aprobarlo o rechazarlo.`,
      icon: appIcon(256),
    });
    toast.on('click', showMainWindow);
    toast.show();
  } else if (!mainWindow.isVisible()) {
    // En la bandeja y sin permiso de avisos: la única forma de que se vea la pregunta
    showMainWindow();
  }
}

const MEDIA_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
};

/** Parte de nombre de archivo sin tildes ni caracteres raros. */
const fileSlug = (text) =>
  String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 40);

/**
 * exportar_media_apunte: la ventana manda las imágenes y audios del apunte (DataURL, en orden) y aquí
 * se guardan en %TEMP%\agenda-universitaria-mcp\<noteId>\. Al asistente solo le llegan las rutas.
 */
function writeMcpMedia(result) {
  const noteId = String((result && result.noteId) || '');
  const safeId = /^[A-Za-z0-9_-]{1,100}$/.test(noteId) ? noteId : fileSlug(noteId) || 'apunte';
  const folder = path.join(app.getPath('temp'), 'agenda-universitaria-mcp', safeId);
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  const items = Array.isArray(result && result.items) ? result.items : [];
  const archivos = items.map((item) => {
    const { dataUrl, ...meta } = item || {};
    const match = typeof dataUrl === 'string' ? /^data:([\w.+-]+\/[\w.+-]+)((?:;[^,;]*)*?),(.*)$/s.exec(dataUrl) : null;
    if (!match) return { ...meta, ruta: null, nota: 'Esta imagen no está guardada dentro del apunte (es un enlace): no se pudo exportar.' };
    const mime = match[1].toLowerCase();
    const buffer = match[2].includes(';base64') ? Buffer.from(match[3], 'base64') : Buffer.from(decodeURIComponent(match[3]), 'utf8');
    const extension = MEDIA_EXTENSIONS[mime] || 'bin';
    const index = String(meta.index || 0).padStart(2, '0');
    const name = fileSlug(meta.nombre || meta.alt) || meta.tipo || 'archivo';
    const file = path.join(folder, `${index}-${meta.tipo || 'archivo'}-${name}.${extension}`);
    fs.writeFileSync(file, buffer);
    return { ...meta, mimeType: mime, ruta: file, bytes: buffer.length };
  });
  return { noteId, titulo: result && result.titulo, carpeta: folder, archivos };
}

function mcpCall(tool, requestArgs, signal) {
  let args = requestArgs;
  return new Promise((resolve, reject) => {
    const kind = toolKind(tool);
    if (!kind) {
      reject(new Error(`Herramienta desconocida: ${tool}`));
      return;
    }
    const permissions = readPermissions();
    const writeEnabled = permissions.mcpWrite === 'enabled';
    const autoApply = permissions.mcpAutoApply === 'enabled';
    // Primera barrera (la ventana también lo comprueba): sin el permiso, nada que cambie llega a la ventana
    if (kind !== 'read' && !writeEnabled) {
      reject(new Error('Modo solo lectura: el estudiante no permitió modificaciones. Puede activarlas en Agenda Universitaria → Ajustes → General → Integración MCP (IA) → «Permitir modificaciones».'));
      return;
    }
    // Segunda barrera: el área de la herramienta debe estar permitida (Ajustes → Permisos por área)
    const area = toolArea(tool);
    const areas = mcpAreas();
    if (area && !areas[area]) {
      reject(new Error(`El permiso «${AREAS[area]}» está desactivado. El estudiante puede activarlo en Agenda Universitaria → Ajustes → General → Integración MCP (IA) → Permisos por área.`));
      return;
    }
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isLoading()) {
      reject(new Error('Agenda Universitaria se está abriendo. Inténtalo de nuevo en unos segundos.'));
      return;
    }
    // Archivos de esta computadora: se validan y se leen aquí (la ventana no ve la ruta)
    if (LOCAL_FILE_RULES[tool]) {
      try {
        args = readMcpLocalFile(tool, args);
      } catch (err) {
        reject(err);
        return;
      }
    }
    // Borrar siempre pregunta; cambiar pregunta salvo que el estudiante eligiera «Aplicar sin preguntar»
    const approval = kind === 'delete' || (kind === 'write' && !autoApply) ? 'ask' : kind === 'write' ? 'auto' : 'none';
    const id = String(++mcpRequestSeq);
    const cancel = (message) => {
      const pending = mcpPending.get(id);
      if (!pending) return;
      mcpPending.delete(id);
      clearTimeout(pending.timer);
      // Cierra la pregunta de aprobación si sigue abierta
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('mcp-cancel', { id });
      reject(new Error(message));
    };
    const slowTools = ['exportar_media_apunte', 'exportar_archivo', 'exportar_respaldo', 'copiar_media_apunte'];
    const timeoutMs =
      approval === 'ask' ? MCP_APPROVAL_TIMEOUT_MS : LOCAL_FILE_RULES[tool] ? MCP_FILE_TIMEOUT_MS : slowTools.includes(tool) ? MCP_EXPORT_TIMEOUT_MS : MCP_READ_TIMEOUT_MS;
    const timer = setTimeout(() => cancel(approval === 'ask' ? 'No se aprobó el cambio a tiempo.' : 'Agenda Universitaria no respondió a tiempo.'), timeoutMs);
    // Lo que la ventana devuelve en DataURL o JSON se guarda aquí en archivos; al asistente le llegan las rutas
    const writers = { exportar_media_apunte: writeMcpMedia, exportar_archivo: writeMcpDocument, exportar_respaldo: (result) => writeMcpBackup(result, args) };
    const finish = (result) => {
      if (!writers[tool]) return resolve(result);
      try {
        resolve(writers[tool](result));
      } catch (err) {
        reject(new Error(`No se pudieron guardar los archivos: ${err.message}`));
      }
    };
    mcpPending.set(id, { resolve: finish, reject, timer });
    if (signal) signal.addEventListener('abort', () => cancel('El asistente canceló la petición.'), { once: true });
    mainWindow.webContents.send('mcp-request', { id, tool, args, allowWrite: kind !== 'read', approval, permissions: { write: writeEnabled, autoApply, areas } });
    if (approval === 'ask') notifyMcpApproval(tool);
  });
}

ipcMain.handle('mcp-respond', (_event, o) => {
  const id = o && String(o.id);
  const pending = id && mcpPending.get(id);
  if (!pending) return;
  mcpPending.delete(id);
  clearTimeout(pending.timer);
  if (o.ok) pending.resolve(o.result);
  else pending.reject(new Error(typeof o.error === 'string' ? o.error.slice(0, 1000) : 'Error en la agenda'));
});

async function startMcpEndpoint() {
  if (mcpEndpoint) return;
  const port = mcpPort();
  const token = mcpToken();
  try {
    mcpEndpoint = await createMcpEndpoint({ port, token, onCall: mcpCall });
    mcpError = null;
  } catch (err) {
    mcpEndpoint = null;
    mcpError = err && err.code === 'EADDRINUSE' ? `El puerto ${port} está ocupado por otro programa. Elige otro.` : `No se pudo abrir la conexión: ${err && err.message}`;
    return;
  }
  // El puente de Claude Desktop lee aquí el puerto y el token en cada llamada
  fs.writeFileSync(mcpEndpointFile(), JSON.stringify({ port, token, pid: process.pid, version: app.getVersion() }, null, 2));
}

function stopMcpEndpoint() {
  if (mcpEndpoint) {
    mcpEndpoint.stop();
    mcpEndpoint = null;
  }
  try {
    fs.unlinkSync(mcpEndpointFile());
  } catch {
    // No existía
  }
  for (const pending of mcpPending.values()) {
    clearTimeout(pending.timer);
    pending.reject(new Error('Se desactivó la conexión con asistentes de IA.'));
  }
  mcpPending.clear();
}

/** Con el puerto o el token nuevos: se cierra y se vuelve a abrir (si estaba activado). */
async function restartMcpEndpoint() {
  stopMcpEndpoint();
  mcpError = null;
  if (readPermissions().mcp === 'enabled') await startMcpEndpoint();
}

/** Estado para Ajustes: permisos, dirección, token y el bloque para Claude Desktop. */
function mcpStatus() {
  const permissions = readPermissions();
  const port = mcpPort();
  return {
    enabled: permissions.mcp === 'enabled',
    writeEnabled: permissions.mcpWrite === 'enabled',
    autoApply: permissions.mcpAutoApply === 'enabled',
    areas: mcpAreas(),
    active: Boolean(mcpEndpoint),
    error: mcpError,
    port,
    url: `http://127.0.0.1:${port}/mcp`,
    token: mcpToken(),
    config: {
      command: process.execPath,
      args: [path.join(__dirname, 'mcpBridge.cjs'), '--endpoint', mcpEndpointFile()],
      env: { ELECTRON_RUN_AS_NODE: '1' },
    },
  };
}

ipcMain.handle('mcp-get-status', () => mcpStatus());
ipcMain.handle('mcp-set-write-enabled', (_event, enabled) => {
  savePermission('mcpWrite', enabled === true ? 'enabled' : 'disabled');
  return mcpStatus();
});
ipcMain.handle('mcp-set-auto-apply', (_event, enabled) => {
  savePermission('mcpAutoApply', enabled === true ? 'enabled' : 'disabled');
  return mcpStatus();
});
ipcMain.handle('mcp-set-area', (_event, area, enabled) => {
  if (!Object.prototype.hasOwnProperty.call(AREAS, area)) throw new Error('Área desconocida.');
  savePermission('mcpAreas', { ...mcpAreas(), [area]: enabled === true });
  return mcpStatus();
});
ipcMain.handle('mcp-set-enabled', async (_event, enabled) => {
  savePermission('mcp', enabled === true ? 'enabled' : 'disabled');
  mcpError = null;
  if (enabled === true) await startMcpEndpoint();
  else stopMcpEndpoint();
  return mcpStatus();
});
ipcMain.handle('mcp-set-port', async (_event, port) => {
  const value = Number(port);
  if (!Number.isInteger(value) || value < 1024 || value > 65535) throw new Error('El puerto debe ser un número entre 1024 y 65535.');
  savePermission('mcpPort', value);
  await restartMcpEndpoint();
  return mcpStatus();
});
ipcMain.handle('mcp-regenerate-token', async () => {
  savePermission('mcpToken', crypto.randomBytes(32).toString('hex'));
  await restartMcpEndpoint();
  return mcpStatus();
});

ipcMain.handle('get-launch-at-login', () => app.getLoginItemSettings({ path: launcherPath(), args: [START_HIDDEN_ARG] }).openAtLogin);

/** Una palabra suelta: letras (con tildes), marcas y apóstrofo, como mucho 64. */
const SPELL_WORD_PATTERN = /^[\p{L}\p{M}'’]{1,64}$/u;

// Ortografía: «Agregar al diccionario» desde el menú propio del editor de apuntes
ipcMain.handle('spellcheck-add-word', (event, word) => {
  if (typeof word !== 'string' || !SPELL_WORD_PATTERN.test(word)) return false;
  return event.sender.session.addWordToSpellCheckerDictionary(word);
});

/** Espera máxima a que la interfaz diga si dibuja su propio menú; pasado ese tiempo sale el del sistema. */
const CONTEXT_MENU_REPLY_MS = 800;
let contextMenuSeq = 0;

/**
 * Clic derecho. Las sugerencias del corrector de Windows solo llegan aquí (en `params`), así que:
 * 1. se pasan a la interfaz (`text-context-menu`), que responde si las muestra en su propio menú
 *    (el editor de apuntes en la PC, ADR 016);
 * 2. si no lo hace, se abre el menú del sistema con las sugerencias, cortar, copiar y pegar.
 */
function routeContextMenu(window, params) {
  const contents = window.webContents;
  const id = ++contextMenuSeq;
  let done = false;
  let timer;
  const onReply = (event, reply) => {
    if (event.sender !== contents || !reply || reply.id !== id) return;
    finish(reply.handled === true);
  };
  function finish(handled) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    ipcMain.removeListener('context-menu-reply', onReply);
    if (!handled && !window.isDestroyed()) showTextContextMenu(window, params);
  }
  ipcMain.on('context-menu-reply', onReply);
  timer = setTimeout(() => finish(false), CONTEXT_MENU_REPLY_MS);
  contents.send('text-context-menu', {
    id,
    misspelledWord: typeof params.misspelledWord === 'string' ? params.misspelledWord : '',
    suggestions: Array.isArray(params.dictionarySuggestions) ? params.dictionarySuggestions.slice(0, 5) : [],
  });
}

/** Menú del sistema para los campos de texto: sugerencias del corrector, cortar, copiar y pegar. */
function showTextContextMenu(window, params) {
  const contents = window.webContents;
  const template = [];
  if (params.misspelledWord) {
    for (const suggestion of params.dictionarySuggestions.slice(0, 5)) {
      template.push({ label: suggestion, click: () => contents.replaceMisspelling(suggestion) });
    }
    if (params.dictionarySuggestions.length === 0) template.push({ label: 'Sin sugerencias', enabled: false });
    template.push(
      { label: 'Agregar al diccionario', click: () => contents.session.addWordToSpellCheckerDictionary(params.misspelledWord) },
      { type: 'separator' }
    );
  }
  if (params.isEditable) {
    template.push(
      { label: 'Cortar', role: 'cut', enabled: params.editFlags.canCut },
      { label: 'Copiar', role: 'copy', enabled: params.editFlags.canCopy },
      { label: 'Pegar', role: 'paste', enabled: params.editFlags.canPaste },
      { type: 'separator' },
      { label: 'Seleccionar todo', role: 'selectAll' }
    );
  } else if (params.selectionText.trim()) {
    template.push({ label: 'Copiar', role: 'copy' });
  }
  if (template.length > 0) Menu.buildFromTemplate(template).popup({ window });
}

ipcMain.handle('set-launch-at-login', (_event, enabled) => {
  setLaunchAtLogin(Boolean(enabled));
  return app.getLoginItemSettings({ path: launcherPath(), args: [START_HIDDEN_ARG] }).openAtLogin;
});

function setLaunchAtLogin(enabled) {
  app.setLoginItemSettings({ openAtLogin: enabled, path: launcherPath(), args: [START_HIDDEN_ARG] });
  updateTrayMenu();
}

/* ------------------------------------------------------------------------------------------------
 * Bandeja del sistema: cerrar la ventana la esconde para seguir avisando de las clases.
 * ---------------------------------------------------------------------------------------------- */
let trayHintShown = false;
/** Clima de ahora («Medellín: 21° · Nublado») para el ícono de la bandeja; null = no se muestra. */
let trayWeather = null;
const MAX_TRAY_WEATHER_CHARS = 90;

ipcMain.handle('set-tray-weather', (_event, text) => {
  const clean = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, MAX_TRAY_WEATHER_CHARS) : '';
  if ((clean || null) === trayWeather) return;
  trayWeather = clean || null;
  updateTrayMenu();
});

function updateTrayMenu() {
  if (!tray) return;
  const openAtLogin = app.getLoginItemSettings({ path: launcherPath(), args: [START_HIDDEN_ARG] }).openAtLogin;
  // Windows corta el texto del ícono a los 127 caracteres
  tray.setToolTip(trayWeather ? `${APP_NAME}\n${trayWeather}` : APP_NAME);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      // «&» marcaría una tecla de acceso en el menú
      ...(trayWeather ? [{ label: trayWeather.replace(/&/g, '&&'), click: showMainWindow }, { type: 'separator' }] : []),
      { label: 'Abrir Agenda Universitaria', click: showMainWindow },
      { type: 'separator' },
      { label: 'Iniciar con Windows', type: 'checkbox', checked: openAtLogin, click: (item) => setLaunchAtLogin(item.checked) },
      { type: 'separator' },
      {
        label: 'Salir',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ])
  );
}

function createTray() {
  const icon = appIcon(32);
  if (!icon) return;
  tray = new Tray(icon);
  tray.on('click', showMainWindow);
  updateTrayMenu();
}

function createWindow(showImmediately) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 920,
    minHeight: 620,
    center: true,
    show: false, // Esperar a 'ready-to-show' para evitar parpadeos blancos
    autoHideMenuBar: true, // Estilo limpio tipo app moderna (Spotify / VS Code)
    title: APP_NAME,
    backgroundColor: '#101418',
    icon: appIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: true,
    },
  });

  // Mostrar la ventana suavemente una vez renderizado el contenido (salvo arranque oculto con Windows)
  mainWindow.once('ready-to-show', () => {
    if (showImmediately) mainWindow.show();
    if (isDev) {
      mainWindow.webContents.openDevTools({ mode: 'detach' });
    }
  });

  // Abrir enlaces externos (Zoom, Teams, Meet, portales) en el navegador predeterminado del sistema
  // La app nunca abre ventanas propias: todo enlace va al navegador del sistema, y solo con
  // esquemas seguros (otros esquemas registrados en Windows pueden lanzar programas).
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternalIfSafe(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('context-menu', (_event, params) => routeContextMenu(mainWindow, params));

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      openExternalIfSafe(url);
    }
  });

  // Cerrar = esconder en la bandeja (la app sigue avisando). "Salir" del menú de la bandeja cierra de verdad.
  mainWindow.on('close', (event) => {
    if (isQuitting || !tray) return;
    event.preventDefault();
    mainWindow.hide();
    if (!trayHintShown) {
      trayHintShown = true;
      tray.displayBalloon?.({
        title: APP_NAME,
        content: 'Sigue abierta en la bandeja para avisarte de tus clases. Para cerrarla, clic derecho → Salir.',
        iconType: 'info',
      });
    }
  });

  // Carga de contenido según entorno
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/* ------------------------------------------------------------------------------------------------
 * Actualizaciones dentro de la app (como en Android): descarga el instalador desde los releases
 * del repositorio, comprueba su huella SHA-256 y abre el asistente de instalación en modo
 * actualización (se ve el progreso y al final «Ejecutar Agenda Universitaria»). La agenda se cierra
 * mientras se instala: Windows no deja reemplazar los archivos de un programa abierto. Los datos se
 * conservan (misma carpeta de datos).
 * ---------------------------------------------------------------------------------------------- */
const UPDATE_URL_PATTERN =
  /^https:\/\/github\.com\/jorgebarrera117\/agenda-universitaria\/releases\/download\/[^?#]+\.exe$/i;
let downloadedInstaller = null;
let updateDownloadInProgress = false;

ipcMain.handle('download-update', async (event, options) => {
  const url = options && options.url;
  const expected = options && typeof options.sha256 === 'string' ? options.sha256.toLowerCase() : '';
  if (typeof url !== 'string' || !UPDATE_URL_PATTERN.test(url) || !/^[a-f0-9]{64}$/.test(expected)) {
    throw new Error('El enlace de la actualización no es de confianza.');
  }
  if (updateDownloadInProgress) throw new Error('La actualización ya se está descargando.');
  updateDownloadInProgress = true;
  const crypto = require('crypto');
  const dir = path.join(app.getPath('temp'), 'AgendaUniversitaria_Update');
  const target = path.join(dir, 'Agenda-Universitaria-Setup.exe');
  try {
    fs.mkdirSync(dir, { recursive: true });
    const response = await net.fetch(url, { cache: 'no-store' });
    if (!response.ok || !response.body) throw new Error(`No se pudo descargar la actualización (HTTP ${response.status}).`);
    const total = Number(response.headers.get('content-length')) || 0;
    const hash = crypto.createHash('sha256');
    const file = fs.createWriteStream(target);
    let received = 0;
    let lastPercent = -1;
    const reader = response.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = Buffer.from(value);
        hash.update(chunk);
        received += chunk.length;
        if (!file.write(chunk)) await new Promise((resolve) => file.once('drain', resolve));
        const percent = total > 0 ? Math.floor((received / total) * 100) : -1;
        if (percent !== lastPercent) {
          lastPercent = percent;
          if (!event.sender.isDestroyed()) event.sender.send('update-download-progress', percent);
        }
      }
    } finally {
      await new Promise((resolve) => file.end(resolve));
    }
    if (hash.digest('hex') !== expected) {
      fs.rmSync(target, { force: true });
      throw new Error('La descarga no coincide con la versión publicada. Se descartó por seguridad.');
    }
    downloadedInstaller = target;
    return { success: true };
  } finally {
    updateDownloadInProgress = false;
  }
});

/* ------------------------------------------------------------------------------------------------
 * Campus virtual (ADR 019): descarga el calendario iCal con el enlace de exportación de Moodle. El
 * enlace lleva un token, así que solo https, sin cookies, sin seguir redirecciones, con límite de
 * tamaño y de tiempo, y sin escribirlo en registros ni errores. Solo devuelve texto de calendario.
 * ---------------------------------------------------------------------------------------------- */
const CAMPUS_MAX_BYTES = 5 * 1024 * 1024;
const CAMPUS_TIMEOUT_MS = 20_000;

function isCampusUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      url.pathname.endsWith('/calendar/export_execute.php') &&
      Boolean(url.searchParams.get('authtoken'))
    );
  } catch {
    return false;
  }
}

ipcMain.handle('campus-download', async (_event, url) => {
  if (typeof url !== 'string' || !isCampusUrl(url)) throw new Error('El enlace del campus no es válido.');
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), CAMPUS_TIMEOUT_MS);
  try {
    const response = await net.fetch(url, { cache: 'no-store', credentials: 'omit', redirect: 'error', signal: abort.signal });
    if (response.status !== 200 || !response.body) return { status: response.status, text: '' };
    const chunks = [];
    let received = 0;
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.length;
      if (received > CAMPUS_MAX_BYTES) {
        abort.abort();
        throw new Error('demasiado grande');
      }
      chunks.push(Buffer.from(value));
    }
    const text = Buffer.concat(chunks).toString('utf8');
    // Una página de error no se entrega a la ventana
    return { status: 200, text: text.replace(/^\uFEFF/, '').trimStart().startsWith('BEGIN:VCALENDAR') ? text : '' };
  } catch {
    throw new Error('No se pudo descargar el calendario del campus.');
  } finally {
    clearTimeout(timer);
  }
});

/** Lista de cursos con la sesión del estudiante en la página de su campus (ver campusLogin.cjs). */
ipcMain.handle('campus-login', (event, base, eventIds) => openCampusLogin(BrowserWindow.fromWebContents(event.sender) || undefined, base, eventIds));

/** ¿Está `child` dentro de la carpeta `parent`? (sin distinguir mayúsculas, como Windows) */
function isInsideFolder(child, parent) {
  if (!parent) return false;
  const relative = path.relative(parent.toLowerCase(), child.toLowerCase());
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/**
 * Argumentos del asistente de instalación:
 * - --updated: salta la licencia y la elección de carpeta (se instala donde ya está).
 * - /currentuser o /allusers: salta «¿Para quién instalar?», según dónde está esta copia
 *   (en %LOCALAPPDATA% = solo este usuario; en Archivos de programa = todos, pide permiso).
 * La versión portable no está instalada: abre el asistente completo para instalarla.
 */
function updateInstallerArgs() {
  if (process.env.PORTABLE_EXECUTABLE_FILE) return [];
  const perUser = isInsideFolder(app.getPath('exe'), process.env.LOCALAPPDATA);
  return ['--updated', perUser ? '/currentuser' : '/allusers'];
}

ipcMain.handle('install-update', async () => {
  if (!downloadedInstaller || !fs.existsSync(downloadedInstaller)) {
    throw new Error('Primero hay que descargar la actualización.');
  }
  const child = spawn(downloadedInstaller, updateInstallerArgs(), { detached: true, stdio: 'ignore', windowsHide: false });
  // Solo se cierra la agenda si el instalador de verdad arrancó: si no, se queda abierta y avisa
  await new Promise((resolve, reject) => {
    child.once('spawn', resolve);
    child.once('error', () => reject(new Error('No se pudo abrir el instalador. Vuelve a intentarlo.')));
  });
  child.unref();
  isQuitting = true;
  // Se cierra sola enseguida (antes de que el instalador tenga que forzar su cierre)
  setTimeout(() => app.quit(), 300);
  return { success: true };
});

// Canal IPC: Apertura nativa de documentos con la aplicación predeterminada del sistema operativo
ipcMain.handle('open-document', async (_event, options) => {
  const fileName = options && options.fileName;
  const base64Data = options && options.base64Data;
  if (typeof fileName !== 'string' || typeof base64Data !== 'string') {
    return { success: false, error: 'Solicitud de apertura de documento inválida.' };
  }
  const safeFileName = path.basename(fileName);
  const extension = path.extname(safeFileName).toLowerCase();
  if (!OPENABLE_DOCUMENT_EXTENSIONS.has(extension)) {
    return { success: false, error: `Tipo de archivo no permitido por seguridad: ${extension || 'sin extensión'}` };
  }

  try {
    const tempDir = path.join(app.getPath('temp'), 'AgendaUniversitaria_Docs');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    const filePath = path.join(tempDir, safeFileName);
    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(filePath, buffer);

    const errorMsg = await shell.openPath(filePath);
    if (errorMsg) {
      console.warn('shell.openPath aviso/error:', errorMsg);
      // Fallback: mostrar archivo en el explorador de Windows si no hay visor asociado
      shell.showItemInFolder(filePath);
      return { success: false, error: errorMsg };
    }
    return { success: true, filePath };
  } catch (err) {
    console.error('Error abriendo documento en Electron:', err);
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
});

if (!gotTheLock) {
  app.quit();
} else {
  // Antes de cualquier aviso: Windows agrupa las notificaciones por este id
  app.setAppUserModelId(APP_USER_MODEL_ID);

  app.on('second-instance', () => {
    // Si el usuario intenta abrir una segunda ventana, enfocar la existente
    showMainWindow();
  });

  app.whenReady().then(() => {
    setupPermissions();
    registerToastIdentity();
    createTray();
    createWindow(!process.argv.includes(START_HIDDEN_ARG));
    if (readPermissions().mcp === 'enabled') {
      startMcpEndpoint().catch((err) => console.warn('No se pudo abrir el acceso para asistentes de IA:', err));
    }

    setInterval(checkReminders, 15000);
    powerMonitor.on('resume', checkReminders);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow(true);
      }
    });
  });
}

app.on('window-all-closed', () => {
  // Con bandeja la app sigue viva para los recordatorios; sin ella (no debería pasar), se cierra
  if (process.platform !== 'darwin' && !tray) {
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  stopTransferSession();
  stopQuickShareSession();
  stopMcpEndpoint();
  stopLanBeacon();
  stopLanDiscovery();
});
