---
title: "ADR 019: Integración con el campus virtual (Moodle) por calendario iCal"
date_created: 2026-12-03
date_modified: 2026-12-03
type: permanente
status: propuesto
tags: [programacion, adr, arquitectura, ical, moodle, sincronizacion, notificaciones, workmanager, privacidad, offline-first]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 019: Integración con el campus virtual (Moodle) por calendario iCal

## Estado
**Propuesto (2026-12-03). No hay código.** Recoge lo acordado con el autor. Antes de programar falta la
fase 0: ver un `.ics` real, porque varias reglas dependen de cómo nombra los cursos cada universidad.

---

## Contexto

Moodle ofrece una URL de calendario **iCal (`.ics`)** con las entregas, cuestionarios y eventos del
estudiante. Es dinámica: cada lectura trae lo que hay en ese momento. Solo incluye lo que tiene fecha.

- La URL lleva un `authtoken`: **quien la tenga puede leer el calendario sin contraseña.** Es un secreto.
- La ventana útil es `preset_what=all&preset_time=recentupcoming`.
- La app es *offline-first* y no tiene servidor propio.

**Comprobado en el código (2026-12-03):**
- Tocar una notificación solo abre la app. No hay `localNotificationActionPerformed` ni `extra` en los avisos: abrir la ficha del evento **hay que construirlo**.
- WorkManager no está entre las dependencias de Android.
- `CapacitorHttp` ya se usa (`phoneTransferClient.ts`) y Electron ya usa `net.fetch`.
- `parseAgendaEvents` (restaurar copias) solo conserva los campos que conoce: un campo nuevo en `AgendaEvent` se perdería al restaurar.

## Decisión

### 1. Dónde va
- **Ajustes → Conexiones → Campus virtual:** el enlace (oculto), la sincronización y los avisos.
- **Pestaña Agenda con selector `Agenda | Campus`**, como Materias | Docentes. `sections.ts`: `agenda: ['agenda', 'campus']`. Solo aparece con el campus conectado.
- **«Agenda»** es donde se trabaja: las actividades importadas son eventos normales con la etiqueta «Campus».
- **«Campus»** es una **bandeja**, no una segunda agenda: lo nuevo y lo que cambió, cursos sin asociar, estado de la sincronización y todo lo importado agrupado por curso.

### 2. Datos: lo del campus y lo del estudiante, separados
Versión **nueva** de Dexie (la 8; las anteriores no se tocan) que solo añade:
- `campusEvents`: `uid`, curso, `eventId` y los últimos valores recibidos (título, fecha, hora, descripción).
- `campusCourses`: curso → `subjectId`, «ignorado» o sin asociar, y si lo eligió el estudiante.

El evento de la agenda usa un **id determinista** derivado del `UID`. Así, sincronizar dos veces, o después de restaurar una copia, no duplica nada.

**Al sincronizar:**
- Un campo solo se actualiza si el estudiante **no lo cambió** (su valor sigue siendo el último recibido).
- Las notas, las subtareas, el aviso y «hecho» son del estudiante y no se tocan.
- La descripción del profesor vive en `campusEvents`, no en las notas.
- Que una actividad falte en el `.ics` no significa que se borró: la ventana se mueve. Si su fecha sigue dentro de la ventana, se marca «ya no aparece en el campus». **Nunca se borra sola.**
- Si la descarga falla o no es un `.ics` válido, no cambia nada.

### 3. Asociar cursos con materias
1. Código igual. 2. Nombre normalizado (sin tildes, paralelo, grupo ni semestre). 3. Parecido, solo como sugerencia.

- La primera vez el estudiante confirma la tabla: cambiar, crear materia o ignorar.
- Se recuerda. Solo se pregunta por cursos nuevos.
- **Lo elegido a mano manda** y no lo cambia la sugerencia automática.
- Se puede corregir en la bandeja, en la ficha de la materia y en la de la actividad («¿asociar siempre este curso?»). Al cambiar una asociación se pregunta si mover lo ya importado.
- Lo que no es de un curso queda como «Personal».

### 4. Cómo se descarga
| Plataforma | Medio |
|---|---|
| Android | `CapacitorHttp` (nativo, sin CORS) |
| Windows | `net.fetch` en el proceso principal, por un canal IPC nuevo |
| Web | Importar el archivo `.ics` (CORS suele impedir la descarga) |

El lector de `.ics` es propio y pequeño (líneas plegadas, escapes, `DTSTART` en UTC, con `TZID` y de día completo), en la ventana y con pruebas. Las fechas pasan a claves locales.

### 5. Avisos
- **Recordatorios de entrega:** los programa la Agenda como a cualquier evento; suenan con la app cerrada.
- **Tocar un aviso abre su ficha:** `extra` con el id y `localNotificationActionPerformed` en Android; IPC en Windows. Sirve también para los avisos que ya existen.
- **Actividad nueva con la app cerrada (Android):** WorkManager, que exige una dependencia nativa nueva y un mínimo de 15 minutos entre ejecuciones. El trabajo no puede escribir en IndexedDB: compara `UID`, avisa y deja lo recibido en una bandeja nativa que la app importa al abrirse. No es instantáneo y algunos fabricantes lo frenan.

### 6. Seguridad
- El enlace **no** va en `AppSettings` (entraría en la copia completa y en `leer_ajustes` del MCP), ni en copias, transferencias, Sala Local, registros o capturas de error.
- Solo `https://` y sin seguir redirecciones a otro dominio. Límite de tamaño y de tiempo.
- Lo que escribe el profesor es contenido no confiable: se muestra como texto saneado. También puede llegar a un asistente por MCP, así que nunca debe tratarse como instrucciones.

## Fases
0. **Prueba sin guardar nada:** un `.ics` real y las materias reales → tabla de emparejamientos. Ajusta §3.
1. Lector, importación (enlace y archivo) y asociaciones.
2. `Agenda | Campus` y ficha de la actividad.
3. Sincronizar al abrir, Windows en la bandeja y tocar un aviso para abrir su ficha.
4. Android: aviso de actividades nuevas con la app cerrada.

Cada fase se termina, se prueba con un perfil temporal y se sube antes de empezar la siguiente.

## Alternativas descartadas
- **Servidor propio con notificaciones push:** coste, y habría que guardar secretos de los estudiantes.
- **Solo un filtro «Del campus»:** más simple, pero sin bandeja de novedades.
- **Campos nuevos en `AgendaEvent`:** se perderían al restaurar copias con versiones anteriores.

## Por confirmar en la fase 0
- Qué trae `CATEGORIES` (nombre corto, código o paralelo).
- Si los eventos incluyen el enlace a la actividad, para «Abrir en el campus».
- Cómo distinguir tarea, cuestionario y apertura de cierre.

## Relacionado
- [[ADR_017_Permisos_al_Primer_Inicio_y_Copia_de_Seguridad_Completa]]
- [[ADR_018_MCP_por_Streamable_HTTP_y_Herramientas_Completas]]
