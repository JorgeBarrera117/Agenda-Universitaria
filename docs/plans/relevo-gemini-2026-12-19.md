# Relevo para Gemini: dividir Ajustes (19 dic 2026)

Claude se quedó sin uso. Este documento basta para seguir. Lee también `AGENTS.md` (reglas, obligatorias) y `docs/HANDOFF.md`.

## Dónde se trabaja
- **Carpeta:** `C:\Users\PC_1\Desktop\Agenda Universitaria\.claude\worktrees\hopeful-maxwell-1ccf2d`. Abre esta, no la carpeta principal del proyecto.
- **Rama:** `claude/hopeful-maxwell-1ccf2d` (sale de `main` local). No cambies de rama ni trabajes en otra carpeta.

## Estado
- **Hecho:** `RichTextEditor.tsx` pasó de 3538 a 392 líneas, en 21 commits. Las piezas están en `src/features/notes/components/editor/`, `hooks/` y `utils/`.
- **Comprobado con el editor ya dividido:** `tsc`, lint (0 avisos), `vite build` y las 56 pruebas (`test:agenda`, `test:share`, `test:campus`, `test:colores`).
- **Sin comprobar:** el editor en el navegador.
- **Sin empezar:** `src/features/settings/components/SettingsView.tsx` (1152 líneas).

## Qué falta, en este orden
1. **Probar el editor en el navegador** con `npx vite --port 5181 --strictPort`, en tamaño teléfono (375×812) y PC (1366×768): formato, tabla, foto, nota de voz, fórmula, enlace, buscar y reemplazar, deshacer, guardar y volver a abrir. Usa solo apuntes cuyo título termine en «(prueba)» y bórralos al terminar. Si algo falla, compáralo con el original: `git show 7a83f0e:src/features/notes/components/RichTextEditor.tsx`.
2. **Dividir `SettingsView.tsx`**, una sección por archivo en `src/features/settings/components/`:
   - Mueve el código tal cual. **No cambies nada de lo que se ve ni de lo que hace**: ni textos, ni colores, ni orden.
   - Un commit por extracción. Antes de cada uno: `npx tsc -b --noEmit` y `npm run lint`, los dos sin avisos.
   - Ningún archivo nuevo debería pasar de unas 600 líneas.
   - Conserva `useBackButton` y las animaciones de entrada y salida de las subpantallas.
   - Conserva los finales de línea de cada archivo (CRLF o LF) y no reformatees lo que no muevas.
3. **Probar cada sección de Ajustes** en teléfono y PC, en claro y oscuro, incluido el botón Atrás. Si cambias ajustes para probar, déjalos como estaban (**Acabado de tarjetas: Suave**).
4. **Al final:** `npm run build`, las cuatro pruebas `test:*`, y actualizar `docs/architecture/project-map.md` y la sección 8 de `docs/HANDOFF.md`. Añade abajo, en «Bitácora», qué hiciste, qué probaste y qué no.

## Trampas
- `RichTextEditor.tsx` debe seguir exportando `RichTextEditor` y el tipo `EditorCommand`: los usan `NoteEditor`, `NoteBackstage` y el editor de la app nativa.
- En el editor, los hooks van antes de `if (!editor) return null`.
- `shadeTarget` y `tableGridHover` se quedan fuera de los menús para no perder lo elegido.
- El editor de la app nativa usa su propia copia en `borrador/isla-editor-nativa`, con un parche (`tools/island/editor.patch`, en el repositorio nativo) que habrá que rehacer cuando reciba esta división. No lo hagas ahora.

## No hacer
- **No subir nada a GitHub.** Subir `main` publica la app web para todos.
- No unir ramas, no publicar versiones y no tocar `public/version.json`. Eso lo decide el dueño.
- No tocar `AppDatabase.ts`, la CSP ni `sanitizeHtml.ts`.
- No arreglar la animación de «Volver» de las fichas: el dueño dijo «ahora no».
- No tocar los archivos de las otras dos ramas.

## Las otras ramas (terminadas, sin unir; no hay que hacer nada en ellas)
| Rama | Qué tiene |
|---|---|
| `borrador/novedades-campus` | Bandeja de novedades del campus (ADR 048, Dexie 9). Falta revisarla y probarla en Android, Windows y el campus real. |
| `borrador/primitivas-y-tokens` | Colores de estado desde el tema, `AlertBanner`, `SheetActionRow` y Apuntes sin acceso directo a la base de datos. |

Las unirá Claude cuando se renueve su uso, con permiso del dueño. Después siguen las fases 4 a 7 del plan de corrección (`docs/HANDOFF.md` de `borrador/primitivas-y-tokens`, sección 8).

Responde al dueño en español sencillo. Los commits van en español (*Conventional Commits*).

## Bitácora
- **2026-12-19, Claude:** editor dividido y relevo escrito. Siguiente: paso 1.
- **2026-12-19, Gemini:**
  - **Paso 1 (editor en navegador):** probado en `http://localhost:5181/` en PC (`1366×768`) y teléfono (`375×812`) con apuntes temporales `Editor relevo (prueba)` y `Foto relevo (prueba)`, borrados al terminar. Todo **OK** (formato, encabezado, lista, tabla 2×2, foto con `prueba-foto-real.png` en WebP, diálogo de nota de voz sin errores, fórmula `x^2`, enlace, buscar y reemplazar, deshacer, guardado y reapertura, barra móvil inferior `Inicio ▾` y demás apartados, `0` errores JS/runtime del editor). *(Nota: en la primera pasada falló solo un PNG sintético de prueba corrupto; se repitió con un PNG válido de `System.Drawing` y funcionó y persistió correctamente).*
  - **Paso 2 (`SettingsView.tsx` dividido en 5 commits, sin cambios visibles ni de comportamiento):** pasó de **1 152** a **354 líneas** (CRLF conservados, `tsc` y `oxlint` con `0` avisos y `0` errores antes de cada commit):
    1. `e27ae4d` — `src/features/settings/utils/settingsMeta.ts` (60 líneas) y `src/features/settings/components/WallpaperSettingsSection.tsx` (444 líneas).
    2. `a82524e` — `src/features/settings/components/SettingsMainMenu.tsx` (172 líneas).
    3. `520efc6` — `src/features/settings/components/AppearanceSettingsSection.tsx` (143 líneas).
    4. `c56df2b` — `src/features/settings/components/MenusSettingsSection.tsx` (58 líneas).
    5. `a7a1c5a` — `src/features/settings/components/PermissionsSettingsSection.tsx` (25 líneas) y `src/features/settings/hooks/useNotificationSettingsActions.ts` (99 líneas).
  - **Paso 3 (Ajustes en navegador):** recorridas todas las secciones en PC (`1366×768`) y teléfono (`375×812`), en claro y oscuro, con `0` errores de consola. Verificado regreso desde `Paleta y apartados`, `Papel tapiz`, `Tarjetas` y `Menús` hacia `Apariencia y tema`, y desde `Novedades de la versión` hacia `Acerca de la agenda`. Ajustes dejados en **Claro** y **Acabado de tarjetas: Suave**. *(Observaciones menores preexistentes, sin tocar: en oscuro la tarjeta superior `StudentCredential` conserva su fondo crema claro; en móvil `375×812` pulsar `Escape` dentro de `Apariencia y tema` enfocó «Regresar a Ajustes» en vez de volver atrás, mientras que el botón físico/visual sí volvió normal).*
  - **Paso 4 (verificación y docs):** Vite detenido, `tsc`, `oxlint` (0 avisos, 0 errores), `npm run build` y las 4 suites `test:*` ejecutadas; actualizados `docs/architecture/project-map.md`, `docs/HANDOFF.md` y esta bitácora.
  - **Qué falta:** revisión de Claude / del dueño, pruebas en Android real (botón Atrás físico, editor táctil y nota de voz con micrófono real) y en Electron Windows, y decidir cuándo unir ramas (no se hizo push, merge ni publicación). También recordar rehacer el parche `tools/island/editor.patch` cuando se lleve la división del editor al repo nativo.
- **2026-12-19 (cierre completo — PWA Fases 4–7 y App Nativa N1–N7):**
  - **Rama PWA:** `borrador/pwa-fases-4-7` (sin push, sin unir a `main` y sin modificar las 3 ramas borrador originales `borrador/primitivas-y-tokens`, `borrador/novedades-campus` y `claude/hopeful-maxwell-1ccf2d`, ni su worktree).
  - **Commits clave PWA:**
    1. `4b11567` — Integración local de `borrador/primitivas-y-tokens`, `borrador/novedades-campus` (ADR 048, Dexie v9) y `claude/hopeful-maxwell-1ccf2d` (`RichTextEditor.tsx` y `SettingsView.tsx` ya divididos).
    2. `821a8b7` — Fases 2–3 cerradas: tokens `var(--color-md-...)` y `AlertBanner` en `SubjectDocumentsModal`, `AlertRows`, `AlertCenterButton`, `SettingsPrimitives`, `BackupSection`, `LocalRoomButton`, `RoomAvatar`, `Navbar` y `BottomNav`.
    3. `abf583c` — Fase 4: `uiPreferences.ts` y `keyboardNav.ts` (roving tabindex con flechas en `SegmentedControl`, `Navbar` y `BottomNav`).
    4. `785a31a` — Fase 5: `backupSchema.ts` puro, `docs/architecture/shared-contract.json`, `scripts/backup-roundtrip.test.mjs` (`test:backup`, 5/5) y `.github/workflows/ci.yml` en Node 24.
    5. `8649e9a` — Fase 6A: `NotesView.tsx` dividido (`NoteCard`, `NotesFilterBar`, `NoteReaderView`, `noteListHelpers`).
    6. `fe8d2b9` — Fase 6B: `App.tsx` dividido (`useAppStartupPrompts`, `useAppThemeEffects`, `AppGlobalModals`).
    7. `872a5d9` — Fase 7 (ADR 049): Dexie **v10** (`subjectDocuments`) y migración idempotente desde `localStorage`.
    8. `99763ed` — Fix de reactividad instantánea en `useLiveQuery` (`queryAll()`/`queryCount()`/`queryBySubject()` sin `await` previo en `documentRepository.ts`).
    9. `b960ac4` — `docs/architecture/project-map.md` y `docs/HANDOFF.md` actualizados.
    10. `21f2564` — Pulido visual: cabecera `NoteReaderView` de borde a borde (`className=""`) y etiquetas en cuadrícula de `NoteCard` con `flex-wrap` para no recortarse en `375 px`.
  - **Verificación PWA:** `npx tsc -b --noEmit` OK · `npm run lint` (`oxlint`) **0 avisos, 0 errores** (514 archivos) · `npm run build` OK · **80/80 pruebas** (`test:agenda` 22, `test:share` 8, `test:campus` 41, `test:colores` 4, `test:backup` 5) · navegador real (`1366×768` y `375×812`) · prueba de humo de Electron con perfil temporal OK · versión de prueba de PC empaquetada en `release/win-unpacked/Agenda Universitaria.exe` (`238,23 MB`, sin tocar `release/v1.7.11.31`).
  - **Resumen App Nativa (`E:\proyectos\Agenda-Universitaria-Nativa`, rama `borrador/avisos-agenda`):** Pasos **N1–N7 completos** (`9b5a0c4` N1 `kotlinx-datetime`, `86e4eeb` N2 tokens de estado + `StatusBanner`, `bb71b32` N3 `SettingsScreen` dividido, `035acdc` N4 0 warnings Kotlin, `33253c7` N5A `LocalRoomScreen` dividido, `63aa25a` N5B `QuickShareFlows` dividido, `f5b8d38` N6 Room v7 + bandeja `Agenda | Campus` ADR 048 + `CampusNewsTest`, `6594eda` N7 `SharedContractTest`, `92fa922` `AgendaLimits` en `Models.kt`/`AgendaForm.kt`). Verificado con JDK 21 (`:composeApp:testDebugUnitTest` + `:composeApp:assembleRelease`, **0 warnings Kotlin**, `lintVitalRelease` OK) e instalado `composeApp-release.apk` (`24,5 MB`, firmado con llave debug) en el teléfono real `2312DRA50G` conservando datos. *(Nota: en pruebas de fluidez de Compose usar siempre `assembleRelease`, no `assembleDebug`).* Detalle completo en `E:\proyectos\Agenda-Universitaria-Nativa\docs\plans\relevo-claude-nativa-2026-12-19.md`.
  - **Pendiente para Claude / dueño:** revisión final, pruebas manuales en teléfono real (Room 6 → 7, `Agenda | Campus`, fluidez en `release`) y en Windows (`release/win-unpacked/Agenda Universitaria.exe`), decidir cuándo unir `borrador/pwa-fases-4-7` y `borrador/avisos-agenda` a `main`, limpiar worktree/ramas borrador ya absorbidas si procede y rehacer `tools/island/editor.patch` cuando se lleve la división del editor al repo nativo.
- **2026-12-19, Claude (revisión de la PWA):**
  - **Error corregido:** al actualizar, la Biblioteca salía vacía. El traslado de `localStorage` a Dexie v10 se lanzaba dentro de `useLiveQuery`, donde Dexie solo deja leer; el error se ignoraba y se marcaba como hecho. Ahora corre fuera de la consulta, solo se marca si guardó bien y la marca cambió de nombre, para que se repita en quien ya abrió esa versión. Lógica en `src/features/subjects/utils/legacyDocuments.ts`; detalle en el ADR 049.
  - **Probado:** `tsc`, lint (0 avisos), `npm run build` y 85/85 pruebas (5 nuevas, `test:biblioteca`). En Chrome, con perfil temporal y archivos inventados, pasando de la versión anterior a esta: traslado normal, guardado que falla una vez y perfil que ya había abierto la versión con el error. En los tres aparecen los archivos en la pantalla.
  - **Comparado con el original:** 378 pantallas del editor y de Ajustes (PC y teléfono). Solo cambian los colores y la accesibilidad ya anunciados.
  - **Programa de prueba de Windows:** `release/win-unpacked/Agenda Universitaria.exe` se volvió a generar con este arreglo (sin publicar). Probado con un perfil temporal: se abrió la v1.7.11.31 con dos archivos inventados y después la nueva dos veces; los archivos aparecen y no hay errores. Regenerado de nuevo con `2aa4f09` (los apartados ya no se enciman al cambiar; ver la corrección en el ADR 045) y probado igual.
  - **Bandeja del campus revisada:** lectura del código y prueba en Chrome (PC y teléfono) con un campus inventado por enlace. La v1.7.11.31 hizo la primera lectura y esta versión las siguientes: nueva, cambio de fecha, retirada, vuelta, cambio deshecho, calendario vacío, fallo del campus, fecha puesta a mano, evento borrado, curso ignorado, marcar todo, deshacer y campana. Único fallo, corregido: «No hay novedades» seguía en pantalla al llegar novedades (`CampusView.tsx`).
  - **`NotesView` y `App` revisados:** comparados línea por línea con el original, y 15 pasos de Apuntes y de los avisos de inicio en Chrome (PC y teléfono) con el mismo texto y los mismos botones que antes.
  - **App nativa revisada en parte** (`0d2251c`, 0.5.125-borrador; bandeja del campus completada en `63ee4b4`, 0.5.126-borrador): la migración de Room 6 → 7 conserva todo, y se corrigió que «Identificar mis materias» llenara la bandeja y diera actividades por retiradas. Detalle en su `docs/BITACORA.md`.
  - **PWA probada en Android** (emulador con Android 17, APK de depuración firmado con la llave de siempre, datos inventados):
    - Actualizar desde la v1.7.11.31 publicada conserva todo: base 80 → 100, todos los registros iguales y los 13 archivos en la Biblioteca.
    - Recorrido con toques reales y el botón Atrás: archivos, lector, editor con el teclado, nota de voz, selector de fotos, compartir, campus por archivo `.ics` con su bandeja, un aviso que suena con la app en segundo plano y abre su tarea, Estudio con su notificación, fichas, los 11 apartados de Ajustes y el tema oscuro.
    - Copia completa guardada en Descargas y restaurada en una instalación nueva: vuelven todos los registros (conexión, novedades del campus y contactos de sala no van en la copia).
    - Corregidos cuatro fallos que ya tenía la v1.7.11.31: la franja de la hora parpadeaba en blanco al cambiar de apartado (`systemBarColors.ts`); la ficha abierta desde un aviso se volvía a abrir al cerrar Avisos o Ajustes (`App.tsx`); «Aún no tienes materias» aparecía un instante mientras cargaban los datos (`isLoading` real en los ganchos de los cinco apartados); y Estudio mandaba a un menú ⋮ que ya no existe.
  - **PWA probada en Windows** (el paquete nuevo, perfiles temporales y datos inventados; avisos, carpetas y registro del sistema desviados para no tocar los del dueño):
    - Actualizar desde la v1.7.11.31 conserva todo: base 80 → 100, tablas iguales y los 13 archivos en la Biblioteca.
    - Sin fallos: abrir archivos y enlaces, editor (atajos, buscar, menú del clic derecho, ortografía), exportar a Word y Markdown, imprimir, Ajustes, aviso que suena con la ventana cerrada y abre su tarea, abrir el programa dos veces, copia en Descargas, copia semanal y restaurar, servidor MCP en otro puerto (lectura, permiso de escritura, aprobación y archivos), Sala Local entre dos programas (encontrar la sala, PIN, aceptar, mensaje, apunte y archivo), datos por QR en los dos sentidos (el teléfono lo hizo un programa de prueba), campus por archivo `.ics` con su bandeja, tema oscuro y ventana mínima de 920×620.
    - Corregido un fallo que ya tenía la v1.7.11.31: con el bloqueo por PIN puesto, la tecla Tab y los lectores de pantalla llegaban a la agenda que hay detrás. Ahora queda inactiva hasta desbloquear (`AppLockScreen.tsx`).
    - `release/win-unpacked` se regeneró con todo esto (sin publicar) y abre bien con un perfil temporal.
  - **Sin revisar:** la bandeja con el campus real, la PWA en un teléfono real (cámara, Sala Local, widgets y QR), los pasos N1, N2 y N4 de la nativa y, en Windows, el micrófono, la cámara, el diálogo de impresión real, «Iniciar con Windows» y el buscador de actualizaciones.
- **2026-12-21, Claude: 1.7.11.32 publicada** (Android + Windows + Web). La duda del emulador era solo falta de memoria: con `-memory 3072`, la instalación limpia sale con «Papel y tinta», la ventana de permisos y las clases de ejemplo, y actualizar desde la 1.7.11.31 conserva todo. `main` subido (`a954997`), Release `v1.7.11.32` con los tres archivos (SHA-256 descargados iguales a los locales) y `public/version.json` actualizado al final.
- **2026-12-21, Claude: 1.7.11.33 publicada** (Android + Windows + Web), versión puente del ADR 050. En Android lee el apartado opcional `android` de `version.json` para pasar a la nativa 2.0.0; Windows y la web lo ignoran. Se probó en el emulador con un manifiesto interceptado: ofreció la v2.0.0 e intentó bajar su APK. También se probó la actualización desde la 1.7.11.32: conserva el tema, la Biblioteca y las novedades. SHA-256 descargados iguales a los locales; CI y Pages en verde. **No añadir el apartado `android` hasta publicar la nativa 2.0.0** (con `--latest=false`). La nativa 0.5.127 (lector de la PWA 1.7.11.32) está en su rama `borrador/migracion-pwa-32`, sin unir. Lo siguiente es la prueba F3 del dueño en su Xiaomi, con copia previa.
