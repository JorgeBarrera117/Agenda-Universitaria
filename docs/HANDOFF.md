# Guía de traspaso

Para quien continúe **Agenda Universitaria** en otra computadora: una persona o un asistente de IA.
Léela entera antes de cambiar código. Estado al **9 dic 2026**, versión publicada **1.7.11.24** (con ajustes locales de auditoría listos sobre `main`).

---

## 1. El proyecto en un minuto

- **Qué es:** agenda académica para estudiantes universitarios (horario, agenda de tareas y exámenes, materias, docentes, apuntes, archivos, modo estudio, compartir en clase).
- **Principio rector:** *offline-first*. Todo vive en el dispositivo (IndexedDB con Dexie). No hay servidor ni cuentas. Solo se conecta a internet para buscar actualizaciones en GitHub y, si el estudiante guarda su enlace, para leer el calendario de su campus.
- **Plataformas:** Web/PWA (GitHub Pages), Android (APK en GitHub Releases) y Windows (instalador y portable en GitHub Releases). Google Play está preparado pero **no publicado**.
- **Stack:** React 19, TypeScript 6 (estricto, sin `any`), Vite 8, Tailwind v4, Dexie 4, Tiptap 3, Capacitor 8, Electron 45.
- **Idioma:** la interfaz, los comentarios, la documentación y los commits están en **español**.

## 2. Primer día

1. Prepara el entorno con [SETUP.md](../SETUP.md) (Node 24, JDK 24, Android SDK 36, `gh`).
2. `npm ci` y `npm run dev` → `http://localhost:5173` (la primera vez carga datos de demostración).
3. Lee el [mapa del proyecto](architecture/project-map.md): dónde está cada cosa.
4. Ojea las [decisiones de arquitectura](decisions/README.md), sobre todo la 001 (stack), 003 (botón Atrás), 004 (seguridad), 005 (tokens de diseño) y 008 (distribución).
5. Si vas a publicar: consigue la **llave de firma de Android** (SETUP §5) y lee [release-process.md](release-process.md).

## 3. Reglas que no se pueden romper

Estas reglas protegen los datos y las actualizaciones de los estudiantes. Romper una puede hacer que
alguien pierda su información o no pueda actualizar nunca más.

| # | Regla | Por qué |
|---|---|---|
| 1 | **Migraciones de Dexie solo aditivas.** Nunca editar ni borrar un `this.version(n)`; los cambios van en `version(n+1)`. | Los datos solo existen en cada dispositivo; una migración rota los borra. |
| 2 | **La UI no toca Dexie.** Componentes → hooks → repositorios (`features/*/repositories`). | Patrón Repositorio (AGENTS.md). |
| 3 | **TypeScript estricto, sin `any`.** | Regla del proyecto; el modelo de datos es el contrato con los respaldos. |
| 4 | **La misma llave de firma de Android siempre** (huella `1f386dcf…fdda69`). | Android no instala actualizaciones firmadas con otra llave. |
| 5 | **`public/version.json` se actualiza al final**, después de publicar y verificar la Release. | Las apps lo leen desde `main`; si va antes, anuncian una descarga inexistente. |
| 6 | **`versionCode` solo crece** (+1 por cada APK, también los de prueba). | Android rechaza un código menor o igual. |
| 7 | **Compatibilidad con respaldos:** el formato `version: 2` de `shared/utils/backup.ts` debe seguir importando respaldos anteriores. | Los estudiantes restauran respaldos viejos. |
| 8 | **Nunca subir secretos** (`*.keystore`, `*.jks`, `android/keystore.properties`). Están en `.gitignore`. | El repositorio es público. |
| 9 | **Seguridad del HTML:** el contenido de apuntes pasa por DOMPurify (`shared/utils/sanitizeHtml.ts`); no relajar la CSP de `index.html` ni las validaciones IPC de `electron/main.cjs`. | ADR 004. |
| 10 | **Fechas de calendario como claves locales `AAAA-MM-DD`** (`toDateKey`/`fromDateKey`), nunca `toISOString()`. | `toISOString` corre el día por la zona horaria. |
| 11 | **Cada modal, editor o subvista registra el botón Atrás** con `useBackButton` y su prioridad. | En Android el botón Atrás cerraría la app (ADR 003). |
| 12 | **Colores con tokens** (`var(--color-md-…)`), no colores fijos de Tailwind en superficies. | Temas claro/oscuro y paletas Material You (ADR 005). |

## 4. Cómo trabajar sin romper nada

**Antes de cambiar:** busca dónde se usa lo que vas a tocar (`grep`, o el grafo de `graphify-out/` si
existe) y lee el ADR del área.

**Después de cambiar**, siempre:

```powershell
npx tsc -b --noEmit   # sin errores
npm run lint          # 16 avisos de línea base; no añadas nuevos
npm run build         # lo mismo que la CI
```

Y **prueba en la plataforma afectada**:
- **Web:** `npm run dev`. Revisa también el tamaño de teléfono (375×812) y de PC (1366×768).
- **Escritorio:** usa un perfil temporal para no tocar tus datos (`--user-data-dir`, SETUP §3).
- **Android:** `npm run android:github` e instala el APK en un teléfono.

**Al probar, no destruyas datos:**
- No edites ni borres apuntes o eventos reales.
- Crea datos de prueba marcados («(prueba)») y bórralos al terminar.
- No borres un apunte que esté abierto en el editor, porque provoca «Este apunte ya no existe».

**Commits:** *Conventional Commits* en español (`feat(agenda): …`, `fix(notes): …`,
`chore(release): …`). El autor trabaja directamente sobre `main`.

**Decisiones nuevas:** si añades una pieza de arquitectura (un servidor, una tabla, un plugin
nativo), escribe un ADR (ver [decisions/README.md](decisions/README.md)).

## 5. Publicar

Resumen (el detalle con comprobaciones está en [release-process.md](release-process.md)):

1. Entrada en `src/shared/constants/changelog.ts` (y la misma en `CHANGELOG.md`).
2. Subir la versión en `build.gradle`, `package.json` y `appInfo.ts`; commit y push.
3. Compilar el APK (`assembleGithubDebug`) y verificar la versión y la firma.
4. Compilar Windows en `release/v<versión>`.
5. Crear la Release en GitHub con los tres archivos y verificar los hashes descargados.
6. Actualizar `public/version.json`; commit y push.

## 6. Secretos y lo que no está en el repositorio

| Qué | Dónde | Nota |
|---|---|---|
| Llave de firma de Android (`debug.keystore`) | Fuera del repo; copia del autor en una carpeta privada | Imprescindible para publicar actualizaciones |
| Llave de Google Play | No existe todavía | Irá en `android/keystore.properties` + `.jks` (ignorados) |
| Certificado de Windows | No existe | Los `.exe` no están firmados; integridad por SHA-256 |
| Decisiones (ADR) | Obsidian del autor + copia en `docs/decisions/adr/` | La copia del repo está completa |
| Datos de usuarios | Solo en sus dispositivos | No hay servidor ni copia central |

## 7. Trampas conocidas

- **Vista Hoja de apuntes:** la paginación se calcula midiendo el DOM con `requestAnimationFrame`. En pestañas en segundo plano no corre (al probar, mantén la pestaña visible). Los párrafos sin texto se paginan como bloque (`extensions/Pagination.ts`).
- **Pestañas «keep-alive»:** las ocultas siguen montadas con `content-visibility: hidden`. Las herramientas que miden el DOM pueden contar contenido oculto.
- **Vite y dependencias cargadas bajo demanda** (MathLive, KaTeX…): deben estar en `optimizeDeps.include` o da `504 Outdated Optimize Dep`.
- **Electron:** el paquete **no** incluye `node_modules` (`"!node_modules/**/*"`). El código de `electron/` solo puede usar módulos de Node y Electron, no librerías npm.
- **electron-builder** deforma las versiones de cuatro números: por eso los `artifactName` van escritos a mano en `package.json`.
- **No extraer `app.asar` en la raíz del repositorio:** `@electron/asar extract-file` escribe en la carpeta actual y puede sobrescribir `index.html`.
- **Datos de la app de escritorio:** la instalada y la de desarrollo comparten `%APPDATA%\agenda-universitaria`. Para pruebas, usa `--user-data-dir`.
- **Android 7 (minSdk 24):** `java.util.Base64` no existe; el código nativo usa hexadecimal.
- **Editor de apuntes en tableta y PC:** desde `WIDE_EDITOR_QUERY` (≥ 768 × 560 px, igual que la variante `wide:` de index.css; si no coinciden, la cinta queda en un hueco oculto) la cinta no va en un portal a `<body>` sino al hueco `toolbarHost` de `NoteEditor` (bajo la barra de título) y el pie a `statusHost`. No la metas dentro de la hoja: la vista Hoja usa `zoom` CSS y escalaría la cinta. En el teléfono no hay cabecera arriba: la barra de abajo tiene dos filas (selector «Inicio ▾» + herramientas; volver, título, deshacer, vista y ⋮). Ver ADR 016.
- **Lint:** la línea base son 16 **avisos**; revisa también que haya 0 **errores** y que `npm run lint` termine con código 0 (una regla de hooks rota sale como error, no como aviso).

## 8. Estado y pendientes

- **Cambios en rama `borrador/restablecer-y-auditoria` (`1.7.11.24.1`, `versionCode 171145`, 9 dic 2026 — sin unir a `main` ni tocar `version.json`):** registro para el siguiente asistente (Claude, Codex u otra IA) de lo corregido y añadido:
  - **Solo instalador de Windows + APK (sin portable):** retirado el objetivo `portable` y `electron:portable` de `package.json` y actualizado `docs/release-process.md`. La web se actualizará automáticamente al integrar a `main`.
  - **Lint y `dist-island/`:** añadido `dist-island` a `.gitignore` e `ignorePatterns: ["dist-island/**"]` en `.oxlintrc.json`. La carpeta compilada desde la rama `borrador/isla-editor-nativa` quedaba sin ignorar en `main` y hacía que `npm run lint` disparara 5 619 avisos sobre JS minificados en vez de los 16 avisos reales de `src/`.
  - **Fecha local en nombres de respaldo (`src/shared/utils/backup.ts`):** cambiado `new Date().toISOString().split('T')[0]` por `toDateKey(new Date())` (regla 10: evita que tras las 19:00 UTC-5 el archivo salga con la fecha de mañana).
  - **Límites de eventos MCP igualados con Agenda y copias (resuelve el fallo conocido anterior):** `src/features/mcp/services/mcpWriteTools.ts` (`PLACE_MAX = 80`, `NOTES_MAX = 1_000`), `electron/mcpProtocol.cjs` (descripciones de `lugar` y `notas`) y `src/features/agenda/repositories/agendaRepository.ts` (`normalize()` también recorta `place` a 80 y `notes` a 1000).
  - **Campus virtual — pruebas del fix `44ce9ad` y limpieza:** extraídas las funciones puras `normalizeCampusLink`, `campusLinkWarning` y `campusHostOf` a `src/features/campus/utils/campusLinks.ts` (re-exportadas desde `campusDownload.ts` sin romper imports); `CampusSettings.tsx` calcula el aviso una sola vez y evita `new URL(...)` sin protección en el render; añadidos casos en `scripts/campus-ics.test.mjs` para sesión de invitado en `readCoursesInPage` (`electron/campusPageScripts.cjs`) y enlaces de `moodle.org` / `moodle.net` (22 pruebas pasando).
  - **Documentación puesta al día:** actualizados `docs/HANDOFF.md`, `docs/architecture/project-map.md` y `docs/decisions/README.md`.
  - **«Restablecer la app» (paridad con nativa `0.5.67-borrador`):** añadida opción en *Ajustes → Datos y seguridad* (`SettingsView.tsx` + `ConfirmDialog` destructivo) respaldada por `src/features/settings/services/appResetService.ts`. Borra `AgendaUniversitariaDB` (incl. tablas y enlace del Campus), `AgendaDocsCacheDB`, `localStorage`/`sessionStorage`, preferencias nativas de Android (`WidgetBridgePlugin.resetAppData`, `StudyTimerNotifier.resetAll`, `CampusSync` y avisos locales) y archivos locales/servicios de Electron (canal IPC `reset-app-data` en `main.cjs`, `preload.cjs` y `electron.d.ts`). Marca `SKIP_DEMO_SEED_KEY` (`freshInstall.ts`) para recargar vacía con apariencia de instalación nueva sin volver a sembrar materias de muestra; nunca toca copias exportadas.
- **Publicado:** 1.7.11.24 (Android + Windows + Web, 8 dic 2026): fix en Campus virtual (`44ce9ad`): `electron/campusPageScripts.cjs` espera en sesiones de invitado (`.usermenu .login`, `.logininfo a[href*="/login/index.php"]`) para no cerrar la página antes de iniciar sesión; `campusLinkWarning` rechaza y explica los enlaces de `moodle.org` / `moodle.net`.
- **Publicado antes:** 1.7.11.23 (4 dic 2026): color propio para la barra de abajo en Ajustes → Apariencia y tema → «Barra de abajo» (`NavBarColorSection` en `ThemeStudio.tsx`, `applyNavBarColor`/`navBarInkFor` en `theme.ts`, respaldo en `settingsBackup.ts`; ADR 021, decisión 64). Seguido el 5 dic por limpieza de 15 archivos sin uso (`481c494`: `SettingsModal.tsx`, `quarks.ts`, `App.css`, `src/assets/*` y 9 SVGs).
- **Publicado antes:** 1.7.11.22 (4 dic 2026): barra inferior con colores de la paleta y sombra gris que ya no pisa `.shadow-xs` (ADR 021, decisión 63).
- **Publicado antes:** 1.7.11.21 (4 dic 2026): widgets nativos de Android en estilo «Papel y tinta» + nuevos widgets «Agenda: lo próximo» (`AgendaEventsWidgetProvider/Service`) y «Pomodoro» (`StudyTimerWidgetProvider`), listas `RemoteCollectionItems` (Android 12+), apertura directa desde widgets (`useWidgetOpen.ts`) y barra inferior invertida (ADR 021, decisiones 59–62).
- **Publicado antes:** 1.7.11.20 (Android + Windows + Web, 4 dic 2026): decisiones 51–58 del ADR 021, hechas en la rama `borrador/apariencia-compacta` y unidas a `main` por avance rápido. Rótulos de lista y filtro elegido visibles con «Suave» (`LIST_HEADER_CLASS`, `filterChipClass`); barra inferior de color fijo (`--soft-nav-fill`); Apariencia compacta (bloque «Color» con paletas en fila, «Crea tu paleta» en mosaicos, papel tapiz al final y plegado en `WallpaperPicker`); fondo exacto con «Otro color» (`applyExactBackground`, `--soft-card-keep`); saludo de temporada en píldora bajo la cabecera del Horario; segmento elegido en tinta (`SegmentedControl`); cambio de pestaña sin redibujar las vistas (`activeTabStore.ts`, `WhenTabVisible`, `TabBackButton`; animación de 220 ms, precarga en 800 ms y al tocar la barra, esqueleto con retraso). Pendiente: probarlo en un teléfono real, sobre todo el botón Atrás en el editor y el lector de Apuntes. Próxima decisión del ADR 021: 65.
- **Publicado antes:** 1.7.11.19 (Android + Windows + Web, 4 dic 2026): decisiones 46–50 del ADR 021. «Suave» es el acabado por defecto y las instalaciones nuevas empiezan con «Papel y tinta» (`freshInstall.ts`, `NEW_INSTALL_APPEARANCE`; las instalaciones anteriores conservan lo suyo); red de contraste para cualquier paleta (`readableTokens.ts`, en `resolvePalette`); tarjetas más claras con «Suave» en modo claro (`--color-md-card-bg-base` en `index.css`); barra inferior con contorno y degradado (`SOFT_NAV_SCRIM_CLASS`); en el teléfono, cabecera de papel como en PC y sin cápsula flotante (`FabCapsule` no se monta con «Suave»), con el semestre junto a Compartir. Pendiente: probarlo en un teléfono y una PC reales. Próxima decisión del ADR 021: 51.
- **Publicado antes:** 1.7.11.18 (Android + Windows + Web, 4 dic 2026): estilo «Papel y tinta» ([ADR 021](decisions/adr/ADR_021_Estilo_Papel_y_Tinta_sobre_el_Papel_Tapiz.md), 45 decisiones): paleta `paper` y acabado de tarjeta `soft` (variante de Tailwind `soft:`), ambos opcionales (los valores por defecto no cambian); con «Suave», cabecera de papel con hueco donde encajan las pestañas (`SectionHeader`, `SectionTabPieces`), saludo de temporada en la cabecera (`useSeasonGreeting`), botones en tinta con disco del color del apartado, Ajustes en `SettingsPaperBlock`, tarjetas con cinta de color arriba (`.card-tinted`, `.card-spine` en `index.css`), y «Usar los colores de mi foto». Se hizo en la rama `borrador/estilo-papel-y-tinta` y se unió a `main` por avance rápido. Pendiente: probarlo en un teléfono y una PC reales.
- **Antes, en la 1.7.11.17:** en Windows, el clic derecho del editor de apuntes muestra las sugerencias del corrector y «Agregar al diccionario», y los demás campos de texto tienen menú del sistema ([ADR 016](decisions/adr/ADR_016_Editor_de_Escritorio_Tipo_Word_y_Botones_Flotantes.md), sección 15); en Android, la actualización desde la app revisa el espacio libre antes de descargar e instalar (`UpdateSpace`), borra el APK ya instalado y explica qué hacer si el instalador falla ([ADR 008](decisions/adr/ADR_008_Distribucion_Dual_GitHub_y_Google_Play.md)). Motivo: un Samsung Galaxy A13 mostraba «Se produjo un error durante el análisis del paquete». Pendiente: probar el aviso de poco espacio en un teléfono real.
- **Antes, en la 1.7.11.16:** rediseño de todos los apartados con 15 leyes de UX ([ADR 020](decisions/adr/ADR_020_Rediseno_con_Leyes_de_UX.md)): cabecera común `SectionHeader` con un solo botón relleno en el color del apartado (Agenda en verde), píldora de filtro común `filterChipClass`, fila plegable común `Disclosure`, confirmación común `ConfirmDialog` (foco en «Cancelar», verbo de la acción, rojo si borra) y menús de tres puntos con lo destructivo separado. Se hizo en siete entregas en ramas `borrador/rediseno-N-*`, probadas por el autor con las versiones de prueba 1.7.11.15.1 a .3 (borradores), y se unió a `main` por avance rápido. Las pantallas superpuestas (Sala Local, Ajustes) conservan `PageHeader` y los colores del tema.
- **Antes, en la 1.7.11.15:** campus virtual por calendario iCal ([ADR 019](decisions/adr/ADR_019_Integracion_con_el_Campus_Virtual_iCal.md)), fases 0, 1, 3 y 4: enlace o archivo, «Identificar mis materias» iniciando sesión en el campus (Windows: `electron/campusLogin.cjs`; Android: `CampusBrowserPlugin`; lo que corre en la página, compartido en `electron/campusPageScripts.cjs`), semestre completo con enunciados, archivos y enlaces, actualización sola al abrir y cada hora, avisos que abren su ficha y, en Android, revisión cada 30 min con la app cerrada (`campus/CampusSyncWorker.java`). Pruebas: `npm run test:campus` y `gradlew testGithubDebugUnitTest`. Probado por el autor en su teléfono y su PC con las versiones de prueba 1.7.11.14.1 a .9 (borradores).
- **Antes, en la 1.7.11.14:** MCP por Streamable HTTP para Antigravity y otros clientes, 44 herramientas para toda la app (imágenes, audios y archivos locales, Archivos de Biblioteca, docentes, días libres, respaldo), permisos por área y selector de configuración por cliente ([ADR 018](decisions/adr/ADR_018_MCP_por_Streamable_HTTP_y_Herramientas_Completas.md)); corrección de la copia automática de Windows con «Copia completa».
- **Antes, en la 1.7.11.13:** compartir y guardar notas de voz; ventana de permisos al primer inicio y Ajustes → Permisos; copia de seguridad completa con perfil, colores, papel tapiz y Archivos ([ADR 017](decisions/adr/ADR_017_Permisos_al_Primer_Inicio_y_Copia_de_Seguridad_Completa.md)); mover y cambiar el tamaño de fotos y notas de voz arrastrando ([ADR 016](decisions/adr/ADR_016_Editor_de_Escritorio_Tipo_Word_y_Botones_Flotantes.md), sección 14).
- **Antes, en la 1.7.11.12:**
  - el servidor **MCP** para asistentes de IA (solo Windows, desactivado por defecto; [ADR 015](decisions/adr/ADR_015_Servidor_MCP_de_Solo_Lectura_en_Escritorio.md), [guía](mcp-asistentes-ia.md)), verificado por el autor con Claude Desktop en las versiones de prueba 1.7.11.11.1 y .2;
  - «Salas en esta red» y volver a entrar en la Sala Local ([ADR 013](decisions/adr/ADR_013_Sala_de_Intercambio_Local.md), sección final);
  - la rama `ux/auditoria-heuristica`, ya unida a `main`: auditoría heurística de toda la app y el editor de apuntes tipo Word en tableta y PC, con una sola barra abajo en el teléfono ([ADR 016](decisions/adr/ADR_016_Editor_de_Escritorio_Tipo_Word_y_Botones_Flotantes.md)).
- **Falta probar en dispositivos reales:** los diálogos de permisos de Android y el de Windows, arrastrar fotos y audios con el dedo, restaurar una copia completa en otro equipo, la Sala Local entre teléfonos y PC, el editor nuevo en un teléfono y en la app de escritorio, y abrir en Word y Google Docs un .docx exportado con la configuración de página.
- **Proyecto paralelo (versión nativa Android):** en `E:\proyectos\Agenda-Universitaria-Nativa\` se desarrolla la versión nativa en Kotlin/Compose solo para Android (Windows sigue en Electron), documentada en los **ADR 022–038** (hasta `0.5.49`). En este repositorio hay además dos ramas locales sin unir a `main`: `borrador/isla-editor-nativa` (paquete web del editor TipTap para la nativa) y el worktree `codex/adr-039-campus` (ADR 039 y 040).
- **Preparado, no hecho:** publicación en Google Play (variante `play`, ficha en `docs/play-store/`).
- **Siguiente (campus):** la fase 2 del ADR 019, la pestaña `Agenda | Campus` (bandeja de novedades). El enlace del campus lleva un token: nunca en el repositorio.
- **Limpieza local opcional (pendiente de decisión del dueño):** quedan en la raíz 3 instaladores/APK antiguos de la `v1.7.11.23` (ignorados por git) y ramas `borrador/*` / `ux/*` ya integradas en `main`.
- **Ideas recogidas en auditorías:** completar exámenes y recordatorios en la agenda; probar en Word y Google Docs los .docx exportados con la nueva configuración de página; revisar en Vite el aviso menor `[INEFFECTIVE_DYNAMIC_IMPORT]` sobre `src/features/notes/utils/mathRender.ts`.

## 9. Documentos de referencia

| Documento | Para qué |
|---|---|
| [README.md](../README.md) | Presentación del proyecto |
| [SETUP.md](../SETUP.md) | Entorno, compilación y llave de firma |
| [architecture/project-map.md](architecture/project-map.md) | Mapa de carpetas, módulos, datos y puentes nativos |
| [architecture/overview.md](architecture/overview.md) | Capas y principios |
| [release-process.md](release-process.md) | Publicar paso a paso |
| [../VERSIONING.md](../VERSIONING.md) | Esquema de versiones |
| [../CONTRIBUTING.md](../CONTRIBUTING.md) | Convenciones de código y commits |
| [../AGENTS.md](../AGENTS.md) | Reglas para asistentes de IA |
| [decisions/README.md](decisions/README.md) | Índice de ADR |
| [mcp-asistentes-ia.md](mcp-asistentes-ia.md) | Conectar asistentes de IA (MCP) |
| [play-store/](play-store/) | Ficha y guía de Google Play |
