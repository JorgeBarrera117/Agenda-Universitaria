---
title: "ADR 056: El contenido primero, y atajos en PC y en Android"
date_created: 2026-12-29
date_modified: 2026-12-29
type: permanente
status: borrador
tags: [programacion, adr, ux, compose, react, atajos, gestos]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 056: El contenido primero, y atajos en PC y en Android

## Estado
**En borrador (2026-12-29)**, en las ramas `borrador/recomendaciones-ux` de la web y de la nativa. Sin unir ni publicar: el dueño quiere ver antes cómo queda.

## Contexto
Una revisión de las dos versiones con datos de prueba encontró:
- **En Android**, la primera tarea de la Agenda aparecía casi al 80 % de la pantalla. La barra de abajo solo decía el nombre de la pestaña activa y sus íconos se movían al cambiar. El botón redondo cambiaba de dibujo y, en Estudio, de función. El clima, la fecha y los minutos iban encajados en un hueco con forma de pestaña sin serlo.
- **En PC**, la semana quedaba por debajo de la pantalla, abrir algo tapaba la lista entera y no había buscador ni atajos.
- **En las dos**, anotar una tarea mostraba todos los campos a la vez y cada tarjeta gastaba una línea en «Añadida: hoy».

El papel tapiz y los colores por apartado no se tocan: son la identidad de la app.

## Decisión
### En las dos
1. **Crear rápido:** el cursor empieza en el título; tipo, título, fecha, hora y materia a la vista, y el resto en «Más opciones», con una línea que dice qué hay dentro. Al editar, abierto.
2. **«Añadida» solo en la ficha.** «Publicada» y «Abre», del campus, siguen en la tarjeta.

### PC (web y Windows)
3. **Buscador general** (`Ctrl+K`) sobre materias, docentes, agenda, apuntes y archivos, y **atajos**: `Alt+1` a `Alt+5` y `Alt+N` (en la app de Windows, también con `Ctrl`).
4. **Semana por horas**, además de la de tarjetas, y resumen de la jornada plegable para que la semana se vea sin bajar.
5. **Fichas en un panel lateral** desde 1024 px (`DetailPanelContext`): la lista sigue a la vista. La materia sigue a pantalla completa, porque tiene demasiado contenido.
6. **Clic derecho** abre el mismo menú de los tres puntos (`data-context-host`).

### Android (nativa)
7. **Una línea antes del detalle:** «Esta semana» y la jornada del Horario empiezan plegadas; la segunda recuerda cómo la dejó el estudiante (`scheduleSummaryOpen`, solo de este teléfono).
8. **Dato junto al título** (`HeaderDataPill`) en vez del hueco: solo lo que es una pestaña parece una pestaña.
9. **Barra de abajo con los cinco nombres fijos.** Cada pestaña mide según su nombre; con letra grande o poco ancho el nombre baja lo justo para no cortarse.
10. **El botón redondo es siempre «+».** En Estudio agrega una sesión; el registro se abre desde la cabecera y desde «Esta semana».
11. **Deslizar una tarea** (`SwipeActions`): a la derecha, hecha; a la izquierda, mañana. Cuenta desde el 30 % del ancho, con vibración, y siempre con «Deshacer». Si un lado no tiene acción, el gesto pasa de pestaña como siempre.
12. **Abrir una copia `.json`** desde los archivos lleva a la comparación de «Restaurar». Se reconoce por los primeros 8 KB (`looksLikeBackup`), sin leerla entera.
13. **«Para hoy» nombra las vencidas** cuando las cuenta.

## Alternativas descartadas
- **Barra de abajo solo con íconos:** ocupa menos, pero obliga a recordar qué es cada uno.
- **Deslizar para eliminar:** es lo más difícil de deshacer con la cabeza en otra cosa. Eliminar sigue en el menú, con confirmación.
- **Que las tarjetas capturen siempre el gesto horizontal:** en las que no se pueden mover, el dedo no haría nada y se perdería pasar de pestaña.
- **Panel lateral también para la materia:** sus seis bloques no caben en 400 px.

## Consecuencias
- Una tarjeta que se deslice usa `SwipeActions` y tiene la misma acción en un botón o en su menú.
- Un dato nuevo en una cabecera sin secciones va en `HeaderDataPill`.
- Una pantalla con menú de tres puntos marca su tarjeta con `data-context-host` para el clic derecho.
- La PWA en el teléfono conserva su barra y sus cabeceras con hueco: en Android ya se usa la nativa.
- Queda para más adelante arrastrar una tarea a otro día del calendario en PC.
