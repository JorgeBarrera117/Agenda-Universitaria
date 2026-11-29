---
title: "ADR 014: Autoguardado de apuntes, reapertura tras cierre forzado y editor ampliado"
date_created: 2026-11-28
date_modified: 2026-11-28
type: permanente
status: implementado
tags: [programacion, adr, arquitectura, tiptap, indexeddb, dexie, android, offline-first, editor]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 014: Autoguardado de apuntes y editor ampliado

## Estado
Implementado en `main` (pendiente de versión). Probado en la vista previa web: autoguardado, reapertura
tras recargar, apunte vacío descartado y las herramientas nuevas del editor.

---

## Contexto

En el teléfono, un estudiante escribió apuntes, cambió de aplicación y al volver la app había vuelto al
inicio: **se perdió todo** porque no había pulsado «Guardar». Android mata el proceso de las apps en
segundo plano cuando necesita memoria, y el editor tenía el texto **solo en el estado de React**.

Además, la barra del editor carecía de herramientas comunes: tipo de bloque, color de texto, código,
enlaces, tablas, insertar la fecha y un modo de pantalla completa.

## Decisión

### 1. Autoguardado directo a IndexedDB (sin borradores aparte)
`NoteEditor` guarda solo en la base (vía `onSubmit` → `useNotes` → `noteRepository`):
- **1,2 s después del último cambio** (debounce: no escribe por cada tecla).
- **Ya mismo** al pasar a segundo plano (`visibilitychange` → `hidden`), en `pagehide` y al desmontarse.
- Al **salir** con «Volver»: guarda lo pendiente y sale. Desaparece «¿Descartar cambios?»; deshacer (Ctrl+Z) cubre ese caso.

Se descartó un almacén de **borradores** separado (localStorage o una tabla Dexie nueva): duplica el estado,
exige fusionar al reabrir y localStorage no aguanta apuntes con fotos en base64 (≈5 MB).

### 2. Guardados en cadena y el id en el editor
Los guardados se encadenan en una promesa (`saveChainRef`), y el **editor lleva el id** de la nota
(`noteIdRef`): `onSubmit(dto, noteId?)` crea si no hay id y actualiza si lo hay. Antes, `NotesView`
decidía con su estado `editingNote`, y dos guardados antes de un render habrían **duplicado** el apunte.

### 3. Apuntes nuevos sin título ni materia
- Sin título: se guarda con la **primera línea del texto** (máx. 60) o «Apunte sin título». El campo sigue vacío a la vista.
- Sin materia: va a **Personal**, y el selector lo muestra para poder cambiarlo.
- Un apunte que el autoguardado **creó en esta edición** y que al salir quedó vacío **se borra** (como Google Keep).

### 4. Reapertura tras un cierre forzado
`utils/openNoteMemory.ts` guarda en localStorage **solo el id** del apunte abierto y lo borra al salir.
Al arrancar, si el id sigue ahí, `App` pide a Apuntes `intent: 'resume'` y el editor se reabre sobre la
nota (ya guardada). Es solo un puntero: el contenido vive en IndexedDB, que es lo fiable.

### 5. Editor ampliado (Tiptap 3)
- Dependencias nuevas, oficiales y de la misma versión (3.32.0): `@tiptap/extension-table` (`TableKit`) y `@tiptap/extension-text-style` (`TextStyle` + `Color`).
- Enlaces y código ya venían en `StarterKit` 3 (solo se configuran).
- **Menú «Texto ▾»**: texto normal, títulos 1 a 3, cita y bloque de código. Reemplaza los botones sueltos H1/H2 y cita.
- Botones de color (8 tonos medios), código en línea, enlace (cuadro propio: completa `https://`, y un correo pasa a `mailto:`), tabla 3×3 con encabezado y la fecha de hoy.
- Con el cursor en una tabla aparece primero un grupo contextual: agregar o quitar filas y columnas, y eliminar la tabla.
- **Modo enfoque**: oculta materia, etiquetas y notas de voz sueltas; en PC además pide pantalla completa.
- En el lector, los enlaces web se abren fuera de la app (`openExternalUrl`) y las tablas se desplazan de lado.

### 6. Segunda ronda: calendario, sombreado, vista de hoja, exportar e imprimir
- **Fecha con calendario**: el botón abre el `DatePickerDialog` Material 3 que ya usaba la app (ahora exportado) y escribe el día elegido.
- **Sombreado de tablas** (`extensions/NoteTableCell.ts`, `utils/tableShading.ts`): las celdas guardan el **nombre** del tono (`data-shade`), como el resaltador, así se leen bien en claro y oscuro. Se aplica a la celda (o a las celdas seleccionadas), a la fila o a la columna, con el rectángulo de selección de prosemirror-tables. También se puede activar la primera fila como encabezado.
- **Vista de hoja**: una hoja A4 (21 cm, márgenes de 2 cm) sobre fondo gris. En pantallas anchas una franja marca **aproximadamente** cada salto de página: la paginación real la hace la impresión. La preferencia se recuerda.
- **Exportar** (menú ⋮, `services/noteExportService.ts`, se carga a demanda):
  - **Word**: `docx` 9.5.1 arma un .docx real recorriendo el JSON de Tiptap (títulos, listas, tareas ☑/☐, tablas con sombreado, colores, resaltado, enlaces y fotos, en A4). Se descartó convertir el HTML con altChunk o «.doc HTML»: dependen de Word y fallan en Google Docs o LibreOffice.
  - **Markdown**: `turndown` + `turndown-plugin-gfm`. Antes de convertir se quitan los `<colgroup>`, la primera fila pasa a encabezado y los párrafos de cada celda se unen en una línea.
  - La entrega usa `deliverSharedBlob`: hoja de compartir en Android, descarga en PC y web.
- **Imprimir** (`services/notePrintService.ts`): un documento HTML aparte, siempre en claro y en A4. En web y PC se imprime desde un iframe oculto; en Android, con el nuevo `WidgetBridge.printHtml` (PrintManager con un WebView fuera de pantalla, sin JavaScript), porque el WebView no implementa `window.print()`. En los dos el sistema ofrece «Guardar como PDF».

### 7. Tercera ronda: barra por apartados (estilo Word móvil) y salto de página
- La barra se organiza en **apartados**: Inicio, Insertar, Tabla, Vista y Archivo. «Tabla» aparece y se abre sola con el cursor en una tabla. Vista y Archivo usan botones con texto (son pocos y sus íconos se confunden).
  - **Inicio**: tipo de bloque, fuente (`FontFamily`), tamaño (`FontSize`), negrita, cursiva, subrayado, tachado, subíndice, superíndice y código; resaltador, color y borrar formato; listas con sangría; alineación (`@tiptap/extension-text-align`).
  - **Insertar**: galería, cámara, nota de voz y pegar imagen; tabla, enlace, fecha, símbolos (π, ±, √…), línea y salto de página.
  - **Tabla**: sombreado, encabezado, combinar y dividir celdas, filas y columnas.
- **Salto de página** (`extensions/PageBreak.ts`, Ctrl+Enter): un bloque `div[data-page-break]`. En la vista de hoja corta la hoja de borde a borde; al imprimir es `break-after: page`; en Word es un `PageBreak` real; en Markdown, el `div` con `page-break-after`.
- En la vista de hoja el editor queda transparente: la hoja flota sobre el **fondo de pantalla** de la app.
- Markdown: Turndown descarta los `div` vacíos antes de mirar las reglas, así que el salto y las notas de voz se atienden en `blankReplacement`.
- Desarrollo: `optimizeDeps.include` con `docx` y `turndown` para que Vite no los descubra tarde (respondía «504 Outdated Optimize Dep»).

### 8. Paginación real A4 en la vista de hoja (`extensions/Pagination.ts`)
- La vista de hoja dibuja **hojas A4 reales** (21 × 29,7 cm, márgenes de 2 cm, 24 px de hueco donde se ve el fondo de pantalla). La hoja es transparente: `::before` pinta las páginas con un degradado repetido y sombra (`drop-shadow`).
- El documento sigue siendo **un solo contenteditable**. Un plugin de ProseMirror mide la posición natural de cada línea (descontando los espaciadores ya puestos), simula la paginación e inserta **decoraciones espaciadoras**, que no se guardan en el apunte, para empujar a la página siguiente lo que no cabe:
  - los párrafos se parten **por líneas**;
  - fotos, tablas y líneas pasan **enteras**;
  - un título nunca queda solo al pie de la página: se va con su párrafo, como «conservar con el siguiente»;
  - después de un salto manual, lo que sigue empieza en la página siguiente.
- Solo vuelve a pintar si el resultado cambió (firma de los espaciadores), con un tope de pasadas. Se recalcula al editar, al cambiar el ancho (ResizeObserver) y cuando carga una foto o una fuente.
- En pantallas angostas la hoja se ve **a escala** (`zoom` CSS): se conservan las líneas y los cortes exactos de la página, como el diseño de impresión de Word móvil.
- Se descartaron otras opciones:
  - una hoja continua con marcas aproximadas: no corta de verdad;
  - partir el documento en varios editores: rompe el deshacer, la selección y el cursor entre páginas.

### 9. Encabezado del editor
- Se quitó el botón **Guardar**: con el autoguardado no hacía falta, y el estado se ve en el subtítulo.
- Se quitó el menú **⋮**: repetía el apartado «Archivo».
- En su lugar va el **cambio de vista** «Normal | Hoja», un control segmentado. En teléfonos de menos de 400 px quedan solo los íconos.

### 10. Mayúsculas y minúsculas, y normas APA 7
- **Menú «Aa»** (`utils/textCase.ts`):
  - modos: tipo oración, minúsculas, MAYÚSCULAS, Cada Palabra y tIPO iNVERSO;
  - reemplaza el texto real tramo por tramo, conservando sus marcas;
  - sin selección actúa sobre la palabra del cursor.
- **Formato APA por apunte:** campo opcional `Note.docFormat = 'apa'`, sin migración de Dexie; entra en el autoguardado.
  - Pantalla y vista de hoja: `.note-apa` con Times New Roman 12, doble espacio, sangría de 1,27 cm y títulos por niveles. Los márgenes de 2,54 cm se pasan con `--sheet-margin`, que también lee el paginador.
  - Impresión: `@page` con número de página en `@top-right`.
  - Word: estilos APA, márgenes de 1440 twips y encabezado con `PageNumber`.
- **Sangría francesa** (`extensions/HangingIndent.ts`): atributo del párrafo guardado como clase `apa-ref`; en Word es `indent.hanging`.
- **Portada y Referencias** (`utils/apaDocument.ts`):
  - la portada de estudiante se inserta al inicio, seguida de un salto de página;
  - la sección «Referencias» se crea al final, en una página nueva;
  - cada referencia nueva va en su lugar alfabético, y hay un botón para ordenar A–Z.
- **Generador de referencias** (`utils/apaReferences.ts` y `ReferenceGeneratorModal`):
  - libro, artículo y página web, con la adaptación al español («y» entre autores, «s.f.»);
  - la cursiva es real;
  - un DOI suelto se convierte en `https://doi.org/…`;
  - también genera la cita en el texto: (Autor, año), (A y B, año) o (A et al., año).
- Pendiente: el archivo `.agnote` compartido no lleva `docFormat`. Quien lo recibe tiene que activar APA a mano.

### 11. Fórmulas matemáticas y barra reordenada
- **Fórmulas** (Insertar → √):
  - Extensión oficial `@tiptap/extension-mathematics` 3.32.0 con **KaTeX** 0.16.22. KaTeX y sus fuentes van dentro de la app, así que funciona sin internet.
  - `InlineMath` va en la línea; `BlockMath` va «centrada aparte» en modo *display*. Se configuran por separado porque la extensión combinada usa las mismas opciones de KaTeX para los dos.
  - El apunte guarda solo el LaTeX, en `data-latex`.
- **Editor de fórmulas** (`components/FormulaModal.tsx`):
  - vista previa en vivo y aviso de error;
  - plantillas ya dibujadas, en cuatro grupos: Estructuras, Cálculo, Símbolos y Griegas, para no tener que saber LaTeX;
  - tocar una fórmula del texto la abre para editarla, cambiarla de tipo o quitarla.
- **Salidas** (`utils/mathRender.ts`):
  - Lector: KaTeX se carga solo si el apunte tiene fórmulas.
  - Impresión: MathML, que el navegador dibuja sin las fuentes de KaTeX. Así funciona también en el WebView de impresión de Android.
  - Word: una ecuación (`m:oMath`) con el LaTeX en formato lineal; en Word se pasa a vista profesional.
  - Markdown: `$…$` y `$$…$$`. Antes de convertir, a las fórmulas se les pone su LaTeX como texto, para que Turndown no se coma los espacios de alrededor.
- **Barra reordenada por uso:**
  - Inicio: negrita, cursiva, subrayado, resaltador y color → listas y sangría → alineación → tachado, sub/superíndice, Aa y código → fuente, tamaño y borrar formato.
  - Insertar: imagen, cámara y voz → tabla, fórmula, enlace, símbolo y fecha → línea divisoria y salto de página.
- **Íconos que dicen lo que hacen:**
  - salto de página: tijeras sobre una línea punteada (`ScissorsLineDashed`);
  - línea divisoria: `SeparatorHorizontal`;
  - fórmula: `Radical` (√);
  - imagen y fecha: con «+» (`ImagePlus`, `CalendarPlus`).

### 12. Editor visual de fórmulas y autoguardado a prueba de borrados
- **Editor visual** con **MathLive** 0.105.3, el elemento `<math-field>`:
  - la fórmula se ve dibujada y se edita en el mismo campo;
  - las plantillas insertan casillas para rellenar (`#?`);
  - en el teléfono trae un teclado matemático propio (números, fracción, potencia, raíz, griegas);
  - el LaTeX queda como opción avanzada, «Ver o escribir en LaTeX».
- **Carga:**
  - MathLive se descarga solo al abrir el editor, con sus fuentes empaquetadas (`mathlive/fonts.css` y `fontsDirectory = null`), así que funciona sin internet;
  - está en `optimizeDeps.include` para que Vite no responda 504 en desarrollo.
- **Teclado:** la ventana deja el espacio del teclado matemático (evento `geometrychange`), y el teclado se cierra al cerrar el editor.
- **Autoguardado:** si el apunte abierto se borra por otro lado, el repositorio lanza `NoteNotFoundError` y el editor lo vuelve a crear con lo escrito, en vez de fallar. Antes salía «Este apunte ya no existe» y se podía perder trabajo.

## Consecuencias
- ✅ Lo escrito sobrevive a que Android mate la app; al volver, el apunte se reabre solo.
- ✅ Sin migración de Dexie: la tabla `notes` no cambia.
- ⚠️ Ya no existe «descartar los cambios de esta sesión»: hay que deshacerlos o borrar el apunte.
- ⚠️ Apuntes con muchas fotos reescriben su HTML completo en cada autoguardado; el debounce lo amortigua.
- ⚠️ Los colores de texto son fijos (no cambian con el tema); se eligieron tonos medios legibles en claro y oscuro.

## Relacionado
- [[ADR_006_Estrategia_Multicanal_de_Respaldo_Local_First]]
- [[ADR_013_Sala_de_Intercambio_Local]]
