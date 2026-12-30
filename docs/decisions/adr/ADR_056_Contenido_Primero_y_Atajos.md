---
title: "ADR 056: El contenido primero, y atajos en PC y en Android"
date_created: 2026-12-29
date_modified: 2026-12-29
type: permanente
status: borrador
tags: [programacion, adr, ux, compose, react, atajos, gestos]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 056: El contenido primero, y atajos en PC y en Android

## Estado
**En borrador (2026-12-29)**, en las ramas `borrador/recomendaciones-ux` de la web y de la nativa. Sin unir ni publicar: el dueño quiere ver antes cómo queda.

## Contexto
Una revisión de las dos versiones con datos de prueba encontró:
- **En Android**, la primera tarea de la Agenda aparecía casi al 80 % de la pantalla. La barra de abajo solo decía el nombre de la pestaña activa y sus íconos se movían al cambiar. El botón redondo cambiaba de dibujo y, en Estudio, de función. El clima, la fecha y los minutos iban encajados en un hueco con forma de pestaña sin serlo.
- **En PC**, la semana quedaba por debajo de la pantalla, abrir algo tapaba la lista entera y no había buscador ni atajos.
- **En las dos**, anotar una tarea mostraba todos los campos a la vez y cada tarjeta gastaba una línea en «Añadida: hoy».

El papel tapiz y los colores por apartado no se tocan: son la identidad de la app.

## Decisión
### En las dos
1. **Crear rápido:** el cursor empieza en el título; tipo, título, fecha, hora y materia a la vista, y el resto en «Más opciones», con una línea que dice qué hay dentro. Al editar, abierto.
2. **«Añadida» solo en la ficha.** «Publicada» y «Abre», del campus, siguen en la tarjeta.

### PC (web y Windows)
3. **Buscador general** (`Ctrl+K`) sobre materias, docentes, agenda, apuntes y archivos, y **atajos**: `Alt+1` a `Alt+5` y `Alt+N` (en la app de Windows, también con `Ctrl`).
4. **Semana por horas**, además de la de tarjetas, y resumen de la jornada plegable para que la semana se vea sin bajar.
5. **Fichas en un panel lateral** desde 1024 px (`DetailPanelContext`): la lista sigue a la vista. La materia sigue a pantalla completa, porque tiene demasiado contenido.
6. **Clic derecho** abre el mismo menú de los tres puntos (`data-context-host`).

### Android (nativa)
7. **Una línea antes del detalle:** «Esta semana» y la jornada del Horario empiezan plegadas; la segunda recuerda cómo la dejó el estudiante (`scheduleSummaryOpen`, solo de este teléfono).
8. **Dato junto al título** (`HeaderDataPill`) en vez del hueco: solo lo que es una pestaña parece una pestaña.
9. **Barra de abajo con los cinco nombres fijos.** Cada pestaña mide según su nombre; con letra grande o poco ancho el nombre baja lo justo para no cortarse.
10. **El botón redondo es siempre «+».** En Estudio agrega una sesión; el registro se abre desde la cabecera y desde «Esta semana».
11. **Deslizar una tarea** (`SwipeActions`): a la derecha, hecha; a la izquierda, mañana. Cuenta desde el 30 % del ancho, con vibración, y siempre con «Deshacer». Si un lado no tiene acción, el gesto pasa de pestaña como siempre.
12. **Abrir una copia `.json`** desde los archivos lleva a la comparación de «Restaurar». Se reconoce por los primeros 8 KB (`looksLikeBackup`), sin leerla entera.
13. **«Para hoy» nombra las vencidas** cuando las cuenta.

### Segunda pasada (29 dic), en las dos
14. **Los días libres mandan sobre el horario.** Un día libre de la Agenda deja de contar clases en el resumen de la jornada, la tira de días, la semana, la próxima clase (que se busca hasta 60 días más allá y dice su fecha si es de otra semana) y el aviso de lluvia. Las clases se ven atenuadas con «Día libre», no desaparecen: el horario sigue siendo el mismo.
15. **Una fecha se escribe una vez.** En la lista de la Agenda la fecha va a la izquierda; la tarjeta dice solo la hora, o «mañana» y «ayer», que ayudan más que un número. Lo del mismo día sigue un hilo.
16. **Cabeceras de una franja.** Un solo botón comparte la línea de la ayuda. En la web, la pestaña activa hace de título y ya no hay hueco: el dato va en `HeaderDataPill`.
17. **Ajustes resalta solo lo que pide hacer algo.** «Encendidas», «Al día» o «Conectado» van en texto normal.
18. **Tarjetas más bajas** en Materias y Docentes de la nativa, y una sola tarjeta vacía para Apuntes y Archivos en la ficha de una materia.

### Tercera pasada (29 dic): fichas, formularios y pantallas anchas
19. **Esc es la flecha de volver (PC).** Un solo sitio (`useEscapeBack`) la atiende en fichas, apuntes, formularios y Ajustes: primero cierra el menú o diálogo abierto, respeta lo que se está escribiendo en el editor y pregunta si hay cambios sin guardar.
20. **Una ficha no se repite.** Fuera los subtítulos y rótulos que dicen lo mismo que el título («Materia», «Docente»). Las acciones son botones sueltos: en una franja oscura parecían pestañas. Al bajar en un apunte, su título pasa a la barra.
21. **Un día vacío es una fila** con «Agregar clase». En Android, la vista previa de una clase en día libre dice cuándo vuelve (`dayOffNote`).
22. **En pantalla ancha, el Horario de Android** usa una sola fila de cabecera y los días llenan el ancho. En columnas angostas (teléfono girado) va cuántas clases hay en vez del nombre cortado: la fecha ya dice el día.

### Cuarta pasada (29 dic): avisos, resumen, estudio y ventanas medianas
23. **«Resumen de hoy» muestra solo lo que hay.** Cada bloque vacío (Clases, Agenda, Campus, Estudio) ocupaba una tarjeta para decir «nada». Ahora van juntos en una línea (`quietLine`), que no repite lo que ya dijo el titular.
24. **La cabecera no repite lo que se ve.** En Android, la Agenda ya no escribe la fecha de hoy: mirando otro día ofrece «Volver a hoy» (con las pestañas «Agenda | Campus», un atajo «Hoy» a su derecha). En la web, una pestaña vacía no lleva «(0)» y el menú de Avisos no dice dos veces que falta el permiso.
25. **Texto que se comparte, sin emojis.** El contacto de un docente para WhatsApp usa solo negritas, como el resto de la app.
26. **Ventanas medianas (PC).** Desde 768 px la barra de volver ocupa todo el ancho, igual que la de la app; antes, desde 1024 px, quedaba un bloque flotante a media ventana. Los permisos del primer inicio caben completos.
27. **Los widgets de Android respetan los días libres.** «Agenda Universitaria» marcaba «HOY» las clases de un día libre; ahora los salta (`WidgetSnapshot.classDays`) y lo dice junto a la fecha. En oscuro, la hora se lee mejor, y las muestras del selector llevan los colores de los apartados.

### Quinta pasada (30 dic): Ajustes, Campus, clima y ventanas medianas
28. **Lo opcional no alarma.** «Permisos» cuenta como pendientes solo los recomendados (`permissionsSummary.ts`, `permissionsValue` en Android); micrófono y cámara pasan a opcionales también en la web, porque se piden al usarlos. En el navegador, cómo desbloquear un permiso se explica una vez.
29. **La semana, a la vista desde 768 px (PC).** La jornada usa la franja de una línea en cualquier ventana donde quepa la semana, y los cinco días caben desde unos 900 px. «Día libre» se dice en el encabezado del día, no en cada clase.
30. **Un dato, un valor.** En Clima, la columna «Ahora» repite lo medido y no lo previsto para esa hora: la pantalla mostraba dos temperaturas. La ciudad se dice una vez, y al elegir otra se sube al pronóstico.
31. **Las tarjetas del clima de Android** usan `PaperBlock`, como el resto de Ajustes.
32. **Sin el lila de Material.** El tema de Android define las superficies y el color terciario que faltaban: interruptores apagados, relojes y hojas siguen la paleta. El reloj va centrado y rellena la parte que se elige (hora o minutos). Una nota sobre el papel tapiz (`WallpaperNote`) lleva el color de las tarjetas.
33. **Estado vacío de Android como el de la web:** ícono en su placa y botón principal si la acción es empezar; tonal si solo quita un filtro.
34. **Widgets:** el día va solo en la etiqueta, «Vencida» como en la app, la ciudad sin su región, y el de Pomodoro cambia de color junto con los demás.

### Sexta pasada (30 dic): formularios, fichas y días libres
35. **No se promete un aviso que ya no llega.** La vista previa de una actividad de hoy ya no dice «1 día antes» si ese momento pasó (PC).
36. **«Pasos», no «Subtareas»** en la web, como en Android.
37. **Sin letra de máquina de escribir** en códigos de materia, teléfonos, horas y enlaces de clase: se leen con la letra del resto.
38. **Las iniciales saltan el título.** «Dra. Elena García» es EG y no DE (`professorInitials.ts`), como ya hacía Android.
39. **Lo pendiente de una materia, en una línea:** título y debajo «Tarea · fecha · hora», con «Vencida» en rojo. Sin nada pendiente, la ficha de Android no muestra el recuadro.
40. **El día libre se dice una vez.** Arriba del día; las clases ya no repiten la etiqueta ni salen huecos libres entre ellas. En oscuro la franja es de un rojo suave (`HOLIDAY_BANNER_CLASS`): el del error parecía un problema. El Clima y el resumen del día de la web no hablan de clases ni de paraguas en un día libre.
41. **El reloj de la web** rellena la parte que se elige, como el de Android, y también «a. m. / p. m.».
42. **Formularios de Android:** una hora sin poner dice «Elegir» en vez de «--:--», y las materias para elegir llevan su ícono y su color.

### Séptima pasada (30 dic): Estudio y apuntes
43. **«Esta semana» lo dice todo a la vista.** Cada día lleva encima su tiempo («25′», «1h15») y se quitó la ventana «Día por día», que repetía lo mismo; el detalle sigue en el registro. En pantallas anchas, la cabecera ya no repite el total que está al lado.
44. **Estudio tiene su botón principal en la cabecera de PC**, «Agregar sesión», como los demás apartados.
45. **Los límites, al llegar a ellos.** Los campos con − y + ya no muestran siempre «De 1 a 600 min»: dicen «Máximo…» o «Mínimo…» cuando el botón se apaga. El tono «Fin de enfoque» se llama «Al terminar la sesión», la palabra que usa el temporizador.
46. **Listas y citas sin huecos de más en los apuntes.** TipTap mete cada viñeta en un párrafo y su margen se sumaba (`index.css`, impresión y la isla de Android).
47. **El extracto de una tarjeta separa sus renglones** con « · »: antes las viñetas se leían como una sola frase (`parseNotePreview`, `notePreview`).
48. **La cinta del editor no cambia de alto** en «Disposición»: sangría y espacio van en dos renglones y la hoja no salta.

### Octava pasada (30 dic): compartir y avisos con las palabras justas
49. **El código QR, todo lo grande que quepa.** Un horario entero es un código denso: de 232 px a 320 en la web, y hasta 340 dp en Android. La web dice ahora, como Android, qué tocar en el otro teléfono.
50. **Opciones de «Compartir» sin aclaraciones entre paréntesis.** «Enviar toda mi agenda (mostrar QR)» repetía lo que ya dice su descripción.
51. **«wifi», siempre igual.** Se mezclaban «Wi-Fi» y «wifi»; el nombre propio «Wi-Fi Direct» se queda.
52. **El aviso de día libre dice «hoy»** cuando es hoy, no «ese día».
53. **«por semana» en vez de «/sem».** En Android, además, el resumen de Materias parte entre datos y no dentro de uno.
54. **Al eliminar, el nombre se distingue de la frase:** en negrita en la web y entre comillas en Android.
55. **Ajustes de Android → Clima enseña solo la ciudad**, como la web: con región y país la fila se apretaba.

### Revisión con datos reales (30 dic, Xiaomi del dueño)
56. **Unos días libres que ya empezaron van con la fecha de hoy.** Estaban en «Hoy» con la de su primer día («Mié 23»). Dicen «Hasta mañana»; si no han empezado, «Del jue 31 dic al vie 1 ene». La web llegaba a escribir «Del hoy al mañana».
57. **Hoy se distingue también en un día libre:** el calendario conserva a la vez el aro de hoy y el fondo del día libre.
58. **La apertura del campus no se repite** si es justo la hora del evento.
59. **Una materia virtual lleva el ícono de portátil**, no el de lugar, como en el Horario.
60. **El saludo de temporada ocupa dos renglones si hace falta** en vez de cortarse.

## Alternativas descartadas
- **Barra de abajo solo con íconos:** ocupa menos, pero obliga a recordar qué es cada uno.
- **Deslizar para eliminar:** es lo más difícil de deshacer con la cabeza en otra cosa. Eliminar sigue en el menú, con confirmación.
- **Que las tarjetas capturen siempre el gesto horizontal:** en las que no se pueden mover, el dedo no haría nada y se perdería pasar de pestaña.
- **Panel lateral también para la materia:** sus seis bloques no caben en 400 px.

## Consecuencias
- Una tarjeta que se deslice usa `SwipeActions` y tiene la misma acción en un botón o en su menú.
- Un dato nuevo en una cabecera sin secciones va en `HeaderDataPill`.
- Una pantalla con menú de tres puntos marca su tarjeta con `data-context-host` para el clic derecho.
- Lo que calcule clases de una fecha pregunta antes a `holidayOn`.
- Una pantalla con flecha propia marca su cabecera con `data-page-back`; no escucha Escape por su cuenta.
- La PWA en el teléfono conserva su barra (solo el nombre de la pestaña activa): en Android ya se usa la nativa.
- Queda para más adelante arrastrar una tarea a otro día del calendario en PC.
