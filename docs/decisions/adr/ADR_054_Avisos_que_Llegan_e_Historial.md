---
title: "ADR 054: Avisos que llegan a su hora, historial y resumen del día (web y Windows)"
date_created: 2026-12-22
date_modified: 2026-12-22
type: permanente
status: aceptado
tags: [programacion, adr, notificaciones, historial, resumen, dexie, ux, pwa, windows]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 054: Avisos que llegan a su hora, historial y resumen del día (web y Windows)

## Estado
**Aceptado (2026-12-22)**, en la rama borrador `borrador/clima-voz-actualizaciones-pwa`, sin publicar. Cambia lo que muestra la campana del [ADR 044](ADR_044_Campana_de_Avisos.md).

## Contexto
La campana mostraba de golpe todo lo que iba a sonar en 7 días. Al dueño le resultó raro: unas notificaciones aparecen de una en una, cuando pasa algo, y las de otros días van aparte. Además, tocar el resumen del día solo llevaba al Horario.

## Decisión
1. **La campana se llena según llegan los avisos.** Dos pestañas: «Avisos» (hoy, lo último primero) e «Historial» (días anteriores). Lo que falta por llegar no se lista; la cabecera dice cuándo es el próximo.
2. **Cada aviso se guarda al llegar su hora**, en la tabla `alertLog` (Dexie v12, solo añade). `useAlertDelivery` revisa al empezar cada minuto, al volver a la app y al abrirla. Usa los mismos cálculos que el servicio de notificaciones (`buildUpcomingAlerts`), así que la campana y Windows dicen lo mismo.
3. **Con la app cerrada** también queda anotado: al abrirla se busca desde la última revisión, una semana como mucho. Lo que se creó después de su hora no cuenta.
4. **Una fila por clase y día.** «En 15 min» y «al empezar» actualizan la misma fila.
5. **El campus llega igual.** Las filas salen de `campusNews`, sin copiarlas. Más de tres novedades de una misma actualización se juntan en una fila.
6. **El resumen junta el día** (`DaySummarySheet`): qué queda, clima, clases con su estado, agenda, vencidas, campus, estudio y mañana. Se abre desde su aviso, desde la campana en cualquier momento y al tocar la notificación de Windows (`eventId: 'resumen:hoy'`, sin canal IPC nuevo).
7. **La notificación del resumen cuenta también la agenda**, y sale los días sin clases que tienen actividades (`buildDatedSummaries`).

## Alternativas descartadas
- **Calcular el historial con los datos actuales, sin guardarlo:** si cambia el horario, inventaría avisos que nunca llegaron.
- **Guardarlo desde el proceso de Electron:** la web no tendría historial y harían falta dos fuentes.
- **Una tercera pestaña con lo que viene:** repite el Horario y la Agenda.

## Consecuencias
- El historial es de cada equipo: no va en copias ni transferencias. Se conservan 30 días y se vacía al restaurar una copia.
- Con las notificaciones apagadas no llega nada a la campana. Sin permiso, o en un navegador, sí: es el único sitio donde se ven.
- La primera vez, el historial empieza vacío.
- Si una actividad se borra, su fila se lee pero ya no abre nada.
- La nativa de Android lo tiene desde la 2.0.3, con su propia tabla en Room (versión 9) y las mismas reglas de 30 días y de no ir en copias.
