---
title: "ADR 057: Las fotos de un apunte se mueven y el texto las rodea"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: borrador
tags: [programacion, adr, ux, tiptap, prosemirror, apuntes, imagenes]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 057: Las fotos de un apunte se mueven y el texto las rodea

## Estado
**En borrador (2026-12-30)**, en `borrador/recomendaciones-ux` de la web y de la nativa, y en `borrador/isla-editor-nativa` (el editor que lleva dentro la app de Android). Sin unir ni publicar.

## Contexto
Al revisar el editor en PC y en tamaño teléfono se reprodujo esto:
- Arrastrar una foto de un lado al otro no hacía nada: solo podía subir o bajar.
- Una foto sin seleccionar se movía con el arrastre del navegador, sin señal de dónde caería.
- En la hoja reducida del teléfono, los puntos de las esquinas quedaban demasiado pequeños para el dedo. Tocar uno sin moverlo ponía la foto al 100 %.
- No había forma de dejar una foto a un lado **sin** texto junto a ella.
- Escribir o pegar con una foto seleccionada la borraba.
- En la vista de hoja, una foto que bajaba por no caber junto a otra se metía en el margen y dejaba detrás una hoja vacía.
- Word recibía las fotos una por línea, sin el texto alrededor.

## Decisión
1. **Una foto tiene lado, ajuste y ancho.** Se suma `wrap` (`data-wrap="none"`) a `align` y `width`. Sin ese dato, el apunte se ve como antes: no hace falta migrar nada. Las cuentas están en `utils/imageLayout.ts`, sin DOM y con pruebas (`npm run test:apuntes`).
2. **Un solo arrastre propio** (`blockDrag.ts`) para el mouse y el dedo; el del navegador se apaga (`draggable: false`). Llevarla a un lado la cambia de lado; un desvío de menos del 12 % no cuenta. Una línea y un recuadro de su tamaño enseñan dónde queda, y la miniatura lo dice con palabras. Todo es un solo paso de Deshacer y Esc lo anula.
3. **Se suelta entre bloques**, nunca dentro de un párrafo, una lista o una tabla. Si el texto tiene una foto al lado, lo que se suelta encima va antes de la foto, para no separarlos. El modo «Mover» y los archivos que llegan de fuera usan los mismos sitios.
4. **Barra pequeña sobre la foto:** mover, izquierda, centro y derecha. Sus botones y los puntos miden igual aunque la hoja esté reducida (`--note-ui-scale`).
5. **Con texto al lado, como mucho el 70 %,** y al texto le quedan siempre unas palabras por línea.
6. **Escribir o pegar con la foto seleccionada** crea un párrafo debajo. `Alt+↑` y `Alt+↓` la suben o la bajan. Con el dedo no se abre el teclado al moverla ni al deshacer (`focusAfterMedia`, `editorHistory.ts`). El teclado de Android no pasa por `handleTextInput`: se atienden también `beforeinput`, `compositionstart` y la tecla Enter.
7. **El paginado cuenta las fotos a los lados** (`utils/floatFlow.ts`): calcula cuánto baja una foto por las que ya flotan y mide el espaciador desde donde seguía el texto.
8. **Word:** las fotos con texto al lado salen como imagen flotante con ajuste «Cuadrado», ancladas al párrafo siguiente. Imprimir sigue las mismas reglas.
9. **Tablas:** los botones llevan nombre, hay «Columna a la izquierda» y en el teléfono van primero filas y columnas.
10. **Galería:** se pueden elegir varias fotos de una vez; en Android, con `GetMultipleContents`.
11. **Tarjetas de apuntes:** tocar la foto de la tarjeta abre el apunte.
12. **Insertar no parte palabras** (`utils/wordEnd.ts`): una foto, una tabla o una línea esperan al final de la palabra donde está el cursor.

## Alternativas descartadas
- **Posición libre, como «Delante del texto» en Word:** se rompe al cambiar de pantalla. Un mismo apunte se lee en el teléfono, en la PC y en papel.
- **Una extensión de terceros para redimensionar:** no resuelve el arrastre con el dedo ni la hoja a escala, y añade una dependencia.

## Consecuencias
- Una foto no puede quedar en medio de una frase; va antes o después del párrafo.
- La app de Android recibe estos archivos por la rama de la isla. Un cambio en ellos hay que llevarlo también allí y volver a construir la isla (`tools/sync-island.mjs`).
- Una versión anterior de la app ignora `data-wrap` y muestra la foto con el texto al lado.
