---
title: "ADR 032: Widget Horario por día en la versión nativa"
date_created: 2026-12-07
date_modified: 2026-12-07
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, widgets, remoteviews, horario]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 032: Widget Horario por día en la versión nativa

## Estado
**Aceptado** como paso C3 del plan de migración (`docs/plan-migracion.md` de la nativa). Afecta al
proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.5.37-borrador). La app que se publica
no cambia.

## Contexto
- La app actual (Capacitor) tiene cuatro widgets. El de «Horario por día»
  (`ScheduleDayWidgetProvider.java`) muestra el día elegido, una fila de días, «Hoy», abrir la app y
  las clases de ese día, con el estilo Papel y tinta (ADR 021, decisión 59).
- Allí los widgets no leen IndexedDB: `widgetSyncService.ts` arma un JSON (`widget_data`) con el tema y
  las clases por día, y `WidgetBridgePlugin` lo guarda en `SharedPreferences`. El widget solo dibuja
  ese JSON.
- En la nativa los datos están en Room y la lógica en Kotlin común. El plan pedía «reusar el Java
  actual, leyendo de Room».

## Decisión
1. **Una «foto» de los datos, no la base.**
   - `features/widgets/WidgetSnapshot.kt` (común) arma `WidgetSnapshot`: los colores del tema ya
     resueltos (paleta, claro u oscuro), los días visibles (`displayedDays`, como la web) y las clases
     de cada día con hora, aula, docente, color e ícono de la materia. Mismos textos que la web
     (`classroomLabel`, «Clase Universitaria», separador « - »).
   - La app la arma desde el `AppSnapshot` de Room y el tema de `AgendaTheme` cada vez que cambian las
     materias, docentes, clases, ajustes o el tema, 0,8 s después (como los avisos).
   - `platform.updateWidgets(json)` la guarda en `SharedPreferences` (`widgets_native`). Si es igual a
     la anterior no hace nada; si cambió, redibuja los widgets.
2. **El widget, portado a Kotlin con el mismo diseño.**
   - `widgets/ScheduleDayWidget.kt` es `ScheduleDayWidgetProvider.java` en Kotlin: mismos layouts
     (`widget_schedule_day_layout.xml`, `widget_list_item.xml`), dibujables y textos copiados de la
     app actual.
   - Los colores Papel y tinta (`WidgetColors`) se derivan como en `WidgetThemeHelper.java`.
   - Día elegido por widget; al empezar un día nuevo vuelve a hoy. Cambiar la fecha, la hora o la
     zona también lo redibuja.
   - En Android 12+ las filas van dentro de la actualización (`RemoteCollectionItems`); en 7–11, con
     un `RemoteViewsService` (`ScheduleDayWidget.RowsService`), como `WidgetCollection.java`.
   - Sin foto (la app nunca se abrió) muestra «Abre la app una vez para ver tu horario aquí.».
3. **Abrir la app en el Horario.** La cabecera, el botón y cada fila abren `MainActivity` con el extra
   `abrirSeccion=schedule` (un `PendingIntent` de actividad, no un receptor: Android 10+ no deja abrir
   actividades desde segundo plano). La app cambia a la pestaña Horario y cierra Ajustes si estaba
   abierto.
4. **Lo de la app actual que no se copia:** el puente Capacitor (`WidgetBridgePlugin`), el hash para no
   repetir el envío (aquí basta comparar el JSON guardado) y la acción vieja `ACTION_DAY_ITEM_CLICK`.

## Consecuencias
- El widget se dibuja al instante y sin abrir la base, también con la app cerrada. Lo que cambia con
  la fecha (qué día es hoy) lo calcula el widget; los datos solo cambian desde la app.
- La foto quedará como base de los otros widgets (C4: Agenda, Próximos eventos y Pomodoro): se le
  añaden campos.
- Si el teléfono pasa de claro a oscuro con la app cerrada, el widget sigue con el tema anterior
  hasta abrirla. La app actual hace lo mismo.
- Probado en el Xiaomi:
  - añadir el widget desde el lanzador de MIUI;
  - las clases del lunes con la paleta de la app;
  - tocar el miércoles (aparece «Hoy» y «En 2 días») y volver con «Hoy»;
  - tocar una clase o la cabecera con la app en Agenda: se abre en el Horario;
  - cambiar a tema claro: el widget cambia solo;
  - quitar el widget borra su día guardado.
- No probado: Android 7–11 (el servicio de filas), cambio de día a medianoche.

## Alternativas descartadas
- **Que el widget lea Room directamente.** Abrir la base en cada toque de un día es más lento, obliga a
  trabajo asíncrono en un receptor (`goAsync`) y repetiría en Android la lógica de textos que ya está
  en común.
- **Jetpack Glance.** Reescribe el diseño en Compose para widgets: no es el mismo que la app actual y
  suma una dependencia. Copiar los layouts deja el widget idéntico.
- **Mantener el Java tal cual.** Funciona, pero mezcla lenguajes en `androidMain` y arrastra el
  formato del JSON de la web, que aquí no hace falta.
