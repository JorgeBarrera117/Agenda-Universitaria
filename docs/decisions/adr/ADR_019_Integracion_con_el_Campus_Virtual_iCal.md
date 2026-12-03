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
**Propuesto (2026-12-03). No hay código.** Recoge lo acordado con el autor. La fase 0 (leer un `.ics` real
sin guardar nada) está hecha y sus resultados ya están aplicados aquí.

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

**Comprobado con un `.ics` real (Moodle 2026, 15 eventos de 3 cursos):**
- `CATEGORIES` trae solo un **código interno** (tres números unidos por `_`): ni el nombre de la materia ni el código del horario.
- El código del horario tampoco identifica siempre una materia: en un horario real, dos materias comparten el mismo.
- No hay `URL` ni enlaces en la descripción.
- El tipo solo se deduce del título: «Vencimiento de…», «Se abre…», «Se cierra…». Un cuestionario llega como **dos eventos** con `UID` distintos.
- Las fechas vienen en UTC y con `DTEND` igual a `DTSTART`. Hay `LAST-MODIFIED`.
- Algunos títulos traen entidades HTML (`--&gt;`).
- Lo más antiguo era de dos días antes: lo pasado parece salir pronto de la ventana.
- Un curso sin actividades con fecha no aparece.

## Decisión

### 1. Dónde va
- **Ajustes → Conexiones → Campus virtual:** la forma de conectar (§4), la sincronización y los avisos.
- **Pestaña Agenda con selector `Agenda | Campus`**, como Materias | Docentes. `sections.ts`: `agenda: ['agenda', 'campus']`. Solo aparece con un enlace guardado o después de importar un archivo.
- **«Agenda»** es donde se trabaja: las actividades importadas son eventos normales con la etiqueta «Campus».
- **«Campus»** es una **bandeja**, no una segunda agenda: lo nuevo y lo que cambió, cursos sin asociar, estado de la sincronización y todo lo importado agrupado por curso.

### 2. Datos: lo del campus y lo del estudiante, separados
Versión **nueva** de Dexie (la 8; las anteriores no se tocan) que solo añade:
- `campusEvents`: `uid`, curso, `eventId` y los últimos valores recibidos (título, fecha, hora, descripción).
- `campusCourses`: curso → `subjectId`, «ignorado» o sin asociar, y si lo eligió el estudiante.

El evento de la agenda usa un **id determinista** derivado del `UID`. Así, sincronizar dos veces, o después de restaurar una copia, no duplica nada.

**Apertura y cierre son una sola actividad** si tienen el mismo curso y el mismo título sin el prefijo, y hay exactamente uno de cada uno. Cada `UID` conserva su fila en `campusEvents` y ambas apuntan al mismo `eventId`, que sale del `UID` del cierre (o del de la apertura, si es el único). Antes de crear un evento se busca la pareja ya guardada.
- Mismo día: el evento va a la hora de apertura y la ficha muestra hasta cuándo.
- Días distintos: el evento va en el cierre, que es el límite, y la ficha muestra desde cuándo está abierto.

**Tipo:** «Vencimiento de…» es entrega; «Se abre» o «Se cierra» es examen o lección; lo demás, evento. Los prefijos dependen del idioma del campus (español e inglés al principio); si no se reconocen, se importa como evento con el título tal cual. El estudiante puede cambiar el tipo. Los títulos se muestran sin el prefijo y con las entidades HTML convertidas en texto.

**Al sincronizar o importar otra vez:**
- Un campo solo se actualiza si el estudiante **no lo cambió** (su valor sigue siendo el último recibido).
- Las notas, las subtareas, el aviso y «hecho» son del estudiante y no se tocan.
- La descripción del profesor vive en `campusEvents`, no en las notas.
- Que una actividad falte en el `.ics` no significa que se borró: la ventana se mueve. Si su fecha sigue dentro de la ventana, se marca «ya no aparece en el campus». **Nunca se borra sola.**
- Si la descarga falla o no es un `.ics` válido, no cambia nada.

### 3. Asociar cursos con materias
**Se asocia a mano una vez por curso, con ayuda.** El campus puede mandar solo códigos, así que la app no decide sola.

- Por cada curso, la tabla muestra su código y **títulos de actividades de ejemplo**, para reconocerlo.
- La app puede preseleccionar una materia, siempre indicando por qué. En este orden:
  1. Código igual, **solo si una única materia lo tiene**.
  2. Nombre normalizado (sin tildes, paralelo, grupo ni semestre). Si varias comparten el código, decide entre ellas.
  3. Horario: un examen de pocas horas que cae dentro de una clase de esa materia. Es una pista, no una prueba.
- Si hay empate o ninguna pista, queda sin sugerencia.
- El estudiante confirma: aceptar, cambiar, crear materia o ignorar el curso.
- Se recuerda. Solo se pregunta por cursos nuevos.
- **Lo elegido a mano manda** y no lo cambia la sugerencia automática.
- Se puede corregir en la bandeja, en la ficha de la materia y en la de la actividad («¿asociar siempre este curso?»). Al cambiar una asociación se pregunta si mover lo ya importado.
- Lo que no es de un curso queda como «Personal».

### 4. Cómo se conecta: el estudiante elige
Al conectar, la app ofrece dos opciones y explica la diferencia:

| | **Enlace de exportación** | **Archivo descargado (`.ics`)** |
|---|---|---|
| Qué hace el estudiante | Pega el enlace una vez | Exporta el archivo en el campus y lo elige en la app |
| Actualización | Automática | Solo al importar un archivo nuevo |
| Aviso de actividades nuevas | Sí (§5) | No; sí los recordatorios de lo ya importado |
| Secreto guardado | Sí, el enlace con su token | Ninguno |
| Disponible en | Android y Windows | Android, Windows y Web |

- Ninguna es obligatoria ni viene elegida. Se puede **cambiar de una a otra** sin duplicar ni perder nada, porque ambas usan el mismo lector y los mismos `UID`.
- «Quitar el enlace» lo borra y conserva lo importado.
- En modo archivo, la bandeja muestra la fecha del último importado y el botón «Importar otro archivo».
- El archivo se lee y no se guarda.
- En la Web solo se ofrece el archivo, con la explicación: CORS suele impedir la descarga del enlace.
- El enlace se descarga con `CapacitorHttp` en Android (nativo, sin CORS) y con `net.fetch` en el proceso principal de Windows, por un canal IPC nuevo.

El lector de `.ics` es propio y pequeño (líneas plegadas, escapes, `DTSTART` en UTC, con `TZID` y de día completo), en la ventana y con pruebas. Las fechas pasan a claves locales.

### 5. Avisos y acceso al campus
- **Recordatorios de entrega:** los programa la Agenda como a cualquier evento; suenan con la app cerrada.
- **Tocar un aviso abre su ficha:** `extra` con el id y `localNotificationActionPerformed` en Android; IPC en Windows. Sirve también para los avisos que ya existen.
- **Actividad nueva con la app cerrada (Android, solo con enlace):** WorkManager, que exige una dependencia nativa nueva y un mínimo de 15 minutos entre ejecuciones. El trabajo no puede escribir en IndexedDB: compara `UID`, avisa y deja lo recibido en una bandeja nativa que la app importa al abrirse. No es instantáneo y algunos fabricantes lo frenan.
- **«Abrir en el campus»:** sin enlace de la actividad, abre el calendario del campus en ese día. El dominio sale del enlace que configuró el estudiante, nunca del contenido del `.ics`; en modo archivo no se ofrece.

### 6. Seguridad
- El enlace **no** va en `AppSettings` (entraría en la copia completa y en `leer_ajustes` del MCP), ni en copias, transferencias, Sala Local, registros o capturas de error.
- Solo `https://` y sin seguir redirecciones a otro dominio. Límite de tamaño y de tiempo.
- Lo que escribe el profesor es contenido no confiable: se muestra como texto saneado. También puede llegar a un asistente por MCP, así que nunca debe tratarse como instrucciones.

## Fases
0. **Prueba sin guardar nada:** hecha el 2026-12-03. Cambió §2, §3 y §4.
1. Lector, elección de enlace o archivo, importación y asociaciones.
2. `Agenda | Campus` y ficha de la actividad.
3. Sincronizar al abrir, Windows en la bandeja y tocar un aviso para abrir su ficha.
4. Android: aviso de actividades nuevas con la app cerrada.

Cada fase se termina, se prueba con un perfil temporal y se sube antes de empezar la siguiente.

## Alternativas descartadas
- **Servidor propio con notificaciones push:** coste, y habría que guardar secretos de los estudiantes.
- **Solo un filtro «Del campus»:** más simple, pero sin bandeja de novedades.
- **Asociar solo por código o nombre:** un campus real no manda ninguno de los dos, y un código de horario puede repetirse.
- **Solo enlace o solo archivo:** el enlace obliga a guardar un secreto; el archivo no se actualiza solo. Elige el estudiante.
- **Campos nuevos en `AgendaEvent`:** se perderían al restaurar copias con versiones anteriores.

## Por confirmar
- Cómo llegan los cursos y los prefijos en otras universidades y en un campus en inglés.
- Cuánto tiempo conserva la ventana lo ya pasado.

## Relacionado
- [[ADR_017_Permisos_al_Primer_Inicio_y_Copia_de_Seguridad_Completa]]
- [[ADR_018_MCP_por_Streamable_HTTP_y_Herramientas_Completas]]
