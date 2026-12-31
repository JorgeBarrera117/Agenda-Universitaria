---
title: "ADR 061: Barra del editor: botones que se explican"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: aceptado
tags: [programacion, adr, ux, accesibilidad, tiptap, apuntes, android]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 061: Barra del editor: botones que se explican

## Estado
**Aceptado (2026-12-30)**. Publicado el 2026-12-30 en la 1.7.11.37 (web y Windows) y en la nativa 2.0.4 (Android). Sigue a [ADR 060](ADR_060_Barra_del_Editor_a_Mano.md).

## Contexto
- En la PC, los botones de «Inicio» medían 28 px y unos 30 eran solo un dibujo, con sitio libre a la derecha.
- La ayuda del navegador (`title`) tarda, no se puede leer con el teclado y solo repetía el nombre.
- Un botón apagado no decía por qué. «Combinar celdas» estaba **siempre** apagado en el teléfono, porque con el dedo no hay forma de elegir varias celdas.
- «Tabla» tenía 21 botones seguidos, con «Eliminar tabla» junto a los de quitar filas y columnas.

## Decisión
1. **Botones de la PC:** 32 px desde 1200 px de ancho (28 en ventanas más angostas). Desde 1310 px llevan nombre «Copiar formato» e «Interlineado», y desde 1430 px también «Buscar», «Reemplazar» y «Seleccionar todo». Con esas medidas la cinta cabe sin desplazarse entre 1024 y 1440 px.
2. **Ayuda propia** (`ToolbarTip.tsx`): nombre, atajo, una frase y, si está apagado, el motivo. Hay una sola en el documento, que lee los atributos `data-tip…` que pone `tipProps`. Sale con el ratón tras 450 ms (enseguida si se viene de otro botón) y con el foco del teclado; no sale con el dedo ni con un menú abierto. Las frases están en `optionHelp.ts` y las usa también el buscador de opciones.
3. **Lo apagado dice por qué:** `offWhen(apagado, motivo)` acompaña a `disabled` con su motivo. Esos botones usan `aria-disabled` y no `disabled`, porque un botón con `disabled` no recibe ni el ratón ni el dedo. Al tocarlos sale el motivo como aviso, también en el teléfono y en el panel de opciones.
4. **«Tabla» con ocho botones:** «Filas y columnas», «Tamaño» y «Posición» abren un menú; «Sombreado», «Encabezado», «Combinar celdas» y «Dividir celda» quedan a la vista, y «Eliminar tabla» va al final, aparte y en rojo, con un aviso que recuerda «Deshacer». Lo que está dentro de un menú (`menuActions`) sigue suelto en el panel y en el buscador, con la misma clave de antes: las favoritas ya guardadas no se pierden.
5. **Unir celdas sin arrastrar** (`tableMerge.ts`): con una sola celda, «Combinar celdas» ofrece unirla con la de la izquierda, la derecha, arriba o abajo.
6. **Al agregar una fila o columna, el cursor pasa a ella.** Se escribe en ella sin otro toque, y «Quitar fila» quita la recién puesta en vez de la que tenía texto.

## Alternativas descartadas
- **Dejar `title`:** no admite el motivo ni el atajo aparte, y saldrían las dos ayudas a la vez.
- **Ocultar lo que no se puede usar:** los botones cambiarían de sitio y no se aprendería que existen.
- **Preguntar antes de eliminar la tabla:** un paso más cada vez, y «Deshacer» ya la devuelve entera.
- **Elegir celdas con el dedo:** choca con el desplazamiento de la hoja y con el menú de Android.

## Consecuencias
- Una acción nueva que pueda apagarse debe usar `offWhen`; si solo pone `disabled`, el botón se apaga sin explicar nada.
- Un arrastre rápido entre celdas hacía que el navegador moviera el texto de una a otra. `NoteTable` cancela ese `dragstart` si hay celdas elegidas, y también lo oculta a `prosemirror-tables`, que al oírlo dejaba de elegir celdas.
- El color `--color-md-surface-container-highest` no existe en la paleta: usarlo deja el fondo transparente. Se quitó de donde estaba.
- **Android, encontrado al probar:** «Cámara» cerraba la app si aún no tenía ese permiso. Como el manifiesto declara `CAMERA` (la usa el lector de QR), Android exige concederlo hasta para abrir la app de cámara; el aviso de error contestaba el pedido y además devolvía `false`, y la WebView lo contestaba otra vez. Ahora pide el permiso y `onShowFileChooser` devuelve siempre `true`. El mismo código está en `main` de la nativa.
- La barra del teléfono la colorea la app nativa (`NoteActionColors.kt`). Un color nuevo en la barra hay que darlo también ahí: el rojo de «Eliminar tabla» no se leía sobre el fondo oscuro.
