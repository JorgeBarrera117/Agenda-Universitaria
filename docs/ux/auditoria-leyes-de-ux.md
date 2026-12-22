# Auditoría con 15 leyes de UX (rama `ux/leyes-de-ux`)

**Fecha:** 3 dic 2026 · **Versión revisada:** 1.7.11.15 · **Tamaños:** PC 1366 × 768 y teléfono 390 × 844.

**Revisado:** Horario, Agenda, Materias y Docentes, Biblioteca (Apuntes y Archivos), Estudio, Sala Local, Ajustes y Campus virtual. También los formularios «Nueva clase» y «Nuevo en la agenda» (PC y teléfono), los menús ⋮, los desplegables (`M3Select`) y los botones flotantes del teléfono.

**Método:** capturas de cada pantalla con datos de ejemplo, en un perfil temporal, más las mediciones de la auditoría UX: densidad de controles, Fitts, sistema de diseño, proximidad y similitud. Ojo: esas mediciones cuentan también las pestañas que la app deja montadas y ocultas (HANDOFF §7). Por eso las conclusiones salen de las capturas y del código, no de los totales.

**Respetado:** el color propio de cada área en sus botones de agregar y en el selector de sección (ADR 016 §7) es una decisión documentada. No se cambia.

## Resultado por ley

| Ley | Estado | Evidencia |
|---|---|---|
| Ley de Tesler | ✅ | La complejidad la absorbe la app: «Identificar mis materias» empareja solo; la fecha por defecto, el aviso «1 día antes» y el día de la semana ya vienen puestos. |
| Carga cognitiva | 🔧 | En Campus virtual se veían a la vez tres formas de emparejar cursos. **Cambio:** «Pegar desde el campus» queda plegado cuando el inicio de sesión está disponible. |
| Ley de proximidad | 🔧 | En Materias, el selector «En curso / Historial» estaba en la fila de las cifras (3 materias · 15 créditos · 5 bloques), lejos de las fichas que filtra. **Cambio:** ahora va justo encima del catálogo. |
| Pico y final | ✅ | Guardar muestra un aviso con «Deshacer»; los estados vacíos terminan con una acción («Añadir a la agenda»). |
| Pareto (80/20) | 🔧 | En Horario competían dos botones rellenos: «Nueva Clase» (azul) y «Compartir» (magenta). **Cambio:** «Compartir» pasa a delineado; el único relleno es la acción principal. |
| Ley de similitud | 🔧 | «Compartir» en Horario era relleno; «Compartir plan» en Materias, delineado. «Nueva Clase» iba en mayúsculas; «Nueva materia» y «Nuevo apunte», no. **Cambio:** igualados («Nueva clase», «Compartir» delineado). |
| Divulgación progresiva | ✅ 🔧 | Ya se usaba («Ajustar los tiempos a mano», «Ver actividades», Ajustes por subpáginas). Se añadió el plegado del campus. |
| Estética y usabilidad | ✅ | Tokens de color del tema, 7 tamaños de letra y 3 pesos en toda la pantalla: sistema coherente. |
| Posición serial | ✅ | Navegación: Horario primero y Ajustes al final; en el teléfono, las cinco secciones abajo y Ajustes arriba a la derecha. |
| Reconocer en vez de recordar | ✅ | Los botones de icono tienen nombre accesible y la mayoría también texto; las materias se eligen por nombre, color e ícono. |
| Ley de Parkinson | ✅ | Formularios cortos con «Guardar» siempre visible arriba; repetir semanalmente y las subtareas no obligan a nada. |
| Región común | ✅ | Tarjetas por grupo en Ajustes, en las fichas y en los formularios. (Ver «Pendientes» sobre Sala Local.) |
| Efecto por defecto | ✅ | Tipo «Tarea», aviso «1 día antes», ritmo «Clásico» y «Restaurar valores por defecto» en Estudio. |
| Paradoja del usuario activo | ✅ | Estados vacíos con la acción a mano; la explicación larga queda en textos secundarios que no hace falta leer para usar la pantalla. |
| Conexión uniforme | ✅ | Navegación y fichas con el mismo patrón en todas las secciones; los selectores de sección comparten forma. |

✅ se cumple · 🔧 corregido en esta rama.

## Cambios en esta rama
1. `ScheduleView.tsx`: «Nueva Clase» → «Nueva clase»; «Compartir» de la cabecera de PC pasa a botón delineado.
2. `SubjectsView.tsx`: el selector «Materias en curso / Historial archivado» va en su propia fila, encima del catálogo.
3. `CampusPairing.tsx`: con «Identificar mis materias» disponible (Windows y Android), «Pegar desde el campus» queda dentro de «¿No se identificó algún curso? Otras formas de emparejarlo».

## Pendientes (no se cambiaron)
- **Botones flotantes del teléfono:** en Horario, «Compartir» flota en magenta junto al botón de agregar. Va así por la cápsula de ADR 016 §7; cambiarlo requiere revisar esa decisión.
- **Sala Local:** «Pasar todos mis datos a otro dispositivo» va suelto al pie, sin tarjeta. Es discreto a propósito; se podría agrupar en una tarjeta si se quiere más región común.
- **Saludo de temporada** («¡Felices fiestas!»): ocupa el primer lugar de Horario en diciembre. Se puede cerrar por hoy; no se tocó.

## Rediseño profundo (ADR 020)
Siguiente paso tras esta auditoría: rediseñar cada apartado con las mismas leyes, por entregas en ramas borrador.
La entrega 1 (`borrador/rediseno-1-horario-agenda`) añade la cabecera común `SectionHeader`, el color de
Agenda y la regla «color del apartado = acciones, color del tema = selección». Detalle en
[ADR 020](../decisions/adr/ADR_020_Rediseno_con_Leyes_de_UX.md).

## Segunda pasada: 21 leyes (22 dic 2026, [ADR 053](../decisions/adr/ADR_053_Guia_Visual_con_21_Leyes_de_UX.md))
**Versión revisada:** 1.7.11.34 sin publicar. Capturas y medición de contraste, áreas de toque y tamaño de letra: apartados, fichas y formularios, en PC (1366 × 768) y teléfono (390 × 844), en claro y oscuro. Las fichas y los formularios en oscuro solo se capturaron en PC.

| Ley | Qué se hizo o se comprobó |
|---|---|
| 01 Jacob | Se mantiene lo conocido: pestañas, ⋮, deslizar, «Deshacer». |
| 02 Estética y usabilidad | Una sola escala de letra, radios, sombras suaves y tinta sobre color. |
| 03 Umbral de Doherty | Respuesta al pulsar en 150–200 ms; sin cambios en las esperas. |
| 04 Fitts | Contacto, Correo y «Pedir permiso» con 44 px de toque; flechas de desplazar de 36 px con área de 44. |
| 05 Hick | Los filtros de la Agenda muestran solo los tipos que hay, y desaparecen si no hacen falta. |
| 06 Miller | Ajustes repartido en grupos de 4, 3, 2 y 2. |
| 07 Gradiente de objetivo | Barra en las subtareas; «Faltan N» y «Solo falta 1» en la semana. |
| 08 Región común | Datos, Campus y Fotografías con el mismo bloque de papel que el resto de Ajustes. |
| 09 Proximidad | Buscar, ordenar y filtrar juntos, encima de la lista que cambian. |
| 10 Conectividad uniforme | Materia = cuadrado redondeado con su color en fichas, filtros, horario y avisos. |
| 11 Prägnanz | Un contorno por figura: cuadrado para cosas, círculo para personas. |
| 12 Similitud | Un solo aspecto para «elegido» en toda la app. |
| 13 Occam | La cabecera de Estudio ya no repite los minutos; fuera texto suelto en Docentes. |
| 14 Pareto | Un botón lleno por bloque: la acción más usada. |
| 15 Parkinson | Valores ya puestos y «Guardar» siempre a la vista; sin cambios. |
| 16 Pico y final | Cierre propio al terminar lo de hoy y «Semana al día». |
| 17 Postel | Sin cambios: fechas, códigos de país y etiquetas ya aceptan varias formas. |
| 18 Posición serial | En Datos, primero el estado de la copia y al final pasar a otro equipo. |
| 19 Tesler | Sin cambios: la app ya calcula avisos, emparejamientos y color de la tinta. |
| 20 von Restorff | Solo destaca lo vencido y la próxima clase; «Activar» pasa a tonal. |
| 21 Zeigarnik | Lo empezado se ve: subtareas 1/3 con barra y pendientes en la cabecera. |

**Quedan igual a propósito:** «Añadida: hoy», el botón flotante del historial de Estudio y los ⋮ de 36 px (con área de toque de 44).

## Apartado por apartado: Horario (22 dic 2026)
Comprobado en PC (1366 × 768) y teléfono (390 × 844), en claro y oscuro, con datos de prueba: 23 pantallas en cada combinación, más eliminar y deshacer, aviso de cruce, hora de fin propuesta y primera clase desde un horario vacío.

| Dónde | Antes | Ahora | Ley |
|---|---|---|---|
| Cabecera | «8 clases por semana» | «8 clases · 14 h 30 min/sem» | Pareto |
| Resumen del día | Solo la clase actual; mucho espacio vacío en PC | «Después», con lo que sigue; «Unirse» en la clase virtual; tocarla abre su materia | Zeigarnik, Fitts |
| Tarjetas | Estado distinto en Semana y en Día | Una etiqueta: En curso, Próxima, Terminada | Similitud |
| Días sin clases | «0 clases» y un botón que decía «Sin clases» | «Libre» y «Agregar clase» | Occam |
| Menú ⋮ | Semana: sin «Unirse» ni archivos | El mismo orden: usar, editar y, al final, eliminar | Posición serial |
| Días en la ficha | Fichas en dos filas al crear, otra pieza al editar | Una fila de siete casillas, la misma en los dos casos | Jacob, Similitud |
| Horas | Se escribían las dos; el cruce se sabía al guardar | El fin se propone y el cruce se avisa al momento | Tesler, Postel |
| Sin materias | «Créalas primero en la pestaña Materias» | Se crea ahí mismo con el nombre | Gradiente de objetivo |
| Docente en la ficha | «Sin docente asignado» aunque la tarjeta mostraba al titular | Dice quién es el titular | Similitud |
| Eliminar | Sin aviso y sin vuelta atrás | Aviso con «Deshacer» | Pico y final |
| Horario vacío | Una semana en blanco | «Arma tu horario», con dos caminos | Hick |
| Compartir | Extensiones como `.agschedule` | Texto llano | Occam |
| Clima apagado | Un interruptor suelto | Para qué sirve y un botón | Pico y final |
| Clima, próximos días | Mínima y máxima en números | Barra con la misma escala para todos los días | Prägnanz |

## Apartado por apartado: Agenda (22 dic 2026)
Comprobado en PC (1366 × 768) y teléfono (390 × 844), en claro y oscuro, con datos de prueba: lista, día, mes, menús, ficha y formulario. Además: pasar a mañana, eliminar una fecha o toda la serie, deshacer cada cosa, próxima clase como fecha y agenda vacía. No se probó en la app de Windows.

| Dónde | Antes | Ahora | Ley |
|---|---|---|---|
| Menú ⋮ de lo vencido o de hoy | Para moverlo había que abrir el formulario | «Pasar a mañana», con «Deshacer» | Pareto, Fitts |
| Eliminar | «No se puede deshacer» | Se confirma con su fecha y se puede deshacer, también una serie entera | Pico y final |
| Menú de la ficha | Solo «Compartir» y «Eliminar», sin decir de qué | El nombre arriba y el mismo orden que en la tarjeta | Similitud |
| Calendario plegado | Solo la semana de hoy; para ver otra, abrir el mes | Flechas de semana | Jacob |
| «Hoy» en el calendario | Siempre visible; cortaba «Diciembre 20…» | Solo cuando hoy no se ve | Occam |
| Leyenda | Cuatro marcas siempre | Solo las que hay a la vista | Occam |
| Día libre en oscuro | Rojo intenso, como un error | Rojo suave | von Restorff |
| «Esta semana» | El examen era solo texto | Abre su ficha | Fitts |
| Días sin clases | «0 clases» | «Sin clases», igual en la lista y en el día | Occam |
| Tarjeta dentro del día | Repetía la fecha y la hora de al lado | Solo lo que falta: aviso y lugar; más ancho para el título en el teléfono | Occam |
| Aviso en la tarjeta | «Aviso 1 día antes» aunque ya hubiera pasado | Solo si todavía va a llegar | Occam |
| Agenda vacía | Un botón general | Tarea, Examen o Recordatorio, y el formulario se abre en ese tipo | Hick |
| Filtro sin nada | Invitaba a añadir | «Ver todo» | Hick |
| Nuevo con un filtro puesto | Siempre empezaba en «Tarea» | Empieza en el tipo que estás viendo | Tesler |
| Formulario: orden | Tipo aparte y las notas al final, tras los avisos | Qué y cuándo juntos; luego materia, pasos y notas; al final, avisos y repetición | Región común, Pareto |
| Formulario: fecha | Solo el calendario | Hoy, Mañana y «Próxima clase» de la materia, con su hora | Tesler |
| Formulario: avisos | Una tarea para hoy con «1 día antes» no avisaba y nadie lo decía | Lo advierte al momento | Postel |
| Formulario: pasos | El último paso escrito se perdía sin tocar «+» | Se guarda | Postel |
| Avisos de repaso | Fichas propias en negro | `ChoiceChip`, como el resto | Similitud |
| Grabar la voz | Solo el contador | Barra con lo que queda de los 10 s | Gradiente de objetivo |
| Mis grabaciones | «Borrar»; la elegida, solo con fondo | «Eliminar»; la elegida, con ✓ y borde | Similitud |
| «Próximos en tu agenda» (Horario) | Completar por error no tenía vuelta atrás | «Deshacer», como en la Agenda | Pico y final |

**Quedan igual a propósito:** «Añadida: hoy», y hoy siempre arriba aunque haya cosas vencidas (la cabecera lleva a ellas con un toque).
