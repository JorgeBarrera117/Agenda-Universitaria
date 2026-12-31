---
title: "ADR 059: Tablas a la medida y diagramas con flechas en los apuntes"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: aceptado
tags: [programacion, adr, ux, tiptap, prosemirror, svg, apuntes, android]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 059: Tablas a la medida y diagramas con flechas en los apuntes

## Estado
**Aceptado (2026-12-30)**. Publicado el 2026-12-30 en la 1.7.11.37 (web y Windows) y en la nativa 2.0.4 (Android). Sigue a [ADR 058](ADR_058_Todas_las_Opciones_del_Editor.md).

## Contexto
El dueño pidió tres cosas del editor de apuntes: mover una tabla entera a cualquier lugar de la hoja, unir objetos con flechas o líneas, como en Canva, y cambiar a su gusto el ancho de las columnas y el alto de las filas, como en Canva, Word o Excel. Las tablas repartían siempre el ancho por igual y las formas eran imágenes sueltas que no se relacionaban entre sí.

## Decisión

### Tablas (`NoteTable.ts`, `tableSizing.ts`, `tableSizeCommands.ts`)
1. **Los bordes se arrastran.** El que separa dos columnas reparte su ancho entre ellas; el de la derecha cambia el de toda la tabla; el de abajo de una fila, su alto. Un aviso dice la medida mientras tanto.
2. **Con el mouse, en cualquier punto del borde; con el dedo, desde tiradores** que salen arriba y a la izquierda de la tabla donde está el cursor. Así pasar el dedo por una tabla sigue desplazando la página.
3. **«Tamaño»** hace lo mismo con botones − y +, y hay «Igualar columnas», «Igualar filas» y «Quitar medidas».
4. **El ancho se guarda en partes de mil, no en píxeles.** El mismo apunte se ve en el teléfono, en la PC y en papel, y la tabla siempre cabe. El alto es un mínimo: una fila nunca corta su texto.
5. Se guarda en `data-colwidth`, `data-height`, `data-width`, `data-place` y `data-beside`. El `colwidth` propio de TipTap lo quita el saneado del HTML, que no se relaja.
6. Las medidas y el sitio llegan al lector, a la impresión y a Word.
7. **La tabla entera se mueve con un botón de cuatro flechas** (`tablePlacement.ts`), con el mismo arrastre que las fotos (`blockDrag.ts`): una línea marca entre qué párrafos cae y una sombra, a qué altura del ancho. Se pega a los lados y al centro. Un desvío pequeño al subirla o bajarla no la mueve de lado. Con el mouse el botón está en la esquina; con el dedo, sobre la primera columna, porque tan cerca del borde de la pantalla Android toma el arrastre como el gesto «Atrás».
8. **Una tabla de todo el ancho no tiene hacia dónde ir:** al llevarla a un lado se encoge lo que se arrastró, hasta el 40 %.
9. **«Texto al lado»** la pone junto al párrafo que sigue. Si en esa pantalla no caben las dos cosas sin partir palabras (el teléfono, con tres columnas), la tabla va sola en su línea y el apunte no cambia.
10. Lo mismo, sin arrastrar, en el grupo «Posición». Un toque en el botón elige la tabla entera.

### Diagramas (`diagramModel.ts`, `diagramGeometry.ts`, `components/diagram/`)
11. **Un diagrama es una imagen del apunte que se puede volver a abrir.** Dentro lleva sus datos (`data-diagram`). Las versiones anteriores, Word, el PDF y la impresión muestran la imagen sin saber nada más.
12. **Se edita en un lienzo a pantalla completa:** cuadros, óvalos, rombos, notas adhesivas y textos; líneas rectas, en ángulo o curvas, con tres trazos, tres grosores y las diez puntas de Canva; texto sobre la línea.
13. **Una línea guarda qué une, no dónde empieza.** Por eso sigue a los objetos al moverlos.
14. **Unir cuesta un gesto:** tirar desde un punto del objeto hasta otro. Soltar en un hueco, o tocar el punto, crea el siguiente objeto ya unido. Sin arrastrar, con «Unir» y un toque.
15. **Una sola descripción del dibujo** (`diagramPieces`): la pantalla la pinta con SVG y la imagen con canvas, así salen iguales. La geometría no usa DOM y tiene pruebas.
16. **Papel blanco y colores fijos**, también en modo oscuro: el diagrama es contenido, como una foto.

## Alternativas descartadas
- **Objetos (o tablas) sueltos sobre el texto, como en una página de Canva:** [ADR 057](ADR_057_Fotos_y_Texto_en_los_Apuntes.md) ya lo descartó. Al cambiar de pantalla o de letra el texto se mueve y las flechas señalarían a otro sitio.
- **El cambio de columnas de TipTap (`resizable`):** solo funciona con mouse, guarda píxeles y no cambia filas.
- **Una librería de diagramas (React Flow, tldraw, Excalidraw):** entre cientos de KB y varios MB, con su propia interfaz en inglés, para lo que se resuelve con unas pocas funciones de geometría.
- **Guardar el diagrama como SVG:** Word y la app nativa no lo leen bien como imagen.

## Consecuencias
- El diagrama se guarda dos veces (imagen y datos). Los datos son pocos KB.
- Las fotos del apunte no se pueden meter todavía en un diagrama.
- Una forma suelta de «Formas» sigue siendo una imagen: para unirla con otra hay que usar un diagrama.
