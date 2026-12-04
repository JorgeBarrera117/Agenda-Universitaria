---
title: "ADR 016: Editor de apuntes tipo Word en la PC y botones flotantes en cápsula"
date_created: 2026-12-01
date_modified: 2026-12-04
type: permanente
status: implementado
tags: [programacion, adr, arquitectura, tiptap, prosemirror, react, ux, accesibilidad, editor, escritorio]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 016: Editor de apuntes tipo Word en la PC y botones flotantes en cápsula

## Estado
Implementado en la rama `ux/auditoria-heuristica` (pendiente de unir a `main` y de versión; saldrá en la
1.7.11.12). Probado en la vista previa web a 1366×768 y a 375×812. Falta probarlo en la app de escritorio
y en un teléfono real.

---

## Contexto

Una auditoría heurística de toda la app (29 nov 2026) encontró que los botones flotantes cambiaban de
significado y de altura entre secciones, tapaban acciones de las tarjetas y que la interfaz llamaba a lo
mismo de tres formas (docente, catedrático, profesor). Además, el autor pidió que el editor de apuntes
**en la PC** se pareciera a Word, sin tocar el teléfono, donde la cinta abajo «en la zona del pulgar»
funciona bien.

El reto técnico: la misma base de código (React + Tiptap 3) sirve al teléfono y a la PC, y el editor ya
tenía piezas delicadas: la cinta va en un **portal** a `<body>` (si un ancestro anima `transform`, un
`position: fixed` deja de anclarse a la pantalla) y la vista Hoja escala con **`zoom` CSS**.

## Decisión

### 1. Un solo editor; el diseño de PC se activa por estructura desde 1024 px
`NoteEditor` usa `useMediaQuery('(min-width: 1024px)')` (cambio de estructura, no solo de estilo):
- La cabecera del teléfono se oculta y la **barra de título se une a la fila de pestañas**, como en Word: volver, pestañas, título y estado del guardado al centro, deshacer/rehacer y «Buscar» a la derecha (`ribbonLeading`, `ribbonCenter`, `ribbonTrailing` de `RichTextEditor`). Así la parte superior ocupa 121 px.
- La cinta se **acopla debajo**: `RichTextEditor` recibe `toolbarHost` (un `div` vacío que `NoteEditor`
  coloca bajo la barra de título) y hace el portal ahí en vez de a `<body>`. Sin `toolbarHost` (teléfono)
  todo sigue como antes.
- El envoltorio de barra de título + cinta es `contents lg:sticky lg:block`: en el teléfono no genera caja,
  así la cabecera conserva su `sticky` propio.
- El pie de la cinta (avisos y contador) va por otro portal, `statusHost`, a la **barra de estado**.

Se descartó un editor aparte para la PC: duplicaría la configuración de Tiptap, los comandos y los
arreglos del teléfono.

### 2. Barra de estado, vistas y zoom
Abajo: contador y avisos a la izquierda; vistas Normal, Hoja y Enfoque y zoom de la hoja (50–200 %) a la
derecha. El zoom elegido se guarda en `localStorage` (`agenda_note_sheet_zoom`, preferencia del
dispositivo); «100 %» vuelve a ajustar al ancho. En la vista Hoja el lienzo es gris liso
(`surface-container-high`), sin papel tapiz.

### 2b. Todo el ancho y hoja blanca
- Al editar un apunte en la PC, `App` quita el límite de 1600 px del contenido (`lg:max-w-none`) y la cinta se alinea a la izquierda: en monitores grandes no queda papel tapiz a los lados.
- **Hoja blanca** (de fábrica, también en modo oscuro; Vista › Hoja blanca la desactiva, `agenda_note_paper`): la hoja recibe en línea las variables de la variante **clara** de la paleta con la superficie blanca (`lightPaperVariables` en `theme.ts`) y la clase `note-paper-light`. La variante `dark:` de Tailwind excluye ese subárbol y el resaltado vuelve a los tonos claros, así el texto se lee oscuro sobre papel blanco, como en Word.

### 3. Cinta de Inicio en dos filas
En la PC, Inicio se organiza como Word: galería de **Estilos** con vista previa, grupo **Fuente** en dos
filas (fuente y tamaño como cuadros desplegables) y grupo **Párrafo** en dos filas, con botones de 28 px.
«Fotos y voz» queda solo en Insertar (como las imágenes en Word), así todo cabe desde 1024 px.
Las acciones se declaran una sola vez (`actBold`, `actItalic`…) y se agrupan distinto según `docked`; los
menús se abren hacia abajo y bajo su botón.

### 4. Buscar y reemplazar con decoraciones (`extensions/SearchReplace.ts`)
Extensión propia en lugar de una dependencia nueva. Las coincidencias son **decoraciones** de ProseMirror
(no tocan el documento). Busca sin distinguir mayúsculas **dentro de cada bloque de texto**, así encuentra
una palabra con dos formatos; los nodos que no son texto cortan la búsqueda. «Reemplazar todas» recorre
las coincidencias de atrás hacia adelante en **una sola transacción** (un Ctrl+Z la deshace).
Atajos Ctrl+F y Ctrl+H solo con la cinta acoplada.

### 5. Interlineado como atributo del bloque (`extensions/LineHeight.ts`)
Atributo global `lineHeight` en párrafos y títulos, guardado como `style="line-height: 1.5"`: viaja con el
HTML del apunte (respaldos, compartir) y DOMPurify lo conserva como la alineación. Se descartó el
`LineHeight` de `@tiptap/extension-text-style`, que lo aplica como **marca de texto** (por tramos, no por
párrafo como Word); los comandos propios se llaman `setBlockLineHeight` para no chocar con los suyos.

### 6. Panel de navegación, «Archivo» a pantalla completa y clic derecho
- **Panel de navegación:** lista los títulos (H1–H3) a la izquierda; el lienzo se corre con la variable
  CSS `--note-nav-w`. Abierto o cerrado se recuerda en el dispositivo.
- **Archivo (Backstage):** `NoteBackstage` a pantalla completa con Información, Exportar, Compartir e
  Imprimir. Reutiliza los comandos de «Archivo» y registra el botón Atrás (`BACK_PRIORITY.OVERLAY`).
- **Clic derecho:** menú propio (cortar, copiar, pegar como texto, formato, buscar). Pegar usa
  `navigator.clipboard.readText()`; en Electron el permiso se concede en `setupPermissions`.

### 7. Botones flotantes en cápsula
- `FabCapsule` agrupa lo que flota bajo el botón de agregar (selector de sección o Compartir de Horario).
  La sección elegida sale de la cápsula con su nombre.
- El botón de agregar **reserva solo lo que de verdad flota debajo** (`setFabBottomReserve`), así la
  columna queda anclada sobre la barra inferior y en Agenda baja del todo. Posición de fábrica: lo más
  abajo posible (`agenda_fab_dock_v3`).
- El botón de agregar toma el color del área (`AREA_COLOR`) en Materias, Docentes, Apuntes y Archivos,
  en el flotante y en la cabecera de la PC.

### 8. Glosario único
Materia, Docente, Clase, Apunte y Archivo en toda la interfaz; la subsección «Profesores» pasa a
«Docentes». Sin extensiones de archivo en botones.

### 9. Cinta como la de Word (fase A)
En la PC las pestañas siguen el orden de Word (`DOCKED_SECTION_ORDER`: Archivo, Inicio, Insertar, Tabla, Referencias, Vista; la pestaña «APA» se llama Referencias) y cada una tiene sus grupos:
- **Inicio:** Portapapeles (pegar como texto, cortar, copiar y «Copiar formato», que guarda las marcas de la selección y las aplica al soltar el ratón sobre el texto elegido), Fuente (con agrandar y achicar), Párrafo (con «mostrar marcas», un `::after` con ¶ solo a la vista), Estilos y Edición.
- **Insertar:** Páginas (portada, página en blanco, salto), Tablas (cuadrícula de filas × columnas), Ilustraciones, Vínculos, Texto y Símbolos, con botones rotulados (`labeled`, `shortLabel`).
- **Referencias:** tabla de contenido estática hecha con los títulos (lista anidada por nivel) y las herramientas APA.
- **Vista:** los comandos llegan de `NoteEditor` con su `group` (Vistas, Mostrar, Zoom): regla sobre la hoja (alineada con el mismo relleno y zoom, preferencia `agenda_note_ruler`) y zoom 100 %, una página y ancho de página.
En el teléfono los botones no cambian (sus pestañas pasaron a un selector, ver la sección 13); el rótulo corto solo se usa en la cinta compacta de la PC.

### 10. Disposición y número de página (fase B)
- **Configuración de página en el apunte:** `Note.pageSetup` (`size`: A4 o Carta; `margins`: normal 2 cm, estrecho 1,27, moderado 2,54, ancho 3,5; `pageNumbers`). Es un campo opcional sin índice: no hace falta una versión nueva de Dexie y los respaldos anteriores se siguen importando. Solo se guarda lo distinto de fábrica (`compactPageSetup`). Con APA los márgenes son siempre 2,54 cm.
- **Paginación con tamaño variable:** `Pagination` lee `--sheet-width`, `--sheet-height` y `--sheet-margin` de la hoja (antes A4 fijo) y marca `data-pages`, con lo que `NoteEditor` dibuja el número en el pie de cada hoja. La hoja, la regla, el zoom y el fondo de páginas (`::before`) usan esas medidas.
- **Párrafo:** extensión `ParagraphFormat` (sangría izquierda/derecha en cm y espaciado antes/después en pt, como estilo en línea del bloque), con campos numéricos en Disposición › Párrafo.
- **Impresión:** `printNote` recibe el tamaño (`@page size`), los márgenes y el número de página (`@bottom-center`; con APA sigue arriba a la derecha).
- **Exportación a Word:** `noteToDocxBlob` recibe el tamaño, los márgenes y el número de página (pie centrado; con APA sigue en el encabezado) y pasa la sangría (cm → twips), el espaciado (pt × 20) y el interlineado (× 240) de cada párrafo y título.

### 11. Nombre, materia y etiquetas fuera de la hoja
`NoteDetailsModal` reúne los datos del apunte y se abre al crear uno (modo `new`; «Cancelar» vuelve a la lista sin crear nada) y desde el título de arriba (modo `edit`): en la PC, el de la barra de la cinta; en el teléfono, el de la barra de abajo (sección 13). La hoja ya no lleva título, materia, fecha ni etiquetas en ninguna plataforma (en la PC la fecha está en Archivo › Información y la materia y las etiquetas en la barra de estado). Desde la lista, el menú ⋮ tiene «Cambiar nombre» (modo `rename`, solo el nombre) sin abrir el apunte.

### 12. Tabletas con el diseño de PC
El corte del diseño de PC deja de ser 1024 px: es `WIDE_EDITOR_QUERY` (`utils/editorLayout.ts`, ancho ≥ 768 px y alto ≥ 560 px) y la variante `wide:` de `index.css`, que deben coincidir (el código decide dónde va la cinta y el CSS muestra su hueco). El alto mínimo deja a los teléfonos acostados con su diseño. Entre 768 y 1100 px la cinta se compacta como Word en ventanas estrechas: la galería de Estilos se pliega en «Texto ▾», los botones rotulados y las vistas de la barra de estado muestran solo el ícono (con su nombre como ayuda), el estado del guardado queda para el lector de pantalla y los grupos se juntan.

### 13. Teléfono: una sola barra, abajo
En el teléfono la cabecera de arriba (`PageHeader`) y la barra de abajo (pestañas, herramientas y contador) se juntan en una sola barra en la zona del pulgar, de dos filas: ~99 px de controles en vez de ~185 px en un teléfono de 393 × 852.
- **Fila de herramientas:** empieza con el selector de apartado «Inicio ▾» (menú `section`) en lugar de la fila de pestañas. Los apartados son los de la PC, en su orden y con sus nombres (Inicio, Insertar, Disposición, Referencias, Vista y Tabla, que aparece sola dentro de una tabla); Archivo va en el menú ⋮. En una fila: Disposición tiene márgenes, tamaño, número de página y «Sangría y espaciado» (menú `paragraph` con los mismos campos que la PC); Referencias, la tabla de contenido y las normas APA; Inicio suma el interlineado.
- **Fila del documento:** volver, el nombre (se toca para abrir `NoteDetailsModal` en modo `edit`) con el estado del guardado debajo, deshacer, rehacer, la vista de hoja (`aria-pressed`) y «⋮ Más». Usa los mismos `ribbonLeading`, `ribbonCenter` y `ribbonTrailing` que la cinta de la PC; `NoteEditor` pasa una versión con botones de 40 px.
- **Menú ⋮ (`more`):** el contador de palabras, «Buscar y reemplazar» (el panel de búsqueda ahora también existe en el teléfono, sobre la barra), Compartir, Exportar e Imprimir. Por eso Archivo no es un apartado del teléfono.
- **Avisos:** el pie bajo la barra solo aparece si hay un aviso o se procesa una imagen.
- La vista Normal sigue siendo la de fábrica en el teléfono; la Hoja se recuerda si el usuario la elige.

### 14. Mover y cambiar el tamaño de fotos y notas de voz (como Word o Canva)
- **Foto seleccionada:** un punto en cada esquina (`.note-image-handle[data-corner]`) cambia el ancho arrastrando hacia afuera o hacia adentro; centrada crece por los dos lados. El asa ✥ de arriba (`.note-image-move`) la lleva a otro lugar. En la PC, con el mouse, también se arrastra la foto seleccionada (desde 6 px, para no confundir un clic). Puntos y asa tienen 44 px de zona de toque.
- **Nota de voz:** asa ⋮⋮ a la izquierda del reproductor (un `<button>`, que el `stopEvent` del nodo ya deja al reproductor).
- **`utils/blockDrag.ts`** hace el arrastre con Pointer Events (dedo, lápiz y mouse): línea indicadora entre bloques de primer nivel (nunca dentro de una lista o tabla, para no romper su estructura), miniatura que sigue al puntero, desplazamiento automático cerca de los bordes, Esc para cancelar. Al soltar usa `moveBlockNodeInView`: una transacción, que Deshacer revierte entera.
- El modo «Mover» de la barra (tocar el destino) y Subir/Bajar siguen para quien no puede arrastrar (teclado, lector de pantalla).

### 15. Ortografía en el clic derecho (2026-12-04)
El menú propio del clic derecho (PC) cancelaba el del sistema, y con él las sugerencias del corrector: las
palabras salían subrayadas en rojo pero no había cómo cambiarlas.
- **Por qué no se pregunta al corrector desde la página:** `webFrame.isWordMisspelled` y
  `getWordSuggestions` solo funcionan con Hunspell; en Windows Electron usa el corrector del sistema y
  ambas responden «bien escrita» siempre (probado). Las sugerencias solo llegan al proceso principal, en
  los `params` del evento `context-menu`.
- **Cómo:** en la app de Windows el editor ya no cancela el evento. Marca `<html data-own-context-menu>`
  y guarda dónde se hizo clic; `routeContextMenu` (`electron/main.cjs`) envía la palabra marcada y hasta
  cinco sugerencias por `text-context-menu`, el preload responde si la interfaz dibuja su menú
  (`context-menu-reply`) y, si no responde en 800 ms o no lo pidió, sale el menú del sistema.
- **Menú del editor:** primero las sugerencias en negrita, «Agregar al diccionario» (canal
  `spellcheck-add-word`, solo una palabra de letras de hasta 64) y luego lo de siempre. El reemplazo es
  una transacción de ProseMirror (`tr.insertText`), que conserva el formato y se deshace con Ctrl+Z; solo
  se aplica si la palabra sigue en su sitio (`findMisspelling`, `utils/wordAtPosition.ts`).
- **Resto de la app de Windows:** los campos de texto tienen ahora menú del sistema (sugerencias, cortar,
  copiar, pegar y seleccionar todo); antes Electron no mostraba ninguno.
- **Web:** el navegador no deja pedir las sugerencias. Mayús + clic derecho abre su menú.

## Consecuencias

**Positivas**
- La PC gana un editor reconocible para quien viene de Word; el teléfono gana alto para el texto con una sola barra abajo.
- Un solo editor y una sola configuración de Tiptap; las piezas nuevas son extensiones pequeñas.
- El interlineado y el contenido siguen siendo HTML estándar (compatibles con respaldos anteriores).

**Negativas / riesgos**
- `RichTextEditor` crece (≈2 800 líneas) y tiene dos ramas de dibujo (`docked`). Candidato a dividirse.
- El compilador de React marca como «refs durante el dibujo» filtrar arreglos de acciones que usan refs;
  por eso el anclaje de menús busca la cinta en el DOM en lugar de leer un ref.
- Al abrir un apunte, el editor lo guarda una vez para normalizar su HTML (mismo contenido).

## Siguientes pasos
- Probar el .docx exportado abriéndolo en Word y en Google Docs, y las impresiones en papel.
- Probar en la app de escritorio y en un teléfono real antes de unir la rama a `main`.

## Relacionado
- [[ADR_014_Autoguardado_de_Apuntes_y_Editor_Ampliado]] (cinta, hoja A4 y paginación)
- [[ADR_005_Atomic_Design_Tokens_y_Diseno_Visual]] (tokens de color)
- [[ADR_003_Navegacion_LIFO_Hardware_Back_Button]] (botón Atrás)
- [[ADR_004_Seguridad_Anti_XSS_y_CSP]] (DOMPurify)
