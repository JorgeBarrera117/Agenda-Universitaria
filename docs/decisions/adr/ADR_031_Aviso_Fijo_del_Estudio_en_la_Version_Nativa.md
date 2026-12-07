---
title: "ADR 031: Aviso fijo del Estudio en la versión nativa"
date_created: 2026-12-07
date_modified: 2026-12-07
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, notificaciones, alarmmanager, estudio]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 031: Aviso fijo del Estudio en la versión nativa

## Estado
**Aceptado** como paso B11 del plan de migración (`docs/plan-migracion.md` de la nativa). Afecta al
proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.5.33-borrador). La app que se publica
no cambia.

## Contexto
- En la app actual (Capacitor), el modo estudio tiene una notificación en curso
  (`StudyTimerNotifier.java`):
  - cuenta regresiva, fase, detalle y barra de avance;
  - botones Pausar o Empezar/Reanudar, Saltar y Detener;
  - «actualización en vivo» en Android 16;
  - alarma exacta del fin de cada fase.
- Allí el temporizador vive en JavaScript (`studyTimerStore.ts`). Por eso Java guarda una copia del
  estado en `SharedPreferences`, repite las reglas de las fases y anota eventos. Al volver, la app
  los aplica en orden (`StudyTimerHost.applyNativeEvents`).
- En la nativa, el temporizador ya es Kotlin (`StudyTimer.kt`, B10). Pero vivía solo en la pantalla:
  si Android cerraba la app, se perdía.

## Decisión
1. **Un solo temporizador por proceso, el mismo dentro y fuera de la app.**
   - `StudyNotifier.timer(context)` lo crea una vez.
   - Lo lee de `SharedPreferences` (`study_timer_native`): `StudyTimerSnapshot` es serializable y
     guarda todos los campos, también la hora de término y lo ya estudiado.
   - La app lo recibe con `platform.studyTimer`.
2. **Sin cola de eventos.**
   - El receptor (`StudyTimerReceiver`) aplica cada botón o alarma con los mismos métodos de la
     app: `pause`, `start`, `requestFinishEarly`, `requestReset` y `poll`.
   - Después guarda el estado y redibuja.
   - Al abrir la app, sigue donde quedó.
   - Si pasó la hora de término, `poll` avanza las fases contando desde esa hora.
3. **Dos ganchos en `StudyTimer`.**
   - `onRecord` lo pone la plataforma y siempre está. Guarda cada sesión en Room por `AppGraph`,
     también con la app cerrada; el receptor usa `goAsync` y espera a que quede escrita.
   - `onEvent` es de la pantalla: tono y mensaje. La app lo quita al dejar de dibujarse.
4. **Quién avisa al terminar una fase.**
   - Con la app a la vista (`MainActivity.onResume`), avisan la app y su tono.
   - Si no, la misma notificación se publica una vez en el canal de ese tono (`study_alert_<tono>`,
     importancia alta) con el mensaje de la web.
   - Mientras el estado no cambie, no se vuelve a dibujar: publicarla otra vez en el canal
     silencioso cortaría el tono y borraría el mensaje.
5. **Lo que solo la app sabe va aparte** (`StudyNotifyInfo`): nombre y color de la materia (o el
   principal del tema), sonido encendido y tonos. La app lo manda en cada cambio y se guarda.
6. **Igual que la app actual:**
   - canal `study_timer_live` silencioso;
   - alarma `setExactAndAllowWhileIdle`, o inexacta sin permiso;
   - redibujo cada minuto con `AlarmManager.RTC`;
   - mismos textos, íconos y colores;
   - aviso suelto si al terminar un descanso no queda nada en marcha.
   - Novedad: el ícono va oscuro sobre un color claro.
7. **`androidx.core` 1.17**, la versión de la app actual, para `setRequestPromotedOngoing` y
   `setShortCriticalText`.

## Consecuencias
- El temporizador sobrevive a que Android cierre la app. Las sesiones terminadas con la app cerrada
  se guardan en la base sin esperar a que se abra.
- El temporizador lo pueden tocar la app y el receptor. Todo corre en el hilo principal: los botones
  llegan por `onReceive` y la app usa Compose. Por eso no hace falta bloquearlo.
- Las reglas de las fases están en un solo lugar (`StudyTimer.kt`). La app actual las tiene dos
  veces: en TypeScript y en Java.
- Probado en el Xiaomi:
  - pausar, reanudar, saltar y detener desde el aviso;
  - fin de sesión con la app oculta: suena el tono, la pausa empieza sola y el mensaje queda;
  - al abrir la app, el temporizador sigue donde quedó;
  - las sesiones quedan guardadas.
- Límite de MIUI: si el proceso se mata a mano, el sistema no deja revivirlo con un botón del aviso
  por un rato («proc frequent died»). La app actual tiene el mismo límite.
- Falta el widget de Pomodoro (C1). Usará el mismo `StudyNotifier`.

## Alternativas descartadas
- **Copiar el diseño de la web (estado JSON en Java, reglas repetidas y cola de eventos).** Duplica las
  reglas en el mismo lenguaje sin necesidad y obliga a reponer eventos al volver.
- **Un servicio en primer plano** que mantenga vivo el proceso. Gasta batería, pide otro permiso
  (`FOREGROUND_SERVICE_SPECIAL_USE` o similar) y la app actual no lo necesita.
- **Guardar el estado en Room.** Abrir la base en cada botón del aviso es más lento que
  `SharedPreferences`, y el estado no viaja en las copias.
