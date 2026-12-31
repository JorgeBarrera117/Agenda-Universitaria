---
title: "ADR 062: Tarjetas, buscadores y filtros alineados"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: aceptado
tags: [programacion, adr, ux, diseño, android, pwa]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 062: Tarjetas, buscadores y filtros alineados

## Estado
**Aceptado (2026-12-30)**. Publicado el 2026-12-30 en la 1.7.11.37 (web y Windows) y en la nativa 2.0.4 (Android). Sigue a [ADR 061](ADR_061_Botones_que_se_Explican.md).

## Contexto
El dueño pidió arreglar «la disposición de elementos de todas las tarjetas, botones de búsqueda, filtros, etc.». Al ver todas las secciones, en el teléfono y en la PC, se repetían los mismos fallos:

- El buscador era más alto que los botones de su lado y llevaba un borde que ellos no tenían. Había cuatro versiones distintas.
- Las filas de filtros se cortaban de golpe donde acaban las tarjetas. En la web, la flecha tapaba el texto del último filtro.
- En la PC, el buscador gastaba una fila casi vacía y los filtros otra.
- Las fichas de los apuntes reservaban sitio para dos líneas de título y una fila de etiquetas aunque no las hubiera: quedaba un hueco en blanco.
- En las materias, el aula iba a la derecha o a la izquierda según hubiera docente, y se cortaba. En la semana de la PC, el aula iba corrida respecto a la hora y al docente.
- En la cabecera del Horario, los botones no llegaban al borde derecho; la franja de temporada tampoco.

## Decisión
1. **Un solo buscador.** `SearchBar.kt` en la nativa y `SearchField.tsx` en la web, con el mismo papel, alto (52 px; 48 en el teléfono web) y esquinas que los botones de orden y vista. El borde sale solo al escribir en él. Dentro de una hoja lleva relleno tonal.
2. **Una sola barra de lista** en la web, `ListToolbar.tsx`: Docentes, Apuntes y Archivos. Desde 1024 px, los filtros van en la misma fila que el buscador.
3. **Los filtros llegan al borde de la pantalla** en el teléfono: `ChipRow` y `bleedToEdges` en la nativa, `CHIP_ROW_CLASS` en la web. La primera píldora sigue alineada con las tarjetas. En pantallas anchas de la nativa la fila no se sale de su columna.
4. **Flechas de las filas:** siguen con el ratón; en pantallas táctiles no salen, porque la fila se desliza con el dedo.
5. **Fichas de apuntes:** todas miden lo mismo, pero lo que no usan el título o las etiquetas lo ocupa la vista previa. El nombre de la materia puede usar dos líneas.
6. **Datos con ícono en columna:** docente y aula van en dos renglones con sus íconos centrados en el mismo ancho. Los créditos van junto al código.
7. **Ícono y ⋮ arriba:** con un nombre de dos líneas ya no bajan, y coinciden con los de las tarjetas vecinas.
8. **Agenda (teléfono, web):** las opciones y la casilla van una sobre otra. El nombre de la materia gana unos 40 px.
9. **Cabeceras:** las acciones llegan a los dos bordes, como el título y su dato.
10. **Oscuro (web):** buscador, botones y filtros llevan el tono de las tarjetas; con el anterior se perdían sobre el papel tapiz.

## Alternativas descartadas
- **Poner borde también a los botones** en vez de quitárselo al buscador: el dueño no quiere bordes marcados.
- **Cambiar las filas de filtros por un menú:** esconde las opciones y pide un toque más.
- **Docente y aula en una sola línea con la mitad del ancho cada uno:** volvía a cortar «Laboratorio de Cómputo 3».

## Consecuencias
- Un buscador o una lista nueva usa esas piezas y sale alineada sin medir nada.
- La tarjeta de materia de la nativa mide un renglón más cuando tiene docente y aula.
- `CHIP_ROW_CLASS` cuenta con el margen de 16 px de la pantalla; dentro de una hoja se usa `CHIP_ROW_INSET_CLASS`.

## Segunda pasada en Android (2026-12-30)
«Sigue puliendo las tarjetas de cada apartado». En la nativa, `ui/CardKit.kt` reúne las dos piezas que comparten:
- **`CardFact`:** un dato por renglón. Su ícono o foto va bajo la insignia (44 dp), así todo el texto empieza en la misma línea que el nombre. Lo usan Horario, Materias y Docentes.
- **`CardChip`:** cuánto hay de algo, con el ícono de su apartado. En Materias sustituye la línea «7 pendientes · 1 apunte»; lo pendiente va destacado.

Y en cada apartado:
- **Horario:** la hora y la duración van bajo el nombre, que es lo que se busca. El código queda en la vista previa. En un día libre, el texto se atenúa al 78 % en vez del 60 %, que no se leía.
- **Próximos en tu agenda:** la misma píldora de tipo que en la Agenda.
- **Campus:** «Marcar como leída» sube a la fila de la etiqueta; el título y el curso usan todo el ancho.
- **Apuntes:** sin texto ni fotos, la vista previa muestra un micrófono y cuántas notas de voz hay.
- **Estudio:** «Esta semana» se titula como «Ritmo».

**Regla del dueño:** «en las tarjetas donde están los nombres de las materias debe ir el ícono, así sea pequeño, de la materia que el usuario haya asignado». En la nativa lo hace `SubjectText`, que pone la insignia dentro del texto, delante del nombre: si el nombre baja de renglón, el ícono baja con él. Los formularios la muestran con `PickerRow(badge)`. En la web hace lo mismo `SubjectText.tsx` (con `subjectPieces.ts`): buscador general, campana, resumen del día, vista por horas, Campus, ficha y formulario de la agenda, archivos, clima, Sala Local y ventanas de compartir. Las listas para elegir materia llevan `SubjectBadge` en vez de un punto de color. Una pantalla nueva que nombre una materia usa una de esas piezas.
