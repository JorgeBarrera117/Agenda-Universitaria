const { contextBridge, ipcRenderer } = require('electron');

/**
 * Clic derecho (ver routeContextMenu en main.cjs). Si la interfaz dibuja su propio menú, marca
 * <html data-own-context-menu> en su manejador de «contextmenu» y recibe aquí las sugerencias del
 * corrector; si no, el proceso principal abre el menú del sistema.
 */
const OWN_MENU_ATTR = 'data-own-context-menu';
let textContextMenuListener = null;
ipcRenderer.on('text-context-menu', (_event, info) => {
  const root = document.documentElement;
  const wantsOwnMenu = root.hasAttribute(OWN_MENU_ATTR);
  root.removeAttribute(OWN_MENU_ATTR);
  const handled = wantsOwnMenu && typeof textContextMenuListener === 'function';
  if (handled) {
    textContextMenuListener({
      misspelledWord: typeof info?.misspelledWord === 'string' ? info.misspelledWord : '',
      suggestions: Array.isArray(info?.suggestions) ? info.suggestions.filter((s) => typeof s === 'string').slice(0, 5) : [],
    });
  }
  ipcRenderer.send('context-menu-reply', { id: info?.id, handled });
});

// Exponer de forma segura APIs al proceso de renderizado
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  // Ortografía en el menú propio del editor de apuntes (sugerencias del corrector de Windows)
  onTextContextMenu: (callback) => {
    textContextMenuListener = callback;
    return () => {
      if (textContextMenuListener === callback) textContextMenuListener = null;
    };
  },
  addWordToDictionary: (word) => ipcRenderer.invoke('spellcheck-add-word', word),
  openDocument: (options) => ipcRenderer.invoke('open-document', options),
  // Notificaciones de escritorio (el proceso principal las muestra y programa los recordatorios)
  showNotification: (options) => ipcRenderer.invoke('show-notification', options),
  syncReminders: (reminders) => ipcRenderer.invoke('sync-reminders', reminders),
  // Clima en el ícono de la bandeja (texto corto, o null para quitarlo)
  setTrayWeather: (text) => ipcRenderer.invoke('set-tray-weather', text),
  openNotificationSettings: () => ipcRenderer.invoke('open-notification-settings'),
  getLaunchAtLogin: () => ipcRenderer.invoke('get-launch-at-login'),
  setLaunchAtLogin: (enabled) => ipcRenderer.invoke('set-launch-at-login', enabled),
  // Copia de seguridad automática en Documentos › Agenda Universitaria › Respaldos
  saveBackupFile: (options) => ipcRenderer.invoke('save-backup-file', options),
  // Campus virtual: descargar el calendario iCal con el enlace de exportación
  campusDownload: (url) => ipcRenderer.invoke('campus-download', url),
  campusLogin: (base, eventIds) => ipcRenderer.invoke('campus-login', base, eventIds),
  // Pasar datos con el teléfono por la red local (código QR)
  startTransfer: (options) => ipcRenderer.invoke('transfer-start', options),
  stopTransfer: () => ipcRenderer.invoke('transfer-stop'),
  onTransferEvent: (callback) => {
    const listener = (_event, transferEvent) => callback(transferEvent);
    ipcRenderer.on('transfer-event', listener);
    return () => ipcRenderer.removeListener('transfer-event', listener);
  },
  // Intercambio rápido por QR y bloques cifrados (ver electron/quickShareServer.cjs)
  startQuickShare: (options) => ipcRenderer.invoke('quick-share-start', options),
  startQuickShareReceive: () => ipcRenderer.invoke('quick-share-start-receive'),
  stopQuickShare: () => ipcRenderer.invoke('quick-share-stop'),
  replyQuickShareChunk: (payload) => ipcRenderer.invoke('quick-share-chunk-reply', payload),
  ackQuickShareUploadChunk: (payload) => ipcRenderer.invoke('quick-share-upload-chunk-ack', payload),
  quickShareHttp: (options) => ipcRenderer.invoke('quick-share-http', options),
  onQuickShareEvent: (callback) => {
    const listener = (_event, qsEvent) => callback(qsEvent);
    ipcRenderer.on('quick-share-event', listener);
    return () => ipcRenderer.removeListener('quick-share-event', listener);
  },
  onQuickShareChunkRequest: (callback) => {
    const listener = (_event, req) => callback(req);
    ipcRenderer.on('quick-share-chunk-request', listener);
    return () => ipcRenderer.removeListener('quick-share-chunk-request', listener);
  },
  onQuickShareUploadChunk: (callback) => {
    const listener = (_event, req) => callback(req);
    ipcRenderer.on('quick-share-upload-chunk', listener);
    return () => ipcRenderer.removeListener('quick-share-upload-chunk', listener);
  },
  // Sala de Intercambio Local (ver electron/roomServer.cjs)
  roomHostStart: () => ipcRenderer.invoke('room-host-start'),
  roomHostStop: () => ipcRenderer.invoke('room-host-stop'),
  roomHostRespond: (options) => ipcRenderer.invoke('room-host-respond', options),
  roomHostPush: (options) => ipcRenderer.invoke('room-host-push', options),
  roomHostCloseStream: (options) => ipcRenderer.invoke('room-host-close-stream', options),
  onRoomHostEvent: (callback) => {
    const listener = (_event, roomEvent) => callback(roomEvent);
    ipcRenderer.on('room-host-event', listener);
    return () => ipcRenderer.removeListener('room-host-event', listener);
  },
  roomClientRequest: (options) => ipcRenderer.invoke('room-client-request', options),
  roomClientOpenStream: (options) => ipcRenderer.invoke('room-client-open', options),
  roomClientCloseStream: (options) => ipcRenderer.invoke('room-client-close', options),
  /** Salas en esta red: anunciar la sala (texto del anuncio o null para apagar) y escuchar anuncios. */
  roomLanBeacon: (payload) => ipcRenderer.invoke('room-lan-beacon', payload),
  roomLanDiscovery: (enabled) => ipcRenderer.invoke('room-lan-discovery', enabled),
  onRoomLanFound: (callback) => {
    const listener = (_event, room) => callback(room);
    ipcRenderer.on('room-lan-found', listener);
    return () => ipcRenderer.removeListener('room-lan-found', listener);
  },
  /** Aviso de la sala si la ventana no está a la vista; al hacer clic llega onRoomOpen. */
  roomNotify: (options) => ipcRenderer.invoke('room-notify', options),
  onRoomOpen: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('room-open', listener);
    return () => ipcRenderer.removeListener('room-open', listener);
  },
  onRoomClientEvent: (callback) => {
    const listener = (_event, clientEvent) => callback(clientEvent);
    ipcRenderer.on('room-client-event', listener);
    return () => ipcRenderer.removeListener('room-client-event', listener);
  },
  // Asistentes de IA (MCP, solo lectura): la ventana responde las herramientas con sus repositorios
  mcpGetStatus: () => ipcRenderer.invoke('mcp-get-status'),
  mcpSetEnabled: (enabled) => ipcRenderer.invoke('mcp-set-enabled', enabled),
  mcpSetWriteEnabled: (enabled) => ipcRenderer.invoke('mcp-set-write-enabled', enabled),
  mcpSetAutoApply: (enabled) => ipcRenderer.invoke('mcp-set-auto-apply', enabled),
  mcpSetArea: (area, enabled) => ipcRenderer.invoke('mcp-set-area', area, enabled),
  mcpSetPort: (port) => ipcRenderer.invoke('mcp-set-port', port),
  mcpRegenerateToken: () => ipcRenderer.invoke('mcp-regenerate-token'),
  mcpRespond: (response) => ipcRenderer.invoke('mcp-respond', response),
  onMcpRequest: (callback) => {
    const listener = (_event, request) => callback(request);
    ipcRenderer.on('mcp-request', listener);
    return () => ipcRenderer.removeListener('mcp-request', listener);
  },
  /** El asistente abandonó la llamada o se agotó el tiempo: cerrar la pregunta de aprobación. */
  onMcpCancel: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('mcp-cancel', listener);
    return () => ipcRenderer.removeListener('mcp-cancel', listener);
  },
  // Actualizaciones: descarga verificada del instalador y su ejecución (la app se cierra y vuelve a abrir)
  downloadUpdate: (options) => ipcRenderer.invoke('download-update', options),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  onUpdateProgress: (callback) => {
    const listener = (_event, percent) => callback(percent);
    ipcRenderer.on('update-download-progress', listener);
    return () => ipcRenderer.removeListener('update-download-progress', listener);
  },
  /** Se dispara cuando sale un recordatorio con sonido: la interfaz reproduce el tono elegido. */
  /** Clic en un aviso de un evento de la agenda: la interfaz abre su ficha. */
  onOpenAgendaEvent: (callback) => {
    const listener = (_event, eventId) => {
      if (typeof eventId === 'string') callback(eventId);
    };
    ipcRenderer.on('open-agenda-event', listener);
    return () => ipcRenderer.removeListener('open-agenda-event', listener);
  },
  onReminderFired: (callback) => {
    const listener = (_event, tone, sound) => callback(typeof tone === 'string' ? tone : undefined, typeof sound === 'string' ? sound : undefined);
    ipcRenderer.on('reminder-fired', listener);
    return () => ipcRenderer.removeListener('reminder-fired', listener);
  },
});
