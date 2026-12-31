---
title: "ADR 060: Barra del editor: lo más usado, a mano"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: aceptado
tags: [programacion, adr, ux, accesibilidad, tiptap, apuntes, android]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 060: Barra del editor: lo más usado, a mano

## Estado
**Aceptado (2026-12-30)**. Publicado el 2026-12-30 en la 1.7.11.37 (web y Windows) y en la nativa 2.0.4 (Android). Sigue a [ADR 058](ADR_058_Todas_las_Opciones_del_Editor.md).

## Contexto
Medido en el editor, con el teléfono a 375 px de ancho:
- En «Inicio» se veían enteras 2 de 24 herramientas, en «Insertar» 2 de 12 y en «Tabla» 2 de 21. El botón del apartado ocupaba 80 px y la flecha para desplazar la fila tapaba una herramienta.
- Con un texto elegido había que ir hasta la barra y, si estaba abierto otro apartado, volver antes a «Inicio».
- Cada alumno usa siempre las mismas cinco u ocho opciones, repartidas en varios apartados.
- Con el cursor en un «Título 1» la barra decía 16, pero ese título mide 24. «Agrandar» lo dejaba en 19: lo achicaba.

## Decisión
1. **Tamaño real** (`fontSizes.ts`, sin DOM y con pruebas): sin un tamaño elegido, se muestra el del título o párrafo (24, 20, 17 o 16; con normas APA, 16 en todos). En un título el menú empieza por «El del título», que quita el cambio en vez de escribir un número. «Agrandar» y «Achicar» parten del tamaño que se ve. Si lo elegido tiene varios, sale «–».
2. **Teléfono, más a la vista:** el botón del apartado es su ícono, sin flechas con el dedo (el borde se desvanece para avisar de que hay más) y el nombre va **debajo** del ícono, no al lado. Se ven 5 de 24, 4 de 12 y 3 de 21, sin que la barra crezca.
3. **Al elegir texto:**
   - **PC:** una mini barra junto a él (`SelectionBar.tsx`) con negrita, cursiva, subrayado, resaltar, color, enlace y borrar formato. Solo si se eligió **con el ratón**: con el teclado estorbaría al escribir. Esc la cierra.
   - **Teléfono:** la barra de abajo pasa sola a «Inicio», con «Enlace», y al soltar el texto vuelve al apartado de antes, salvo que se haya abierto otro. No flota junto al texto porque ahí Android pone su menú de copiar y pegar.
4. **Favoritas y últimas usadas:** hasta ocho opciones, elegidas en el panel «Todas las opciones» con una estrella. En la PC salen junto a «Deshacer» desde cualquier pestaña; en el teléfono, al principio de «Inicio», y no se repiten después. Las últimas ocho usadas están en la misma pestaña del panel. Se guardan en el dispositivo (`agenda_note_favorite_options`, `agenda_note_recent_options`). En Android las guarda la app nativa, junto con el color del resaltador (mensaje `preference`), y las entrega al abrir el apunte: la WebView tarda en escribir su `localStorage` y, si la app se cerraba pronto, se perdían.
5. **Los cuadros de colores se abren bajo su botón** en la PC, no en el centro de la cinta.

## Alternativas descartadas
- **Dos filas de herramientas en el teléfono:** quitan otro renglón al texto con el teclado abierto.
- **Mini barra también con el dedo:** choca con el menú de Android.
- **Mantener pulsado un botón para fijarlo:** nadie lo descubre solo.
- **Ordenar la barra según el uso:** los botones cambiarían de sitio y se perdería la costumbre.

## Consecuencias
- Las favoritas guardan claves «apartado/opción»: si se cambia el `id` de una acción, deja de salir como favorita (no da error).
- Las opciones de «Formato de imagen» no se pueden fijar, y las de «Tabla» solo salen dentro de una tabla.
- En una ventana de menos de 1300 px salen las cuatro primeras y por debajo de 1000 px ninguna, para que se lea el título del apunte. Siguen en el panel.
- Un efecto de React no debe devolver el resultado de `scrollTo`: en los navegadores nuevos es una promesa y React la toma por la función de limpieza (rompía el editor).
