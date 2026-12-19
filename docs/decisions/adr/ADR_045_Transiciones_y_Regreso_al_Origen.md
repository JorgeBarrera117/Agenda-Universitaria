---
title: "ADR 045: Transiciones entre pantallas y regreso al origen"
date_created: 2026-12-16
date_modified: 2026-12-16
type: permanente
status: aceptado
tags: [programacion, adr, navegacion, animacion, view-transitions, ux]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 045: Transiciones entre pantallas y regreso al origen

## Estado
**Aceptado (2026-12-16)**, publicado en la v1.7.11.29. Es el gemelo en la PWA de lo que la versión nativa hizo en la 0.5.112 (`c38fbb7`).

## Contexto
El dueño pidió dos cosas para toda la app:
- **Regreso al origen.** Al volver de una ficha se debe llegar a la pantalla desde la que se abrió. Si un evento se abrió desde las notificaciones, Volver lleva a Avisos; si se abrió desde otro lugar, vuelve a ese lugar.
- **Transiciones suaves.** Las pantallas deben entrar y salir con suavidad en todos los apartados.

La PWA ya tenía animaciones de entrada (`m3-view-enter`, `m3-tab-enter-*`), pero no de salida. Al cerrar una ficha o cambiar de pestaña, la pantalla anterior desaparecía de golpe. Animar la salida con React obliga a mantener montada la pantalla que se va. `useExitTransition` lo hace, pero hay que cablearlo pantalla por pantalla, y la app tiene decenas de vistas.

## Decisión
### Transiciones: View Transitions del navegador
- `navTransition(update)` (`src/shared/utils/navTransition.ts`) llama a `document.startViewTransition`. El navegador captura la pantalla actual, aplica el cambio con `flushSync` y funde las dos.
- Solo se anima `<main class="app-main">` (`view-transition-name: app-main`). Las barras de arriba y de abajo no se mueven.
- Entre pestañas, por turnos: la pantalla que se va se desvanece en 55 ms y solo después aparece la que llega (ver la corrección del 19 de diciembre).
- **Ultra Fluidez:** lo mismo, más corto (45 ms y 60 ms).
- **«Reducir movimiento», segundo plano o navegador sin soporte:** el cambio es instantáneo.
- Los cambios pedidos en el mismo toque se juntan en una sola transición. Así no se aplica uno antes de la captura.
- `useNavState` es igual que `useState`, pero su setter anima. Lo usa el estado que decide qué pantalla se ve:
  - en App: pestaña, Ajustes, Avisos, pedidos de ficha, Agenda y Apuntes;
  - la ficha y el formulario de la Agenda;
  - las subpáginas de Ajustes;
  - el editor y el lector de apuntes;
  - la ficha de un archivo;
  - `useDetailSelection` (Materias y Docentes).

  Los cambios que se hacen durante el render usan el setter directo.

### Regreso al origen
- `DetailReturn.alerts`: una ficha de materia abierta desde Avisos vuelve a Avisos.
- Un evento abierto desde Avisos o desde una notificación (Android o Windows) vuelve a Avisos.
- Ajustes abierto desde la rueda de Avisos vuelve a Avisos.
- `NotesRequest.returnTo`: «Tomar apunte» desde el Horario vuelve al Horario al cerrar el editor.
- Lo que ya volvía a su origen se conserva:
  - una ficha de materia desde el Horario;
  - un docente desde una materia;
  - un evento desde «Próximos en tu agenda».

## Alternativas descartadas
- **`useExitTransition` en cada vista:** son decenas de puntos de cableado, y cada vista tendría que quedar montada mientras sale.
- **Una librería de animación (Framer Motion):** añade peso y otra forma de animar, cuando el navegador ya lo hace.

## Consecuencias
- En Chrome, Edge, Electron y el WebView moderno de Android hay salida y entrada. En navegadores sin soporte todo funciona igual, solo que sin la salida.
- La captura de `<main>` cuesta un poco en teléfonos modestos. Ultra Fluidez la deja en 90 ms.
- `oxlint` no sabe que los setters de `useNavState` son estables, así que van en las listas de dependencias. Es inofensivo.

## Corrección (19 de diciembre de 2026): las pantallas no se enciman
El dueño vio que, al cambiar de apartado, los elementos del nuevo se dibujaban sobre los del anterior. Las capturas del navegador son transparentes (detrás está el papel tapiz), y el fundido cruzado mostraba las dos a la vez durante unos 150 ms.

- **Entre pestañas:** la salida y la entrada ya no coinciden en el tiempo.
- **Apertura circular** (Ajustes, fichas): cada pantalla se recorta a su lado del círculo. Antes la de detrás solo se desvanecía.
- **Barras y botón flotante:** llevan `data-nav-layer` (`top`, `bottom`, `action`) y `navTransition` les da una capa propia sobre el contenido, que antes los tapaba. Solo se nombra una pieza visible por capa: con dos nombres iguales el navegador cancela la transición.
- **Desplazamiento:** la captura anterior se queda donde estaba aunque la pantalla nueva empiece en otra altura (`--nav-old-shift`).
- **Animaciones pegadas:** las del círculo usan `fill: 'both'` y seguían vivas al terminar. Ahora se cancelan.
- **Sentido equivocado:** abrir Ajustes también pide cerrar Avisos, y ese cambio sin efecto decidía que la animación era de regreso. `useNavState` ya no anima un valor que ya se ve (`joinNavTransition`).
