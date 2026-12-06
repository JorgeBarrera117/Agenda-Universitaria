---
title: "ADR 026: Avisos de clases y de la agenda en la versión nativa"
date_created: 2026-12-06
date_modified: 2026-12-06
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, notificaciones, alarmmanager]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 026: Avisos de clases y de la agenda en la versión nativa

## Estado
**Aceptado** como primera pieza de la etapa 4 de la versión nativa (ADR 022). Afecta solo al proyecto
`E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.5.0-borrador). La app que se publica no cambia.

Orden acordado para el resto de la etapa 4, una pieza por vez y cada una con su ADR: avisos → widgets
→ Sala Local y transferencia → Campus virtual → escritorio. El calco visual de la web va después.

## Contexto
- La nativa no avisaba de nada. El formulario de la agenda ni siquiera dejaba elegir «Avisarme»:
  conservaba el aviso de los eventos importados, pero no se podía cambiar.
- La web (Capacitor) programa sus avisos con `@capacitor/local-notifications`
  (`notificationService.ts` y `agendaNotifications.ts`): antes de cada clase (5 a 60 min), al iniciar,
  un resumen del día opcional y los avisos de la agenda (tareas, exámenes, recordatorios y repaso de
  exámenes a las 18:00). Repite los de clase cada semana y, si hay un día libre, los pasa a fechas
  sueltas durante 8 semanas.
- Los ajustes de avisos ya viajan en la copia con los nombres de la web (`notificationsEnabled`,
  `notify15MinBefore`, `notifyAtClassStart`, `notificationSound`, `reminderLeadMinutes`,
  `dailySummaryEnabled`, `dailySummaryTime`). La nativa los guardaba sin usarlos (ADR 025).
- La nativa no tiene Capacitor. Android 12+ limita las alarmas exactas, Android 13+ pide permiso para
  mostrar avisos y un reinicio del teléfono borra todas las alarmas.

## Decisión
1. **Qué avisar se calcula en código común** (`features/reminders/ReminderPlanner.kt`), con funciones
   puras y los mismos textos que la web. Recibe datos, ajustes y la hora, y devuelve la lista. La misma
   lógica servirá en el escritorio.
2. **Todo son fechas sueltas en una ventana de 8 días** (hoy incluido): los avisos de clase y el
   resumen del día se calculan día por día y los días libres se saltan solos. Los de la agenda van con
   su fecha, como mucho los 100 más cercanos. Así no hay dos caminos (semanal y por fechas) como en la
   web.
3. **Android los programa con `AlarmManager`** (`reminders/Reminders.kt`). Usa
   `setExactAndAllowWhileIdle` si el sistema lo permite (`USE_EXACT_ALARM`, y
   `SCHEDULE_EXACT_ALARM` hasta Android 12L, igual que la app actual); si no, la alarma inexacta.
   El id de cada aviso va en la dirección del intent (`aviso://<id>`): así cada uno tiene su propia
   alarma. Los ids programados se guardan para cancelar los que sobran.
4. **La lista se rehace sola**: al abrir la app y tras cada cambio de datos o ajustes (con 600 ms de
   espera, como la web). También cuando suena un aviso, con una alarma de repaso cada 24 h, y al
   reiniciar el teléfono, cambiar la hora o la zona, o actualizar la app (`ReminderReceiver`). La base
   y los repositorios son únicos por proceso (`AppGraph`) para que el receptor los use sin abrir la app.
5. **Tres canales**: «Recordatorios de clases» y «Agenda» con el sonido del sistema, y uno silencioso
   (vibra y aparece arriba) para cuando se apaga «Sonido». Android no deja cambiar el sonido de un
   canal ya creado. El aviso lleva el color de la materia y el ícono de la app de siempre.
6. **Tocar un aviso de la agenda abre la ficha del evento** (extra `abrirEvento`; la actividad es
   `singleTop` y lo recibe en `onNewIntent` si ya estaba abierta).
7. **Ajustes → Avisos** copia la sección de la web: el interruptor general, el permiso del sistema
   («Conceder» pide el permiso; si ya se negó, abre los ajustes de avisos de la app), «Probar aviso»,
   los chips Antes de la clase / Al iniciar / Sonido, «¿Cuánto antes?» y el resumen del día con su
   hora. El formulario de la agenda gana «Avisarme» (con el aviso por defecto de cada tipo) y «Avisos
   de repaso» para exámenes. La ficha muestra ambos.

## Consecuencias
- **A favor:** la nativa avisa como la web, sin dependencias nuevas; los días libres ya no necesitan un
  caso aparte. Probado en el emulador: alarmas a la hora exacta, aviso de prueba, un recordatorio real
  a las 01:00 con el texto de la web, y al tocarlo se abre su ficha. Apagar el interruptor cancela las
  18 alarmas y encenderlo las vuelve a poner. El resumen del día suma una alarma por cada día con
  clases.
- **En contra:** si el teléfono pasa más de 8 días sin abrir la app y sin que suene ningún aviso, la
  alarma de repaso diaria es la que mantiene la ventana. «Forzar detención» en los ajustes de Android
  borra las alarmas hasta que se vuelva a abrir la app (es así en todas las apps).
- **No probado todavía:** el reinicio del teléfono y el cambio de zona horaria, y avisos de clase reales
  sonando (la lógica es la misma que la del recordatorio probado).
- **Pendiente:** tonos por sección (la hoja «Sonidos» de la web), el ícono grande con el dibujo de la
  materia, el formato de 12 h en los textos y los avisos del modo estudio.

## Alternativas descartadas
- **Repetir cada semana como la web.** `AlarmManager` no repite alarmas exactas: habría que
  reprogramar igual al sonar, y los días libres seguirían pidiendo fechas sueltas.
- **WorkManager.** Para trabajos diferidos, no para avisar a una hora exacta. Además es una dependencia
  más.
- **Programar meses de avisos de una vez.** Android limita las alarmas por app (unas 500). Con una
  ventana de 8 días quedan unas 20–40.
- **Calcular la lista en la plataforma.** Habría que repetirla en el escritorio y se alejaría de los
  textos de la web.
