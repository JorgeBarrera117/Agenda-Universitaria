---
title: "ADR 024: Isla web del editor de apuntes en la versión nativa"
date_created: 2026-12-05
date_modified: 2026-12-05
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, webview, tiptap, multiplatform, seguridad]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 024: Isla web del editor de apuntes en la versión nativa

## Estado
**Aceptado** para la etapa 3 de la versión nativa (ADR 022), Biblioteca: apuntes y archivos. Afecta al
proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` y, en la app web, a la rama
`borrador/isla-editor-nativa` (carpeta `island/` y `src/island/`). La app que se publica no cambia.

## Contexto
- El editor de apuntes de la app web es TipTap con tablas, fórmulas (MathLive), fotos, la cinta tipo
  Word y la vista de página. Son miles de líneas probadas. El ADR 022 ya decía que rehacerlo en nativo
  no compensa: no hay en Compose un editor de texto enriquecido con tablas y fórmulas a ese nivel.
- El resto de la Biblioteca (lista, búsqueda, filtros, fichas de archivos) sí se hace en nativo.
- Un apunte es HTML con las fotos dentro, como data URL. Puede pesar varios megas.
- La isla no debe abrir una puerta nueva: nada de `file://`, nada de red y un puente que solo
  responda a la página propia.

## Decisión
1. **El editor es una página suelta («isla»).** La app web arma con Vite una página aparte
   (`vite.island.config.ts`, raíz `island/`, salida `dist-island/`) que solo contiene el editor del
   teléfono. `tools/sync-island.mjs` la copia a `composeApp/src/androidMain/assets/editor`. La isla
   usa los mismos componentes que la web: un arreglo en el editor llega a las dos apps.
2. **Se sirve con `WebViewAssetLoader`** desde el origen fijo
   `https://appassets.androidplatform.net/assets/editor/index.html`. El WebView tiene desactivados el
   acceso a archivos y a `content://` y el contenido mixto. Cualquier otro enlace se abre fuera, en el
   navegador o en la app que corresponda.
3. **Puente de mensajes con origen fijo.**
   - Isla → nativa: `window.agendaBridge.postMessage(JSON)`, inyectado con
     `WebViewCompat.addWebMessageListener` solo para ese origen y solo en el marco principal.
   - Nativa → isla: `evaluateJavascript("window.islandHost.receive(…)")`, con el mensaje armado por
     `kotlinx.serialization`, nunca con texto pegado a mano.
   - Mensajes que recibe la isla: `load` (id, título, HTML, oscuro, paleta), `title`, `theme` y `back`.
     Mensajes que envía: `ready`, `save` (HTML, tras 700 ms sin escribir), `close` (último HTML) y
     `details` (tocar el título).
4. **CSP propia de la isla:** `default-src 'self'`; imágenes y medios `self`, `data:` y `blob:`; sin
   conexiones externas. La CSP de la app web no cambia.
5. **Lo nativo manda en los datos.** La isla no toca la base. Room guarda el HTML que llega en
   `save`/`close` (con `NonCancellable`, para que cerrar no corte un guardado). El nombre, la materia y
   las etiquetas se editan en un diálogo nativo encima del editor.
6. **La lista no carga el HTML entero.** `NoteSummary` lee `substr(content, 1, 4000)` para la vista
   previa. El HTML completo se lee solo al abrir el apunte.
7. **Archivos de la Biblioteca.** Cada archivo se copia a `files/documents/<id>/<nombre>` y se
   comparte o se abre con un `FileProvider` (`${applicationId}.archivos`), que da permiso de lectura
   temporal. Al importar una copia, los archivos se escriben primero en `documents.incoming` y solo
   reemplazan a los actuales si la base se importó bien.
8. **Sobrevive a que Android cierre la app.** Con poca memoria, el sistema mata la app mientras el
   selector de archivos está delante. La página abierta de la Biblioteca y el archivo ya copiado se
   guardan en el estado restaurable. El archivo que llega sin nadie esperándolo se entrega al
   formulario restaurado.

## Consecuencias
- **A favor:** el editor completo (tablas, fórmulas, fotos, cinta) llega a la app nativa sin
  reescribirlo; un solo código para el editor; la isla respeta el tema y la paleta de la app.
- **En contra:** el APK crece unos 7,6 MB por los assets de la isla. Cada cambio del editor exige
  `npm run build:island` y volver a copiar. El HTML viaja entero por `evaluateJavascript` al abrir: con
  apuntes de muchas fotos puede tardar.
- **Pendiente:** grabar notas de voz y la cámara directa (hoy se elige una foto de la galería); la
  vista de página/APA dentro de la isla; exportar y compartir apuntes; las imágenes y audios sueltos de
  copias antiguas (`noteImages`, audios) no se importan; la isla en Windows (etapa 4).

## Alternativas descartadas
- **Rehacer el editor en Compose.** No hay un editor enriquecido con tablas y fórmulas al nivel de
  TipTap; sería el trabajo más largo de toda la migración para quedar por debajo de lo que ya existe.
- **Cargar la isla con `file:///android_asset/`.** Da un origen nulo, obliga a abrir permisos de
  archivos y complica la CSP. `WebViewAssetLoader` es lo que recomienda Android.
- **`addJavascriptInterface`.** Expone el objeto a cualquier página que cargue el WebView, también a
  marcos internos. `addWebMessageListener` deja fijar el origen.
- **Editor en Markdown simple.** Rompería los apuntes que ya existen (tablas, fórmulas, formato).
