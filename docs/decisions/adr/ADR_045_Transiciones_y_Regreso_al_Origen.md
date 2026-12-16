---
title: "ADR 045: Transiciones entre pantallas y regreso al origen"
date_created: 2026-12-16
date_modified: 2026-12-16
type: permanente
status: propuesto
tags: [programacion, adr, navegacion, animacion, view-transitions, ux]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 045: Transiciones entre pantallas y regreso al origen

## Estado
**Propuesto (2026-12-16)**, en la rama `borrador/agenda-avisos`. Es el gemelo en la PWA de lo que la versión nativa hizo en la 0.5.112 (`c38fbb7`).

## Contexto
El dueño pidió dos cosas para toda la app:
- **Regreso al origen.** Al volver de una ficha se debe llegar a la pantalla desde la que se abrió. Si un evento se abrió desde las notificaciones, Volver lleva a Avisos; si se abrió desde otro lugar, vuelve a ese lugar.
- **Transiciones suaves.** Las pantallas deben entrar y salir con suavidad en todos los apartados.

La PWA ya tenía animaciones de entrada (`m3-view-enter`, `m3-tab-enter-*`), pero no de salida. Al cerrar una ficha o cambiar de pestaña, la pantalla anterior desaparecía de golpe. Animar la salida con React obliga a mantener montada la pantalla que se va. `useExitTransition` lo hace, pero hay que cablearlo pantalla por pantalla, y la app tiene decenas de vistas.

## Decisión
### Transiciones: View Transitions del navegador
- `navTransition(update)` (`src/shared/utils/navTransition.ts`) llama a `document.startViewTransition`. El navegador captura la pantalla actual, aplica el cambio con `flushSync` y funde las dos.
- Solo se anima `<main class="app-main">` (`view-transition-name: app-main`). Las barras de arriba y de abajo no se mueven.
- La pantalla que se va sube 8 px y se desvanece en 150 ms. La que llega aparece con un fundido de 220 ms, y su propia animación de entrada pone el desplazamiento.
- **Ultra Fluidez:** solo un fundido de 90 ms.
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
