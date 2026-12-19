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
