# Mapa del proyecto

Referencia de **dónde está cada cosa** y **cómo se conectan las piezas**. Estado al 30 dic 2026,
versión 1.7.11.37. Para el *porqué* de cada decisión, ver [`docs/decisions/`](../decisions/README.md).

---

## 1. Vista general

Una sola base de código React/TypeScript se distribuye en tres plataformas. Todos los datos viven en
el dispositivo (IndexedDB); no hay servidor propio.

```mermaid
flowchart LR
  subgraph Web["Código común (src/)"]
    UI["Vistas por feature<br/>(React 19 + Tailwind v4, M3)"]
    Hooks["Hooks (useLiveQuery)"]
    Repos["Repositorios"]
    DB[("IndexedDB<br/>Dexie: AgendaUniversitariaDB<br/>+ AgendaDocsCacheDB")]
    UI --> Hooks --> Repos --> DB
  end
  subgraph PWA["Web / PWA"]
    SW["Service Worker (Workbox)"]
  end
  subgraph Android["Android (Capacitor 8)"]
    Plugins["Plugins Java: WidgetBridge, LocalRoom,<br/>StudyTimer + LocalNotifications"]
    Widgets["Widgets de inicio"]
  end
  subgraph Windows["Windows (Electron 45)"]
    Main["electron/main.cjs<br/>(proceso principal)"]
    Preload["preload.cjs → window.electronAPI"]
  end
  UI -. "window.electronAPI (IPC)" .-> Preload --> Main
  UI -. "registerPlugin" .-> Plugins --> Widgets
  Web --- SW
  GH["GitHub (main)<br/>public/version.json + Releases"] -. "buscar actualizaciones" .-> UI
```

| Plataforma | Entrega | Cómo se actualiza |
|---|---|---|
| Web (PWA) | GitHub Pages (`deploy-pages.yml`) | Service Worker al recargar |
| Android | Desde el 21 dic 2026, la **app nativa** 2.x (Kotlin y Compose, en otro repositorio; ADR 022 y 050) | Lee `public/nativa/version.json`, descarga el APK y verifica su SHA-256 |
| Android (PWA, hasta la 1.7.11.33) | El proyecto `android/` de aquí: ya no se publica | El apartado `android` de `version.json` la pasa a la nativa |
| Windows | Instalador NSIS + portable en GitHub Releases | La app descarga el instalador, verifica el SHA-256 y lo ejecuta |
| Google Play | Variante `play` preparada (`bundlePlayRelease`) | **No publicada todavía** (falta la llave de Play) |

---

## 2. Estructura de carpetas

```
Agenda Universitaria/
├── .github/workflows/      ci.yml (lint + build en cada push) · deploy-pages.yml (PWA en GitHub Pages)
├── android/                Proyecto nativo (Capacitor). Código Java en app/src/main/java/com/agenda/universitaria/
├── docs/                   Documentación (este mapa, ADR, release, MCP, Play Store)
├── electron/               Proceso principal de Windows (ver §6)
├── public/                 Íconos, manifest PWA y version.json (manifiesto de actualizaciones)
├── src/
│   ├── App.tsx             Raíz: pestañas «keep-alive», enrutamiento y layout (con `src/app/` para efectos de tema, avisos de arranque y modales globales)
│   ├── app/                Hooks de ciclo de vida (`useAppStartupPrompts.ts`, `useAppThemeEffects.ts`) y `AppGlobalModals.tsx`
│   ├── main.tsx            Entrada (ErrorBoundary global, Service Worker)
│   ├── electron.d.ts       Tipos de window.electronAPI (contrato con preload.cjs)
│   ├── features/           Un módulo por dominio (ver §3)
│   ├── island/             Editor de apuntes que va dentro de la app nativa de Android (`npm run build:island`, ADR 058)
│   └── shared/             Componentes, base de datos, servicios y utilidades comunes (ver §4)
├── AGENTS.md / CLAUDE.md   Reglas para asistentes de IA
├── capacitor.config.ts     appId com.agenda.universitaria, webDir dist, esquema https
├── package.json            Scripts, dependencias y configuración de electron-builder (build.*)
└── vite.config.ts          Vite + VitePWA; base './' (sirve igual en Pages, file:// y Capacitor)
```

Carpetas generadas (en `.gitignore`): `dist/`, `release/`, `android/app/build/`, `*.apk`, `*.exe`.
También se ignoran las llaves: `android/keystore.properties`, `*.jks`, `*.keystore`.

---

## 3. Módulos (`src/features/`)

Cada módulo sigue la misma forma (no todos tienen todas las capas):

```
feature/
├── components/    Vistas y piezas de UI (no tocan Dexie)
├── hooks/         useX(): datos reactivos (useLiveQuery) y acciones
├── repositories/  Única capa que lee y escribe en Dexie (interfaz + implementación)
├── services/      Lógica sin UI: compartir, exportar, notificaciones, protocolos
├── types/         Modelos y DTO (sin any)
└── utils/         Funciones puras
```

| Módulo | Qué hace | Archivos clave |
|---|---|---|
| `schedule` | Horario semanal/diario, clase en curso, importar/compartir horario (`.agschedule`) | `ScheduleView.tsx`, `useSchedule.ts`, `scheduleRepository.ts`, `agscheduleFormat.ts`, `academicBundle.ts` |
| `agenda` | Tareas, exámenes, lecciones, foros, cumpleaños, recordatorios y días libres; calendario mensual; avisos múltiples/diarios, series y subtareas (ADR 043) | `AgendaView.tsx`, `MonthCalendar.tsx`, `AgendaEventForm.tsx`, `agendaRepository.ts`, `agendaDates.ts`, `agendaAlerts.ts`, `agendaNotifications.ts` |
| `alerts` | Campana de avisos: los de hoy según llegan, historial, pendientes y resumen del día (ADR 044 y 054) | `AlertCenterButton.tsx`, `AlertCenterView.tsx`, `AlertSections.tsx`, `DaySummarySheet.tsx`, `useAlertDelivery.ts`, `alertCenter.ts`, `alertLog.ts` |
| `weather` | Clima de tu ciudad (Open-Meteo): cabecera y días del Horario, página «Clima», resumen del día y bandeja de Windows (ADR 052) | `weatherStore.ts`, `weatherService.ts`, `utils/weather.ts`, `WeatherPanels.tsx`, `WeatherNowPiece.tsx`, `WeatherDayBadge.tsx` |
| `search` | Buscador general de la PC (`Ctrl+K`) sobre materias, docentes, agenda, apuntes y archivos (ADR 056) | `GlobalSearchDialog.tsx`, `utils/globalSearch.ts` |
| `share` | Compartir unificado y QR universal (`agenda-share://v1` `inline` y `lan` cifrado por bloques de 512 KiB, `.agevent`, `agenda_link`) (ADR 046) | `shareHubStore.ts`, `ShareHubHost.tsx`, `ScheduleShareSheet.tsx`, `ItemShareSheet.tsx`, `QuickShareSendModal.tsx`, `UniversalQrScannerModal.tsx`, `quickShareProtocol.ts`, `quickShareCrypto.ts`, `quickShareService.ts`, `eventAndLinkFormat.ts` |
| `campus` | Campus virtual (Moodle) por calendario iCal: enlace o archivo, cursos ↔ materias e importación a la agenda sin duplicar (ADR 019); bandeja de novedades `Agenda \| Campus` (ADR 048) | `CampusView.tsx`, `CampusNewsCard.tsx`, `useCampusNews.ts`, `useCampusInbox.ts`, `utils/campusNews.ts`, `CampusSettings.tsx`, `CampusPairing.tsx`, `useCampus.ts`, `campusRepository.ts`, `campusDownload.ts`, `utils/icsParser.ts`, `utils/campusActivities.ts`, `utils/courseMatching.ts`, `utils/campusPageText.ts`, `services/campusLogin.ts`, `utils/enrolledCourses.ts`, `utils/campusHistory.ts` |
| `subjects` | Materias (color, ícono, créditos), documentos por materia (metadatos en Dexie v10 `subjectDocuments`, ADR 049), fin de semestre | `SubjectsView.tsx`, `subjectRepository.ts`, `documentRepository.ts`, `types/document.ts`, `documentStorage.ts` (AgendaDocsCacheDB), `academicCycleService.ts` |
| `professors` | Directorio de docentes, asesorías, contacto | `ProfessorsView.tsx`, `professorRepository.ts`, `professorContactService.ts` |
| `notes` | Apuntes: galería modular (`NotesView`, `NoteCard`, `NotesFilterBar`, `NoteReaderView`), editor Tiptap con cinta tipo Word (abajo en el teléfono; en la PC, acoplada arriba con barra de estado, zoom, buscar y reemplazar, panel de navegación, interlineado y «Archivo» a pantalla completa — ADR 016), vista Hoja A4 paginada, APA 7, fórmulas (KaTeX/MathLive), fotos, notas de voz (compartir o guardar como archivo), exportar Word/Markdown/PDF | `NotesView.tsx`, `NoteCard.tsx`, `NotesFilterBar.tsx`, `NoteReaderView.tsx`, `NoteEditor.tsx`, `RichTextEditor.tsx` (392 líneas), `components/editor/` (18 piezas de barra, menús, diálogos y paneles), `hooks/` (`useNoteTiptapEditor.ts`, `useToolbarSections.ts`, `useEditorSearch.ts`, `useSelectedMedia.ts`…), `utils/` (`noteListHelpers.ts`, `noteEditorExtensions.ts`, `toolbar*Groups.ts`, `textFormat.ts`, `pageSetup.ts`, `editorLayout.ts`…), `NoteBackstage.tsx`, `NoteDetailsModal.tsx`, `extensions/Pagination.ts`, `extensions/SearchReplace.ts`, `extensions/LineHeight.ts`, `extensions/ParagraphFormat.ts`, `noteRepository.ts`, `noteExportService.ts`, `notePrintService.ts`, `noteAudioShareService.ts` |
| `documents` | Biblioteca de archivos (PDF, Office) y enlaces, vinculados a materias | `DocumentsView.tsx`, `DocumentDetailView.tsx` |
| `study` | Modo estudio (Pomodoro), estadísticas por materia; temporizador nativo en Android | `StudyView.tsx`, `studyTimerStore.ts`, `studyNativeTimer.ts` |
| `localRoom` | Sala de Intercambio Local: compartir elementos en clase por wifi/Bluetooth, cifrado con PIN; «Salas en esta red» y volver a entrar | `roomHostEngine.ts` (reglas), `roomProtocol.ts`, `roomCrypto.ts`, `roomTransports.ts`, `roomLan.ts` (anuncio UDP), `roomRejoin.ts` (salas recordadas), `LocalRoomScreen.tsx`, `LanRoomsCard.tsx` |
| `transfer` | Pasar todos los datos entre teléfono y PC con un QR | `hostTransferService.ts`, `phoneTransferClient.ts`, `transferCrypto.ts` |
| `security` | Bloqueo de la app con PIN o huella | `useAppLock.ts`, `appLockService.ts`, `biometricService.ts` |
| `settings` | Ajustes: tema y paletas, papel tapiz, perfil, respaldos (completos o solo datos), permisos (ventana del primer inicio y Ajustes → Permisos — ADR 017), notificaciones, actualizaciones, asistentes de IA | `SettingsView.tsx` (354 líneas), `SettingsMainMenu.tsx`, `AppearanceSettingsSection.tsx`, `WallpaperSettingsSection.tsx`, `MenusSettingsSection.tsx`, `PermissionsSettingsSection.tsx`, `utils/settingsMeta.ts`, `hooks/useNotificationSettingsActions.ts`, `useAppSettings.ts`, `GeneralSettings.tsx`, `BackupSection.tsx`, `UpdateSettings.tsx`, `services/appPermissions.ts`, `services/settingsBackup.ts`, `PermissionsIntroModal.tsx` |
| `mcp` | Asistentes de IA (solo Windows, ver §6.3): 44 herramientas para toda la app (lectura, cambios y borrados con aprobación, media y archivos locales, permisos por área, navegación) | `mcpTools.ts` (lectura, marcadores de imágenes y audios), `mcpWriteTools.ts` y `mcpExtraTools.ts` (propuestas de cambio), `mcpArgs.ts` (validación), `mcpApprovalStore.ts` + `McpApprovalHost.tsx` (aprobar, rechazar, deshacer), `mcpUiBridge.ts` (navegar), `McpIntegrationSettings.tsx` (Ajustes), `mcpBridgeService.ts` |

**Navegación:** cuatro pestañas principales (Horario, Agenda, Materias, Biblioteca) más Estudio; la
configuración vive en `src/shared/navigation/sections.ts`. Las pestañas no se desmontan al cambiar
(«keep-alive»): las ocultas llevan `.tab-hidden` (`content-visibility: hidden`).

---

## 4. Código compartido (`src/shared/`)

| Carpeta | Contenido |
|---|---|
| `db/AppDatabase.ts` | Esquema Dexie (la app empieza vacía) |
| `components/` | Navbar, BottomNav, `Modal`, `PageHeader`, `ContextualToast`, `DraggableFAB` (botón de agregar) con `FabCapsule`, `FloatingSectionSwitcher` y `FloatingMenuButton` (lo que flota debajo; posición en `fabLayout.ts`, colores en `floatingStyles.ts` — ADR 016), `M3Select`, `ErrorBoundary`, átomos (`Button`, `Card`, `Badge`) y formularios (`FormSheet`, `FormField`…) |
| `constants/` | `appInfo.ts` (versión visible) y `changelog.ts` (Novedades dentro de la app; fuente de las notas de cada versión) |
| `hooks/` | `useBackButton` (pila LIFO del botón Atrás), `useInAppUpdate`, `useSwipeNavigation`, `useMediaQuery`… |
| `services/` | `updateService.ts` (lee version.json), `notificationService.ts`, `widgetSyncService.ts`, `backupScheduleService.ts`, `whatsNewService.ts` |
| `plugins/` | Envoltorios TypeScript de los plugins nativos de Android (`widgetBridge.ts`, `localRoom.ts`) |
| `utils/` | `backup.ts` y `backupSchema.ts` (formato de respaldo v2 y su validación pura, probado con `npm run test:backup`), `backupSummary.ts` (comparar una copia con lo actual antes de restaurarla), `uiPreferences.ts` (acceso seguro a preferencias visuales en `localStorage`), `keyboardNav.ts` (navegación roving tabindex con flechas/Home/End), `sanitizeHtml.ts` (DOMPurify), `theme.ts` y `paletteGenerator.ts` (Material You), `calendarDates.ts`, `version.ts` |
| `styles/`, `theme/` | Clases de superficie comunes y tokens |
| `avatar/` | Los 63 adornos de la foto de perfil; la nativa los genera desde aquí con `tools/sync-avatar.mjs` (ADR 065) |
| `seasons/`, `wallpapers/` | Efectos de temporada y patrones del papel tapiz |

---

## 5. Modelo de datos

### 5.1 `AgendaUniversitariaDB` (Dexie, `src/shared/db/AppDatabase.ts`)

| Tabla | Clave e índices | Modelo (tipo) | Desde |
|---|---|---|---|
| `subjects` | `id, name, code, professorId` | `Subject` (`features/subjects/types`) | v1 (índice `professorId` en v3) |
| `professors` | `id, name, *subjectIds` | `Professor` | v1 |
| `scheduleSlots` | `id, subjectId, professorId, dayOfWeek, startTime` | `ScheduleSlot` (`dayOfWeek` 1=lunes…7=domingo, horas "HH:mm") | v1 |
| `notes` | `id, subjectId, title, updatedAt, *tags` | `Note` (`content` = HTML de Tiptap; `subjectId` '' = personal) | v1 |
| `noteImages` | `id, noteId, createdAt` | `NoteImage` (Blob) | v2 |
| `noteAudios` | `id, noteId, createdAt` | `NoteAudio` (Blob) | v4 |
| `agendaEvents` | `id, date, type, subjectId` | `AgendaEvent` (`date` "AAAA-MM-DD" local; `type` task/exam/reminder/holiday) | v5 |
| `studySessions` | `id, subjectId, startedAt` | `StudySession` | v6 |
| `roomContacts` | `deviceId, lastSeen, name` | `RoomContact` | v7 |
| `campusEvents` | `uid, course, eventId` | `CampusEvent` (lo recibido; `eventId` = evento de la agenda) | v8 |
| `campusCourses` | `code, subjectId` | `CampusCourse` | v8 |
| `campusConnection` | `id` | `CampusConnection` (enlace con token: **nunca** en copias ni transferencias) | v8 |
| `campusNews` | `id, at, eventId, course` | `CampusNews` (qué cambió en cada lectura; solo de este equipo, se borra a los 60 días) | v9 |
| `subjectDocuments` | `id, subjectId, createdAt` | `SubjectDocumentRecord` (metadatos de Biblioteca; binarios siguen en `AgendaDocsCacheDB`, ADR 049) | v10 |
| `agendaSounds` | `id, createdAt` | `AgendaSound` (Blob; grabaciones para los avisos, ADR 051) | v11 |
| `alertLog` | `id, at` | `AlertLogEntry` (avisos que ya llegaron a este equipo, 30 días; ADR 054) | v12 |

**Regla de migraciones:** nunca modificar ni borrar un `this.version(n)` existente. Un cambio de esquema
es siempre un `this.version(n+1)` nuevo que solo añade (tablas o índices). Los datos de los estudiantes
existen solo en sus dispositivos: una migración rota los destruye.

### 5.2 Otros almacenes
- **`AgendaDocsCacheDB`** (IndexedDB nativo, `features/subjects/services/documentStorage.ts`): binarios de los documentos de la Biblioteca, separados para no frenar las consultas del horario.
- **`localStorage`**: preferencias y estado de UI (claves con sufijo `_v1`, `_v2`…). Ajustes: `SETTINGS_STORAGE_KEY` en `features/settings`.
- **Respaldos:** JSON con `version: 2` (`shared/utils/backup.ts` + `backupSchema.ts`), validado al importar y verificado con `docs/architecture/shared-contract.json` (`npm run test:backup`). Mantener la compatibilidad con respaldos anteriores.
- **Windows:** `desktop-permissions.json` y, si el MCP está activo, `mcp-endpoint.json` en `%APPDATA%\agenda-universitaria`.

### 5.3 Fechas
Todas las fechas de agenda son claves locales `AAAA-MM-DD` (`toDateKey`/`fromDateKey` en
`shared/utils/calendarDates.ts`). No usar `toISOString()` para fechas de calendario: corre el día por la zona horaria.

---

## 6. Puentes nativos

### 6.1 Windows (Electron) — `electron/`

| Archivo | Responsabilidad |
|---|---|
| `main.cjs` | Ventana única (instancia única), bandeja del sistema, recordatorios (cada 15 s), permisos de notificación, respaldos en Documentos, actualizaciones (descarga + SHA-256 + instalador), apertura segura de documentos, y los servidores de abajo |
| `preload.cjs` | `contextBridge` → `window.electronAPI` (contrato tipado en `src/electron.d.ts`) |
| `transferServer.cjs` | Servidor temporal del QR de transferencia completa (ADR 009) |
| `quickShareServer.cjs` | Servidor efímero por bloques de 512 KiB y cliente HTTP local para `agenda-share://v1` (ADR 046) |
| `roomServer.cjs` | Servidor de la Sala Local en la red (ADR 013) |
| `roomBeacon.cjs` | «Salas en esta red»: anuncio y escucha por UDP de difusión, puerto 47811 (ADR 013) |
| `campusLogin.cjs` / `campusPageScripts.cjs` | «Identificar mis materias»: ventana del campus con sesión en memoria (Windows) y funciones que corren dentro de la página, compartidas con Android (ADR 019 §3.1) |
| `mcpProtocol.cjs` / `mcpServer.cjs` / `mcpBridge.cjs` | Asistentes de IA por MCP: catálogo compartido, Streamable HTTP en `127.0.0.1:<puerto>/mcp` y puente stdio (ADR 015 y 018) |
| `installer.nsh` | Macros NSIS (cerrar la app antes de instalar) |

Canales IPC (`ipcMain.handle`): `sync-reminders`, `set-tray-weather`, `show-notification`, `open-notification-settings`,
`save-backup-file`, `transfer-start/stop`, `quick-share-start/stop/chunk-reply/http`, `room-host-*`, `room-client-*`, `room-lan-beacon`, `room-lan-discovery`, `room-notify`,
`mcp-get-status`, `mcp-set-enabled`, `mcp-set-write-enabled`, `mcp-set-auto-apply`, `mcp-set-area`, `mcp-set-port`, `mcp-regenerate-token`, `mcp-respond`, `get/set-launch-at-login`, `download-update`,
`install-update`, `open-document`. Al añadir uno: `main.cjs` + `preload.cjs` + `src/electron.d.ts`.

Seguridad: `contextIsolation: true`, `nodeIntegration: false`, CSP en `index.html`
(`connect-src 'self' https:`), enlaces externos solo `http/https/mailto/tel`, documentos solo con
extensiones permitidas (`OPENABLE_DOCUMENT_EXTENSIONS`).

### 6.2 Android (Capacitor) — `android/app/src/main/java/com/agenda/universitaria/`

| Clase | Responsabilidad |
|---|---|
| `MainActivity.java` | Actividad de Capacitor; registra los plugins |
| `WidgetBridgePlugin.java` | Puente nativo general (pese al nombre): datos de widgets, descargas y respaldos (SAF), compartir archivos y texto, portapapeles de imágenes, descarga e instalación de actualizaciones, servidor del QR, huella (biometría), contactos, abrir documentos y enlaces, imprimir (PrintManager) |
| `AgendaWidgetProvider/Service`, `ScheduleDayWidgetProvider/Service`, `AgendaEventsWidgetProvider/Service`, `StudyTimerWidgetProvider` | Widgets de pantalla de inicio (RemoteViews): Horario y apuntes, Horario por día, Agenda y Pomodoro. Estilo común en `WidgetThemeHelper` (papel, aguada, tinta) y `WidgetRowBinder`; listas en `WidgetCollection`; abrir la app en una sección con `WidgetOpenTarget` (ADR 021, decisiones 59-61) |
| `StudyTimerPlugin/Notifier/Receiver` | Temporizador de estudio con notificación persistente |
| `campus/CampusSyncPlugin` / `CampusSyncWorker` / `CampusIcs` | Campus virtual: revisión cada 30 min con la app cerrada (WorkManager) y aviso de actividades nuevas (ADR 019, fase 4) |
| `CampusBrowserPlugin` / `CampusBrowserActivity` | Campus virtual: pantalla con la página del campus para iniciar sesión y leer cursos, calendario y enunciados (ADR 019 §3.1) |
| `room/LocalRoomPlugin`, `LocalRoomServer`, `LocalRoomForegroundService`, `NearbyRoomTransport`, `LanBeacon` | Sala Local (servidor, servicio en primer plano, Nearby Connections, anuncio y escucha UDP en la red wifi) |
| `LocalTransferServer.java` | Servidor del QR teléfono ↔ PC (transferencia completa) |
| `QuickShareServer.java` | Servidor efímero por bloques de 512 KiB para `agenda-share://v1` (ADR 046) |

Variantes (`android/app/build.gradle`): `github` (actualizador propio, permiso de instalar paquetes) y
`play` (sin actualizador). Mismo `applicationId`.

### 6.3 Asistentes de IA (MCP, solo Windows)
`Antigravity → POST 127.0.0.1:<puerto>/mcp (Streamable HTTP + token)` y `Claude Desktop → mcpBridge.cjs (stdio) → /mcp/v1/call`;
los dos → `mcpServer.cjs` → IPC → `features/mcp`. Catálogo en `mcpProtocol.cjs` (tipo de cada herramienta: read, ui, write, delete).
Desactivado por defecto. Puerto, token y permisos en `desktop-permissions.json` (`mcp`, `mcpWrite`, `mcpAutoApply`,
`mcpAreas`, `mcpPort`, `mcpToken`). Los `filePath` (imágenes, audios, archivos) los valida y lee el proceso principal. Cambiar necesita `mcpWrite` y la aprobación del estudiante (salvo «Aplicar sin preguntar»;
borrar siempre pregunta). El proceso principal avisa con `mcp-request` y retira la pregunta con `mcp-cancel`;
`exportar_media_apunte` escribe los archivos en `%TEMP%\agenda-universitaria-mcp\<noteId>`. Guía de usuario: [`docs/mcp-asistentes-ia.md`](../mcp-asistentes-ia.md).

---

## 7. Actualizaciones dentro de la app

1. `updateService.ts` lee `https://raw.githubusercontent.com/JorgeBarrera117/Agenda-Universitaria/main/public/version.json`.
2. Si `latestVersion` es mayor que `APP_INFO.version`, ofrece actualizar.
3. Android descarga `apkDownloadUrl` y verifica `apkSha256`; Windows descarga `desktopDownloadUrl` y verifica `desktopSha256`. Solo se aceptan enlaces de los Releases del repositorio.

Por eso **`version.json` se actualiza siempre al final**, cuando la Release ya existe (ver
[`docs/release-process.md`](../release-process.md)).
