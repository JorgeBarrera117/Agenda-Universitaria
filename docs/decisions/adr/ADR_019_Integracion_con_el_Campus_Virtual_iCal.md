---
title: "ADR 019: Integración con el campus virtual (Moodle) por calendario iCal"
date_created: 2026-12-03
date_modified: 2026-12-03
type: permanente
status: aceptado
tags: [programacion, adr, arquitectura, ical, moodle, sincronizacion, notificaciones, workmanager, privacidad, offline-first]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 019: Integración con el campus virtual (Moodle) por calendario iCal

## Estado
**Aceptado (2026-12-03), en construcción.** Fases 0, 1, 3 y 4 publicadas. La 2 está hecha en la PWA, en la rama `borrador/novedades-campus` ([[ADR_048_Bandeja_de_Novedades_del_Campus]]), sin publicar.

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
- La página **Calendario → Próximos eventos** del campus, con la sesión iniciada, sí muestra el nombre de la materia de cada actividad.

## Decisión

### 1. Dónde va
- **Ajustes → Campus virtual:** la forma de conectar (§4), la sincronización y los avisos.
- **Pestaña Agenda con selector `Agenda | Campus`**, como Materias | Docentes. `sections.ts`: `agenda: ['agenda', 'campus']`. Solo aparece con un enlace guardado o después de importar un archivo.
- **«Agenda»** es donde se trabaja: las actividades importadas son eventos normales con la etiqueta «Campus».
- **«Campus»** es una **bandeja**, no una segunda agenda: lo nuevo y lo que cambió, cursos sin asociar, estado de la sincronización y todo lo importado agrupado por curso.

### 2. Datos: lo del campus y lo del estudiante, separados
Versión **nueva** de Dexie (la 8; las anteriores no se tocan) que solo añade:
- `campusEvents`: `uid`, curso, `eventId` y los últimos valores recibidos (título, fecha, hora, descripción).
- `campusCourses`: curso → `subjectId`, «ignorado» o sin asociar, y la última materia que tuvo (para saber qué mover si cambia).
- `campusConnection`: el enlace de este equipo y la última importación.

`campusEvents` y `campusCourses` van en las copias y transferencias; `campusConnection`, nunca. Un respaldo anterior sin esas secciones vacía `campusEvents` y la siguiente importación vuelve a enlazar lo que ya está en la agenda.

El evento de la agenda usa un **id determinista** derivado del `UID`. Así, sincronizar dos veces, o después de restaurar una copia, no duplica nada.

**Apertura y cierre son una sola actividad** si tienen el mismo curso y el mismo título sin el prefijo, y hay exactamente uno de cada uno. Cada `UID` conserva su fila en `campusEvents` y ambas apuntan al mismo `eventId`, que sale del `UID` del cierre (o del de la apertura, si es el único). Antes de crear un evento se busca la pareja ya guardada.
- Mismo día: el evento va a la hora de apertura y la ficha muestra hasta cuándo.
- Días distintos: el evento va en el cierre, que es el límite, y la ficha muestra desde cuándo está abierto.

**Tipo:** «Vencimiento de…» es entrega; «Se abre» o «Se cierra» es examen o lección; lo demás, evento. Los prefijos dependen del idioma del campus (español e inglés al principio); si no se reconocen, se importa como evento con el título tal cual. El estudiante puede cambiar el tipo. Los títulos se muestran sin el prefijo y con las entidades HTML convertidas en texto.

**Al sincronizar o importar otra vez:**
- **Lo que ya pasó también se crea, sin avisos, y una tarea pasada entra como «hecha»** (decisión del autor, 2026-12-03): la app no sabe si se entregó, y llenar la agenda de vencidas sería peor. El estudiante la desmarca si no la entregó.
- Lo que el estudiante borró no vuelve a aparecer.
- Un campo solo se actualiza si el estudiante **no lo cambió** (su valor sigue siendo el último recibido).
- Las notas, las subtareas, el aviso y «hecho» son del estudiante y no se tocan.
- La descripción del profesor vive en `campusEvents`, no en las notas.
- Que una actividad falte en el `.ics` no significa que se borró: la ventana se mueve. Si su fecha sigue dentro de la ventana, se marca «ya no aparece en el campus». **Nunca se borra sola.**
- Si la descarga falla o no es un `.ics` válido, no cambia nada.

### 3. Asociar cursos con materias
**Se asocia a mano una vez por curso, con ayuda.** El campus puede mandar solo códigos, así que la app no decide sola.

- Por cada curso, la tabla muestra primero la materia y debajo las pistas: títulos de ejemplo, el código en pequeño y **«Ver actividades»** (fechas y descripción, sin internet).
- **«Ver en el campus»** abre el calendario del campus en el día de una actividad. La dirección sale del enlace guardado, **sin su token**; en modo archivo se explica dónde mirar.
- **«Pegar desde el campus»:** el estudiante copia «Próximos eventos» y la app empareja cada título con la materia que lo acompaña. El texto no se guarda. Un título repetido en varios cursos, o dos materias para un curso, no empareja. Solo rellena lo que está por asociar o era una sugerencia sin confirmar.
- La app puede preseleccionar una materia, siempre indicando por qué. En este orden:
  1. Código igual, **solo si una única materia lo tiene**.
  2. Nombre normalizado (sin tildes, paralelo, grupo ni semestre). Si varias comparten el código, decide entre ellas.
  3. Horario: un examen de pocas horas que cae dentro de una clase de esa materia. Es una pista, no una prueba.
  4. Texto: los títulos y descripciones mencionan al menos el 75 % de las palabras del nombre (mínimo dos).
- Si hay empate o ninguna pista, queda sin sugerencia.
- El estudiante confirma: aceptar, cambiar, crear materia o ignorar el curso.
- Se recuerda. Solo se pregunta por cursos nuevos.
- **Materias sin actividades todavía:** el calendario no manda sus cursos. La tabla también las muestra y permite **escribir el código por adelantado**; si no, se pregunta cuando llega la primera actividad, que entra sin materia y se mueve sola al asociar el curso.
- **Lo elegido a mano manda** y no lo cambia la sugerencia automática.
- Se puede corregir en la bandeja, en la ficha de la materia y en la de la actividad («¿asociar siempre este curso?»). Al cambiar una asociación se pregunta si mover lo ya importado.
- Lo que no es de un curso queda como «Personal».

### 3.1 «Identificar mis materias» con la sesión del campus (opcional)
El estudiante no debería buscar códigos. La app abre **la página del campus en una ventana aparte**, él inicia sesión ahí y la app pide sus cursos con el mismo servicio que usa «Mis cursos» (`core_course_get_enrolled_courses_by_timeline_classification`; si falla, `core_course_get_recent_courses`). Da **nombre y código de todos los cursos**, también de los que no tienen actividades.

- **Emparejamiento:** solo si el nombre es el mismo (sin tildes; se admite un código o paralelo detrás). Con varios cursos iguales gana el que está en el calendario, luego el que está en curso y luego el más reciente; con empate, decide el estudiante.
- **Lo elegido a mano no se cambia solo:** si el nombre en el campus dice otra materia, al terminar se pregunta «Pasar a …» (mueve lo importado). La tarjeta también muestra «En el campus: …» y ofrece «Usar …». El nombre se guarda en `campusCourses.name` (sin cambio de esquema) y mejora las sugerencias siguientes.
- **Windows** (`electron/campusLogin.cjs`): sesión solo en memoria, sin preload, sin permisos ni descargas, solo `https://`, y el sitio real siempre en el título. Al terminar cierra esa sesión en el campus y borra sus datos. Lo leído se valida en el proceso principal.
- **La contraseña** se escribe en la página del campus; el código no la lee ni la guarda.
- **La dirección** sale del enlace guardado o la escribe el estudiante. Nunca del `.ics`: un archivo falso podría llevar a una página que imite al campus.
- **Límites:** algunos campus bloquean el servicio o el inicio de sesión dentro de apps (p. ej. con Google). Entonces quedan las demás ayudas.
- **Todo el semestre:** con la misma sesión pide la vista mensual del calendario (`core_calendar_get_calendar_monthly_view`, en una sola petición) desde el inicio del semestre (como mucho 6 meses) hasta el mes próximo. Solo de los cursos del semestre. El UID es `id@wwwroot sin https://`, igual que en el `.ics`: no se duplica. La descripción HTML pasa a texto con `DOMParser` (sin scripts ni estilos).
- **La página de cada actividad** (`url`, solo si es del mismo campus) se guarda en `campusEvents`. La ficha muestra «Abrir en el campus»; sin ella y con enlace, «Ver ese día en el campus». Si la vista mensual falla, se pide cada actividad conocida por su id (`core_calendar_get_calendar_event_by_id`).
- **Enunciado, archivos y enlaces:** con la misma sesión se abre (sin mostrarla) la página de cada actividad de los últimos 150 días (como mucho 120, de 4 en 4) y se toma `#intro` / `.activity-description`. Se guardan el texto (`statement`) y la lista de archivos (`pluginfile.php`) y enlaces (`attachments`, solo http/https); importar otra vez el `.ics` no los borra. Los archivos se abren en el navegador, que necesita la sesión del campus. No se actualizan solos: el campus del autor no permite llaves de acceso (ver Alternativas). Depende del diseño de la página del campus; si cambia, queda la descripción breve.
- **Android** (`CampusBrowserPlugin` + `CampusBrowserActivity`): pantalla nativa con un WebView propio (solo https, sin archivos locales, descargas, ventanas nuevas ni puentes con la agenda; el sitio real siempre arriba). Mientras esa pantalla está abierta Android duerme la ventana de la agenda (en el teléfono del autor la lectura se quedaba en «Leyendo…»), así que **toda la lectura ocurre dentro de la página del campus** (`readEverythingInPage`) y la pantalla nativa consulta su estado cada 700 ms (como mucho 6 minutos) y avisa con el resultado; la agenda solo valida (`campusLoginAndroid.ts`), cierra la sesión y cierra la pantalla, que espera 2 s para que termine la salida. Al terminar se cierra la sesión en el campus y se borran sus cookies y almacenamiento (el gestor de cookies del WebView es de toda la app). Lo devuelto se valida con `campusSessionData.ts`, gemelo de la validación del proceso principal de Windows.
- **Una sola copia de lo que corre en la página:** `electron/campusPageScripts.cjs` lo usan Windows (`require`) y Android (importado como texto con `?raw`). Por eso no puede usar `require` ni variables de fuera.
- En la web no es posible.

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
- Solo `https://` hacia `…/calendar/export_execute.php`, sin cookies y **sin seguir ninguna redirección**. Límite de 5 MB y 20 s. El canal de Windows solo devuelve texto de calendario.
- `loggingBehavior: 'none'` en Capacitor: el APK de GitHub es una compilación «debug» y escribiría cada llamada nativa, con el enlace, en el registro de Android.
- Lo que escribe el profesor es contenido no confiable: se muestra como texto saneado. También puede llegar a un asistente por MCP, así que nunca debe tratarse como instrucciones.

## Fases
0. **Prueba sin guardar nada:** hecha el 2026-12-03. Cambió §2, §3 y §4.
1. Lector, elección de enlace o archivo, importación y asociaciones: **hecha el 2026-12-03**. La ficha del evento ya muestra «Del campus» (apertura, cierre, curso y descripción).
2. `Agenda | Campus`: bandeja, etiqueta «Campus», «ya no aparece en el campus» y crear la materia desde la tabla. («Abrir en el campus» en la ficha ya está.) **Hecha en borrador el 2026-12-19**, ver [[ADR_048_Bandeja_de_Novedades_del_Campus]]. Falta ver en la bandeja todo lo importado agrupado por curso.
3. Sincronizar al abrir, Windows en la bandeja y tocar un aviso para abrir su ficha: **hecha el 2026-12-03.**
   - `useCampusAutoSync` (en App): con el enlace guardado, al abrir la app, al volver a ella (si pasaron más de 10 min) y cada hora mientras está abierta. Una sola descarga a la vez. Solo el calendario: el enunciado sigue necesitando iniciar sesión.
   - Lo nuevo se anuncia dentro de la app; en Windows con la ventana oculta, con un aviso del sistema por actividad (como mucho 3, si no uno que las resume).
   - Los avisos de la agenda llevan el id del evento: `extra.eventId` en Android (`localNotificationActionPerformed`) y `eventId` en Windows (canal `open-agenda-event`, id validado en el proceso principal). La Agenda abre su ficha (`AgendaFocusRequest.eventId`).
4. Android: aviso de actividades nuevas con la app cerrada: **hecha el 2026-12-03.**
   - `CampusSyncWorker` (WorkManager `work-runtime` 2.10.1): cada 30 minutos con internet descarga el calendario (https, sin redirecciones, 5 MB, 20 s), lo lee con `CampusIcs` (lector mínimo en Java, con pruebas JUnit) y avisa de lo que no conocía desde hoy y no es de un curso ignorado. Más de 3: un aviso que las resume. No escribe en la agenda: la app importa al abrirse.
   - La app le pasa (`CampusSyncPlugin.configure`) el enlace, los UID ya importados, los cursos ignorados y el nombre de cada materia, al abrir y tras cada actualización; sin enlace, la quita y borra lo guardado.
   - Lo guardado va en `shared_prefs/campus_sync.xml`, **excluido de la copia de Google** (`backup_rules.xml` y `data_extraction_rules.xml`).
   - Tocar el aviso abre la app con el UID (`ACTION_OPEN_CAMPUS`, evento retenido `campusNotificationTap`): la app actualiza y abre la ficha.
   - Probado en un emulador con la app cerrada y en arranque en frío, contra un campus de prueba con un certificado propio (solo en esa compilación local).

Cada fase se termina, se prueba con un perfil temporal y se sube antes de empezar la siguiente.

## Alternativas descartadas
- **Servidor propio con notificaciones push:** coste, y habría que guardar secretos de los estudiantes.
- **Solo un filtro «Del campus»:** más simple, pero sin bandeja de novedades.
- **Asociar solo por código o nombre:** un campus real no manda ninguno de los dos, y un código de horario puede repetirse.
- **Guardar usuario y contraseña, o un token del servicio móvil de Moodle:** serían secretos con acceso a toda la cuenta. Por eso la sesión se usa una vez y se cierra (§3.1). La llave del servicio móvil permitiría actualizar solos el enunciado y los archivos, pero el campus del autor tiene desactivados los servicios web y el servicio móvil (`tool_mobile_get_public_config`, comprobado el 2026-12-03): no es posible allí.
- **Solo enlace o solo archivo:** el enlace obliga a guardar un secreto; el archivo no se actualiza solo. Elige el estudiante.
- **Campos nuevos en `AgendaEvent`:** se perderían al restaurar copias con versiones anteriores.

## Pruebas
`npm run test:campus` (lector, agrupación y sugerencias, con datos inventados). La fase 1 se probó en Windows con un perfil temporal, un campus falso por https y un `.ics` real, y en la web. El autor conectó su enlace en un teléfono (1.7.11.14.2). «Identificar mis materias» funcionó con su campus real en Windows (1.7.11.14.3). En Android, la pantalla nativa se probó en un emulador (carga, lectura en la página, aviso, cierre, dirección inexistente y solo https); y el recorrido completo con un Moodle simulado (peticiones interceptadas por DevTools). El historial del semestre y «Abrir en el campus» se probaron con un Moodle falso.

## Por confirmar
- Cuánto retrasan la revisión en segundo plano el ahorro de batería y los fabricantes (Xiaomi, Huawei…).
- Cómo llegan los cursos y los prefijos en otras universidades y en un campus en inglés.
- Cuánto tiempo conserva la ventana lo ya pasado.

## Relacionado
- [[ADR_017_Permisos_al_Primer_Inicio_y_Copia_de_Seguridad_Completa]]
- [[ADR_018_MCP_por_Streamable_HTTP_y_Herramientas_Completas]]
- [[ADR_048_Bandeja_de_Novedades_del_Campus]]
