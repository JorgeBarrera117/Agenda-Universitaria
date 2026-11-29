# Reglas del Proyecto: Agenda Universitaria

**Agenda Universitaria** es una app *offline-first* para estudiantes universitarios: horario, agenda de
tareas y exámenes, materias, docentes, apuntes, archivos, modo estudio y compartir en clase. Una sola
base de código React/TypeScript se distribuye como **PWA**, **Android** (Capacitor) y **Windows** (Electron).

Antes de cambiar código, lee [docs/HANDOFF.md](docs/HANDOFF.md) (reglas, trampas y estado) y el
[mapa del proyecto](docs/architecture/project-map.md).

## Principios de Ingeniería de Software (Anti-Vibecoding)
1. **Comprender antes de programar:** cada decisión arquitectónica, patrón de diseño o librería introducida debe explicarse técnica y conceptualmente.
2. **Documentar las decisiones (ADR):**
   - Las decisiones técnicas se registran como ADR. En la computadora del autor, la fuente es su bóveda de Obsidian (`C:\Users\PC_1\Desktop\Obsidian\01_Proyectos\Agenda-Universitaria\`, conceptos en `03-Conceptos/`, siguiendo sus plantillas).
   - Siempre se copia al repositorio en `docs/decisions/adr/` y se añade al índice [`docs/decisions/README.md`](docs/decisions/README.md). En otra computadora, escribe el ADR directamente ahí.
3. **Clean Architecture & Feature-First:**
   - La UI no interactúa directamente con la capa de persistencia en bajo nivel. Se usa el **Patrón Repositorio** y Custom Hooks con `Dexie.js` / IndexedDB.
   - Código modularizado por `features` (`schedule`, `agenda`, `subjects`, `professors`, `notes`, `documents`, `study`, `localRoom`, `transfer`, `security`, `settings`, `mcp`).
4. **Offline-First:**
   - Todos los datos persisten localmente en IndexedDB. La app debe ser 100% utilizable sin conexión a internet desde el primer lanzamiento tras el cacheo.
5. **Tipado Estricto (TypeScript):**
   - Todos los modelos de datos, contratos de repositorios y props de componentes deben estar tipados sin uso de `any`.

## Reglas operativas para asistentes de IA

### Nunca
- Editar o borrar un `this.version(n)` existente en `src/shared/db/AppDatabase.ts`. Los cambios de esquema van en una versión nueva que solo añade.
- Subir llaves o secretos (`*.keystore`, `*.jks`, `android/keystore.properties`), ni pegarlos en issues, commits o chats.
- Actualizar `public/version.json` antes de que la Release exista y sus SHA-256 estén verificados.
- Publicar una Release, borrar Releases o etiquetas, hacer *force push* o reescribir el historial sin permiso explícito del dueño.
- Bajar o reutilizar el `versionCode` de Android, o firmar un APK con otra llave que no sea la de huella `1f386dcf…fdda69`.
- Relajar la CSP (`index.html`), DOMPurify (`sanitizeHtml.ts`) o las validaciones IPC de `electron/main.cjs`.
- Modificar archivos de `node_modules`.
- Borrar o editar datos reales del usuario al probar. Usa datos marcados «(prueba)» o un perfil temporal (`--user-data-dir`) y límpialos después.

### Siempre
- Seguir la cadena `componente → hook → repositorio → Dexie`.
- Registrar los modales, editores y subvistas nuevos con `useBackButton` (botón Atrás de Android).
- Usar los tokens de color `var(--color-md-…)`, no colores fijos.
- Usar claves de fecha locales `AAAA-MM-DD` (`toDateKey`/`fromDateKey`), nunca `toISOString()` para fechas de calendario.
- Para un canal IPC nuevo, actualizar a la vez `electron/main.cjs`, `electron/preload.cjs` y `src/electron.d.ts`.
- Recordar que el código de `electron/` no puede usar librerías npm (el paquete excluye `node_modules`).
- Verificar antes de dar algo por terminado:
  - `npx tsc -b --noEmit`;
  - `npm run lint` (línea base de 16 avisos, sin añadir nuevos);
  - `npm run build`;
  - una prueba real en la plataforma afectada.
- Escribir en español la interfaz, los comentarios, los commits (*Conventional Commits*) y la documentación.
- Para publicar, seguir [docs/release-process.md](docs/release-process.md) paso a paso.
