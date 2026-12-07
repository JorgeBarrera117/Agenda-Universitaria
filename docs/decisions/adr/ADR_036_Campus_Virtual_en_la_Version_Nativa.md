---
title: "ADR 036: Campus virtual en la versión nativa"
date_created: 2026-12-07
date_modified: 2026-12-07
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, campus, moodle, ical, webview, room]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 036: Campus virtual en la versión nativa

## Estado
**Aceptado** como pasos C7a y C7b del plan de migración (`docs/plan-migracion.md` de la nativa).
Afecta al proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versiones 0.5.44-borrador y
0.5.45-borrador y 0.5.46-borrador). La app que se publica no cambia.

## Contexto
- La app actual trae del campus virtual (Moodle) las tareas, exámenes y lecciones con fecha (ADR 019):
  - el calendario iCal, con el enlace de exportación o con el archivo `.ics`;
  - una revisión de qué materia es cada curso antes de importar;
  - «Identificar mis materias»: el estudiante inicia sesión en la página de su campus y la app lee
    sus cursos, el semestre y los enunciados.
- El enlace de exportación lleva un token personal: quien lo tenga puede ver el calendario.
- La contraseña del campus no debe pasar nunca por la agenda.
- El 2026-12-07 el dueño descartó reescribir la versión de Windows (fase D). La nativa es solo para el
  teléfono.

## Decisión
1. **Lo recibido del campus va en Room, versión 5.**
   - Dos tablas nuevas: `campus_events` (una fila por UID del `.ics`) y `campus_courses` (código del
     curso → materia o «ignorar»).
   - `AutoMigration(4 → 5)`: solo crea tablas.
   - Mismos campos y nombres que la web, así que viajan igual en las copias.
   - Al restaurar, `campusEvents` se reemplaza junto con `agendaEvents`, y `campusCourses`, si la copia
     lo trae.
2. **El enlace, aparte de la base.**
   - Va en unas preferencias propias, `campus`, solo en el teléfono.
   - No entra en las copias, Pasar datos ni la Sala Local. La app no hace copia en la nube de Google
     (`allowBackup="false"`).
   - En pantalla se escribe oculto, como una contraseña, y no se guarda en el estado que Android
     conserva al girar.
3. **Las mismas reglas que la web, portadas a Kotlin común:**
   - lector `.ics`, en `CampusIcs.kt`: líneas plegadas, escapes, entidades HTML de una pasada, UTC,
     `TZID` con kotlinx-datetime, y como mucho 2000 eventos;
   - clasificación por el prefijo del título y agrupación de apertura y cierre, en `CampusLogic.kt`;
   - id determinista `campus-<uid>` y reimportación que solo cambia lo que el estudiante no tocó;
   - sugerencia de materia por nombre en el campus, código, nombre, examen en hora de clase o texto.
   Se comprobó con un `.ics` real del dueño: la nativa y la web dan las mismas 11 actividades, con las
   mismas fechas y horas.
4. **La importación es una transacción de Room** (`importCampus`, `setCampusCourse`), con la lógica
   pura aparte (`reconcileCampus`) para no repetirla.
5. **Descarga del enlace con `HttpURLConnection`:**
   - solo https y sin seguir redirecciones (una podría llevar el token a otro sitio);
   - como mucho 20 s y 5 MB;
   - lo recibido debe empezar por `BEGIN:VCALENDAR`;
   - ningún mensaje ni registro incluye el enlace.
6. **Actualización sola** (`CampusAutoSync`, en la raíz de la app):
   - al abrir la app;
   - al volver a ella, si pasaron 10 minutos;
   - cada hora mientras está abierta.
   Revisa cada minuto una hora guardada, lo que no gasta nada.
7. **«Identificar mis materias» en una pantalla aparte** (`CampusBrowserActivity`, portada de
   `CampusBrowserActivity.java`):
   - una WebView solo https, sin acceso a archivos, sin ventanas nuevas y sin puentes con la agenda;
   - arriba se ve siempre el sitio real, donde el estudiante escribe su contraseña.
   La lectura:
   - en cada página del campus se ejecuta el mismo `campusPageScripts.cjs` de la app actual, copiado
     tal cual en `assets/campus/campusPageScripts.js`;
   - la pantalla consulta `window.__agendaAll` hasta que termina;
   - al terminar cierra la sesión en el campus (`logoutInPage`) y borra las cookies y datos de ese
     sitio.
   Lo leído es contenido ajeno:
   - se valida en `CampusSession.kt` con los límites de `campusSessionData.ts`;
   - el HTML del profesor pasa a texto con `Html.fromHtml`, que no ejecuta nada ni carga imágenes;
   - se empareja por nombre (`matchEnrolledCourses`);
   - si un curso está en otra materia, se avisa y no se cambia solo.
8. **En la ficha del evento**, una sección «Del campus» con:
   - cuándo abre y cierra;
   - el curso;
   - el enunciado o la descripción, como texto plano;
   - los archivos y enlaces;
   - «Ver ese día en el campus», una dirección sin el token.

## Consecuencias
- La nativa importa el mismo calendario que la app actual y crea los mismos eventos. Restaurar una
  copia o reimportar no duplica nada.
- La base sube a la versión 5. La migración solo añade tablas.
- La pantalla del campus depende de que Moodle siga entregando sus servicios
  (`core_course_get_enrolled_courses_by_timeline_classification` y `core_calendar_*`). Si cambian,
  falla igual que en la app actual y se corrige en un solo archivo, compartido con ella.
- Probado el 2026-12-07 con la sesión real del dueño, que escribió él mismo su contraseña: el campus
  entregó sus 5 cursos y se emparejaron todos, también los que no tenían actividades en el calendario.
  La lectura tarda cerca de minuto y medio.
- En la primera prueba no se emparejó nada y la agenda no dijo por qué. Lo más probable es que la
  pantalla se cerrara mientras leía. Desde la 0.5.46-borrador:
  - si se cierra antes de terminar, la agenda lo avisa;
  - mientras lee, la pantalla dice que tarda uno o dos minutos y que se cierra sola;
  - en las compilaciones de prueba la WebView se puede inspeccionar desde la computadora, y en
    ninguna guarda datos de formularios.
- Pendiente:
  - «Pegar la página del campus», otra ayuda de la app actual para emparejar;
  - la revisión en segundo plano con la app cerrada (C7c).

## Alternativas descartadas
- **Guardar el enlace en la base**: viajaría en las copias y en Pasar datos.
- **Escribir de nuevo la lectura de Moodle en Kotlin** con peticiones propias: haría falta la cookie
  de sesión fuera de la WebView, y habría dos versiones de lo mismo que mantener.
- **Pedir usuario y contraseña en la agenda** y entrar por la API de Moodle (`login/token.php`): la
  contraseña pasaría por la app, y muchos campus no tienen habilitado ese servicio.
- **Abrir el campus en el navegador del teléfono**: la agenda no podría leer los cursos con esa
  sesión.
