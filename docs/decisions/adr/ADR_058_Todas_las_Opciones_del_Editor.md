---
title: "ADR 058: Todas las opciones del editor en un panel con buscador"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: aceptado
tags: [programacion, adr, ux, accesibilidad, tiptap, apuntes, android]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 058: Todas las opciones del editor en un panel con buscador

## Estado
**Aceptado (2026-12-30)**. Publicado el 2026-12-30 en la 1.7.11.37 (web y Windows) y en la nativa 2.0.4 (Android). Sigue a [ADR 057](ADR_057_Fotos_y_Texto_en_los_Apuntes.md).

## Contexto
El editor tiene unas sesenta funciones. En el teléfono estaban en una tira de íconos sin nombre que hay que deslizar, y había que saber en qué apartado vive cada una. Además:
- «Sangría y espaciado» se salía de la pantalla del teléfono, y «Aumentar sangría» solo servía dentro de una lista.
- La tabla del teléfono salía siempre de 3 × 3.
- El editor existía dos veces: el de la web y la copia de la app de Android (`borrador/isla-editor-nativa` más un parche). Cada mejora se hacía dos veces.

## Decisión
1. **Un panel «Todas las opciones»** (`OptionsPanel.tsx`): cada función con su ícono **y su nombre**, por apartados. En el teléfono lo abre el botón del apartado; en PC, «Opciones» o `Alt+Q`, como en Word.
2. **Un buscador con palabras de estudiante** (`editorOptions.ts`, sin DOM y con pruebas): no distingue tildes, acepta palabras a medias y conoce sinónimos («negrilla», «cuadro», «ecuación», «poner foto»).
3. **Las opciones no se escriben dos veces.** `collectEditorOptions.ts` las lee de los mismos grupos que pintan la barra. Un botón nuevo en la barra aparece solo en el panel y en el buscador.
4. **Con el dedo, botones en vez de números:** la tabla se elige deslizando sobre una cuadrícula y la sangría y el espaciado, con − y + (`TableSizePicker.tsx`, `ParagraphSteppers.tsx`).
5. **«Aumentar sangría» sirve en cualquier párrafo:** un centímetro por toque, hasta diez. En una lista sigue cambiando el nivel.
6. **Enlaces:** si lo seleccionado ya es una dirección, el cuadro la trae escrita; avisa si lo escrito no parece una; y al editar uno se puede abrir.
7. **Atrás en Android y Esc** cierran primero el menú o la búsqueda, y luego el editor.
8. **El teclado no salta** (`useQuietKeyboard.ts`): con el dedo y el teclado cerrado, los botones de la barra no lo abren. El apunte pide `inputmode="none"` hasta que se toca el texto, así conserva el cursor y la selección.
9. **El encabezado de una tabla es siempre la primera fila:** «Fila arriba» sobre él crea el encabezado nuevo, y al quitarlo pasa a serlo la fila siguiente. Quitar la única fila quita la tabla.
10. **Un solo editor para la web y Android.** `src/island/*`, `island/index.html` y `vite.island.config.ts` viven en la rama de la web y usan los mismos componentes. Se construye con `npm run build:island`; la app nativa lo copia con `tools/sync-island.mjs`. Las formas y la lectura con el mismo editor, que solo estaban en Android, pasan a la base común.

## Alternativas descartadas
- **Más íconos en la barra o dos filas:** quita espacio al texto y sigue sin decir qué hace cada uno.
- **Un menú al escribir «/»:** nadie lo descubre solo y el teclado de Android lo complica.
- **Mantener la copia con el parche:** ya había fallado al aplicarse sobre un archivo cambiado.

## Consecuencias
- La rama `borrador/isla-editor-nativa` queda como historia; ya no se usa.
- Un cambio en el editor vale para las dos apps, así que hay que probarlo también con la isla.
- Una función nueva necesita un nombre corto (`shortLabel`) y, si hace falta, sus sinónimos en `editorOptions.ts`.
