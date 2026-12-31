# Guía de traspaso

Para quien continúe **Agenda Universitaria** en otra computadora: una persona o un asistente de IA.
Léela entera antes de cambiar código. Estado al **30 dic 2026**: publicadas la **1.7.11.37** (web y Windows) y la **nativa 2.0.4** (Android).

---

## 1. El proyecto en un minuto

- **Qué es:** agenda académica para estudiantes universitarios (horario, agenda de tareas y exámenes, materias, docentes, apuntes, archivos, modo estudio, compartir en clase).
- **Principio rector:** *offline-first*. Todo vive en el dispositivo (IndexedDB con Dexie). No hay servidor ni cuentas. Solo se conecta a internet para buscar actualizaciones en GitHub y, si el estudiante guarda su enlace, para leer el calendario de su campus.
- **Plataformas:** Web/PWA (GitHub Pages), Android (APK en GitHub Releases) y Windows (instalador y portable en GitHub Releases). Google Play está preparado pero **no publicado**.
- **Stack:** React 19, TypeScript 6 (estricto, sin `any`), Vite 8, Tailwind v4, Dexie 4, Tiptap 3, Capacitor 8, Electron 45.
- **Idioma:** la interfaz, los comentarios, la documentación y los commits están en **español**.

## 2. Primer día

1. Prepara el entorno con [SETUP.md](../SETUP.md) (Node 24, JDK 24, Android SDK 36, `gh`).
2. `npm ci` y `npm run dev` → `http://localhost:5173` (empieza vacía: no hay datos de demostración).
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
npm run lint          # 0 avisos; no añadas ninguno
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
- **Lint:** 0 **avisos** y 0 **errores** (`.oxlintrc.json` ignora las carpetas generadas). Revisa también que `npm run lint` termine con código 0 (una regla de hooks rota sale como error, no como aviso).

## 8. Estado y pendientes

- **Publicada: 1.7.11.37, todo más a mano y apuntes a tu gusto (web y Windows, 30 dic 2026; en `main` desde `borrador/recomendaciones-ux`, [ADR 056](decisions/adr/ADR_056_Contenido_Primero_y_Atajos.md) a [066](decisions/adr/ADR_066_Cabecera_de_PC_con_Herramientas.md)), a la vez que la nativa 2.0.4:**
  - **PC:** buscador general (`features/search`, `Ctrl+K`), atajos (`useAppShortcuts.ts`), semana por horas (`WeekHoursView.tsx`), fichas en panel lateral desde 1024 px (`detailPanel.ts`) y clic derecho (`data-context-host`). Alta rápida con «Más opciones» en la Agenda. Pruebas: `npm run test:buscador` y `test:horario`.
  - **Segunda pasada:** los días libres cuentan en Horario y Materias (`holidayOn` en `useCampusPulse.ts` y `nextClassLabel.ts`), cabeceras de una franja sin hueco (`SectionHeader.tsx`, prop `data`), fechas sin repetir (`agendaWhenLabel`) y Ajustes sin resaltar lo normal.
  - **Tercera pasada:** Esc vuelve atrás en todas las pantallas (`useEscapeBack.ts`, `data-page-back`), fichas y formularios sin rótulos repetidos, acciones de la ficha como botones sueltos y el título del apunte en la barra al bajar.
  - **Cuarta pasada:** «Resumen de hoy» solo con lo que hay (`quietLine` en `daySummary.ts`), pestañas sin «(0)», contacto del docente sin emojis y barra de volver a todo el ancho desde 768 px (`PageHeader.tsx`).
  - **Quinta pasada:** los permisos opcionales no cuentan como pendientes (`permissionsSummary.ts`), la jornada en una franja y la semana entera en ventanas medianas (`ScheduleView.tsx`), un solo valor de «Ahora» en Clima y Campus sin repetir títulos ni códigos.
  - **Sexta pasada:** formularios y fichas sin letra de máquina, iniciales sin el título (`professorInitials.ts`), el día libre dicho una sola vez y sin clases en Clima ni en el resumen, y el reloj con la parte elegida rellena.
  - **Séptima pasada:** «Esta semana» con el tiempo de cada día y sin la ventana «Día por día», «Agregar sesión» en la cabecera de Estudio, y apuntes con listas, citas y extractos bien separados.
  - **Octava pasada:** código QR más grande y con instrucciones, «Compartir» con menos palabras, «wifi» escrito siempre igual y «hoy no tienes clases» en el día libre.
  - **Revisión con datos reales:** días libres ya empezados con la fecha de hoy, hoy visible en un día libre y materias virtuales con su ícono.
  - **Editor de apuntes (ADR 057):** fotos que se arrastran a los lados, «Texto al lado», paginado y Word con fotos flotantes, tabla con nombres en los botones.
  - **Editor de apuntes (ADR 058):** panel «Todas las opciones» con buscador, tabla y sangría con el dedo, formas también en la web. El editor de Android sale ahora de esta misma rama (`src/island`, `npm run build:island`); `borrador/isla-editor-nativa` ya no se usa.
  - **Editor de apuntes (ADR 059):** ancho de columnas y alto de filas arrastrando los bordes o con «Tamaño», la tabla entera se mueve con su botón de cuatro flechas, y «Diagrama» (`components/diagram/`): objetos unidos con flechas, guardados como imagen con sus datos en `data-diagram`.
  - **Barra del editor (ADR 060):** tamaño de letra real en los títulos, el doble de herramientas a la vista en el teléfono, mini barra al elegir texto con el ratón (en el teléfono, la barra pasa sola a «Inicio»), y favoritas y últimas usadas en «Todas las opciones».
  - **Botones que se explican (ADR 061):** ayuda propia al pasar el ratón, motivo al tocar un botón apagado (`offWhen`, no solo `disabled`), «Tabla» con ocho botones y tres menús, y unir una celda con su vecina sin arrastrar.
  - **Tarjetas, buscadores y filtros alineados (ADR 062):** usa `ListToolbar` + `SearchField` y `CHIP_ROW_CLASS` (en hojas, `CHIP_ROW_INSET_CLASS`); en la nativa, `SearchBar`, `ToolbarButton` y `ChipRow`.
  - **Importar por QR o archivo (ADR 063):** un «Importar» nuevo llama a `shareHub.openImport(...)`, no al selector de archivos. Qué códigos atiende cada dispositivo está en `unsupportedQrHint`.
  - **Fichas (ADR 064):** cada dato es un `DetailRow` (`DetailKit.tsx`, y su gemelo `ui/DetailKit.kt` en la nativa). No dibujes filas propias; lo que vaya en `leading` mide 40 px.
  - **Adornos de la foto (ADR 065):** se dibujan en `shared/avatar/accessories.ts` y la nativa los genera con `tools/sync-avatar.mjs`. Solo dibujos propios: nada de logos, nombres ni personajes de series. Un texto largo en una ficha va en `DetailText`.
  - **Cabecera de PC (ADR 066):** con Suave y desde 1024 px, `SectionHeader` tiene dos niveles. Lo que busca o filtra va en `tools`, no debajo; una búsqueda que solo existe ahí se ignora si no hay `useWideHeader()`.
  - **Ícono de la materia (ADR 062):** donde sale el nombre de una materia va delante su ícono con su color. En la web, `SubjectText.tsx`; en la nativa, `SubjectText` de `ui/CardKit.kt`.
  - **Nativa:** la 2.0.4 (`versionCode` 200004) sale de la rama del mismo nombre, unida a `main` en su repositorio.
  - Los `.exe` publicados salen de `bd582fe`. Probados empaquetados con un perfil temporal: datos creados en la 1.7.11.36 y abiertos en la 1.7.11.37 (conteos iguales), los cinco apartados, el buscador y un apunte. La nativa, en un emulador: 2.0.3 publicada y 2.0.4 encima, con su materia, su docente y su apunte.
  - Falta probar: arrastrar fotos y tablas en una tableta, y la vista de dos paneles de la nativa en una tableta real.
  - En la app de Windows se revisaron los cinco apartados, Ajustes, Avisos y los permisos del primer inicio en una ventana de 920×620, con un perfil temporal; en la quinta pasada, también con datos de prueba. Falta arrastrar una tarea a otro día del calendario.
- **Publicada: 1.7.11.36, cambiar de pantalla al instante (web y Windows, 22 dic 2026; en `main` desde `borrador/cambio-de-apartado`, ampliación del [ADR 055](decisions/adr/ADR_055_Decoracion_en_un_Lienzo_y_Modo_Ligero.md)):** sin View Transitions (ni entre apartados ni la apertura circular), que retrasaban la pantalla y perdían clics, y la Agenda ya no dibuja las tarjetas que no se ven. Los `.exe` publicados salen de `f3c7f6b`. Falta probarla en una computadora lenta de verdad.
- **Publicada: 1.7.11.35, la agenda más ligera en la computadora (web y Windows, 22 dic 2026; en `main` desde `borrador/rendimiento-windows`, [ADR 055](decisions/adr/ADR_055_Decoracion_en_un_Lienzo_y_Modo_Ligero.md)):**
  - Nieve y fuegos en un solo lienzo (`shared/seasons/SeasonCanvas.tsx`, `seasonScenes.ts`), en pausa sin foco o con algo encima. Una pantalla completa nueva que no sea un diálogo lleva `data-covers-app`.
  - Modo Ultra Fluidez automático en computadoras modestas (`isModestHardware`), con aviso único. Pruebas: `npm run test:rendimiento`.
  - Los `.exe` publicados salen de `1de68d5`. Falta probarla en una computadora lenta de verdad.
- **Publicada: 1.7.11.34 (web y Windows, 22 dic 2026; en `main` desde `borrador/clima-voz-actualizaciones-pwa`), a la vez que la nativa 2.0.3:** la web y Windows reciben lo de las nativas 2.0.1 y 2.0.2.
  - **Clima** (`features/weather`, [ADR 052](decisions/adr/ADR_052_Clima_de_Tu_Ciudad.md)). En vez del widget, el ícono de la bandeja de Windows (`set-tray-weather`).
  - **Voz en los avisos** ([ADR 051](decisions/adr/ADR_051_Voz_Propia_en_los_Avisos.md)): Dexie **versión 11** (`agendaSounds`) y sección `agendaSounds` de la copia. Suena en Windows; el navegador no programa avisos.
  - **Actualizaciones:** la descarga vive fuera de React (`useInAppUpdate.ts`), sigue en segundo plano y avisa al terminar. Ya no instala sola: espera a «Instalar ahora». La versión nueva queda fijada en la campana (`UpdateAlertCard.tsx`).
  - **Guía visual** ([ADR 053](decisions/adr/ADR_053_Guia_Visual_con_21_Leyes_de_UX.md)): `ChoiceChip` y `optionCardClass` para todo lo elegible, `fillWithInk` para lo que va sobre un color del estudiante, `formatBytes` para tamaños.
  - **Avisos que llegan e historial** ([ADR 054](decisions/adr/ADR_054_Avisos_que_Llegan_e_Historial.md)): Dexie **versión 12** (`alertLog`, no va en copias). `useAlertDelivery` (en `BackgroundSyncManager`) guarda cada aviso a su hora; «Resumen de hoy» es `DaySummarySheet.tsx`. La nativa lo tiene desde la 2.0.3, sin publicar.
  - **Repaso apartado por apartado** (ADR 053, detalle en [auditoría](ux/auditoria-leyes-de-ux.md)): **Horario, Agenda, Materias, Docentes, Biblioteca, Estudio, Sala Local, Notificaciones y Ajustes hechos**: el repaso está completo. En Horario, las tarjetas de Semana y Día salen de `classesOf` (`ScheduleView.tsx`) y las reglas de cruce y duración de `slotPlanning.ts` (`npm run test:horario`). En la Agenda, `canPostpone` y `nextClassOf` tienen sus pruebas en `npm run test:agenda`. En Materias y Docentes, `removeSubject`, `removeProfessor` y `deleteDocument` devuelven la función que deshace; lo demás se prueba con `npm run test:materias`. `fileFormats.ts` es la única fuente de íconos, colores y grupos de archivo. En Biblioteca, la búsqueda sale de `noteSearch.ts` y `documentList.ts` y los nombres de `fileNames.ts`, con sus pruebas en `npm run test:biblioteca`. En Estudio, el resumen y las reglas del registro están en `studyStats.ts` (`npm run test:estudio`) y el «Deshacer» del reloj en `useStudyControls.ts`. En Sala Local, los textos y grupos salen de `roomText.ts` y `roomThread.ts` (`npm run test:sala`); falta probarla entre dispositivos reales. En Notificaciones, las filas de la campana salen de `alertRowText` y los textos de los avisos de `notificationTexts.ts` (`npm run test:agenda`); probados en la app de escritorio con perfil temporal. En Ajustes, una copia se lee con `prepareRestore` y no cambia nada hasta `apply`; una opción nueva se añade también a `settingsSearch.ts` (`npm run test:ajustes`). Restaurar una copia y el PIN se probaron también con el `.exe` compilado (22 dic 2026).
  - **Campus que no se actualiza solo** ([ADR 048](decisions/adr/ADR_048_Bandeja_de_Novedades_del_Campus.md), punto 6): `campusAuto.ts` lo dice en Ajustes, en la Agenda y en la campana (`CampusReminderCard.tsx`). Los `.exe` publicados salen de `5fda1ae`; probados empaquetados con perfil temporal: datos de la 1.7.11.32, copias, bloqueo por PIN y este aviso.
  - Probado en navegador y en Electron con perfil temporal, con el micrófono, la descarga y la ubicación simulados. Falta en un equipo real: grabar con un micrófono, «Usar mi ubicación» en Windows e instalar una versión descargada.
- **Publicado en la 1.7.11.32 (rama `borrador/pwa-fases-4-7`, unida a `main` el 19 dic 2026): Fases 1–7 de la PWA completas y verificadas:**
  - *Integración local:* reúne `borrador/primitivas-y-tokens`, `borrador/novedades-campus` (ADR 048, Dexie v9) y `claude/hopeful-maxwell-1ccf2d` (`RichTextEditor` 3538 → 392 líneas y `SettingsView` 1152 → 354 líneas) sin tocar `main` ni las ramas originales.
  - *Fases 2–3 cerradas:* tokens `var(--color-md-...)` y `AlertBanner` completados en `SubjectDocumentsModal` (conservando colores de formato de archivo), `AlertRows`, `AlertCenterButton`, `SettingsPrimitives`, `BackupSection`, `LocalRoomButton`, `RoomAvatar`, `Navbar` y `BottomNav`.
  - *Fase 4:* `src/shared/utils/uiPreferences.ts` (preferencias visuales seguras con claves preservadas en `AgendaView`, `NoteEditor`, `editorPreferences`, `CampusPulseBento`) y `src/shared/utils/keyboardNav.ts` (navegación `ArrowLeft`/`ArrowRight`/`Home`/`End` con roving tabindex en `SegmentedControl`, `Navbar` y `BottomNav`).
  - *Fase 5:* `src/shared/utils/backupSchema.ts` (parseo y validación pura compatible con Node 24), `docs/architecture/shared-contract.json`, `scripts/backup-roundtrip.test.mjs` (`npm run test:backup`, 5/5) y `.github/workflows/ci.yml` actualizado a Node 24 ejecutando toda la suite de pruebas.
  - *Fase 6:* `NotesView.tsx` dividido (1309 → ~330 líneas: `NoteCard`, `NotesFilterBar`, `NoteReaderView`, `noteListHelpers`) y `App.tsx` dividido (1219 → ~550 líneas: `src/app/hooks/useAppStartupPrompts.ts`, `useAppThemeEffects.ts`, `src/app/components/AppGlobalModals.tsx`).
  - *Fase 7 ([ADR 049](decisions/adr/ADR_049_Metadatos_de_Biblioteca_en_Dexie.md)):* Dexie **versión 10** (`subjectDocuments: 'id, subjectId, createdAt'`), `documentRepository.ts` con migración idempotente desde `localStorage['agenda_subject_documents_metadata_v1']` y consultas directas (`queryAll`/`queryCount`/`queryBySubject`) para reactividad instantánea en `useLiveQuery`. Los binarios siguen en `AgendaDocsCacheDB` y el respaldo `version: 2` no cambia.
  - *Verificación:* `tsc -b --noEmit`, `oxlint` (0 avisos / 0 errores en 514 archivos), `vite build`, 80/80 pruebas (`test:agenda` 22, `test:share` 8, `test:campus` 41, `test:colores` 4, `test:backup` 5) y prueba real en navegador (PC `1366×768` y teléfono `375×812`, persistencia y reactividad instantánea de Dexie v10 sin errores JS).
  - *Detalles menores observados (no bloqueantes):* en `NoteReaderView` el lazo de temporada superior derecho roza ligeramente `Editar` / `Opciones`; en teléfono 375 px las etiquetas largas de `NoteCard` en 2 columnas se truncan ligeramente.
- **También en la 1.7.11.32 (ojo: subir `main` despliega la PWA en GitHub Pages):** hoja «Compartir» de PC en dos columnas con lo de archivos plegado; tokens de error, aviso y éxito en `index.css` (los de error no existían y Ajustes → Campus ya los usaba) con `npm run test:colores`; completar exámenes, lecciones, foros y recordatorios, y `AGENDA_LIMITS` ([ADR 047](decisions/adr/ADR_047_Completar_Eventos_y_Contrato_de_Limites.md)); lint en 0; y fuera del Horario el importador y la transferencia que ya nadie abría (los lleva `ShareHubHost`).
- **También en la 1.7.11.32 (rama `borrador/novedades-campus`):** selector `Agenda | Campus` con la bandeja de novedades del campus: nuevas, cambios de fecha y retiradas ([ADR 048](decisions/adr/ADR_048_Bandeja_de_Novedades_del_Campus.md)). Dexie **versión 9** (`campusNews`, solo de este equipo, fuera de las copias) y `CampusEvent.inCalendar`. Nada se borra de la agenda al retirarse. Probado en Android (emulador) y Windows con un campus inventado. Falta el campus real.
- **Publicado:** 1.7.11.33 (Android + Windows + Web, 21 dic 2026): versión puente del [ADR 050](decisions/adr/ADR_050_Canal_de_Android_y_Paso_a_la_Nativa.md). En Android lee el apartado opcional `android` de `version.json` (`src/shared/utils/versionManifest.ts`, `npm run test:actualizaciones`) para pasar a la app nativa 2.0.0 cuando se publique; Windows y la web lo ignoran. Desde el 21 dic el apartado `android` anuncia la nativa 2.0.0.
- **Publicado:** nativa 2.0.0 para Android (21 dic 2026): Release `v2.0.0` del repositorio público, creada con `--latest=false`; la más reciente sigue siendo la de Windows y la web.
  - El código está en `E:\proyectos\Agenda-Universitaria-Nativa`, que no tiene remoto.
  - La PWA de Android la recibe por el apartado `android` de `version.json`; la nativa se actualiza con `public/nativa/version.json`.
  - Al publicar una nativa nueva, actualiza esos dos archivos a la vez: `npm run test:actualizaciones` comprueba que apunten al mismo APK.
- **Publicado:** 1.7.11.32 (Android + Windows + Web, 19 dic 2026): **bandeja de novedades del campus** (ADR 048, tabla `campusNews`, Dexie v9), **completar exámenes, lecciones, foros y recordatorios** y contrato único de límites (ADR 047), **metadatos de la Biblioteca en Dexie v10** con traslado automático desde `localStorage` (ADR 049), editor, Ajustes, `NotesView` y `App` divididos en piezas, tokens de estado y `AlertBanner`, y las correcciones vistas al probar en Android y Windows (bitácora en `docs/plans/relevo-gemini-2026-12-19.md`). Pruebas: 85/85 en `test:colores`, `agenda`, `backup`, `campus`, `share` y `biblioteca`.
- **Anterior:** 1.7.11.31 (Android + Windows + Web, 18 dic 2026): **PC siempre muestra QR y botones Enviar/Recibir directos** (se elimina el escáner con cámara en Windows Electron; las opciones de enviar y recibir toda la agenda quedan a 1 toque en PC y teléfono), y **QR inverso `agenda-share://v1` con `m=lan&d=up`** (`electron/quickShareServer.cjs`, tríada IPC `quick-share-start-receive` / `upload-chunk` / `ack`, `QuickShareReceiveModal`, `QuickShareItemPickerModal`, «Enviar a mi PC (escanear QR)» en `ItemShareSheet`). Pruebas: `npm run test:share` (8/8), `npm run test:agenda` (19/19) y `npm run test:campus` (22/22).
- **Anterior:** 1.7.11.30 (Android + Windows + Web, 18 dic 2026): **ADR 046 completo** (hojas inferiores unificadas «Compartir y pasar datos» y «Compartir [tipo]», protocolo `agenda-share://v1` en modos `inline` sin Wi-Fi y `lan` cifrado por bloques de 512 KiB con AES-256-GCM y AAD, formato `.agevent` y `agenda_link`, escáner QR universal, integración directa con Sala Local con `agenda_event` y borrador pendiente), **servidores efímeros `/agenda-share/v1`** en Electron (`electron/quickShareServer.cjs`) y Android (`QuickShareServer.java`), **mejoras de contraste** en el chat de Sala Local, **tarjetas unificadas con las 5 leyes de UX** (incluyendo «Pendiente en la agenda» en `SubjectDetailView`), y **transición circular desde el toque** (Opción A: expande al abrir y contrae hacia el origen al volver; fundido en pestañas principales y Ultra Fluidez). Pruebas: `npm run test:share` (7/7), `npm run test:agenda` (19/19) y `npm run test:campus` (22/22).
- **Publicado antes (1.7.11.21–1.7.11.29, dic 2026):** avisos múltiples por evento, aviso diario, repeticiones (día/semana/2 semanas/mes/anual), **campana de avisos** (`features/alerts`), rediseño visual y formularios seguros (`1.7.11.27`), controles visibles del cronómetro de Estudio (`1.7.11.28`), transiciones suaves, flechas en filas desplazables y mejoras de iconos y mensajes (`1.7.11.29`).
- **Publicado antes:** 1.7.11.20 (Android + Windows + Web, 4 dic 2026): decisiones 51–58 del ADR 021, hechas en la rama `borrador/apariencia-compacta` y unidas a `main` por avance rápido. Rótulos de lista y filtro elegido visibles con «Suave» (`LIST_HEADER_CLASS`, `filterChipClass`); barra inferior de color fijo (`--soft-nav-fill`); Apariencia compacta (bloque «Color» con paletas en fila, «Crea tu paleta» en mosaicos, papel tapiz al final y plegado en `WallpaperPicker`); fondo exacto con «Otro color» (`applyExactBackground`, `--soft-card-keep`); saludo de temporada en píldora bajo la cabecera del Horario; segmento elegido en tinta (`SegmentedControl`); cambio de pestaña sin redibujar las vistas (`activeTabStore.ts`, `WhenTabVisible`, `TabBackButton`; animación de 220 ms, precarga en 800 ms y al tocar la barra, esqueleto con retraso). Pendiente: probarlo en un teléfono real, sobre todo el botón Atrás en el editor y el lector de Apuntes. Próxima decisión del ADR 021: 59.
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
- **Preparado, no hecho:** publicación en Google Play (variante `play`, ficha en `docs/play-store/`).
- **Siguiente (campus):** unir la bandeja de novedades (ADR 048) y hacer su gemela en la versión nativa. El enlace del campus lleva un token: nunca en el repositorio.
- **Fallo conocido (pequeño):** al volver de una ficha de Materias o Docentes abierta desde otra pantalla, `useDetailSelection.close` arranca dos transiciones seguidas: la primera se corta y puede verse un parpadeo. El dueño lo dejó para después (19 dic 2026).
- **Ideas recogidas en auditorías:** probar en Word y Google Docs los .docx exportados con la nueva configuración de página.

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
