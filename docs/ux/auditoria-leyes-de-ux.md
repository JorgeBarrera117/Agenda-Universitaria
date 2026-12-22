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
| Región común | ✅ | Tarjetas por grupo en Ajustes, en las fichas y en los formularios. |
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
- **Sala Local:** resuelto. «Pasar todos mis datos a otro dispositivo» ya va en su propia tarjeta.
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

## Apartado por apartado: Materias y Docentes (22 dic 2026)
Comprobado en PC (1366 × 768) y teléfono (390 × 844), en claro y oscuro, con datos de prueba: listas, menús, fichas, formularios, archivos, historial y pantallas vacías. Además, 31 comprobaciones de uso: eliminar y deshacer dejando los datos idénticos, lo escrito a medias, cambio de docente, búsqueda y volver desde la Agenda. No se probó en la app de Windows.

| Dónde | Antes | Ahora | Ley |
|---|---|---|---|
| Orden de las materias | El de su identificador interno | Alfabético; el historial, del semestre más reciente al más antiguo | Jacob, Posición serial |
| Tarjeta de materia | No decía si había algo pendiente | «2 pendientes · 2 apuntes · 1 archivo» | Zeigarnik |
| Materia sin clases | Siete píldoras vacías | «Sin clases en el horario» y «Programar» | Occam, Gradiente de objetivo |
| «Próxima clase» | Se quedaba atrás con la pantalla abierta y no seguía el formato de 12 horas | Al minuto y en el formato elegido; también en la ficha | Pareto |
| Eliminar materia o docente | «No se puede deshacer» | Dice cuántas clases y apuntes se van y qué se conserva, y se puede deshacer | Pico y final |
| Menú ⋮ | Archivos, apuntes, compartir, editar | Usar (apuntes, archivos, estudiar), editar, compartir y, al final, eliminar; con su nombre arriba también en las fichas | Posición serial, Similitud |
| Ficha: pendientes | Debajo del horario, sin poder abrirse; al completar uno desaparecía sin más | Lo primero; se abren en la Agenda y se vuelve a la ficha; completar se deshace | Zeigarnik, Fitts |
| Ficha: «Apuntes (0)» | Llevaba a una lista vacía | «Tomar apunte» | Gradiente de objetivo |
| Ficha archivada | Solo se recuperaba desde la tarjeta | «Mover a en curso» también en su menú | Similitud |
| Archivos de la materia | Dos botones por fila; la papelera borraba al tocarla, sin preguntar | Tocar abre, el resto en ⋮, eliminar se confirma y se deshace; varios a la vez; enlace sin nombre | Jacob, Fitts, Postel |
| Formularios: orden | Datos curriculares antes que el docente; el cubículo lejos de las asesorías | Lo obligatorio, con quién y, al final, lo opcional; cubículo junto a asesorías | Región común, Proximidad |
| Formularios: a medias | El docente, la materia o el horario escritos sin tocar su botón se perdían | Se guardan | Postel |
| Formularios: avisos | Nada decía que la materia ya existía o ya tenía docente | Lo advierte al escribir, sin impedirlo | Postel |
| Color de lo nuevo | Siempre el primero de la paleta: todas iguales | El primero que nadie usa | von Restorff |
| Docente sin materias que elegir | «Primero registra materias en la pestaña Materias» | Se crea ahí mismo con el nombre | Gradiente de objetivo |
| Días de asesoría | Círculos con la inicial, llenos de tinta | Las casillas de «Nueva clase», con ✓ | Similitud |
| Tarjeta de docente | Otro tamaño de letra, relleno y esquina que la de materia | La misma tarjeta | Similitud |
| Docente sin contacto | Tarjeta sin ninguna acción | «Sin teléfono ni correo» y «Agregar» | Zeigarnik |
| Buscar docentes | «garcia» no encontraba a «García» | Sin tildes, por materia y por teléfono con o sin espacios | Postel |
| Asesorías | Una lista que solo se leía, con dos formas de cerrar | Cada docente abre su ficha | Fitts, Occam |
| Pantallas vacías | Un botón | Agregar o importar; sin docentes no hay buscador | Hick |

Error encontrado: al elegir «Sin docente asignado», la materia seguía en la lista del docente anterior y su tarjeta lo seguía mostrando. Corregido en `subjectRepository.update`.

## Apartado por apartado: Biblioteca (22 dic 2026)
Comprobado en PC (1366 × 768) y teléfono (390 × 844), en claro y oscuro, con datos de prueba: buscar, filtrar, ordenar, cambiar nombre y materia, eliminar y deshacer un apunte con fotos y notas de voz, agregar varios archivos, enlaces y listas vacías. No se probó en la app de Windows.

| Dónde | Antes | Ahora | Ley |
|---|---|---|---|
| Buscar «#etiqueta» | El campo lo sugería, pero no encontraba nada | Busca en las etiquetas y, al escribir «#», las propone | Postel, Gradiente de objetivo |
| Buscar apuntes | Miraba el código interno («strong» los encontraba todos) y exigía tildes | Busca en lo que se lee, en la materia y sin tildes | Postel |
| Filtros | Todas las materias, también las vacías | Solo las que tienen apuntes o archivos, por orden alfabético; en Archivos, también «Fotos», «Otros» y «Sin materia» | Hick |
| Orden y vista | Se perdían al cerrar; «Modificación», «Fecha» | Se recuerdan; «Editados hace poco», «Creados hace poco» | Tesler, Jacob |
| Eliminar | «No se puede deshacer» en apuntes, fotos y archivos | El diálogo dice qué se va («con 2 fotos y 2 notas de voz») y se puede deshacer | Pico y final |
| Menú ⋮ del apunte | Solo cambiaba el nombre | Nombre, materia y etiquetas sin abrirlo, con «Deshacer» | Pareto |
| Menú ⋮ del archivo | Sin cambiar nombre; un enlace se «quitaba» sin preguntar | «Cambiar nombre» conserva la terminación; un solo verbo, «Eliminar» | Similitud, Tesler |
| Tarjeta del archivo | Nombre a 12 px y una etiqueta que repetía el tipo | Nombre legible, «PDF · 825 KB · Hoy» en un renglón, y la tarjeta entera lo abre | Occam, Fitts |
| Tarjeta del apunte en PC | Un recuadro casi vacío | La altura de su texto | Prägnanz |
| Agregar archivo | De uno en uno, en la primera materia de la lista | Varios a la vez, en la materia del filtro o la que se elija; «Sin materia» también vale | Tesler, Postel |
| Agregar enlace | Nombre obligatorio y atajos que escribían media dirección | Basta la dirección; los atajos abren Google Drive, OneDrive, Notion o Dropbox para copiarla | Postel |
| Ficha del archivo | Rutas de Android también en Windows y en el navegador | Solo en Android | Occam |
| Copiar texto de un apunte | Todo en un renglón | Con sus párrafos, viñetas y casillas | Postel |
| Listas vacías | Buscador y filtros sin nada que buscar | Un mensaje y el botón para empezar | Hick |

## Apartado por apartado: Estudio (22 dic 2026)
Comprobado en PC (1366 × 768) y teléfono (390 × 844), en claro y oscuro, con datos de prueba: terminar antes, reiniciar y saltar con su «Deshacer», fin de fase desde otro apartado, ritmo propio con ocho sesiones, y agregar, editar y eliminar sesiones. El aviso del sistema se probó simulado. No se probó en la app de Windows.

| Dónde | Antes | Ahora | Ley |
|---|---|---|---|
| Cabecera | Una frase fija que explicaba el apartado | «Hoy llevas 25 min» | Pareto |
| Reloj | Solo los minutos | Debajo, «Hasta las 10:45», «En pausa» o «Sesión 2 de 4» | Zeigarnik, Parkinson |
| Tu ciclo | Las sesiones hechas solo se veían más pálidas | Llevan ✓, el descanso largo dice sus minutos y arriba lees cuántas faltan | Gradiente de objetivo, von Restorff |
| Terminar, saltar o reiniciar | Un toque por error perdía el ciclo sin decir nada | Dice cuánto se guardó y se puede deshacer: el reloj vuelve a donde estaba | Pico y final |
| Fin de una fase | «Toca ▶…», aunque estuvieras en otro apartado | El aviso trae «Empezar»; con la ventana tapada, en Windows y en el navegador avisa también el sistema | Doherty, Fitts |
| Palabras | «Pausa» era a la vez detener el reloj y descansar | «Descanso» para descansar y «pausar» para el reloj | Similitud |
| Botón del descanso | Blanco sobre verde, contraste 2,9 | Tinta oscura | Estética y usabilidad |
| Ritmo | «Deep Work» y nombres sin sus minutos | «Rápido 15 + 3», «Clásico 25 + 5» y «Profundo 50 + 10»; los interruptores, a la vista | Hick, Miller |
| − y + de los minutos | De uno en uno, botones de 40 px | De cinco en cinco, botones de 44 px | Fitts, Tesler |
| Materia | En el orden en que se crearon, con el código cortado | Por orden alfabético | Miller |
| Esta semana | Hasta ocho materias, sin poder tocarlas | Las cuatro principales; tocar una abre sus sesiones | Miller, Pareto |
| Registro | Solo borrar | Agregar lo estudiado sin el temporizador, corregir la materia o la hora y eliminar, todo con «Deshacer» | Postel, Tesler |
| Fila del registro | «Concentración» en todas y siempre en 24 h | De qué hora a qué hora, según tu formato de 12 o 24 h | Occam |
| Materia eliminada | Sus sesiones salían en otro renglón «Sin materia» | Un solo «Sin materia» | Prägnanz |
| Sonidos | Primero Horario y Agenda; si estaba apagado, mandaba a otro menú | Abierto desde Estudio, van primero los suyos; «Activar» ahí mismo | Posición serial, Fitts |

## Apartado por apartado: Sala Local (22 dic 2026)
Comprobado en PC (1366 × 768) y teléfono (390 × 844), en claro y oscuro, con salas simuladas en el navegador de desarrollo: entrar con y sin PIN correcto, esperar, volver sin PIN, perder la conexión, retirar a alguien y dejar que vuelva, enviar algo elegido antes, borradores, chat privado y cierre. **Sin probar todavía entre dispositivos reales** (wifi, Bluetooth y código QR): el transporte no cambió.

| Dónde | Antes | Ahora | Ley |
|---|---|---|---|
| Salas en esta red | «Buscando en tu wifi…» sin fin si no había ninguna; solo el botón «Entrar» respondía | A los pocos segundos dice qué hacer; toda la fila entra | Fitts, Doherty |
| Compañeros guardados | Con su sala en la red, decía «no tiene una sala cerca» | El punto verde y el toque reconocen salas en la red y por Bluetooth | Jakob |
| PIN | El error salía lejos, al final de la tarjeta | Justo debajo del campo, que ya tiene el foco; Intro entra | Proximidad, Doherty |
| Dirección a mano | Siempre desplegada en el PC | Plegada; al pegar la invitación entera se llenan la dirección y el PIN | Hick, Postel |
| Crear sala | Nombre fijo y opciones que había que repetir | Sugiere la materia que tienes ahora y recuerda tus opciones | Tesler, Parkinson |
| Lo elegido para compartir | Al llegar a la recepción no se decía nada | «Se envía cuando entres a una sala» y, dentro, «Enviar» | Zeigarnik |
| Quien espera para entrar | Debajo del código QR, con nombres cortados; en el teléfono, solo un número | Va primero, con «Aceptar a las 2 personas»; en el teléfono, un aviso sobre la conversación | Posición serial, von Restorff |
| Invitar | Solo se podía copiar la dirección, sin el PIN | Código y PIN juntos, y «Copiar invitación» lleva todo | Occam, Pareto |
| Participantes | Hasta tres botones por persona | Tocar la fila escribe en privado; lo demás, en ⋮ | Hick, Similitud |
| Retirar a alguien | No había vuelta atrás mientras la sala siguiera abierta | El aviso trae «Dejar que vuelva» | Pico y final |
| Controles del anfitrión | Seis interruptores seguidos | En dos grupos, «Entrada» y «Conversación»; se apagan los que no aplican | Miller, Región común |
| Conversación | Nombres y horas sueltos sobre el papel tapiz, repetidos en cada mensaje | Todo dentro de la burbuja; los mensajes seguidos se agrupan | Región común, Proximidad |
| Mensajes nuevos al leer arriba | No se notaban | Botón «2 nuevos» para bajar | Zeigarnik, Fitts |
| Escribir | Salir de la pantalla borraba lo escrito; los enlaces no se podían tocar | El borrador se conserva mientras dure la sala y los enlaces se abren | Tesler, Jakob |
| Chat privado en el teléfono | Se salía por la derecha y cortaba el botón de enviar | Cabe entero | Prägnanz |
| Compartir algo | Tipos vacíos que llevaban a una lista vacía; fechas «2026-12-24» | Dice cuántos tienes; los vacíos, apagados con su motivo; «jue 24 dic», primero lo que viene | Hick, Posición serial |
| Cerrar o salir | Un texto general | Cuántas personas salen y cuántos elementos no guardaste | Pico y final |
| Final de la sala | «La sala terminó» casi siempre, también si salías tú | Dice el motivo; si se perdió la conexión, «Volver a entrar»; si sales tú, vuelves directo | Pico y final |
| Iniciales de las personas | Contraste de 3,98 en algunos colores | 4,5 o más en los ocho | Estética y usabilidad |

## Apartado por apartado: Notificaciones (22 dic 2026)
La campana (menú en PC, pantalla en el teléfono), Ajustes → Notificaciones y avisos, y los sonidos. Comprobado en PC (1366 × 768) y teléfono (390 × 844), en claro y oscuro, en el navegador de desarrollo: permiso concedido, por pedir y bloqueado, encender y apagar, resolver pendientes y deshacer, formato de 12 horas, sin datos y cambio de tonos. En la app de escritorio (modo desarrollo, perfil temporal), el aviso de prueba y el de una clase salieron a su hora. **Sin probar todavía con el `.exe` compilado.**

| Dónde | Antes | Ahora | Ley |
|---|---|---|---|
| Qué se ve al abrir | De golpe, todo lo que iba a sonar en 7 días | Los avisos de hoy, según van llegando; los de otros días, en «Historial» ([ADR 054](../decisions/adr/ADR_054_Avisos_que_Llegan_e_Historial.md)) | Jakob, Hick |
| Avisos de clase | Cada clase ocupaba dos filas («En 15 min…» y «¡Comienza la clase…!») | Una fila por clase, que se actualiza al empezar | Miller, Proximidad |
| Resumen del día | Contaba solo las clases y llevaba al Horario | Cuenta también la agenda y abre una hoja con todo el día: qué queda, clima, clases, agenda, vencidas, campus, estudio y mañana | Tesler, Región común |
| Texto de cada fila | Frases largas cortadas con «…» | Hora, aula y materia, enteras | Prägnanz, Occam |
| Fechas | «Es mañana» debajo de «Viernes 25»: hablaba desde el día del aviso | La fecha, vista desde hoy: «Examen: jue 24 dic, 08:00» | Postel |
| Historial | No había | Los tres días más recientes y «Ver N días más»; se guarda 30 días | Hick, Pareto |
| Tarea vencida | Había que abrir su ficha para resolverla | «Hecha» y «Pasar a mañana» en la misma fila, con «Deshacer» | Zeigarnik, Fitts |
| Cabecera | «Próximos 7 días», siempre igual | «Próximo aviso: mañana, 07:00», apagadas o sin permiso | Pareto |
| Menú de PC | El engranaje y, abajo, otro enlace al mismo sitio | Solo el engranaje | Occam |
| Notificaciones apagadas | «Actívalas para ver lo que te avisará» | Dice que no llegará nada nuevo y da el botón para encenderlas | Fitts |
| Sin nada que avisar | «No hay avisos en los próximos 7 días» en cualquier caso | Dice qué falta (clases, actividades o elegir cuándo) y te lleva | Tesler |
| Permiso bloqueado | «Pedir permiso», que no hacía nada si el navegador ya lo había bloqueado | Explica que se cambia en el candado; al volver con el permiso, el aviso se quita solo | Postel |
| Avisos en el navegador | Prometía avisar antes de cada clase, y un navegador no puede | Lo dice y remite a la app de Windows o de Android | Jakob |
| Interruptor general | Se llamaba «Recordatorios de clases» y apagaba también los de la agenda | «Notificaciones» | Similitud |
| Cuándo avisarte | «Sonido» mezclado con los momentos | Los momentos por un lado y «Sonido» en su tarjeta, con su interruptor | Región común |
| Efecto de cada opción | Había que esperar a la próxima clase | «Así te avisará», con una clase tuya, cambia al momento | Doherty |
| Aviso de prueba | Decía siempre «15 minutos antes» | Dice lo que elegiste | Postel |
| Elegir un tono | Tres pasos desde Ajustes; tocar uno no lo hacía sonar | Horario y Agenda abren su lista directo, en el tono puesto, y al elegirlo suena | Fitts, Jakob |
| Lista de tonos | Nombres cortados en PC y sugerencias para Estudio aunque eligieras el del Horario | Nombres enteros; «Sugerido» solo donde toca y los timbres primero | Hick, Posición serial |
| Dos secciones con el mismo tono | Se intercambiaban sin decirlo después | Un aviso dice cuál cambió y se puede deshacer | Pico y final |
| Menú de Ajustes | «Activas» aunque faltara el permiso | «Sin permiso», resaltado | von Restorff |
| Guardar en Ajustes (Windows) | Enviaba por un momento la lista sin los avisos de la agenda | Siempre la lista completa | — |

## Apartado por apartado: Ajustes (22 dic 2026)
El menú y sus 15 páginas (Notificaciones tiene su propia sección, arriba). Comprobado en PC (1366 × 768) y teléfono (390 × 844), en claro y oscuro, en el navegador de desarrollo: buscar, restaurar un archivo dañado, uno ajeno y volver con la copia previa, activar, cambiar y quitar el PIN, deshacer colores y papel tapiz, y cerrar el semestre hasta el nombre. En la app de escritorio (modo desarrollo, perfil temporal) se revisaron Campus, General, Datos, Bloqueo y Permisos. Con el `.exe` compilado y un perfil temporal: los datos de la 1.7.11.32 se conservan, restaurar guarda antes la copia en Respaldos y la recupera, y el PIN se pide al reabrir. **Sin probar todavía:** el instalador.

| Dónde | Antes | Ahora | Ley |
|---|---|---|---|
| Restaurar una copia | Reemplazaba todo nada más elegir el archivo | Compara la copia con lo que tienes, guarda antes una copia de lo actual y pide confirmar | Postel, Pico y final |
| Código de recuperación del PIN | «Atrás» lo cerraba y se perdía para siempre | Pregunta antes de cerrarse; con el PIN se crea otro | Postel |
| Pasos del PIN | Ocupaban la página y «Atrás» salía de ella | En una ventana: «Atrás» cierra el paso. Tras varios fallos cuenta los segundos | Jakob |
| Encontrar una opción | Había que saber en qué página estaba | Buscador con sinónimos («letra», «fondo», «huella») | Hick |
| Filas del menú | «51 KB» en Datos y nada en Campus | «Sin copia», «Última copia: ayer», «Sin conectar» | Pareto, von Restorff |
| Cambiar colores o fondo | Un toque y se perdía lo tuyo, también la foto | «Deshacer» en el aviso | Postel |
| Menús | Cuatro tarjetas y dos rótulos, sin ver el resultado | Dos bloques, cada uno con su vista previa al momento | Doherty, Región común |
| Nombre del color elegido | Una etiqueta en la cabecera dejaba la explicación en cinco líneas estrechas | Debajo de los círculos | Proximidad |
| Opciones elegidas | Cinco formas distintas de marcarlas | La ficha común, con ✓ y borde | Similitud |
| Restablecer papel tapiz | Siempre visible | Solo si cambiaste algo | Occam |
| Semestre | «Guardar» apagado junto al campo | Aparece al cambiar el nombre | von Restorff |
| Cerrar el semestre | «Finalizar», «Iniciar ciclo lectivo» y escribir el nombre | Un solo verbo, cuántas materias se archivan y el nombre que sigue a un toque | Tesler, Miller |
| Días visibles | Una regla general | Dice qué día con clases queda fuera del rango | Pareto |
| Campus | Pasos en una lista apretada | Pasos numerados y, conectado, cuántas actividades trajo | Prägnanz |
| Fotografías | Había que elegir para leer qué hacía cada calidad | Las dos, explicadas a la vista | Hick |
| Datos | «Código JSON copiado», «Unexpected end of JSON input» | Frases que dicen qué pasó y qué hacer | Postel |
| Pasar al teléfono | Todos los botones con el color de «elegido» | Neutros, con flecha | Similitud |
| Permisos | El botón estrechaba la explicación en el teléfono | El botón va debajo y lo que falta, primero | Fitts, Posición serial |
| Novedades | Una etiqueta en cada línea y texto suelto sobre el papel tapiz | Agrupadas por tipo; se ven cinco versiones y el resto al pedirlas | Miller, Región común |
