---
title: "ADR 002: Implementación de Widgets Nativos para Pantalla de Inicio en Android con RemoteViews"
date_created: 2026-10-16
date_modified: 2026-10-16
type: decision
status: completado
tags:
  - adr
  - arquitectura
  - android
  - remoteviews
  - widgets
  - capacitor
  - mobile
project: "Agenda Universitaria"
madurez: 🌱 consolidada
---

# ⚖️ ADR 002: Implementación de Widgets Nativos para Pantalla de Inicio en Android con RemoteViews

## 📌 Contexto
Los estudiantes universitarios consultan frecuentemente su horario de clases para verificar el aula asignada, el profesor y la hora de inicio de su siguiente materia, así como sus apuntes tomados en el día. Hacer esto requería previamente desbloquear el teléfono móvil, buscar el acceso directo de la aplicación, abrir el WebView y esperar su inicialización.

En situaciones de prisa en el campus (traslados entre pabellones, pasillos concurridos o cambios de aula de último minuto), esta fricción genera demoras y consumo innecesario de batería. Se requería una solución que permitiera consultar de un vistazo el horario del día y las notas recientes directamente desde el launcher (pantalla de inicio) del sistema operativo Android, manteniendo el rendimiento y la privacidad 100% offline.

```mermaid
flowchart TD
    subgraph Frontend ["Capa Web / Capacitor (TypeScript)"]
        A[Dexie.js / IndexedDB] --> B[WidgetSyncService.ts]
        B -->|Serializa JSON: schedule, notes, scheduleByDay| C[Capacitor Plugin: WidgetBridge]
    end

    subgraph Bridge ["Puente Nativo Android (Java)"]
        C --> D[WidgetBridgePlugin.java]
        D -->|Almacena en SharedPreferences| E[(agenda_widget_prefs)]
        D -->|notifyAppWidgetViewDataChanged| F[AppWidgetManager]
    end

    subgraph NativeWidgets ["Launcher Android (RemoteViews)"]
        F --> G[AgendaWidgetProvider]
        F --> H[ScheduleDayWidgetProvider]
        G --> I[AgendaWidgetService / RemoteViewsFactory]
        H --> J[ScheduleDayWidgetService / RemoteViewsFactory]
        I --> K["Widget General (Tabs Horario/Notas)"]
        J --> L["Widget Horario por Día (L-D)"]
    end
```

---

## 🔄 Opciones Consideradas

### 1. Opción A: Accesos Directos PWA (App Shortcuts) y WebViews Flotantes
* **Descripción:** Emplear la API estándar de Web App Shortcuts de la PWA para abrir vistas específicas, o intentar superponer una ventana flotante (Picture-in-Picture / Overlay flotante de WebView) sobre la interfaz del sistema.
* **Ventajas:**
  * Reutilización total del código HTML/React y estilos CSS existentes.
  * Cero necesidad de escribir código nativo en Java o layouts XML de Android.
* **Desventajas:**
  * Los accesos directos de la PWA no muestran información estática pasiva en la pantalla de inicio; solo sirven como enlaces de apertura rápida hacia la app.
  * Las ventanas flotantes de WebView en Android consumen alta memoria RAM, agotan la batería en segundo plano y no se integran de forma natural en el grid del launcher del usuario.

### 2. Opción B: Widgets Nativos de Android con RemoteViews + RemoteViewsFactory sincronizados vía SharedPreferences desde Capacitor
* **Descripción:** Implementar proveedores de widgets nativos (`AgendaWidgetProvider` y `ScheduleDayWidgetProvider`) utilizando la API estándar `AppWidgetProvider` de Android. Los datos se sincronizan desde el frontend mediante un plugin personalizado de Capacitor (`WidgetBridgePlugin`) que escribe una instantánea en `SharedPreferences`. Las listas de elementos se renderizan mediante `RemoteViewsService` y `RemoteViewsFactory`.
* **Ventajas:**
  * Integración 100% nativa en el launcher de Android, compatible desde Android 8.0 (Oreo) hasta Android 15+.
  * Rendimiento instantáneo (0 ms de espera de arranque): la interfaz es inflada y gestionada por el SystemUI de Android sin levantar ningún hilo de WebView.
  * Consumo nulo de recursos en reposo; el widget solo se despierta ante eventos de actualización explícitos (`ACTION_APPWIDGET_UPDATE`).
  * Permite crear widgets especializados: un widget general con alternancia de pestañas interactiva ("Horario" vs "Apuntes") y un widget dedicado con filtro por día de la semana.
* **Desventajas:**
  * `RemoteViews` impone restricciones severas impuestas por el sistema operativo Android: solo soporta un subconjunto cerrado de layouts (`LinearLayout`, `RelativeLayout`, `FrameLayout`) y vistas básicas (`TextView`, `ImageView`, `ListView`, `ProgressBar`).
  * No soporta estilos CSS, flexbox moderno, animaciones fluidas ni gráficos vectoriales dinámicos complejos.
  * Requiere serializar el modelo relacional a un payload JSON estático y transferirlo a través del puente JNI de Capacitor.

---

## ✅ Decisión
Se eligió la **Opción B (Widgets Nativos de Android con RemoteViews + RemoteViewsFactory sincronizados vía SharedPreferences desde Capacitor)** porque:

1. **Eficiencia y UX de Primer Nivel:** Los estudiantes obtienen visibilidad inmediata de su día académico directamente en su pantalla de inicio con latencia cero.
2. **Arquitectura Desacoplada y Segura:** La clase `WidgetSyncService` en TypeScript recopila la información de materias, profesores y apuntes directamente desde Dexie.js, la procesa y la envía mediante `WidgetBridgePlugin`. La persistencia intermedia en `SharedPreferences` asegura que los widgets se repueblen de inmediato tras un reinicio del dispositivo sin requerir que la app principal esté en memoria.
3. **Control Interactivo mediante Intents:** Se implementaron acciones nativas (`ACTION_SWITCH_TAB`, `ACTION_ITEM_CLICK`) utilizando `PendingIntent` con flags `FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE`, permitiendo al estudiante alternar entre sus clases y sus apuntes sin salir del widget.

---

## ⚠️ Consecuencias

### Positivas
* **Disponibilidad Inmediata:** Información clave de aula, hora, nombre de materia y apuntes disponible en 0 segundos desde el escritorio del teléfono.
* **Doble Modalidad de Visualización:**
  1. *Widget General de Agenda:* Pestañas interactivas para "Horario" y "Apuntes Recientes" con badges distintivos (`HOY`, `CLASE`, snippet de nota).
  2. *Widget de Horario por Día:* Selector visual de días (Lunes a Domingo) para planificar la semana.
* **Ahorro de Batería:** Cero consumo de ciclos de CPU de WebView en segundo plano; el renderizado lo ejecuta el proceso nativo del launcher.
* **Resiliencia Offline:** Funciona permanentemente sin conexión de red ni dependencia de servidores externos.

### Negativas (Trade-offs)
* **Restricción de Layouts:** El diseño visual debe definirse obligatoriamente en archivos XML nativos de Android (`widget_agenda_layout.xml`, `widget_item_row.xml`), renunciando a utilidades de Tailwind CSS para esta capa.
* **Mantenimiento Bilingüe:** La base de código requiere mantener código Java nativo en `android/app/src/main/java/com/agenda/universitaria/` junto con el ecosistema TypeScript/React.
* **Sincronización Explícita:** Cada mutación en las entidades (crear/editar/eliminar materias, clases o notas) debe invocar `WidgetSyncService.syncWidgetData()` para mantener la pantalla de inicio actualizada.
