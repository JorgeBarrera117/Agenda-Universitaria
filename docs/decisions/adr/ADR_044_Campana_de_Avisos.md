---
title: "ADR 044: Campana de avisos en la barra superior"
date_created: 2026-12-16
date_modified: 2026-12-16
type: permanente
status: propuesto
tags: [programacion, adr, notificaciones, barra-superior, responsive, agenda, ux]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 044: Campana de avisos en la barra superior

## Estado
**Propuesto (2026-12-16)**, en la rama `borrador/agenda-avisos`, junto con el [ADR 043](ADR_043_Varios_Avisos_y_Repeticiones_en_la_Agenda.md). Solo la PWA (web, Android y Windows); la versión nativa todavía no lo tiene.

## Contexto
El dueño quería un botón de notificaciones, pero no sabía dónde ponerlo ni qué debía mostrar. Con el ADR 043 un evento puede tener varios avisos, un aviso diario y avisos en una fecha elegida. Ya no es fácil saber qué va a sonar ni cuándo.

Además, al medir la barra superior apareció un problema: a 320 px el botón de Ajustes ya se salía 9 px de la pantalla, aun sin la campana. El bloque del título no se encogía en el teléfono.

## Decisión
### Dónde
La campana va en la barra superior, entre Sala Local y Ajustes. Es el lugar donde la mayoría de las apps la ponen, y se ve desde cualquier apartado.

Para que quepa en todos los teléfonos, la barra se adapta al ancho:

| Ancho | Título | Fecha | Estado |
|---|---|---|---|
| < 360 px | «Agenda» | «Mié, 16 dic» | solo el ícono |
| 360–399 px | «Agenda Universitaria», 13 px | completa | solo el ícono |
| ≥ 400 px | como antes | completa | ícono y texto |

- En el teléfono, el bloque del título puede encogerse (`max-md:shrink`). En tableta y PC sigue como antes.
- En menos de 400 px los botones van más juntos (6 px en vez de 8 px), y también la foto y el título.
- Con la letra grande de accesibilidad, el título se corta con «…» y nada se sale.
- El texto del estado (`En línea`, estado personalizado) queda para lectores de pantalla (`sr-only`). El punto de la foto sigue mostrando la conexión.

### Cómo se abre (cambio del dueño, mismo día)
El dueño pidió que en la computadora se abra como el menú de notificaciones de Facebook, y en el teléfono como un apartado propio. Tocar un aviso debe llevar a la vista previa de lo que se tocó.

- **PC (desde 768 px):** un menú desplegable bajo la campana, de 400 px de ancho y hasta el 78 % del alto, que se desplaza por dentro.
  - Se cierra con Escape, al tocar fuera o al volver a tocar la campana.
  - Mientras está abierto, la campana se resalta.
- **Teléfono:** una pantalla completa «Avisos», con flecha para volver y engranaje de Ajustes.
  - Se dibuja en un portal a `document.body`: el desenfoque de fondo de la barra encerraría un `position: fixed`.
  - Bloquea el desplazamiento de la página de atrás.
- **Vista previa:** tocar un aviso la muestra en el mismo menú o pantalla. Atrás, Escape o la flecha regresan a la lista, y otro Atrás la cierra (`useBackButton`, prioridad MODAL).
  - **Evento:** tipo, estado, cuándo, materia, lugar, avisos, subtareas y notas. Las tareas tienen «Marcar como hecha» (`useAgenda().updateEvent`). Todos tienen «Abrir en la Agenda», que lleva a la ficha completa.
  - **Clase:** materia, cuándo, dónde y docente. Tiene «Ver materia», que lleva a la ficha de la materia, y «Entrar a la clase» si es virtual y tiene enlace; si no, «Ver horario».
  - **Resumen del día:** las clases de ese día y «Ver horario».
  - Si el evento o la clase se borró, lo dice.
- **Barra en PC:** entre 1280 y 1535 px, Sala Local y Ajustes van como botones redondos, y el título usa 18 px. Así el título se ve completo; antes ya se recortaba («Agenda Universit…»). Desde 1536 px vuelven las etiquetas.

### Qué muestra
La lista (en el menú o en la pantalla) tiene:

1. **Interruptor «Notificaciones»**: el mismo ajuste `notificationsEnabled` de Ajustes. Al activarlo pide permiso si hace falta y reprograma los avisos.
2. **Aviso de permiso**: si el sistema no dio permiso, lo dice y ofrece «Pedir permiso».
3. **Pendiente**: cumpleaños de hoy y tareas vencidas sin hacer, de la más reciente a la más vieja.
4. **Lo que viene**: los avisos de hoy a 6 días después, agrupados en Hoy, Mañana y fecha larga. Incluye clases, el resumen del día y la agenda, con sus repasos. Tocar uno abre la ficha del evento, o el Horario si es de clase.
5. **Enlace a Ajustes → Notificaciones.**

La campana:
- Sale **tachada** (`BellOff`) si las notificaciones están apagadas o falta el permiso.
- Lleva un **punto** si hay algo en «Pendiente» que no estaba la última vez que se abrió. Los ids de lo pendiente incluyen la fecha, así que una tarea que cambia de fecha y vuelve a vencer cuenta como nueva. Lo visto se guarda en `localStorage` (`alertCenter.seenPending`), solo en ese equipo.

### Cómo
- `src/features/alerts/utils/alertCenter.ts` contiene funciones puras: `buildUpcomingAlerts`, `buildPendingItems`, `hasUnseenPending` y `groupAlertsByDay`.
- «Lo que viene» usa las mismas reglas que el servicio de notificaciones:
  - `buildAgendaReminders` para la agenda.
  - `describeSlot`, `buildDailySummaries` y `leadMinutes` para las clases. Se movieron sin cambios a `shared/services/notificationTexts.ts` para compartirlas.
  - Los días libres no muestran clases ni resumen, igual que el servicio.
- `useAlertCenter(open)`:
  - lee horario, materias y agenda por sus hooks y repositorios;
  - solo calcula «Lo que viene» con el panel abierto, y entonces actualiza la hora cada minuto.
- `AlertCenterButton` contiene la campana, el menú (PC), la pantalla (teléfono) y la lista. `AlertPreview` contiene las vistas previas. Navbar recibe los callbacks estables de App: abrir evento, abrir Horario y abrir Ajustes en «notifications».

### Lo que no hace
- No muestra mensajes de la Sala Local, que ya tienen su botón.
- No guarda historial de avisos que ya sonaron.
- No incluye novedades del campus: hoy no se guarda qué cambió en cada sincronización. Queda para cuando exista ese registro.

## Consecuencias
- **Positivas:**
  - Se ve qué va a sonar sin abrir cada evento.
  - Se nota si las notificaciones no llegarán.
  - La barra ya no se sale en teléfonos de 320 px.
- **Negativas:**
  - En teléfonos de menos de 400 px el estado personalizado se ve solo como ícono.
  - En menos de 360 px el título dice «Agenda».
- **Riesgo:** si el servicio de notificaciones cambia sus reglas sin usar las funciones compartidas, el panel podría mostrar otra cosa. Por eso los textos y los cálculos están en un solo lugar.

## Verificación
- `npm run test:agenda`: 18 pruebas, 7 de ellas de la campana.
- Medido en 320, 360, 375, 393, 412 y 430 px, y a 360 px con letra al 125 %: todo dentro de la pantalla.
- En PC, a 800, 1024, 1280, 1440 y 1600 px, el título se ve completo.
- Se probaron, todo bien:
  - el menú: abre, vista previa, Volver, Escape y cerrar al tocar fuera;
  - en el teléfono: pantalla completa, vista previa, Atrás dos veces y desplazamiento restaurado;
  - los botones de la vista previa: «Marcar como hecha», «Abrir en la Agenda», «Ver materia» y el resumen del día.
- Probado con datos «(prueba)», ya borrados:
  - el punto de pendiente aparece y se apaga;
  - tocar un elemento abre su ficha;
  - el enlace lleva a Ajustes → Notificaciones;
  - el interruptor apaga, enciende y guarda;
  - se ve bien en claro y oscuro, en teléfono y en PC.
- Falta probar en el teléfono real que lo que muestra el panel coincide con lo que suena.
