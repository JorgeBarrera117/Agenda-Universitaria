---
title: "ADR 030: Notas de voz en la versión nativa"
date_created: 2026-12-06
date_modified: 2026-12-06
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, room, webview, audio, isla]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 030: Notas de voz en la versión nativa

## Estado
**Aceptado** como paso B9 del plan de migración (`docs/plan-migracion.md` de la nativa). Afecta al
proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.5.29-borrador) y a la isla del editor
(rama `borrador/isla-editor-nativa` de la web). La app que se publica no cambia.

## Contexto
- En la web, una nota de voz se guarda en la tabla `noteAudios` de IndexedDB:
  - el audio va como `Blob`;
  - el texto del apunte solo lleva un marcador `<div data-voice-note="<id>">` donde se escucha
    (`voiceNoteEmbeds.ts`).
- La grabadora (`VoiceRecorderModal`) y el reproductor (`VoiceNoteEmbed`) leen y guardan con el hook
  `useNoteAudios`, que usa Dexie.
- En la nativa, el editor es la isla web (ADR 024). La isla no tiene base de datos: la app nativa
  guarda el apunte en Room (ADR 023).
- La copia de la web (`audios`, con `dataUrl`) y el `.agnote` (`recordings`) llevan las grabaciones.
- La WebView de Android solo graba con `getUserMedia` si la app tiene `RECORD_AUDIO` y
  `MODIFY_AUDIO_SETTINGS` y concede el pedido en `WebChromeClient.onPermissionRequest`.

## Decisión
1. **El audio va en Room, en una tabla nueva `note_audios`** (versión 3 de la base, solo crea una tabla:
   `AutoMigration(2 → 3)`).
   - Columnas: id, noteId (con índice), nombre, tipo MIME, duración en ms, fecha y `data` (BLOB).
   - Es lo mismo que el `Blob` de IndexedDB.
   - Borrar un apunte, o una materia con sus apuntes, borra sus grabaciones en la misma transacción.
   - Restaurar una copia que trae apuntes vacía también las grabaciones.
   - No hay archivos sueltos que limpiar.
   - Con el SQLite incluido (`BundledSQLiteDriver`) no rige el tope de ~2 MB por fila del
     `CursorWindow` de Android. Los apuntes ya guardan fotos de varios MB.
   - Las listas leen solo los datos (`NoteAudioInfo`), nunca el audio.
2. **La isla reutiliza la grabadora y el reproductor de la web**. En su compilación
   (`vite.island.config.ts`), un plugin de Vite cambia dos módulos por versiones que hablan con la app
   nativa:
   - `hooks/useNoteAudios.ts` → `src/island/islandNoteAudios.ts`: la misma forma (`useNoteAudio`,
     `useNoteAudios`, `useNoteAudioCounts`), con una caché en memoria y `useSyncExternalStore`;
   - `services/noteAudioShareService.ts` → `src/island/islandNoteAudioShare.ts`: compartir lo hace la
     app nativa, porque la WebView no tiene `navigator.share` ni descargas.

   La app web no cambia.
3. **Mensajes nuevos del puente** (`src/island/bridge.ts`):

   | Dirección | Mensaje | Qué hace |
   |---|---|---|
   | isla → nativa | `audioGet` | pide los datos de una grabación |
   | isla → nativa | `audioAdd` | guarda en el apunte abierto el audio que va en base64 |
   | isla → nativa | `audioRename` | cambia el nombre |
   | isla → nativa | `audioDelete` | borra la grabación |
   | isla → nativa | `audioShare` | abre la hoja de compartir |
   | nativa → isla | `audio` | responde a `audioGet` |
   | nativa → isla | `audioAdded` | responde a `audioAdd` |

   - La app nativa solo acepta tipos `audio/*` y hasta unos 40 MB por grabación.
   - El nombre se recorta a 80 caracteres.
4. **El audio se lee de `/audios/<id>`, en el mismo origen de la isla.**
   - Lo sirve un `PathHandler` del `WebViewAssetLoader` que ya sirve los assets.
   - Si la grabación no existe, responde 404 ahí mismo; nunca se busca en la red.
   - La isla lo baja una vez como `Blob`, y el reproductor de la web usa su `blob:` de siempre (así
     adelantar y retroceder funciona sin pedidos por rangos).
5. **Permiso del micrófono solo para la isla.**
   - `onPermissionRequest` concede solo `RESOURCE_AUDIO_CAPTURE` y solo al origen
     `https://appassets.androidplatform.net`; cualquier otro pedido (cámara, otros orígenes) se niega.
   - Si falta el permiso de Android, se pide en ese momento.
   - Si se niega, un aviso explica que sin micrófono no hay notas de voz.
6. **Un apunte nuevo con solo una nota de voz no se descarta al cerrar.** `isEmptyHtml` cuenta el
   marcador `data-voice-note`.
7. **Se corrige la medida de la WebView.**
   - Con el alto `wrap_content` que dejaba `AndroidView`, Chromium calculaba `vh`/`dvh` como 0.
   - Los cuadros de la isla salían aplastados: la grabadora, las fórmulas y el menú ⋮.
   - La WebView ahora usa `MATCH_PARENT`.

## Consecuencias
- **A favor:**
  - la misma grabadora, el mismo reproductor y el mismo formato que la web (WebM/Opus), así que las
    copias y los `.agnote` sirven en las dos apps sin convertir nada;
  - probado en el teléfono del dueño (Xiaomi, Android 16):
    - permiso del micrófono;
    - grabar 25 s, poner en el texto, cerrar y reabrir, escuchar;
    - renombrar (se conserva al reabrir), compartir el `.webm`, eliminar;
    - borrar el apunte deja `note_audios` vacía;
    - la migración 2 → 3 conserva los datos.
- **En contra:**
  - el audio pasa por el puente en base64 (un tercio más grande) una vez al guardar;
  - la isla guarda en memoria las grabaciones abiertas, un costo bajo con notas de voz de minutos.
- **Parte 2 (0.5.30-borrador):**
  - la copia `version: 2` escribe `audios` en flujo, de a una grabación (el base64 va directo a la
    salida), y al restaurar las valida con las reglas de la web (`SAFE_AUDIO_DATA_URL`);
  - el `.agnote` lleva `recordings`; al importar, cada grabación recibe un id nuevo y su marcador
    `data-voice-note` se reenlaza;
  - la lista de apuntes muestra un micrófono con el número de notas de voz;
  - al abrir un apunte, la app nativa manda los ids de sus grabaciones y la isla lista las que no
    están en el texto («Notas de voz fuera del texto»);
  - probado en el teléfono: exportar una copia con 3 grabaciones, restaurarla sobre una base sin
    ellas y recuperarlas; compartir e importar un `.agnote` con grabación.

## Alternativas descartadas
- **Archivos sueltos en `files/audios/`**, como los archivos de la Biblioteca. Obliga a limpiar
  huérfanos al borrar un apunte o una materia y a sincronizar dos lugares en cada copia.
- **Una grabadora nativa (`MediaRecorder` de Android) con su propia pantalla en Compose.** Duplica la
  interfaz de la web y graba en otro formato (AAC/M4A).
- **Dexie dentro de la WebView.** Las grabaciones quedarían en el IndexedDB de la WebView, fuera de
  Room, de las copias y de las transacciones.
- **Mandar el audio a la isla como `data:` en un mensaje.** Repite el base64 cada vez que se abre el
  apunte; la ruta `/audios/` lo entrega en binario.
