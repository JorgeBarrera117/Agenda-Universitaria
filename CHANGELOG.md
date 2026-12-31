# 📜 Registro de Cambios (Changelog)

Todos los cambios notables en este proyecto se documentan en este archivo.
El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y este proyecto se adhiere a [Semantic Versioning](https://semver.org/lang/es/).

---

> **Fuente del historial:** cada versión se escribe primero en `src/shared/constants/changelog.ts`
> (Novedades dentro de la app y notas de GitHub Releases). Las secciones de la 1.7.11.11 a la 1.7.10.39
> se generaron a partir de ese archivo; al publicar, añade aquí la entrada nueva con el mismo texto.
> Las versiones 1.7.10.23 a 1.7.10.38 no tienen entrada en este registro: consulta GitHub Releases.

## [1.7.11.37] - 2026-12-30

**Todo más a mano y apuntes a tu gusto**

- **Nuevo:** Buscador general en la computadora: con «Ctrl + K» encuentras materias, docentes, tareas, apuntes y archivos desde cualquier pantalla.
- **Nuevo:** Atajos en la computadora: «Alt + 1» a «Alt + 5» cambian de apartado, «Alt + N» crea algo nuevo, «Esc» vuelve atrás y el clic derecho abre el menú de cada tarjeta.
- **Nuevo:** En la computadora, al tocar una clase, una tarea o un archivo, su ficha se abre a un lado y no pierdes de vista la lista.
- **Nuevo:** Horario: mira tu semana por horas, además de por tarjetas.
- **Nuevo:** Apuntes: arrastra una foto a la izquierda, a la derecha o al centro. Con «Texto al lado» eliges si el texto la rodea.
- **Nuevo:** Apuntes: haz un diagrama con cuadros, óvalos, rombos y notas, y únelos con líneas o flechas que los siguen al moverlos.
- **Nuevo:** Apuntes: cambia el ancho de las columnas y el alto de las filas arrastrando sus bordes, y mueve la tabla entera a cualquier lugar de la hoja.
- **Nuevo:** Apuntes: «Todas las opciones» te enseña cada herramienta con su nombre. Escribe lo que quieres hacer («poner foto», «tabla», «negrilla») y te lleva a ella.
- **Nuevo:** Apuntes: pon hasta ocho opciones en «Favoritas». Ahí mismo están las últimas que usaste.
- **Nuevo:** «Importar» ahora también lee códigos QR, en Materias, Docentes, Apuntes y Archivos. Antes solo abría archivos.
- **Nuevo:** Mi perfil: 63 adornos para tu foto, por temas (ninjas, piratas, magia, poder…). Pon uno encima y otro detrás, y míralos en tu foto antes de elegir.
- **Mejora:** En la computadora, el buscador, los filtros y los datos de cada apartado van dentro de la cabecera, que queda fija al bajar.
- **Mejora:** Donde sale el nombre de una materia, va delante su ícono con su color, el que tú elegiste.
- **Mejora:** Las fichas de clases, tareas, materias, docentes, archivos y apuntes se leen de un vistazo: cada dato con su ícono, su nombre y el texto completo, más grande.
- **Mejora:** Buscadores, botones, filtros y tarjetas van alineados, y los nombres se cortan menos.
- **Mejora:** Anotar algo en la agenda es más rápido: empiezas a escribir el título al abrir, y lo menos usado está en «Más opciones».
- **Mejora:** La Agenda escribe cada fecha una sola vez, y «Resumen de hoy» muestra solo lo que tienes.
- **Mejora:** Apuntes: en la barra se ven más opciones a la vez, cada botón dice para qué sirve y, si está en gris, por qué no se puede usar.
- **Mejora:** Apuntes: «Tabla» tiene menos botones, y puedes unir una celda con la de al lado, la de arriba o la de abajo.
- **Mejora:** Estudio: «Esta semana» dice cuánto estudiaste cada día sin abrir otra ventana, y «Agregar sesión» está en la cabecera.
- **Mejora:** En las fichas, las notas largas se pliegan con «Ver todo» y los enlaces que escribiste se pueden tocar.
- **Mejora:** Los códigos QR salen más grandes, para leerlos a la primera, y «Compartir» se explica con menos palabras.
- **Mejora:** Ajustes resalta solo lo que necesita tu atención, y los permisos opcionales ya no cuentan como pendientes.
- **Corrección:** Los días libres de tu agenda cuentan en todas partes: ese día el Horario dice «Día libre», la próxima clase es la del siguiente día con clases, y no se avisa de lluvia para clases que no hay.
- **Corrección:** Unas vacaciones que ya empezaron salían en la Agenda con la fecha de su primer día. Ahora están en «Hoy» y dicen hasta cuándo duran.
- **Corrección:** Apuntes: el tamaño de letra de la barra es el que se ve, también en los títulos.
- **Corrección:** Apuntes: en la vista de hoja, una foto a un lado podía meterse en el margen o dejar una hoja vacía. Al exportar a Word, el texto ya rodea las fotos.
- **Corrección:** En Clima, «Ahora» podía mostrar dos temperaturas distintas en la misma pantalla.

## [1.7.11.36] - 2026-12-22

**Cambiar de apartado ahora es inmediato**

- **Mejora:** Los apartados y las pantallas aparecen al instante, aunque tengas muchas actividades. Quitamos la animación circular al abrir pantallas, que hacía esperar.
- **Corrección:** Si tocabas dos apartados seguidos, la barra a veces ignoraba el segundo toque. Ya responde siempre.
- **Mejora:** La Agenda ya no se traba al abrirla cuando tienes muchas actividades.

## [1.7.11.35] - 2026-12-22

**La agenda va más ligera en la computadora**

- **Mejora:** La nieve de Navidad y los fuegos de Año Nuevo se ven igual, pero ya casi no cargan la computadora. Si notabas lenta la agenda en estas fechas, era por eso.
- **Mejora:** La decoración de temporada se detiene cuando usas otra ventana o hay algo abierto encima, y no aparece mientras escribes un apunte.
- **Mejora:** En computadoras con pocos recursos, el Modo Ultra Fluidez se activa solo y te avisa una vez. Puedes apagarlo en Ajustes → Apariencia.

## [1.7.11.34] - 2026-12-22

**El clima en tu Horario y tu voz en los avisos**

- **Nuevo:** El clima de tu ciudad en la cabecera del Horario y el pronóstico de cada día. Al tocarlo ves las próximas 24 horas, la semana y el tiempo a la hora de tus clases.
- **Nuevo:** El resumen del día incluye el clima y te dice si conviene llevar paraguas a una clase.
- **Nuevo:** Graba tu voz para el aviso de una actividad, por ejemplo un saludo de cumpleaños. En Windows suena al llegar el aviso; en el navegador puedes grabarla y llevarla en tu copia.
- **Nuevo:** En Windows, el clima también aparece al pasar el ratón por el ícono de la agenda, junto al reloj.
- **Nuevo:** Si el campus no se está actualizando solo, porque falta el enlace o porque dejó de funcionar, te lo dicen Ajustes, Agenda → Campus y la campana.
- **Mejora:** Las versiones nuevas quedan fijadas en la campana. En Windows se descargan mientras usas la agenda y te avisa cuando están listas para instalar.
- **Mejora:** Horario, a fondo: cada clase dice si ya terminó, está en curso o es la próxima, ves lo que sigue después y entras a la reunión con un toque. Desde Semana también puedes unirte y abrir los archivos.
- **Mejora:** Crear una clase es más rápido: la hora de fin se propone sola, te avisa si se cruza con otra y puedes crear la materia ahí mismo.
- **Mejora:** Agenda, a fondo: con «Pasar a mañana» mueves lo que no alcanzaste, y al elegir la materia te propone la fecha de su próxima clase.
- **Mejora:** En el calendario puedes pasar de semana sin abrir el mes, y tocar el examen de «Esta semana» abre su ficha.
- **Mejora:** Al anotar algo, lo principal va junto arriba, y te avisa si los avisos que elegiste ya pasaron para esa fecha.
- **Mejora:** Materias, a fondo: las tarjetas van por orden alfabético y dicen cuántos pendientes tienes. En su ficha ves primero lo que tiene fecha límite, y tocarlo lo abre en la Agenda.
- **Mejora:** Al crear una materia o un docente basta el nombre: cada uno sale con un color distinto, te avisa si ya existe y desde ahí mismo creas la materia o el docente que falte.
- **Mejora:** Docentes, a fondo: los encuentras sin escribir tildes, por materia o por teléfono, y en «Asesorías» tocas a uno para abrir su ficha.
- **Mejora:** Los archivos de cada materia tienen una lista más clara: tocas para abrir, y puedes compartirlos o agregar varios a la vez.
- **Mejora:** Biblioteca, a fondo: buscas apuntes y archivos sin escribir tildes y por materia; en Apuntes, al escribir «#» te propone tus etiquetas.
- **Mejora:** Cambia el nombre, la materia o las etiquetas de un apunte sin abrirlo, y el nombre de un archivo desde su menú.
- **Mejora:** Agrega varios archivos a la vez, también fotos, con materia o sin ella. Para guardar un enlace basta pegar la dirección.
- **Mejora:** Estudio, a fondo: el reloj dice a qué hora terminas y cuántas sesiones faltan para el descanso largo. Si cortas una sesión o reinicias el ciclo por error, toca «Deshacer».
- **Mejora:** Al terminar una sesión empiezas el descanso desde el mismo aviso, estés donde estés. Si tienes otra ventana delante, en Windows y en el navegador te llega también un aviso del sistema.
- **Mejora:** En el registro de estudio puedes agregar lo que estudiaste sin el temporizador y corregir la materia, la hora o los minutos de una sesión.
- **Mejora:** Sala Local, a fondo: quien quiere entrar aparece primero, invitas con un solo mensaje y, al pegarlo, se llenan la dirección y el PIN.
- **Mejora:** Al crear una sala te sugiere el nombre de la clase que tienes ahora y recuerda tus opciones. Si retiras a alguien por error, puedes dejar que vuelva.
- **Mejora:** En la conversación, los mensajes seguidos van juntos, los enlaces se abren al tocarlos y un botón te avisa de los nuevos. Lo que estabas escribiendo no se pierde si sales a mirar tu agenda.
- **Mejora:** La campana ahora se llena a medida que llegan los avisos de tus clases, tu agenda y el campus. Los de otros días quedan en «Historial» durante 30 días.
- **Mejora:** Toca «Resumen de hoy» y verás todo tu día junto: qué te queda, el clima, tus clases, tu agenda, lo vencido, el campus, lo que estudiaste y lo de mañana. Su aviso ahora también cuenta tus actividades.
- **Mejora:** Desde la campana marcas como hecha una tarea vencida o la pasas a mañana.
- **Mejora:** En Ajustes ves cómo te llegará el aviso de una clase tuya mientras eliges cuándo, y al tocar un tono lo escuchas.
- **Mejora:** Si falta el permiso para avisar, la agenda te explica cómo darlo. En el navegador te dice qué avisos no pueden sonar.
- **Mejora:** Ajustes, a fondo: un buscador encuentra cualquier opción aunque la llames de otra forma («letra», «fondo», «huella»), y el menú te dice si te falta una copia o si tu campus está conectado.
- **Mejora:** Al elegir el color y la forma de los menús ves cómo quedan en el momento. Si no te gusta un perfil de colores o quitas tu foto de fondo, toca «Deshacer».
- **Mejora:** Al cerrar el semestre te propone el nombre del que sigue, y si perdiste el código de recuperación de tu PIN puedes crear otro.
- **Mejora:** Las novedades de cada versión van agrupadas: lo nuevo, las mejoras y las correcciones.
- **Mejora:** Si eliminas por error una clase, algo de la agenda, una materia, un docente, un apunte, una foto, un archivo o una sesión de estudio, toca «Deshacer» y vuelve tal como estaba.
- **Mejora:** Un repaso visual de toda la app: lo que eliges se ve igual en todas partes, con su ✓ y su borde, y los íconos de las materias se leen bien sobre cualquier color.
- **Mejora:** Las cabeceras muestran datos útiles, como tus clases por semana o cuánto ocupan tus archivos, y Docentes, Apuntes y Archivos comparten la misma barra para buscar y ordenar.
- **Mejora:** Ves cuánto avanzas: barra en las subtareas, lo que falta de la semana y un aviso cuando terminas todo lo de hoy.
- **Mejora:** En modo oscuro, los menús de arriba y de abajo se leen mejor. En Ajustes, las copias de seguridad y los permisos son más fáciles de entender.
- **Corrección:** En Apuntes, «Todos» muestra siempre el total, también con un filtro puesto.
- **Corrección:** Un paso escrito en una tarea ya no se pierde si guardas sin tocar «+», y las tarjetas de la agenda respetan el formato de 12 horas.
- **Corrección:** Si dejas una materia «Sin docente asignado», ya no sigue apareciendo con el docente anterior.
- **Corrección:** Buscar una #etiqueta en Apuntes ya la encuentra, y «Copiar texto» conserva los párrafos y las listas.
- **Corrección:** En el teléfono, el chat privado de la Sala Local ya no se sale de la pantalla, y tocar a un compañero guardado encuentra su sala en la misma red.
- **Corrección:** En la campana, las fechas de tus actividades se leen desde hoy: ya no dice «mañana» en un aviso de otro día.
- **Corrección:** Restaurar una copia ya no reemplaza tus datos sin preguntar: antes ves qué trae la copia y qué tienes ahora, y se guarda una copia de lo actual por si te equivocas de archivo.
- **Corrección:** El código de recuperación del PIN ya no se pierde si tocas «Atrás» mientras se muestra.
- **Corrección:** El aviso de prueba ya respeta con cuánta anticipación elegiste que te avise.

## [1.7.11.33] - 2026-12-21

**Lista para la nueva app de Android**

- **Mejora:** En Android, la Agenda ya reconoce la nueva app nativa que viene en camino: cuando se publique, te avisará y la instalará encima, sin que pierdas tus datos ni tus ajustes.

## [1.7.11.32] - 2026-12-19

**Novedades del campus y exámenes que se marcan como rendidos**

- **Nuevo:** Si conectas tu campus virtual, la Agenda tiene un apartado «Campus» que te dice qué actividad es nueva, cuál cambió de fecha (la de antes y la de ahora) y cuál se retiró. La campana de avisos cuenta las que no has leído.
- **Nuevo:** Ahora también puedes completar exámenes, lecciones, foros y recordatorios, no solo tareas. Lo completado deja de avisar y sale de Próximos en tu agenda.
- **Mejora:** Los archivos de la Biblioteca se guardan en la misma base que el resto de tu agenda. Al actualizar se pasan solos, sin que tengas que hacer nada.
- **Mejora:** En la computadora, la hoja para compartir se ve en dos columnas, y puedes moverte con las flechas del teclado entre los apartados del menú.
- **Mejora:** Los mensajes de error y de aviso tienen el mismo aspecto en toda la app y se leen mejor en claro y en oscuro.
- **Corrección:** Con el bloqueo por PIN puesto, ya no se puede llegar con el teclado a la agenda que queda detrás.
- **Corrección:** Al cambiar de apartado ya no se enciman las dos pantallas, y en el teléfono la franja de la hora no parpadea en blanco.
- **Corrección:** La ficha que abriste desde un aviso ya no se vuelve a abrir sola al cerrar Avisos o Ajustes.
- **Corrección:** «Aún no tienes materias» y mensajes parecidos ya no aparecen un instante mientras se cargan tus datos.

## [1.7.11.31] - 2026-12-18

**Enviar y recibir por QR directo entre PC y teléfono**

- **Nuevo:** En Windows ahora puedes tocar «Recibir un elemento del teléfono (mostrar QR)» para recibir un archivo, apunte, evento, materia, docente, enlace o horario desde tu celular sin abrir Sala Local.
- **Nuevo:** En el teléfono ahora tienes «Enviar a mi PC (escanear QR)» al compartir cualquier elemento, y si escaneas el QR de recepción desde «Escanear un código QR» puedes elegir al instante qué enviar.
- **Mejora:** En «Compartir y pasar datos» las opciones Enviar y Recibir toda tu agenda aparecen directamente en un toque, y en Windows se quita el escáner con cámara para mostrar siempre códigos QR.

## [1.7.11.30] - 2026-12-18

**Compartir unificado, QR universal y transición circular**

- **Nuevo:** Hoja inferior unificada «Compartir y pasar datos» desde Horario: escáner QR universal destacado arriba, compartir horario por QR o archivo, Sala Local y transferencia completa entre dispositivos.
- **Nuevo:** En eventos, materias, docentes, apuntes, archivos y enlaces: toca «Compartir» para pasarlos por código QR (al instante sin Wi-Fi si son ligeros, o por red local cifrada por bloques para archivos y apuntes con fotos/audios), enviarlos a la Sala Local o compartirlos por otra app (incluye el formato `.agevent`).
- **Mejora:** Al abrir fichas, formularios, Avisos o Ajustes, la pantalla se expande en círculo desde donde tocaste y se contrae hacia ese mismo punto al volver (con fundido breve en Ultra Fluidez).
- **Mejora:** Tarjetas unificadas en Próximos en tu agenda, Agenda del día, Avisos y la nueva sección «Pendiente en la agenda» dentro de cada materia, con insignia de tipo, casilla táctil más cómoda, alerta visual en vencidas y contador de pasos.
- **Mejora:** Mayor contraste en los botones, barra de escritura y avisos del chat de la Sala Local, además de soporte para compartir eventos de agenda dentro de la sala.

## [1.7.11.29] - 2026-12-16

**Avisos a tu medida y campana de avisos**

- **Nuevo:** Un evento de la agenda puede tener varios avisos (por ejemplo, un día antes y una hora antes), un aviso en el día y la hora que elijas, o «Avisarme cada día» hasta que llegue.
- **Nuevo:** Los eventos pueden repetirse cada día, cada semana, cada 2 semanas o cada mes, y los cumpleaños y recordatorios «cada año» pasan solos al año siguiente.
- **Nuevo:** Campana de avisos en la barra de arriba: muestra lo que va a sonar en los próximos 7 días y lo pendiente (tareas vencidas, cumpleaños de hoy). Al tocar un aviso se abre su ficha.
- **Mejora:** Al volver de una ficha llegas a donde la abriste: si la abriste desde una notificación o desde Avisos, vuelves a Avisos; si tomaste un apunte desde el Horario, vuelves al Horario.
- **Mejora:** Las pantallas entran y salen con una transición suave en toda la app. Con Ultra Fluidez queda solo un fundido corto.
- **Mejora:** Los botones, las opciones y los selectores llevan íconos, y los mensajes de abajo usan los colores del menú con un ícono según lo que hiciste.
- **Mejora:** Las filas que se deslizan de lado (filtros, días, paletas, papel tapiz…) tienen flechas para moverte a la izquierda y a la derecha.
- **Corrección:** Los botones de los diálogos de confirmación tienen el mismo tamaño, y los mensajes ya no ponen el nombre entre comillas.
- **Corrección:** Los botones Apuntes, Archivos y Estudiar de la ficha de una materia quedan alineados.

## [1.7.11.28] - 2026-12-14

**Controles del cronómetro a la vista**

- **Mejora:** En Estudio, «Reiniciar ciclo» y «Terminar sesión» (o «Saltar descanso» en la pausa) están a la vista bajo el botón principal, y los sonidos tienen su propio botón junto a «Materia»; ya no hay que buscarlos en el menú ⋮.

## [1.7.11.27] - 2026-12-14

**Diseño más ordenado y formularios más seguros**

- **Mejora:** Diseño más ordenado, al estilo de las apps de Apple: la barra de arriba cambia con una animación suave, los textos usan menos tamaños y las esquinas son iguales en toda la app.
- **Mejora:** En la computadora, las fichas y los formularios se ven en dos columnas y el contenido aprovecha mejor el ancho de la pantalla.
- **Mejora:** Los botones de la barra de arriba (volver, ⋮) resaltan y se reconocen mejor como botones.
- **Mejora:** Los botones pequeños son más fáciles de tocar con el dedo, sin cambiar cómo se ven.
- **Mejora:** Si sales de un formulario con algo escrito, la app pregunta «¿Salir sin guardar?» en lugar de perderlo.
- **Corrección:** Los enlaces web de Archivos se revisan antes de guardarse, y «drive.google.com/…» se completa solo con https://.
- **Corrección:** El correo de un docente y los créditos de una materia se revisan antes de guardar.
- **Corrección:** La ficha de una materia ya no muestra dos barras arriba al volver de otro apartado.
- **Corrección:** Los mensajes de error de los formularios ya no desaparecen solos antes de que alcances a leerlos.

## [1.7.11.26] - 2026-12-13

**Arreglos de Android y formato de imagen**

- **Mejora:** En el editor de apuntes, al tocar una imagen o una nota de voz aparece resaltado el apartado «Formato de imagen» en la barra de herramientas; la barra ya no cambia sola.
- **Corrección:** En Android, la franja de la hora y la de abajo toman el color de la app en lugar de verse grises.
- **Corrección:** En Android, al abrir la app se ve su logo y no una imagen de ejemplo.

---

## [1.7.11.25] - 2026-12-13

**Nuevo diseño, igual al de la nueva app**

- **Nuevo:** Nuevo diseño, igual al de la nueva app: pestañas tipo navegador en Materias y Biblioteca, cabeceras con el color de cada apartado y tarjetas más claras en todas las pantallas.
- **Nuevo:** La Agenda empieza por «Hoy»: tus clases y pendientes del día, en orden, arriba de todo.
- **Nuevo:** En la Agenda hay tres tipos nuevos: lección, foro y cumpleaños, con íconos en los filtros y en las tarjetas.
- **Nuevo:** Cada materia muestra cuándo es tu próxima clase («Próxima clase: mañana 08:00» o «En clase ahora»).
- **Nuevo:** En Estudio, un registro de tus sesiones, y el ritmo (Clásico, Rápido, Deep Work o Propio) se pliega con su resumen.
- **Nuevo:** En Ajustes → Apariencia y tema eliges un perfil de colores, la forma de la barra de abajo (en cápsula o pegada abajo) y dónde va el botón de crear.
- **Mejora:** Biblioteca: buscador, orden y filtros más cómodos; los apuntes se ven en tarjetas, en cuadrícula o en lista.
- **Mejora:** Los avisos de borrar o confirmar salen en el centro de la pantalla, y los menús ⋮ muestran arriba el nombre de lo que vas a tocar.
- **Mejora:** Ajustes tiene filas y bloques más fáciles de leer.
- **Corrección:** En Estudio, saltar una sesión ya no marca todo el ciclo como hecho.
- **Corrección:** Todas las tarjetas de apuntes de la cuadrícula miden lo mismo.

---

## [1.7.11.24] - 2026-12-08

**Campus virtual: iniciar sesión sin que se cierre**

- **Corrección:** Si al iniciar sesión en tu campus la página se cerraba sola sin dejarte escribir, ya no pasa: la agenda espera a que entres con tu cuenta, aunque el campus te haya abierto como invitado.
- **Mejora:** Si pegas un enlace de moodle.org (la comunidad mundial de Moodle) en lugar del de tu universidad, la agenda te lo avisa y te explica dónde sacar el enlace correcto.

---

## [1.7.11.23] - 2026-12-04

**Elige el color de la barra de abajo**

- **Nuevo:** Ahora puedes elegir el color de la barra de abajo en Ajustes → Apariencia y tema → «Barra de abajo»: los colores de tu paleta, uno de los sugeridos o el que tú quieras. El texto se ajusta solo para que se lea.

---

## [1.7.11.22] - 2026-12-04

**La barra de abajo con tus colores**

- **Mejora:** La barra de abajo vuelve a tomar los colores de tu paleta y se separa del contenido con una sombra gris: oscura en modo claro y clara en modo oscuro.

---

## [1.7.11.21] - 2026-12-04

**Widgets nuevos de Agenda y Pomodoro**

- **Nuevo:** Nuevo widget «Agenda: lo próximo» para la pantalla de inicio: tus tareas pendientes (también las atrasadas), exámenes, recordatorios y días libres, con filtros Todo, Tareas y Exámenes y un resumen de la semana.
- **Nuevo:** Nuevo widget de Pomodoro: empieza, pausa, salta o detén tu sesión de estudio desde la pantalla de inicio, aunque la app esté cerrada. Es el mismo temporizador de Estudio.
- **Mejora:** Los widgets de Horario y Apuntes y de Horario por día tienen el estilo Papel y tinta y siguen los colores de tu tema.
- **Mejora:** Al tocar una clase, un apunte o un evento en un widget, la app se abre justo ahí.
- **Mejora:** La barra de abajo va al revés que la pantalla: oscura en modo claro y clara en modo oscuro.
- **Corrección:** Los apuntes en el widget muestran su texto limpio, sin restos como «<img…» o «&iacute;», y el aula ya no sale repetida («Aula Aula 204»).

---

## [1.7.11.20] - 2026-12-04

**Apariencia más compacta y cambios de pestaña más rápidos**

- **Mejora:** Ajustes → Apariencia es más corta: el modo y la paleta van en un solo bloque «Color», con las paletas en una fila que se desliza; «Crea tu paleta» ocupa la mitad; y el papel tapiz va al final, con su galería plegada.
- **Mejora:** La barra de abajo tiene un color fijo, blanco en claro y grafito en oscuro, que se reconoce con cualquier paleta.
- **Mejora:** Con «Suave», lo elegido se ve en tinta: Semana | Día, Claro | Oscuro | Auto y el filtro «Todo» de Agenda, Apuntes y Archivos.
- **Mejora:** Los rótulos de las listas, como «Hoy, viernes» o «Directorio alfabético», ya no se pierden sobre el papel tapiz.
- **Mejora:** El saludo de Navidad es una píldora de una línea bajo la cabecera del Horario, en vez de una tarjeta al final.
- **Mejora:** Cambiar de pestaña es más ligero: ya no se vuelve a dibujar la sección entera, la animación es más corta y cada pestaña se prepara antes de tocarla.
- **Corrección:** Con «Usar mis colores exactos», el fondo de «Otro color» sale tal cual lo eliges y no como un tono parecido; solo el texto automático se adapta.

---

## [1.7.11.19] - 2026-12-04

**Cabecera de papel en el teléfono y colores más claros**

- **Mejora:** Con «Suave», el teléfono tiene la misma cabecera de papel que la PC: las secciones (Materias | Docentes, Apuntes | Archivos), Semana | Día y Compartir van arriba, y el único botón flotante es el de agregar.
- **Mejora:** «Suave» es ahora el acabado de tarjetas por defecto, y quien instala la agenda por primera vez empieza con «Papel y tinta». Si ya elegiste otro estilo, se conserva.
- **Mejora:** La barra de abajo del teléfono se distingue mejor del contenido: tiene un contorno fino y lo que pasa por debajo se desvanece.
- **Corrección:** Con «Suave» en modo claro, las tarjetas ya no se confunden con el fondo en paletas como Ámbar, Rosa o Verde.
- **Corrección:** Los textos y botones se leen bien con cualquier paleta, también con las que creas tú o tomas de una foto.

---

## [1.7.11.18] - 2026-12-04

**Nuevo estilo «Papel y tinta» para tu agenda**

- **Nuevo:** Nueva paleta «Papel y tinta» y acabado «Suave»: tarjetas de papel sobre tu papel tapiz, con la barra de abajo flotando. Actívalos en Ajustes → Apariencia.
- **Nuevo:** «Usar los colores de mi foto»: si tu papel tapiz es una foto, la agenda puede tomar sus colores.
- **Mejora:** Con «Suave», cada apartado tiene una cabecera de papel con sus pestañas encajadas, el saludo de temporada y botones en tinta.
- **Mejora:** Con «Suave», las tarjetas de clases, materias y apuntes llevan una cinta de color arriba, el ícono en un círculo y sus acciones más a la mano.
- **Mejora:** Con «Suave», Ajustes se ordena en bloques, y los botones flotantes, avisos y ventanas siguen el mismo estilo.
- **Mejora:** En las tarjetas de docentes, cada materia que imparte muestra su ícono.
- **Corrección:** En modo oscuro, las tarjetas de color y el texto de la vista previa de los apuntes se leen mejor.

---

## [1.7.11.17] - 2026-12-04

**Ortografía en Windows y actualizaciones más fáciles en Android**

- **Corrección:** Windows: en los apuntes, el clic derecho sobre una palabra subrayada en rojo muestra cómo podría escribirse y «Agregar al diccionario».
- **Mejora:** Windows: los demás campos de texto también tienen menú del clic derecho, con sugerencias de ortografía, cortar, copiar y pegar.
- **Mejora:** Android: antes de actualizar, la agenda revisa que haya espacio en el teléfono y te dice cuánto liberar si falta.
- **Mejora:** Android: si el instalador no puede actualizar, la agenda te explica qué hacer y te ofrece descargarla desde GitHub.
- **Mejora:** Android: el archivo de la actualización se borra después de instalarla y deja libres unos 20 MB.

---

## [1.7.11.16] - 2026-12-03

**Un diseño más claro en toda la agenda**

- **Mejora:** Todos los apartados tienen la misma cabecera: el título con su dato clave y, a la derecha, un solo botón destacado para agregar, en el color del apartado.
- **Mejora:** Agenda tiene su propio color, el verde: «Nuevo en la agenda» y su botón flotante. El botón flotante de Horario va en su magenta.
- **Mejora:** Horario: «Semana | Día» es un selector más claro, las flechas para ver más días van sobre la propia semana, «Compartir» queda como botón secundario y el saludo de temporada pasa al final.
- **Mejora:** Materias y Docentes: las cifras van bajo el título («5 en curso · 16 créditos»), Importar y Compartir se unen en un solo menú y «En curso | Historial» solo aparece si tienes historial.
- **Mejora:** Agenda, Apuntes y Archivos: los filtros tienen la misma forma y altura, y en Archivos solo aparecen los tipos que tienes.
- **Mejora:** Estudio: cabecera más limpia, la semana se abre con un solo botón y el ritmo se explica en palabras.
- **Mejora:** Sala Local: las opciones de la sala y los controles del anfitrión quedan plegados con un resumen de lo elegido.
- **Mejora:** Ajustes: el menú se agrupa por tarea, cada opción dice su estado en una línea y los permisos sin activar llevan un punto rojo.
- **Mejora:** Ajustes: «Cerrar el semestre» va al final, la hora del resumen diario solo aparece si está encendido y las formas secundarias de guardar y restaurar quedan plegadas.
- **Mejora:** Campus virtual: «Pegar desde el campus» queda guardado en «Otras formas de emparejarlo», porque «Identificar mis materias» ya lo hace solo.
- **Mejora:** Todas las confirmaciones son iguales: la acción dice lo que hace («Eliminar», «Quitar»), en rojo si borra, y el foco empieza en «Cancelar».
- **Mejora:** Menús de tres puntos: la opción de eliminar va separada al final y en rojo.

---

## [1.7.11.15] - 2026-12-03

**Tu campus virtual en la agenda**

- **Nuevo:** Ajustes → Campus virtual: trae a tu agenda las tareas, exámenes y lecciones de tu campus Moodle. Pegas el enlace de exportación de su calendario (Android y Windows) o importas el archivo .ics (también en la web).
- **Nuevo:** Android y Windows: «Identificar mis materias» abre la página de tu campus para que inicies sesión y empareja tus cursos con tus materias por su nombre, también los que aún no tienen actividades. La agenda no ve ni guarda tu contraseña.
- **Nuevo:** Al iniciar sesión también llegan las actividades de todo el semestre, con su enunciado completo y los archivos y enlaces del profesor, para verlos sin internet. Las tareas que ya pasaron entran como hechas.
- **Nuevo:** Con el enlace guardado, la agenda se actualiza sola al abrirla y cada hora. En Android, el teléfono revisa tu campus cada media hora aunque la agenda esté cerrada y te avisa de las actividades nuevas.
- **Nuevo:** Tocar el aviso de una tarea, examen o recordatorio abre su ficha. La ficha de cada actividad del campus tiene «Abrir en el campus».
- **Mejora:** Si no reconoces un curso, puedes ver sus actividades, abrirlo en el campus o pegar su página «Próximos eventos». Si el campus le da otro nombre que la materia elegida, la agenda te ofrece corregirlo.
- **Mejora:** Importar otra vez no duplica nada y respeta lo que editaste o borraste.

---

## [1.7.11.14] - 2026-11-30

**Asistentes de IA en toda la agenda**

- **Nuevo:** Windows: los asistentes de IA que se conectan por dirección (como Antigravity) ya pueden usar la agenda. En Ajustes → General → Integración MCP (IA) eliges el puerto, ves o regeneras el token y copias la configuración lista.
- **Nuevo:** Windows: el asistente puede leer y cambiar todos los apartados: materias, horario, agenda, apuntes, sesiones de estudio y ajustes, y llevarte a otro apartado. Lee las imágenes y audios de un apunte sin llenar su memoria.
- **Nuevo:** Windows: el asistente puede agregar imágenes, audios y archivos de tu computadora a tus apuntes y a la Biblioteca, copiar fotos y audios entre apuntes y leer los archivos de tus materias.
- **Nuevo:** Windows: también maneja docentes, días libres, sesiones de estudio y materias archivadas, abre un apunte en pantalla y guarda una copia de seguridad en un archivo.
- **Nuevo:** Windows: en Ajustes → Integración MCP (IA) eliges qué áreas puede cambiar el asistente y copias la configuración exacta para tu cliente (Antigravity, Cursor, Claude Code, VS Code, Gemini CLI, Claude Desktop…).
- **Mejora:** Windows: puedes dejar que el asistente aplique los cambios sin preguntar; borrar siempre te pregunta, y todo se puede deshacer.
- **Corrección:** Windows: la copia de seguridad automática semanal vuelve a guardarse cuando eliges «Copia completa».

---

## [1.7.11.13] - 2026-11-30

**Permisos, copia completa y fotos y audios fáciles de mover**

- **Nuevo:** Apuntes: las fotos se agrandan o achican con los puntos de sus esquinas y se mueven arrastrando el asa de arriba (en la PC, también arrastrando la foto), como en Word o Canva. Las notas de voz se mueven con el asa de su izquierda. En el teléfono y en la PC.
- **Nuevo:** Al instalar la agenda, una ventana muestra los permisos que usa (notificaciones, micrófono, cámara y, en Android, dispositivos cercanos e instalar actualizaciones) con un botón para activar cada uno. Si la cierras, están en Ajustes → Permisos.
- **Nuevo:** Copia de seguridad completa: además de tus datos guarda tu perfil, tu foto, los colores, el papel tapiz (también tu foto de fondo), tus preferencias y los archivos de las materias. Elige «Copia completa» o «Solo datos» en Ajustes → Datos y copias de seguridad.
- **Corrección:** Al restaurar una copia, los apuntes conservan el formato APA y su configuración de página.
- **Nuevo:** Notas de voz: «Compartir» en su menú ⋮ las manda por WhatsApp, Telegram, correo o Drive, y en la PC «Guardar audio» las guarda como archivo. Van en su formato original (liviano); llegan como archivo de audio, no como nota de voz.

---

## [1.7.11.12] - 2026-11-30

**Editor tipo Word, asistentes de IA y Sala Local**

- **Nuevo:** Windows: un asistente de IA como Claude Desktop puede consultar tu horario, tu agenda y tus apuntes. Actívalo en Ajustes → General → Asistentes de IA y copia la configuración para Claude Desktop. Viene desactivado y no responde si la agenda está bloqueada con PIN o huella.
- **Nuevo:** Windows: si lo permites, el asistente también puede crear y editar eventos de la agenda, marcar tareas como hechas y crear apuntes. Cada cambio te pide aprobación (Aprobar o Rechazar) y se puede deshacer; el asistente nunca borra nada.
- **Nuevo:** Sala Local: «Salas en esta red» muestra las salas abiertas en tu wifi; entras con el PIN sin escribir la dirección.
- **Nuevo:** Sala Local: si se cerró la app o saliste, la sala aparece con «Volver a entrar», sin pedir el PIN otra vez. Si saliste, el anfitrión te acepta desde su sala de espera.
- **Mejora:** Sala Local: al crear una sala decides si se ve en la red («Visible en esta red»).
- **Nuevo:** PC: el editor de apuntes se parece a Word: barra de título con la cinta arriba, galería de estilos, fuente y tamaño a la vista, y barra de estado con las vistas Normal, Hoja y Enfoque y el zoom.
- **Nuevo:** PC: buscar y reemplazar dentro del apunte (Ctrl+F y Ctrl+H).
- **Nuevo:** PC: panel de navegación con los títulos del apunte para saltar entre secciones (Vista › Panel de navegación).
- **Nuevo:** PC: interlineado (1,0 a 2,0) en el grupo Párrafo.
- **Nuevo:** PC: «Archivo» a pantalla completa con la información del apunte, exportar, compartir e imprimir.
- **Nuevo:** La hoja del apunte es blanca, como el papel, también en modo oscuro. Puedes volver al color del tema en Vista › Hoja blanca.
- **Mejora:** PC: en pantallas grandes el editor ocupa todo el ancho y la cinta se alinea a la izquierda, como en Word.
- **Mejora:** PC: la materia y las etiquetas del apunte pasan a la barra de estado y dejan la hoja libre.
- **Corrección:** Las listas desplegables ya no hacen saltar la página al abrirse (por ejemplo, al cambiar la materia de un apunte).
- **Nuevo:** PC: menú propio al hacer clic derecho sobre el texto (cortar, copiar, pegar, formato y buscar).
- **Nuevo:** PC: la cinta se ordena como Word (Archivo, Inicio, Insertar, Referencias y Vista) y sus grupos llevan nombre.
- **Nuevo:** PC: Inicio suma Portapapeles (pegar, cortar, copiar y copiar formato con la brocha), agrandar y achicar la fuente, mostrar las marcas de párrafo (¶) y el grupo Edición.
- **Nuevo:** PC: Insertar tabla eligiendo filas y columnas en una cuadrícula, y «Página en blanco».
- **Nuevo:** PC: Referencias crea una tabla de contenido con los títulos del apunte; las normas APA pasan a esta pestaña.
- **Nuevo:** PC: regla sobre la hoja y zoom de un toque (100 %, una página y ancho de página) en Vista.
- **Nuevo:** PC: pestaña Disposición con márgenes (normal, estrecho, moderado y ancho), tamaño de hoja (A4 o Carta) y la sangría y el espaciado del párrafo, como en Word.
- **Nuevo:** PC: número de página en el pie de cada hoja (Insertar › Número de página), también al imprimir.
- **Nuevo:** Al crear un apunte eliges primero su nombre, materia y etiquetas en una ventana; la hoja queda solo para escribir (en el teléfono y en la PC).
- **Nuevo:** El nombre del apunte, arriba, se toca para cambiar el nombre, la materia o las etiquetas mientras escribes.
- **Nuevo:** «Cambiar nombre» en el menú ⋮ de cada apunte, sin abrirlo.
- **Mejora:** Tabletas: el editor de apuntes usa el diseño de la PC (cinta arriba, barra de estado); en tableta vertical la cinta se compacta para caber.
- **Mejora:** Teléfono: el editor de apuntes tiene una sola barra, abajo. Volver, el nombre, deshacer, la vista de hoja y el menú ⋮ (buscar, compartir y exportar) van junto a las herramientas, y el apartado (Inicio, Insertar, Disposición, Referencias y Vista, como en la PC) se elige en «Inicio ▾»: queda mucho más alto para leer lo que escribes.
- **Nuevo:** Teléfono: buscar y reemplazar dentro del apunte, desde el menú ⋮ del editor.
- **Nuevo:** Teléfono: Disposición (márgenes, tamaño de hoja, número de página, sangría y espaciado), tabla de contenido en Referencias e interlineado en Inicio.
- **Mejora:** La exportación a Word conserva el tamaño de hoja, los márgenes, el número de página y la sangría, el espaciado y el interlineado de cada párrafo.
- **Mejora:** Nombres claros en toda la app: Materia, Docente, Clase, Apunte y Archivo. «Profesores» pasa a «Docentes» y los botones flotantes dicen lo que abren («Nueva clase», «Nueva materia»…).
- **Mejora:** Botones flotantes: el selector Materias | Docentes y Apuntes | Archivos va en una cápsula con el nombre de la sección elegida, y la columna queda sobre la barra inferior.
- **Mejora:** El botón de agregar toma el color de la sección (Materias, Docentes, Apuntes y Archivos), también en la PC.
- **Mejora:** La barra inferior solo muestra el número de pendientes de la Agenda, y Estudio tiene su propio ícono para no confundirse con el reloj del Horario.
- **Mejora:** Botones sin extensiones de archivo («Importar materia», «Compartir contacto») y «Volver» en Ajustes, vengas de donde vengas.
- **Mejora:** Accesibilidad: textos de al menos 11 px y animaciones que se detienen con «reducir movimiento».
- **Mejora:** Íconos y botones más uniformes; se quitaron acciones repetidas.

---

## [1.7.11.11] - 2026-11-29

**Agenda, apuntes y Sala Local más cómodos**

- **Mejora:** Agenda: en el teléfono el calendario se pliega a la semana actual, así lo vencido y lo de hoy se ven sin desplazarte. Tócalo para ver el mes completo.
- **Nuevo:** Agenda: leyenda bajo el calendario (pendiente, vencida, hecha y día libre) y días libres con su propio color.
- **Nuevo:** Agenda: «Deshacer» en el aviso al marcar una tarea como hecha.
- **Mejora:** Agenda: en la PC la lista ocupa todo el ancho, sin media fila vacía.
- **Mejora:** Apuntes: en la PC la barra de herramientas muestra todas las herramientas a la vez.
- **Mejora:** Apuntes: en el teléfono, fotos y notas de voz van en un botón «+» y queda más espacio para el formato.
- **Mejora:** Apuntes: el título ya no se ve dos veces; sube a la barra superior al desplazarte.
- **Corrección:** Apuntes: en la vista de hoja, Enter en la última línea pasa a la página siguiente en vez de quedarse en el margen inferior.
- **Mejora:** Sala Local: usa tu papel tapiz, ocupa toda la pantalla y tiene la misma barra superior que el resto de la app.
- **Mejora:** Teclado: el foco se ve claramente en toda la app; el calendario y la barra del editor se recorren con las flechas.
- **Corrección:** Agenda: si falta el título al guardar, el aviso aparece junto al campo.

---

## [1.7.11.10] - 2026-11-28

**Editor de fórmulas más cómodo en el teléfono**

- **Corrección:** Con el teclado matemático abierto, los botones Cancelar e Insertar del editor de fórmulas ya se ven.
- **Mejora:** Al cerrar el editor de fórmulas, el teclado matemático también se cierra.

---

## [1.7.11.9] - 2026-11-28

**Fórmulas matemáticas en los apuntes**

- **Nuevo:** Inserta fórmulas matemáticas (Insertar → √): se ven dibujadas y se editan ahí mismo, con plantillas de fracciones, potencias, raíces, integrales, límites y más.
- **Nuevo:** En el teléfono, el editor de fórmulas trae un teclado matemático con números, fracciones, exponentes y letras griegas.
- **Nuevo:** Las fórmulas se ven en el modo lectura y salen al imprimir, en Word y en Markdown.
- **Mejora:** Barra del editor ordenada por uso y con íconos más claros, como las tijeras del salto de página.
- **Mejora:** En la Sala Local apareces con tu nombre y foto de Mi perfil; Editar solo cambia el color.
- **Mejora:** Se quitaron los avisos de secciones movidas en Materias y Biblioteca.
- **Corrección:** Si un apunte abierto se borra, el autoguardado lo vuelve a crear con lo que escribiste.

---

## [1.7.11.8] - 2026-11-28

**Normas APA y mayúsculas en los apuntes**

- **Nuevo:** Apartado APA en el editor: formato APA 7 por apunte (Times New Roman 12, doble espacio, sangría y márgenes de 2,54 cm), también al imprimir y en Word con número de página.
- **Nuevo:** Portada de estudiante APA y sección Referencias con sangría francesa, ordenada de la A a la Z.
- **Nuevo:** Generador de referencias APA (libro, artículo o página web) con la cita en el texto, como (Pérez et al., 2021).
- **Nuevo:** Botón Aa para cambiar a MAYÚSCULAS, minúsculas, Tipo oración o Cada Palabra En Mayúscula, sin perder el formato.
- **Corrección:** Al escribir con el teclado abierto, el cursor ya no se esconde bajo el encabezado.

---

## [1.7.11.7] - 2026-11-28

**Apuntes con autoguardado y estilo Word**

- **Nuevo:** Los apuntes se guardan solos mientras escribes. Si el teléfono cierra la app en segundo plano, al volver se abre el apunte donde lo dejaste.
- **Nuevo:** Vista de hoja: el apunte se ve en hojas A4 reales, como en Word, con saltos de página automáticos. En la PC se abre así; en el teléfono, en vista normal.
- **Nuevo:** Barra del editor por apartados (Inicio, Insertar, Tabla, Vista y Archivo): fuente, tamaño, alineación, sangría, subíndice, superíndice, color y más.
- **Nuevo:** Inserta tablas con sombreado, enlaces, símbolos (π, ±, √…), saltos de página y fechas desde un calendario.
- **Nuevo:** Exporta tus apuntes a Word o Markdown, e imprímelos o guárdalos como PDF.
- **Mejora:** Pasar datos por QR abre directo las opciones de enviar o recibir, sin pasar por la Sala Local.
- **Mejora:** En la PC: selectores centrados, Nueva Clase y Compartir con su color, y el historial de materias junto a las estadísticas.
- **Corrección:** En el navegador del teléfono, la barra del editor ya se ve encima del teclado.

---

## [1.7.11.6] - 2026-11-23

**Acerca de la agenda, más clara**

- **Mejora:** Acerca de la agenda: arriba, en una sola tarjeta, la versión, Buscar actualizaciones y si tu app está al día.
- **Mejora:** Novedades de la versión más compactas: las 3 principales y el resto en Ver todas las novedades.
- **Mejora:** El mensaje para ti se abre con Leer mensaje completo, y la autoría y la privacidad van en un pie breve.

---

## [1.7.11.5] - 2026-11-23

**Sala de Intercambio Local**

- **Nuevo:** Sala Local: comparte horarios, materias, contactos docentes, apuntes y archivos con compañeros cercanos, sin internet. Se entra con un código QR o con la dirección y el PIN.
- **Nuevo:** Funciona por wifi, con el punto de acceso de un teléfono o, entre teléfonos Android, por Bluetooth (Salas cercanas), sin red.
- **Nuevo:** Guardar en mi agenda sin duplicados: combina, actualiza o guarda como nuevo lo que recibes.
- **Nuevo:** Chats privados 1 a 1 y archivos pesados (hasta 300 MB) con barra de progreso, velocidad y opción de cancelar.
- **Nuevo:** El anfitrión decide: sala de espera, bloquear la entrada, solo lectura, texto, chats privados, retirar a alguien y cerrar la sala para todos.
- **Nuevo:** Compañeros guardados: tu foto de Mi perfil en la sala, la etiqueta Compañero y entrada sin espera para tus compañeros.
- **Nuevo:** La sala sigue conectada en segundo plano y con la pantalla bloqueada, con avisos de mensajes y del cierre de la sala.
- **Mejora:** Los selectores Materias | Profesores y Apuntes | Archivos usan el color de cada sección y un fondo sólido.

---

## [1.7.11.4] - 2026-11-22

**La app se ve mejor en la PC**

- **Mejora:** En la PC las pantallas ya no se estiran: Ajustes, Estudio, Materias, Biblioteca y el editor de apuntes usan un ancho cómodo.
- **Mejora:** Horario en la PC: Próximos en tu agenda va junto al resumen del día.
- **Nuevo:** En la PC también flotan, al bajar, los selectores Materias | Profesores y Apuntes | Archivos y el botón Compartir del Horario.
- **Corrección:** Los botones flotantes ya no desaparecen al desplazarse.
- **Corrección:** En la PC el botón de agregar queda alineado con los demás botones flotantes.

---

## [1.7.11.3] - 2026-11-22

**Tomar apunte directo y la notificación en vivo de vuelta**

- **Mejora:** Tomar apunte abre directo el editor con la materia ya elegida (Horario y Materias).
- **Mejora:** La notificación del Estudio vuelve a mostrarse en vivo en la barra de estado, con el ícono de la app y el cronómetro del Estudio.
- **Corrección:** Los títulos de las listas (como Lunes · 1 clase) se leen sobre cualquier foto de fondo.
- **Corrección:** La casilla de las tareas en la Agenda queda alineada con su menú.

---

## [1.7.11.2] - 2026-11-22

**Pantallas más claras en toda la app**

- **Nuevo:** La notificación del Estudio muestra el tiempo en grande, la fase, una barra de avance y el botón Saltar; cada cambio de fase avisa en la misma tarjeta.
- **Nuevo:** Horario: vista Semana con columnas que se deslizan en el celular, y la vista se elige sola (Día en el celular, Semana en la PC).
- **Nuevo:** Las clases virtuales con enlace tienen el botón Unirse a Zoom, Meet o Teams.
- **Nuevo:** Estudio: botón de sonidos en el temporizador y desglose de tu semana día por día.
- **Nuevo:** Materias: botón para compartir el plan completo.
- **Mejora:** Agenda: el día elegido se ve en un solo bloque, un solo botón para agregar y el aviso de pendientes lleva directo a lo vencido.
- **Mejora:** Tarjetas más limpias: los datos se ven como texto y solo los botones parecen botones.
- **Mejora:** Los botones flotantes se apartan al bajar por las listas para no tapar las tarjetas.
- **Mejora:** Mejor lectura en modo Cristal y sobre foto de fondo en Ajustes y en las pestañas principales.
- **Mejora:** Desde Próximos en tu agenda puedes marcar una tarea como hecha.

---

## [1.7.11.1] - 2026-11-22

**Sonidos para cada fase del Estudio**

- **Nuevo:** Cinco sonidos nuevos para el Estudio (Pulso digital, Campana zen, Marimba cálida, Chime de cristal y Alarma clásica suave), cada uno con la fase para la que es ideal.
- **Nuevo:** Un sonido propio para cada fase: al empezar, fin de enfoque, fin de descanso corto y fin de descanso largo (cierre de ciclo).
- **Mejora:** El Estudio toma el color de tu tema cuando no eliges materia, también en la notificación.
- **Mejora:** La notificación del Estudio muestra un reloj de arena (y una taza en la pausa), como un temporizador.
- **Mejora:** Elegir un sonido es más claro: botón de escuchar más grande, el tono elegido bien marcado y el origen como texto.

---

## [1.7.11.0] - 2026-11-22

**Nueva pestaña Estudio**

- **Nuevo:** Pestaña Estudio (Pomodoro): sesiones de concentración con pausas, perfiles Clásico 25/5/15, Inicio rápido y Deep Work o tus propios tiempos, y cuánto estudiaste cada semana por materia.
- **Nuevo:** En Android, el Estudio se ve en vivo en las notificaciones con la cuenta regresiva y los botones Pausar y Detener, aunque cierres la app.
- **Nuevo:** Pausas con aviso y sonido: «¡Hora de una pausa!», cuánto falta para volver y tu ciclo de sesiones. Puedes elegir si las pausas y las sesiones empiezan solas.
- **Nuevo:** Sonidos por sección: Horario, Agenda y Estudio (al empezar, en la pausa y al volver) suenan distinto. Ajústalos en Ajustes → Notificaciones → Sonidos.
- **Nuevo:** Agenda: tareas y exámenes que se repiten cada semana, subtareas que marcas desde la ficha y avisos de repaso antes de cada examen.
- **Mejora:** Finalizar semestre también limpia de la agenda lo que ya pasó y las tareas hechas.
- **Mejora:** Los apuntes y «Vincular documento» siguen el mismo diseño que las demás fichas y formularios.

---

## [1.7.10.99] - 2026-11-22

**Botones flotantes con color propio**

- **Mejora:** Cada área tiene su color en los botones flotantes (Materias, Profesores, Apuntes y Archivos), sin importar el tema elegido: se ven sobre cualquier fondo.
- **Mejora:** En el teléfono, Compartir del Horario ahora flota debajo del botón de agregar; al tocarlo abre una hoja con Compartir horario, Importar horario y Pasar datos con otro dispositivo.

---

## [1.7.10.98] - 2026-11-22

**Fichas y formularios renovados**

- **Mejora:** Las fichas de materia, catedrático, archivo y evento de la agenda se ven igual: arriba su tarjeta con color y las acciones más usadas (Apuntes, Contacto, Abrir, Marcar como hecha), y debajo sus datos.
- **Nuevo:** Los formularios muestran una vista previa en vivo; toca el ícono de la vista previa para elegir color e ícono.
- **Nuevo:** Teléfono del docente con selector de país: el código se pone solo y WhatsApp y Telegram siempre funcionan.
- **Nuevo:** Nuevos íconos de docente: personas de distintos tipos (asesor, tutor, coordinador, conferencista…).
- **Mejora:** Eliminar un archivo ahora pide confirmación, y «Cambiar de materia» te devuelve a donde estabas.
- **Mejora:** En PC, el día elegido de la agenda aparece junto al calendario.
- **Mejora:** Botones flotantes y «Mostrar hechas y pasadas» más visibles sobre cualquier fondo, y el botón de agregar con un ícono propio en cada apartado.

---

## [1.7.10.97] - 2026-11-21

**Tu agenda, más completa**

- **Nuevo:** Ficha de cada evento de la agenda: estado, fecha, hora, lugar, materia, aviso y notas, con Editar, Marcar como hecha, Compartir y Eliminar.
- **Mejora:** Lo que ya pasó y las tareas hechas ya no desaparecen: están en «Hechas y pasadas» y cada tarjeta dice si está Hecha, Vencida o Ya pasó.
- **Mejora:** En PC, al elegir un día su panel aparece a la derecha del calendario y la lista.
- **Mejora:** En Horario, «Próximos en tu agenda» ahora va debajo del horario.
- **Nuevo:** Horario de asesoría de los profesores: elige los días y las horas con el reloj y se escribe solo.

---

## [1.7.10.96] - 2026-11-21

**Calendario y reloj con tu estilo**

- **Mejora:** Elegir fecha y hora ahora usa un calendario y un reloj de Material 3 con los colores de tu tema, iguales en el teléfono y en la PC.
- **Mejora:** En el reloj eliges la hora y luego los minutos tocando o deslizando, o escríbelos con el teclado. Respeta el formato de 12 o 24 horas de Ajustes.

---

## [1.7.10.95] - 2026-11-21

**Avisos que sí llegan**

- **Corrección:** En Android 14 o más nuevo los avisos (de clases y de la agenda) no se programaban. Ahora llegan sin tener que activar nada en Ajustes del teléfono.
- **Corrección:** El botón de agregar vuelve a su lugar de siempre en Horario y Agenda; solo sube en Materias y Biblioteca para dejar sitio a sus botones.
- **Mejora:** Los títulos de la Agenda (Vencidas, Hoy, Mañana…) se leen mejor con cualquier tema y papel tapiz.

---

## [1.7.10.94] - 2026-11-21

**Tus clases desde la Agenda**

- **Mejora:** Al elegir un día en la Agenda, cada clase muestra el ícono de su materia y al tocarla se abre su ficha.
- **Mejora:** El botón para salir del día ahora dice «Cerrar».

---

## [1.7.10.93] - 2026-11-21

**Cambia de sección con un toque**

- **Mejora:** En el teléfono, Materias | Profesores y Apuntes | Archivos ahora son botones flotantes debajo del botón de agregar: el elegido muestra su nombre y el otro solo su ícono.
- **Mejora:** Si mueves el botón de agregar, esos botones lo siguen. En PC el selector sigue arriba.

---

## [1.7.10.92] - 2026-11-21

**Nueva pestaña Agenda**

- **Nuevo:** Agenda: anota tareas, exámenes, recordatorios y días libres, con calendario del mes y avisos a la hora, 1 hora, 1 día o 2 días antes.
- **Nuevo:** Los días libres (feriados, vacaciones) silencian los avisos de tus clases.
- **Nuevo:** En Horario, «Próximos en tu agenda» te muestra lo urgente y te lleva a ese día.
- **Mejora:** Barra de 4 pestañas: Horario, Agenda, Materias (con Profesores) y Biblioteca (Apuntes y Archivos). Se cambia con el selector de arriba.
- **Mejora:** Las copias de seguridad y el paso de datos por QR incluyen la agenda.

---

## [1.7.10.91] - 2026-11-21

**Horario semanal con tu estilo**

- **Corrección:** En la vista Semana del horario (la de PC), las tarjetas ahora tienen el color de cada materia, la sombra de Elevada y el mismo diseño que el resto de la app.

---

## [1.7.10.90] - 2026-11-21

**Contactos y tarjetas con tu color**

- **Nuevo:** Contacto del profesor: elige llamar, abrir WhatsApp o Telegram, guardarlo en tus contactos o enviarlo a otra app.
- **Mejora:** Las tarjetas de Horario, Materias y Profesores toman el color que elegiste, en una variante clara en modo claro y una profunda en modo oscuro.
- **Mejora:** Con el acabado Elevada, todas las tarjetas (también las de Ajustes) se ven de verdad elevadas.
- **Mejora:** Apuntes y Archivos siguen ahora tu paleta y tu acabado de tarjetas, igual que el resto de la app.

---

## [1.7.10.89] - 2026-11-21

**Cristal sin tirones**

- **Mejora:** El acabado Cristal ahora va igual de fluido que el sólido en teléfonos y tabletas, con el mismo aspecto esmerilado.
- **Mejora:** La barra de búsqueda flota sola al bajar, sin la franja de fondo de lado a lado.

---

## [1.7.10.88] - 2026-11-21

**Más fluida en todos lados**

- **Mejora:** Desplazarte y cambiar de sección es más rápido, sobre todo en teléfonos: la app ya no redibuja todo al moverte por la pantalla.
- **Mejora:** En Android se quitaron los desenfoques pesados que frenaban el scroll, sin cambiar el aspecto general.
- **Mejora:** En teléfonos con poca memoria (3 GB o menos) el Modo Ultra Fluidez se activa solo. Puedes apagarlo en Ajustes cuando quieras.

---

## [1.7.10.87] - 2026-11-21

**Tu perfil, más a mano**

- **Mejora:** Toca tu foto en la barra superior para ir directo a Mi perfil.
- **Mejora:** En Mi perfil, el botón Guardar está arriba y, si sales con cambios sin guardar, la app te pregunta antes.

---

## [1.7.10.86] - 2026-11-16

**Tu estilo, a tu manera**

- **Mejora:** Crea tu paleta: tus colores se usan exactos, ahora puedes elegir también el color del texto, y hay vista previa arriba y un botón para restablecer.
- **Mejora:** Los acabados de tarjeta (Elevada, Cristal y Con borde) ahora se distinguen claramente y tienen vista previa.
- **Mejora:** La intensidad del papel tapiz llega al 100 % y tiene atajos: Sutil, Medio, Intenso y Máximo.

---

## [1.7.10.85] - 2026-11-16

**De teléfono a teléfono**

- **Nuevo:** Pasa tus datos de un teléfono a otro con un código QR: en el inicio, Compartir → Pasar datos con otro dispositivo. Funciona por wifi o con el punto de acceso de uno de los teléfonos, sin internet.
- **Mejora:** Se pasa todo, incluida la sección Archivos, cifrado y con un código que sirve una sola vez.

---

## [1.7.10.84] - 2026-11-16

**Tus archivos también viajan**

- **Mejora:** Al pasar datos entre el teléfono y la PC ahora también se pasa la sección Archivos (PDF, documentos y enlaces de cada materia).
- **Mejora:** En el inicio, el menú de tres puntos ahora es el botón «Compartir», y los ⋮ de las tarjetas se ven como botones.

---

## [1.7.10.83] - 2026-11-16

**20 fondos y fiestas de fin de año**

- **Nuevo:** 15 papeles tapiz nuevos (Cuaderno, Matemáticas, Química, Panal, Olas, Espacio, Circuito y más), ordenados por categorías en Ajustes → Apariencia y tema.
- **Nuevo:** Navidad (1–30 de diciembre): fondo navideño, nieve, gorrito en tu foto y cuenta atrás para Navidad.
- **Nuevo:** Año Nuevo (31 de diciembre – 31 de enero): fuegos artificiales, chispas de fogata y un fondo con el año viejo, las 12 uvas y el reloj.
- **Mejora:** Pasar datos entre el teléfono y la PC ahora también está en el menú ⋮ del inicio.

---

## [1.7.10.82] - 2026-11-16

**Más fácil de leer y de tocar**

- **Nuevo:** Ajustes → General → Tamaño del texto: elige Pequeño, Normal, Grande o Muy grande y las letras de toda la app cambian al instante.
- **Mejora:** Los botones de las ventanas (Cancelar, Guardar, Eliminar…) y las opciones del menú ⋮ son más grandes y fáciles de tocar; «Cancelar» ahora tiene contorno.
- **Mejora:** La clase en curso se resalta con el color de tu tema (sin el borde verde brillante) y muestra cuánto falta para que termine.

---

## [1.7.10.81] - 2026-11-15

**Pasa tus datos entre el teléfono y la PC**

- **Nuevo:** Pasa tus materias, horario y apuntes entre el teléfono y la computadora por tu wifi: la app de Windows muestra un código QR y el teléfono lo escanea. Sin cables ni internet.
- **Nuevo:** Los datos viajan cifrados y el código sirve una sola vez. Antes de reemplazar nada, el dispositivo que recibe te muestra lo que llega y te pide confirmar.

---

## [1.7.10.80] - 2026-11-15

**Ajustes más completos y bloqueo con PIN**

- **Nuevo:** Bloqueo de la app con PIN (y huella en Android), con un código de recuperación por si lo olvidas.
- **Nuevo:** Ajustes → General: elige ver las horas en formato de 12 o de 24 horas. «Iniciar con Windows» ahora está aquí.
- **Nuevo:** Resumen del día: un aviso a la hora que elijas con las clases que tienes hoy.
- **Mejora:** Elige con cuánta anticipación te avisa cada clase: 5, 10, 15, 30 minutos o 1 hora.
- **Nuevo:** Copia de seguridad automática cada semana (teléfono y Windows) y un recordatorio si llevas tiempo sin hacer una.

---

## [1.7.10.79] - 2026-11-15

**Tu próxima clase, con su ícono**

- **Mejora:** En el horario, «Próxima clase» y «En curso» muestran el ícono y el color de la materia.
- **Mejora:** En los avisos de clase del teléfono, arriba va el ícono de la agenda y al lado del texto el ícono de la materia en su color.

---

## [1.7.10.78] - 2026-11-15

**Íconos de tus materias**

- **Mejora:** Los avisos de clase muestran el ícono y el color de la materia, en el teléfono y en la computadora.
- **Mejora:** Los widgets muestran el ícono de cada materia junto a sus clases y apuntes.
- **Corrección:** El widget de horario por día solo muestra los días que usas (Ajustes → Días visibles y los días con clases).

---

## [1.7.10.77] - 2026-11-15

**Un mensaje para ti**

- **Nuevo:** En Ajustes → Acerca de la agenda hay un mensaje de ánimo para ti: no te rindas, siempre hay una razón para seguir adelante.

---

## [1.7.10.76] - 2026-11-15

**Borra clases desde la ficha**

- **Nuevo:** Elimina una clase del horario desde el menú ⋮ de la ficha de la materia o con «Eliminar esta clase» al editarla.
- **Mejora:** Antes de borrar, la app te dice exactamente qué clase se quita (materia, día y horas).

---

## [1.7.10.75] - 2026-11-15

**Edita desde la ficha de la materia**

- **Nuevo:** En la ficha de una materia, toca una clase del horario para editarla o usa «+» para agregar clases con la materia, el docente y el aula ya elegidos.
- **Mejora:** Cada tarjeta de la ficha lleva a su propia edición: un lápiz para los datos de la asignatura y «Asignar catedrático» si aún no tiene.
- **Corrección:** En el teléfono, los selectores vuelven a mostrar el nombre de la materia o del docente elegido.

---

## [1.7.10.74] - 2026-11-15

**Horario más rápido de armar**

- **Nuevo:** Al crear una clase puedes marcar todos los días en que la tienes, con el mismo horario o uno distinto para cada día.
- **Mejora:** Las tarjetas de la vista semanal muestran el ícono de cada materia y su nombre completo.

---

## [1.7.10.73] - 2026-11-15

**Horario semanal renovado**

- **Corrección:** El horario respeta los «Días visibles» de Ajustes: con «Lun - Sáb» ya no aparece el domingo, y si hoy queda fuera se abre el siguiente día.
- **Mejora:** Las tarjetas de la vista semanal tienen un diseño más claro: color de la materia, hora, aula y docente con iconos, y «En curso» en la clase actual.

---

## [1.7.10.72] - 2026-11-15

**Actualizaciones en PC**

- **Corrección:** En la computadora, «Descargar y actualizar» ya instala la nueva versión: antes la agenda se cerraba y no se actualizaba.
- **Mejora:** Al actualizar en la computadora se ve el asistente con el progreso de la instalación, y al pulsar «Terminar» la agenda se abre actualizada.

---

## [1.7.10.71] - 2026-11-15

**Audios y fotos en el texto**

- **Nuevo:** Las notas de voz ahora van dentro del texto del apunte, donde estaba el cursor, y se escuchan ahí mismo.
- **Nuevo:** Mueve fotos y notas de voz a cualquier parte del apunte: tócalas, elige «Mover» y toca el sitio nuevo.
- **Nuevo:** Cambia el tamaño de las fotos arrastrando su esquina y ponlas a un lado con el texto alrededor.
- **Nuevo:** Edita tus fotos como en WhatsApp: recorta, gira, dibuja y escribe encima.
- **Mejora:** En PC y en la web, el cursor muestra la mano sobre todo lo que se puede tocar.

---

## [1.7.10.70] - 2026-11-15

**Apuntes personales**

- **Nuevo:** Ahora puedes crear apuntes personales que no pertenecen a ninguna materia: elige «Personal» en el selector del apunte.
- **Nuevo:** En Apuntes, la pastilla «Personal» junto a «Todos» reúne tus ideas, pendientes y notas sin materia.
- **Mejora:** Al crear un apunte con una materia o «Personal» abiertos, ya viene elegida esa clasificación.

---

## [1.7.10.69] - 2026-11-14

**Fotos HEIC, sin problema**

- **Nuevo:** Ya puedes usar fotos HEIC/HEIF (el formato de iPhone y de muchos Samsung) en tu foto de perfil, en los apuntes y en el papel tapiz. Se convierten en tu teléfono, sin internet.

---

## [1.7.10.68] - 2026-11-14

**Tu perfil, a tu estilo**

- **Mejora:** En Ajustes, la tarjeta «Mi perfil» invita a personalizarlo: tócala para cambiar tu foto, nombre, carrera y meta.
- **Nuevo:** Al elegir tu foto de perfil puedes moverla y acercarla para encuadrar solo la parte que quieres, como en WhatsApp.

---

## [1.7.10.67] - 2026-11-14

**Ves lo que escribes**

- **Corrección:** Al escribir o editar un apunte largo, el cursor ya no queda escondido detrás de la barra de formato ni del teclado: el texto sube solo para que veas lo que escribes.

---

## [1.7.10.66] - 2026-11-14

**Listas de tareas en tus apuntes**

- **Nuevo:** Crea listas de tareas con casillas en tus apuntes (botón «Lista de tareas» de la barra). Al marcar una casilla se tacha todo el texto de esa tarea.
- **Mejora:** Puedes marcar y desmarcar tareas también desde el modo lectura, sin entrar al editor.

---

## [1.7.10.65] - 2026-11-14

**Resaltador de colores**

- **Nuevo:** Resalta texto en tus apuntes con 7 colores: amarillo, verde, celeste, rosa, naranja, morado y rojo. Está junto a negrita, cursiva y subrayado.
- **Mejora:** Los resaltados se leen bien en modo claro y oscuro, y la app recuerda el último color que usaste.

---

## [1.7.10.64] - 2026-11-14

**Barra de apuntes más práctica**

- **Mejora:** Cámara, galería y micrófono quedan siempre a la vista en la barra del editor; el formato se ordena por uso (negrita, cursiva y listas primero).
- **Corrección:** Los avisos como «Nota de voz guardada en el apunte» ya se ocultan solos y no tapan la barra.

---

## [1.7.10.63] - 2026-11-13

**Notas de voz en tus apuntes**

- **Nuevo:** Graba notas de voz dentro de un apunte: desde el menú ⋮ del apunte o con el micrófono de la barra del editor. Puedes pausar, escucharla y ponerle nombre antes de guardarla.
- **Nuevo:** Cada grabación tiene su reproductor para escucharla, adelantar, cambiarle el nombre o eliminarla.
- **Mejora:** Las notas de voz se incluyen en las copias de seguridad y al compartir un apunte.
- **Corrección:** Al borrar una materia también se borran las fotos y grabaciones de sus apuntes, que antes quedaban ocupando espacio.

---

## [1.7.10.62] - 2026-11-13

**Ventanas más cómodas en celular y PC**

- **Mejora:** En el celular, las ventanas emergentes salen desde abajo, a todo el ancho; en la computadora siguen centradas.
- **Mejora:** Los botones «Cancelar», «Guardar» o «Siguiente» quedan siempre a la vista, aunque el contenido sea largo.
- **Corrección:** Las listas para elegir (materia, orden…) ya no salen cortadas dentro de las ventanas. En el celular se abren desde abajo con opciones grandes.

---

## [1.7.10.61] - 2026-11-13

**Instalador de Windows con opciones**

- **Nuevo:** El instalador de Windows te deja elegir para quién y en qué carpeta instalar, y al terminar puedes abrir la agenda o solo finalizar.
- **Corrección:** Las actualizaciones de Windows esperan a que el sistema libere los archivos en vez de pedir «Reintentar».
- **Mejora:** La versión de Windows pesa menos y se instala más rápido.

---

## [1.7.10.60] - 2026-11-13

**Instalación sin errores en Windows**

- **Corrección:** El instalador de Windows ya no muestra «No se puede cerrar Agenda Universitaria»: cierra la agenda, espera a que termine y la vuelve a abrir al instalar.
- **Mejora:** En «Aplicaciones instaladas» de Windows la agenda aparece con su nombre y su versión real.

---

## [1.7.10.59] - 2026-11-13

**Instalador y actualizaciones para Windows**

- **Nuevo:** Instalador para Windows: crea accesos en el escritorio y en el menú Inicio, y se abre más rápido que la versión portable.
- **Nuevo:** En Windows, las actualizaciones se descargan e instalan desde la app, como en Android: la agenda se cierra y vuelve a abrirse ya actualizada.

---

## [1.7.10.58] - 2026-11-13

**Guarda sin salir del apunte**

- **Mejora:** «Guardar» ya no cierra el apunte: guarda y puedes seguir escribiendo. Para salir, usa la flecha «Volver».
- **Mejora:** La cabecera del apunte muestra «Guardado a las HH:mm ✓» después de cada guardado.
- **Nuevo:** Si sales con cambios sin guardar, ahora puedes elegir «Guardar y salir».
- **Nuevo:** Versión portable para Windows: avisa de tus clases aunque cierres la ventana y pide permiso para enviar notificaciones.

---

## [1.7.10.57] - 2026-11-12

**Selector de color propio**

- **Mejora:** El gotero de «Crea tu paleta» abre el selector de color de la app en vez del de Android.
- **Nuevo:** El selector tiene un cuadro de intensidad y brillo para llegar a cualquier color, además del matiz, tonos sugeridos y el código HEX.
- **Mejora:** El color de las materias usa el mismo selector mejorado.

---

## [1.7.10.56] - 2026-11-12

**Tu paleta, a tu manera**

- **Nuevo:** «Crea tu paleta» ahora tiene tres colores: Principal, Acento y Fondo. El fondo puede ser neutro, suave o marcado, y tomar el tono que quieras.
- **Nuevo:** Cinco estilos para tu paleta: Equilibrado, Vibrante, Expresivo, Fiel y Monocromo.
- **Mejora:** El color de acento se ve en el botón flotante, la pestaña activa y las etiquetas. El texto siempre queda legible, combines los colores que combines.

---

## [1.7.10.55] - 2026-11-12

**Apariencia más ordenada**

- **Mejora:** Apariencia y tema está dividida en tres bloques: Color, Fondo y Tarjetas y rendimiento.
- **Mejora:** Las paletas se muestran como círculos de color; el «+» al final abre «Crea tu paleta».
- **Mejora:** Los controles finos del papel tapiz (intensidad, escala y desenfoque) quedan dentro de «Ajustar fondo».

---

## [1.7.10.54] - 2026-11-12

**Más colores y tu propia paleta**

- **Nuevo:** 10 paletas nuevas en Ajustes → Apariencia y tema: Coral Tropical, Mostaza Retro, Lima Neón, Menta Fresca, Cielo Glaciar, Índigo Nocturno, Orquídea, Mocha Café, Arena del Desierto y Piedra Cálida.
- **Nuevo:** «Crea tu paleta»: elige cualquier color, mira cómo queda en claro y oscuro, y la app calcula el resto. Aparece como «Tu paleta» y también colorea el widget.
- **Mejora:** La barra superior, el selector Semana/Día y la lista de Profesores ahora siguen los colores de la paleta elegida.

---

## [1.7.10.53] - 2026-11-12

**Novedades dentro de la app**

- **Nuevo:** Consulta lo que trajo cada versión en Ajustes → Acerca de la agenda → Novedades de la versión, también sin internet.
- **Nuevo:** Después de actualizar, un aviso «Lo nuevo» te cuenta qué cambió. Aparece una sola vez por versión.

---

## [1.7.10.52] - 2026-11-12

**Fin de semestre e historial de materias**

- **Nuevo:** Finaliza el semestre desde Ajustes → Semestre y horario: guarda un respaldo, pon el nombre del nuevo semestre y elige si limpiar el horario y archivar las materias.
- **Nuevo:** Materias tiene dos pestañas, «En curso» e «Historial». Las archivadas muestran su semestre y conservan apuntes y archivos.
- **Mejora:** ¿Archivaste algo por error? Menú ⋮ → «Mover a en curso».
- **Mejora:** Al programar una clase nueva solo aparecen las materias en curso.

---

## [1.7.10.51] - 2026-11-12

**Encabezados más limpios**

- **Corrección:** Los encabezados fijos ya no muestran un fondo cuadrado al hacer scroll: solo la cápsula redondeada, flotando.

---

## [1.7.10.50] - 2026-11-12

**Íconos de tus materias**

- **Corrección:** Cada materia muestra su ícono personalizado al leer un apunte, en Profesores, en la ficha del catedrático y al elegir sus materias.

---

## [1.7.10.49] - 2026-11-12

**Fichas con animación**

- **Mejora:** Las fichas de materia y de catedrático se cierran con una animación suave, también con el botón atrás del teléfono.

---

## [1.7.10.48] - 2026-11-12

**Fichas de materias y catedráticos**

- **Nuevo:** Toca una materia (o una clase en el Horario) para ver su ficha: horario semanal, catedrático y accesos a apuntes y archivos.
- **Nuevo:** Toca un catedrático para llamar, escribir o compartir su contacto y ver su cubículo, asesorías y materias.
- **Mejora:** Las fichas se enlazan entre sí y el botón atrás te devuelve paso a paso a donde estabas.

---

## [1.7.10.47] - 2026-11-12

**Encabezados fijos**

- **Mejora:** Los encabezados de Ajustes, formularios, apuntes y fichas se quedan arriba al hacer scroll, con sus acciones siempre a mano.
- **Mejora:** En el editor de apuntes, en teléfonos angostos «Guardar» se muestra como ✓ para que el título se lea mejor.

---

## [1.7.10.46] - 2026-11-12

**Buscador renovado**

- **Corrección:** Ya no aparece una franja oscura detrás del buscador al volver desde otra pestaña.
- **Mejora:** El buscador es igual en Profesores, Apuntes y Archivos: más alto, fácil de tocar y con textos que no se cortan.

---

## [1.7.10.45] - 2026-11-12

**Buscador siempre a mano**

- **Nuevo:** En Profesores, Apuntes y Archivos el buscador se queda fijo arriba al hacer scroll. En Archivos, el orden también.

---

## [1.7.10.44] - 2026-11-12

**Tarjetas más claras**

- **Mejora:** En Materias, Horario y Profesores el nombre de la materia y del catedrático van primero; código, aula y créditos pasan a chips discretos.
- **Mejora:** En Profesores, el cubículo y las asesorías se leen completos.

---

## [1.7.10.43] - 2026-11-12

**Comparte materias y tu horario**

- **Nuevo:** Comparte una materia con su horario y catedrático (.agclass) desde su menú ⋮.
- **Nuevo:** Comparte tu horario completo (.agschedule) desde el menú ⋮ del Horario.
- **Nuevo:** Al abrirlos ves qué se agrega, qué ya tenías y qué choca con tu horario, y eliges fusionar o reemplazar.

---

## [1.7.10.42] - 2026-11-11

**Comparte catedráticos**

- **Nuevo:** Comparte un catedrático como archivo .agcontact: quien lo recibe lo abre directo en su agenda.
- **Nuevo:** Botón «Importar (.agcontact)» en Profesores.
- **Corrección:** Al asignar una materia a otro catedrático ya no queda repetida en el anterior.

---

## [1.7.10.41] - 2026-11-11

**Actualiza desde la app**

- **Nuevo:** Descarga e instala las actualizaciones sin salir de la app, con barra de progreso y verificación de autenticidad.

---

## [1.7.10.40] - 2026-11-11

**Comparte archivos y contactos**

- **Nuevo:** Comparte cualquier archivo de tus materias (PDF, Word, imágenes…) con su contenido real.
- **Nuevo:** Comparte el contacto de un catedrático listo para WhatsApp.
- **Mejora:** Las actualizaciones viven ahora en Ajustes → Acerca de la agenda.

---

## [1.7.10.39] - 2026-11-11

**Comparte apuntes**

- **Nuevo:** Comparte e importa apuntes (.agnote) por WhatsApp, Telegram o Drive.
- **Nuevo:** Copia fotos de tus apuntes a otras apps y pega imágenes dentro del apunte.
- **Nuevo:** 20 tonos de notificación, modo Ultra Fluidez y perfil estudiantil con foto.
- **Corrección:** El respaldo enviado por WhatsApp ya no llega vacío.

---

## [1.7.10.22] - 2026-11-02

### Añadido & Optimizado
- **Auto-Fijación al Día Actual en Widget de Horario Diario (Android):**
  - **Sincronización Automática con el Calendario:** El widget registra la fecha activa en `SharedPreferences`. Al iniciar una nueva jornada o pasar la medianoche, el widget restablece automáticamente el día mostrado a "HOY", evitando que se quede indefinidamente en un día consultado con anterioridad.
  - **Libertad de Exploración Conservada:** El usuario puede seguir pulsando y consultando libremente cualquier día de la semana (`Lun` - `Dom`) a lo largo del día sin que el widget fuerce el regreso mientras dure la fecha.
  - **Escucha de Eventos Temporales del Sistema:** Se agregaron filtros de intención para `android.intent.action.DATE_CHANGED`, `TIME_SET` y `TIMEZONE_CHANGED` en `AndroidManifest.xml`, garantizando que el widget se actualice exactamente al cambiar de jornada.
- **Puntito Dorado Indicador de "HOY" en la Barra de Días:**
  - **Identificador Visual Persistente:** Se introdujo un círculo ámbar dorado distintivo (`widget_day_gold_dot.xml`, `#F59E0B` con borde de contraste `#78350F`) ubicado sobre el botón del día actual.
  - **Referencia Temporal Permanente:** El indicador dorado se mantiene encendido sobre el día que es "Hoy", incluso cuando el usuario está navegando y visualizando el horario de otros días de la semana.

---

## [1.7.10.21] - 2026-11-02

### Mejorado & Optimizado
- **Badge "HOY" de Alta Visibilidad y Contraste en Widgets de Android:**
  - **Eliminación del Fallo de Medición:** Se reemplazó el contenedor superpuesto por un TextView directo con fondo nativo redondeado (`widget_badge_today_light` y `widget_badge_today_dark`), eliminando el colapso visual que volvía invisible la palabra "HOY".
  - **Contraste Semántico Garantizado (Ámbar Cálido):** En modo Claro, el badge adopta un fondo ámbar cálido profundo (`#B45309`) con tipografía en blanco puro (`#FFFFFF`), ofreciendo contraste instantáneo e inconfundible sin importar qué paleta de color esté activa. En modo Oscuro, aplica ámbar dorado brillante (`#FBBF24`) con texto carbón oscuro (`#1C1917`).
  - **Compatibilidad con Versiones Previas de Android:** Se incrementó el `versionCode` a `171021` para permitir actualizaciones directas e instantáneas en el dispositivo.

---

## [1.7.10.20] - 2026-11-02

### Restaurado & Optimizado
- **Restauración de la Hero Card Prominente "Próxima Clase Hoy" en el Horario:**
  - **Diseño M3 Prominente Respaldado por Feedback de Usuarios:** En respuesta al agrado y preferencia de los usuarios, se recuperó la tarjeta hero completa y distinguida para `PRÓXIMA CLASE HOY` frente al banner reducido, ofreciendo una jerarquía visual clara y atractiva.
  - **Componentes Visuales Enriquecidos:** Contenedor redondeado M3 (`rounded-2xl sm:rounded-3xl`) con fondo tonal dinámico (`bg-[#D0E4FF] dark:bg-[#004B76]`), chip distintivo con icono de destellos (`Sparkles`) en contenedor ámbar, nombre de materia destacado, insignia de código de asignatura con tipografía monoespaciada en alto contraste, hora de inicio, modalidad presencial/virtual (con iconos de `MapPin` o `Laptop`) y profesor asignado.
  - **Resumen Diario Proporcional:** Incorporación del contador `Total hoy: X clases` adaptado tanto para móviles (junto a la cabecera del badge) como para escritorio (en el extremo derecho de la tarjeta).
  - **Jornada Completada:** Mantenimiento de la tarjeta celebratoria de jornada completada con mensaje de ánimo e icono de verificación esmeralda.

---

## [1.7.10.19] - 2026-11-02

### Añadido & Optimizado
- **Adaptación Cromática Dinámica de Widgets Android a Material You (Claro/Oscuro):**
  - **Sincronización Total de Paleta:** Los widgets de Android ahora se tiñen dinámicamente con la paleta activa seleccionada por el usuario (Aqua Turquesa, Lavanda Iris, Rosa Pastel, Bosque Esmeralda, Melocotón Cálido, Azul Océano, Cereza Carmesí o Clásico Pastel) tanto en modo Claro como Oscuro.
  - **Arquitectura de Tintado con RemoteViews:** Se implementó WidgetThemeHelper.java para resolver tokens semánticos (surface, cardBg, surfaceContainer, primary, onPrimary, onSurface, onSurfaceVariant), aplicando capas tintables vectoriales en esquinas redondeadas (20dp para widget, 12dp para tarjetas, 10dp para botones de día y 6dp para badges).
  - **Transmisión de Tokens en Tiempo Real:** WidgetSyncService.ts calcula y empaqueta la paleta activa en el payload JSON hacia WidgetBridge, reactivando la actualización instantánea ante cambios en Ajustes con debounce seguro.
- **Solución al Congelamiento de Navegación entre Días en el Widget:**
  - **Eliminación de Bloqueo de Disco:** Se sustituyó editor.commit() por editor.apply() en ScheduleDayWidgetProvider, evitando pausas sincrónicas en el hilo del BroadcastReceiver.
  - **Identificador de Día Único en URI de Adaptador:** Se configuró el serviceIntent.setData(...) con el día explícito (/day_ + selectedDay), forzando a los launchers del sistema (incluyendo HyperOS / MIUI) a conmutar y renderizar la lista del día seleccionado de forma inmediata sin desincronizaciones de IPC.

---

## [1.7.10.18] - 2026-11-02

### Añadido & Optimizado
- **Insignias de Conteo Reactivas en Menú de Navegación (PC y Móvil):**
  - **Soporte Completo de Conteo:** Incorporación del badge de conteo para el módulo de **Profesores** (cantidad de catedráticos registrados) y para el módulo de **Apuntes** (cantidad total de notas y apuntes tomados), complementando las insignias existentes de Materias y Archivos.
  - **Barra Superior Desktop (Navbar):** Unificación del cálculo y renderizado de píldoras tonales M3 (getBadgeCount), adaptándose armónicamente tanto en modo claro como en modo oscuro con alto contraste según el estado activo de la pestaña.
  - **Barra de Navegación Móvil (BottomNav):** Integración de insignias flotantes con paleta cromática semántica M3 adaptativa: Violeta terciario (#6750A4 / #D0BCFF) para docentes y Ámbar cálido (#B26B00 / #FFB86A) para apuntes de cátedra.
  - **Reactividad Instantánea Offline-First:** Conectado directamente a las consultas reactivas useLiveQuery de Dexie.js en App.tsx, actualizando los indicadores al momento exacto en que se añade, edita o elimina un registro.

---

## [1.7.10.17] - 2026-11-02

### Corregido & Optimizado
- **Solución al Recorte (Clipping Trap) de Menús Kebab vía React Portal (`M3KebabMenu.tsx` & `Card.tsx`):**
  - **Diagnóstico:** Los menús contextuales quedaban cortados por la base de la tarjeta debido al estilo `overflow-hidden` nativo de `<Card>` y el anidamiento `absolute` en el DOM local.
  - **Renderizado Soberano en Portal (`createPortal`):** El contenedor flotante de `M3KebabMenu` ahora se monta directamente en el `document.body` con posición fija (`fixed`) y `z-index: 9999`, haciéndolo 100% inmune a `overflow: hidden`, contextos de apilamiento y bordes redondeados de tarjetas.
  - **Cálculo Preciso de Coordenadas Viewport:** Medición milimétrica del disparador (`getBoundingClientRect()`) con un ancho ampliado de 230px que evita truncamientos de texto como *"Archivos vinculados (0)"*.
  - **Desenganche Táctil en Scroll:** Si el usuario realiza un scroll en la vista, el menú se desvanece suavemente para prevenir desfasajes visuales flotantes.
  - **Limpieza de Card:** Eliminación del `overflow-hidden` forzado en el contenedor base `Card.tsx`.

---

## [1.7.10.16] - 2026-11-02

### Optimizado
- **Descongestión Integral y Menú Kebab en Horario Semanal y Diario (`ScheduleView.tsx`):**
  - Erradicación de la acumulación de micro-botones en las tarjetas de clases tanto en la vista semanal (`Weekly`) como en la vista diaria (`Daily`).
  - En la vista semanal: reemplazo de los 3 botones apiñados (`FileEdit`, `Edit2`, `Trash2`) en columnas estrechas por un menú `M3KebabMenu (size="sm")`, liberando espacio para el rango horario y el nombre de la materia.
  - En la vista diaria: erradicación de los botones de edición y borrado en la cabecera; se agrupan ordenadamente en el menú Kebab (`Editar clase`, `Tomar apunte`, `Eliminar clase`), manteniendo en el pie el botón primario de acción de pulgar (*Thumb Zone*).

---

## [1.7.10.15] - 2026-11-02

### Optimizado
- **Estandarización Canónica de Menú Kebab en Cuaderno de Apuntes (`NotesView.tsx`):**
  - Unificación de menús contextuales duplicados e independientes en los modos cuadrícula (*Grid*) y lista (*List*), sustituyéndolos por el componente universal `M3KebabMenu`.
  - Supresión de overlays estáticos a pantalla completa (`fixed inset-0`) y estados locales redundantes (`activeMenuNoteId`), reduciendo el tamaño del bundle JavaScript.
  - Dotación de *Smart Flip* vertical automático: los menús de notas situadas en la parte inferior de la galería se orientan hacia arriba sin salirse del viewport ni requerir scroll artificial.
  - Soporte nativo para retroceso con botón físico de Android (`useBackButton`) y tecla `Escape`.

---

## [1.7.10.14] - 2026-11-02

### Optimizado
- **Descongestión Integral y Menú Kebab en Directorio de Catedráticos (`ProfessorsView.tsx`):**
  - Eliminación de los botones individuales de edición y eliminación (`Edit2`, `Trash2`) en la cabecera de la tarjeta de contacto.
  - Supresión del botón de borrado en rojo estridente que generaba sesgo visual negativo y riesgo de toque accidental en móviles.
  - Integración del menú universal `M3KebabMenu` (⋮) agrupando: *"Editar catedrático"*, *"Llamar por teléfono"*, *"Enviar correo"* y *"Eliminar catedrático"* (con estilo semántico destructivo).
  - Mayor espacio horizontal (+30%) para el nombre del docente y sus chips de materias asociadas.

---

## [1.7.10.13] - 2026-11-02

### Optimizado
- **Descongestión Integral y Menú Kebab en Tarjetas de Asignaturas (`SubjectsView.tsx`):**
  - Erradicación de la fila saturada de 3 micro-botones individuales en la cabecera de tarjeta (`FolderOpen`, `Edit2`, `Trash2`).
  - Integración del menú universal `M3KebabMenu` en la esquina superior derecha: agrupa ordenadamente las acciones *"Editar asignatura"*, *"Archivos vinculados (X)"*, *"Ver apuntes (Y)"* y *"Eliminar asignatura"* (con estilo destructivo en rojo).
  - Liberación de más del 40% de ancho útil para el título de la materia y su chip de código (`ASIGNATURA`), reduciendo truncamientos forzados.
  - Reestructuración del pie de tarjeta: chips de métricas interactivas a la izquierda (bloques semanales, archivos adjuntos y apuntes) y botón de acción primaria *"Ver apuntes"* claramente posicionado en el *Thumb Zone* inferior.

---

## [1.7.10.12] - 2026-11-02

### Añadido & Optimizado
- **Componente Universal Canónico de Menú Contextual M3 (`M3KebabMenu.tsx`):**
  - Implementación de menú flotante canónico de 3 puntos (⋮ / *Kebab Overflow Menu*) bajo directrices de Material Design 3 y UI/UX Pro Max.
  - Objetivo táctil envolvente de 44×44px para cumplimiento estricto de WCAG 2.1 AA en dispositivos móviles.
  - Detección reactiva de bordes (*Smart Flip* vertical y horizontal) que se adapta si el espacio inferior es inferior a 220px, abriendo hacia arriba automáticamente sin desbordamiento.
  - Integración nativa con la pila de retroceso de Android (`useBackButton` con prioridad 85) y cierre automático al pulsar la tecla `Escape` o hacer clic exterior.
- **Descongestión Integral de Tarjetas en el Módulo de Documentos (`DocumentsView.tsx`):**
  - Eliminación de la acumulación de 3 micro-botones individuales en el pie y cabecera de las tarjetas (`Info`, `RefreshCw`, `Trash2`).
  - Agrupación ordenada de acciones secundarias y destructivas en el menú Kebab contextual: *"Abrir archivo / enlace"*, *"Ficha técnica y ruta"*, *"Reasignar asignatura"* y *"Quitar acceso directo"* (con variante semántica destructiva).
  - Liberación de más del 65% de espacio horizontal en el pie de tarjeta: el badge de materia y su nombre disponen ahora de ancho amplio sin truncamientos agresivos.
  - Retención limpia de la acción primaria *"Abrir"* en la zona ergonómica del pulgar (*Thumb Zone*) con micro-interacción y estado de carga (`animate-spin`).

---

## [1.7.10.11] - 2026-11-02

### Añadido
- **Diálogo de Confirmación Anti-Pérdida de Datos en Vincular Documento (`DocumentLinkForm.tsx`):**
  - Implementación de modal de confirmación inteligente (`showDiscardModal`) al presionar el botón "Cancelar", la flecha de retroceso superior (`ArrowLeft`) o el botón físico/gesto de navegación de Android (`useBackButton` con prioridad `SUBVIEW`).
  - Detección contextual del contenido: advierte específicamente con el nombre del archivo seleccionado o del enlace ingresado antes de descartar el formulario.
  - Diseño M3 con squircle ambarino (`AlertTriangle`), botón primario "Seguir editando" y botón de acción destructiva "Salir sin guardar" con touch target accesible de 44px.

---

## [1.7.10.10] - 2026-11-02

### Optimizado
- **Refactorización de Interfaz con Inteligencia de Diseño UI/UX Pro Max en Documentos (`DocumentLinkForm`, `DocumentDetailView`, `DocumentReassignView`):**
  - **Ergonomía de Toque y Accesibilidad (WCAG 2.1 AA):** Estandarización de objetivos táctiles mínimos de 44×44px en botones de navegación (`ArrowLeft`), selectores y botones de acción.
  - **Proporciones y Peso Visual de Iconos:** Calibración armónica de iconos SVG (18px a 28px) con grosor de trazo M3 (`stroke-[2.2]` a `stroke-[2.5]`) y squircles cromáticos de 56×56px y 64×64px según el tipo de archivo.
  - **Zona Interactiva de Carga (Dropzone):** Soporte completo para arrastrar y soltar (Drag & Drop) con retroalimentación visual inmediata (`isDraggingOver`), visualización en micro-píldoras de colores canónicos por formato admitido (PDF, DOCX, PPTX, XLSX, FOTOS) y tarjeta de previsualización de archivo seleccionado con tamaño en KB/MB y botón de descarte rápido.
  - **Limpieza de Desplazamiento y Ritmo Vertical:** Eliminación de barras grises antiestéticas de scroll horizontal en el carrusel táctil de asignaturas (`scrollbar:hidden`).
  - **Ergonomía de Pulgar (Thumb Zone):** Botones de acción inferiores con diseño adaptativo móvil (ancho completo cómodo para el pulgar en teléfonos y alineación derecha en ordenadores).

---

## [1.7.10.9] - 2026-11-02

### Corregido
- **Ocultamiento de barras de navegación superior e inferior en sub-apartados de Documentos (`App.tsx` & `DocumentsView.tsx`):**
  - Implementación del hook de sincronización `onEditorActiveChange` en `DocumentsView.tsx` y conexión con el manejador `handleDocumentsEditorChange` en `App.tsx`.
  - Al acceder a los apartados independientes de vinculación (`DocumentLinkForm`), ficha técnica (`DocumentDetailView`) o reasignación (`DocumentReassignView`), la barra superior (`Navbar`) y la barra inferior de navegación móvil (`BottomNav`) se ocultan automáticamente, otorgando el 100% del área visible en pantalla sin interferencias visuales.

---

## [1.7.10.8] - 2026-11-02

### Corregido & Optimizado
- **Erradicación de menús emergentes y modales en el apartado de Documentos (`DocumentsView.tsx`):**
  - Transformación integral de flujos a **apartados independientes a pantalla completa**:
    - **`DocumentLinkForm.tsx`:** Apartado dedicado para vincular archivos locales y enlaces web con espacio ilimitado, dropzone de carga interactiva, selección rápida de asignaturas, previsualización de archivo y botones M3 ergonómicos.
    - **`DocumentDetailView.tsx`:** Apartado dedicado para ficha técnica, especificaciones MIME, rutas locales sandboxed de Android y FileProvider URI con botones de copiado y apertura directa sin dobles barras de desplazamiento.
    - **`DocumentReassignView.tsx`:** Apartado dedicado para reasignar la materia de un documento con selector M3 amplio y catálogo en cuadrícula.
  - Integración de `useBackButton` con prioridad `SUBVIEW` en cada apartado para garantizar retroceso fluido en móviles Android sin cerrar la aplicación.
- **Detección inteligente de dirección en selector M3 (`M3Select.tsx`):**
  - Incorporación de cálculo dinámico de posición (`openDirection`): si el espacio inferior en la ventana es menor a 260px, el menú desplegable se orienta automáticamente hacia arriba (`bottom-[calc(100%+6px)]`), evitando desbordamientos y recortes visuales.

---

## [1.7.10.7] - 2026-11-02

### Corregido
- **Erradicación de bucle infinito de renders en editor de notas (`NoteEditor.tsx` & `RichTextEditor.tsx`):**
  - Desacoplamiento de disparadores imperativos de inserción multimedia: reemplazo del estado reactivo `useState` por referencias mutables `useRef<(() => void) | null>(null)` y callbacks estables `useCallback` para los hooks `onTriggerCameraReady`, `onTriggerGalleryReady` y `onEditorReady`.
  - Eliminación del error en consola `Maximum update depth exceeded` (+2160 ciclos repetitivos) al invocar la cámara o galería desde el menú superior de la barra de redacción.
- **Eliminación de advertencia de extensión duplicada en TipTap (`RichTextEditor.tsx`):**
  - Remoción de la importación redundante `@tiptap/extension-underline`: `@tiptap/starter-kit` v3+ ya incluye y gestiona de forma nativa la extensión de subrayado, eliminando la advertencia `[tiptap warn]: Duplicate extension names found: ['underline']` preservando todas las funcionalidades del formateador de texto.
- **Centralización Singleton de plugin nativo Capacitor (`src/shared/plugins/widgetBridge.ts`):**
  - Creación del módulo centralizado `widgetBridge.ts` con interfaz unificada `WidgetBridgePlugin` y registro único mediante `registerPlugin('WidgetBridge')`.
  - Refactorización de `backup.ts`, `widgetSyncService.ts` y `useSubjectDocuments.ts` para importar la instancia singleton, eliminando por completo los errores reiterados `Capacitor plugin "WidgetBridge" already registered. Cannot register plugins twice.`

---

## [1.7.10.6] - 2026-11-02

### Optimizado
- **Reorganización y Densidad M3 en Ajustes y Configuración (`SettingsView.tsx` & `SettingsModal.tsx`):**
  - Descongestión del Menú Principal: Tarjeta de identidad del campus compactada (`p-2.5 sm:p-3`, avatar `w-9 h-9 sm:w-10 sm:h-10`, badges `px-2 py-0.5 text-[10px]`). Filas de navegación compactadas de `p-3.5` a `p-2.5 sm:p-3` con esquinas `rounded-2xl sm:rounded-3xl` e iconos en squircle de 32px (`w-8 h-8`).
  - Sub-vistas Especializadas de Alta Densidad:
    - **Apariencia y Tema:** Selector de luminosidad (Claro/Oscuro/Auto) con tarjetas compactas de 38px de altura; grilla adaptativa de paletas Material You con previsualización armónica sin saltos de línea ni desbordamientos; Wallpaper Studio estilizado con miniaturas de tapiz de 44px (`h-11`), sliders compactos de opacidad, escala y blur, y previsualización en vivo descongestionada.
    - **Semestre y Horario:** Input y botón de periodo lectivo compactados (`py-2`, `h-9 sm:h-10`), botones de vista semanal/diaria y micro-píldoras de días visibles.
    - **Notificaciones y Avisos:** Píldora de comprobación de permisos y prueba compacta; botones de momentos de aviso (15 min antes, al iniciar, sonido) en tarjetas `p-2.5`.
    - **Fotografías y Pizarrón:** Tarjetas de compresión 720p y 1080p descongestionadas (`p-3 rounded-xl sm:rounded-2xl`).
    - **Acerca de:** Ficha técnica y créditos condensados sin scroll forzado.
  - Sincronización Segura sin Renders en Cascada: Erradicación del efecto síncrono `setSemesterInput(settings.semesterName)` sincronizándolo directamente durante la fase de renderizado, y adición de callback memoizado para `refreshStorageEstimate`.
- **Descongestión y Prevención de Fugas en Almacenamiento (`BackupSection.tsx`):**
  - Contenedor rediseñado con padding equilibrado `p-3 sm:p-4 rounded-2xl sm:rounded-3xl` (reducción de más del 35% de espacio residual).
  - Bloques de Exportación e Importación organizados en cuadrículas de 2 columnas de alta densidad con tipografía y badges optimizados.
  - Control de temporizadores (`copiedTimerRef`) con descarte garantizado en el ciclo de desmontaje (`clearTimeout`), previniendo fugas de memoria en WebViews móviles.
  - Modal de restauración por texto JSON rediseñado con área de texto compacta de 6 filas y botones de acción directos.

---

## [1.7.10.5] - 2026-11-02

### Optimizado
- **Reorganización y Densidad M3 en Documentos (`DocumentsView.tsx`):**
  - Descongestión de Tarjetas de Documentos: Reducción de padding general de `p-3.5 rounded-[24px]` a `p-3 rounded-2xl sm:rounded-3xl`, squircle de formato compacto (`w-9 h-9 sm:w-10 sm:h-10`) y acciones ergonómicas integradas sin saltos forzados de línea.
  - Barra de búsqueda y selector M3: Reducción de altura a `h-10 sm:h-11` con borrado atómico y selector de ordenamiento `M3Select` en píldora compacta.
  - Micro-chips de asignaturas y formatos: Reducción de padding de filtros a píldoras de baja huella vertical (`px-2.5 py-1` y `px-2 py-0.5`).
  - Optimización de rendimiento $O(1)$: Creación de mapa memoizado `subjectDocCounts` erradicando el filtrado redundante de arrays en cada píldora de materia durante el renderizado.
  - Prevención de fugas de memoria: Control y limpieza estricta de temporizadores (`clearTimeout`) en notificaciones y copiado al portapapeles.
  - Modales compactos: Descongestión de la ficha técnica del archivo, del diálogo de vinculación de archivos/enlaces y del modal de reasignación de materia.

---

## [1.7.10.4] - 2026-11-02

### Optimizado
- **Reorganización y Densidad M3 en Apuntes (`NotesView.tsx`):**
  - Descongestión de Galería: Rediseño compacto de tarjetas estilo hoja de papel (`rounded-2xl sm:rounded-3xl`, padding `p-2.5 sm:p-3`, miniatura `p-2 my-2`), aumentando en más del 40% la cantidad de documentos visibles simultáneamente en pantalla sin desplazamiento vertical forzado.
  - Barra de búsqueda M3 compactada a `h-10 sm:h-11` y micro-chips de asignaturas con espaciado optimizado.
  - Modo Lectura refinado: reducción de márgenes envolventes masivos (`p-5 sm:p-10` a `p-3.5 sm:p-6 lg:p-7`), encabezado compacto de 44px y grilla de fotografías de pizarrón de alta densidad.
  - Erradicación de bucles y renderizados en cascada: sincronización de filtros durante el ciclo de render sin recurrir a efectos síncronos con `setState`, y memoización $O(1)$ de asignaturas mediante `subjectMap` erradicando barridos repetitivos de arrays en el mapeo de documentos.
- **Lienzo y Dock de Redacción Compacto (`NoteEditor.tsx` & `RichTextEditor.tsx`):**
  - Barra de edición superior compactada a `py-2` con controles de acción discretos (guardar, deshacer, rehacer, inserción y opciones).
  - Título y metadatos de asignatura integrados sin márgenes inflados, ganando más del 15% de área de escritura útil en móviles y pantallas de portátiles.
  - Barra inferior fija de herramientas tipográficas rediseñada bajo estándares M3 con altura compacta (`py-1.5`) y botones ergonómicos de formato y captura multimedia.

---

## [1.7.10.3] - 2026-10-23

### Optimizado
- **Reorganización y Densidad M3 en Profesores (`ProfessorsView.tsx`):**
  - Banner de asesorías y cubículos descongestionado: sustitución de tarjeta pesada aislada por píldora compacta `rounded-2xl` de 38px que reduce drásticamente el espacio vertical superior.
  - Barra de búsqueda M3 compactada a `h-10 sm:h-11` con botones de borrado atómico.
  - Tarjetas de catedrático de alta densidad: avatar de contacto (`size="contact"`), micro-pills de materias asignadas y micro-acciones discretas de edición y eliminación (`w-7 h-7 sm:w-8 sm:h-8`).
  - Optimización de rendimiento: creación de mapa de materias `subjectMap` memoizado con `useMemo` para búsquedas en tiempo $O(1)$ erradicando barridos repetitivos de arrays en el renderizado de la lista y en el filtro de búsqueda.
- **Formulario de Catedrático Compacto (`ProfessorForm.tsx`):**
  - Unificación estructural: sustitución de 3 tarjetas masivas separadas por un contenedor único M3 de alta densidad.
  - Sustitución de vista previa gigante de 140px por una tira fina viva de 38px con avatar e indicador de estado en tiempo real.
  - Sección de identidad visual compacta: micro-swatches circulares de color de 28px (`w-7 h-7`) y chips horizontales de selección de muñequito/ícono.
  - Distribución eficiente en cuadrícula para datos personales (correo, teléfono, cubículo, materias y notas de asesoría) reduciendo el desplazamiento vertical en un 55%.

---

## [1.7.10.2] - 2026-10-23

### Optimizado
- **Reorganización y Densidad M3 en Materias (`SubjectsView.tsx`):**
  - Condensación de métricas superiores (*Materias*, *Créditos*, *Bloques*): reducción de padding de `p-3.5 sm:p-5` a `p-2 sm:p-2.5 rounded-2xl` y tipografía optimizada, liberando espacio superior en pantallas móviles.
  - Tarjetas de asignatura de alta densidad: avatar de materia optimizado (`w-9 h-9 sm:w-10 sm:h-10`), erradicación de cajas vacías punteadas y renderizado estrictamente condicional de metadatos (docente, aula y créditos).
  - Micro-acciones agrupadas y ergonómicas: botones de acceso directo a *Archivos* y *Apuntes* compactados sin saltos de línea forzados.
  - Prevención de recálculos: memoización estricta de `totalCredits` con `useMemo` evitando recomputaciones innecesarias durante la navegación o apertura de modales.
- **Formulario de Registro y Edición de Asignatura Compacto (`SubjectForm.tsx`):**
  - Unificación estructural: fusión de 3 tarjetas masivas separadas (`rounded-[28px]`, `p-5`) en un único contenedor ergonómico M3 con distribución en rejilla fluida.
  - Reducción del Live Preview de 160px a una píldora viva de estado de solo 38px, ahorrando más de 120px de espacio vertical.
  - Selector de color e icono de ultra baja huella: micro-swatches circulares de 28px (`w-7 h-7`) y chips de icono horizontales compactos con auto-scroll.
  - Desplegable M3Select de docente titular con panel colapsable de creación rápida de profesor inline y memoización con `useMemo` de `professorOptions`.
  - Reducción del 50% de altura vertical total en pantallas táctiles y escritorio.

---

## [1.7.10.1] - 2026-10-23

### Optimizado
- **Reorganización y Densidad M3 en Horario (`ScheduleView.tsx`):**
  - Rediseño compacto de tarjetas semanales (`weekly`), reduciendo la altura vertical de cada bloque en un 40% y eliminando anidamientos innecesarios para permitir visualizar múltiples clases simultáneas en pantalla sin scroll excesivo.
  - Píldora de estado de jornada no invasiva: sustitución de la tarjeta gigante vacía de fin de jornada por un badge sutil que no desplaza el contenido hacia abajo.
  - Optimización de rendimiento y prevención de bucles: memoización con `useMemo` de filtros temporales (`todaySlots`, `daySlots`, `activeClassNow`, `nextClassToday`), asegurando 0ms de latencia y eliminando re-renders redundantes en móvil y escritorio.
- **Formulario de Cátedra Compacto (`ScheduleSlotForm.tsx`):**
  - Unificación estructural: sustitución de 4 tarjetas masivas aisladas (Live Preview gigante de 200px, 2 botones gigantescos de modalidad) por un contenedor único de alta densidad Material Design 3.
  - Selector segmentado de modalidad en cápsula compacta (`Presencial` / `Virtual`) en línea con la selección de materia.
  - Reducción del 55% de altura vertical, permitiendo completar el formulario sin desplazamiento forzado en laptops y dispositivos móviles.
  - Memoización de opciones de selectores (`subjectOptions`, `professorOptions`, `dayOptions`) para erradicar recálculos en cada pulsación.

---

## [1.7.9.12] - 2026-10-22

### Añadido
- **Soporte Nativo para Windows (.exe):** Configuración de **Electron v45** y **electron-builder** con empaquetado NSIS para distribución de instalador de escritorio de 64 bits.
- **Apertura de Documentos Nativa en el SO:** Canal IPC en `electron/preload.cjs` y `electron/main.cjs` que delega la apertura de archivos al visor predeterminado de Windows (Adobe Acrobat, Foxit, Word, Excel) mediante `shell.openPath` en lugar de descargar el archivo.
- **Componente ErrorBoundary:** Interceptor de excepciones no controladas en React con diseño Material Design 3, diagnóstico técnico en pantalla y botones de acción ("Reintentar acción" y "Recargar aplicación") en `src/shared/components/ErrorBoundary.tsx`.

### Corregido
- **Bloqueo del instalador de Windows:** Integración de macros `electron/installer.nsh` (`customInit` / `customUnInit`) que terminan procesos residuales con `taskkill` evitando el aviso de *"No se puede cerrar Agenda Universitaria"*.
- **Logo roto en la barra superior:** Migración de rutas absolutas `/app-icon-claro.svg` a relativas seguras `./app-icon-claro.svg` compatibles con el protocolo `file://` en `Navbar.tsx` y `SettingsView.tsx`.
- **Violación de Rules of Hooks en ScheduleView:** Reubicación de los hooks de desplazamiento semanal (`weeklyScrollRef`, `canScrollLeft`, `canScrollRight`, `checkScroll`, `useEffect`) antes del retorno condicional `if (isModalOpen)`, eliminando el error `Rendered fewer hooks than expected`.
- **Manejo defensivo en migración de esquemas:** Aplicación de Defensive Array Coalescing `(p.subjectIds || []).includes(...)` y safe navigation sobre `classroom` para evitar excepciones `TypeError: Cannot read properties of undefined`.

---

## [1.7.9.11] - 2026-10-22

### Añadido
- **Cuadrícula Semanal Responsiva para Laptops (1366x768):** Sustitución de anchos rígidos mínimos (`min-w-[1500px]`) por `lg:min-w-0` y `xl:min-w-0`, permitiendo que el horario semanal de 5, 6 y 7 días encaje al 100% del viewport sin desbordamiento.
- **Botones Flotantes de Desplazamiento Horizontal:** Inclusión de controles táctiles reactivos `ChevronLeft` y `ChevronRight` que aparecen únicamente cuando el contenido del horario excede el ancho de la ventana.

---

## [1.7.9.10] - 2026-10-21

### Corregido
- **Prevención de desbordamiento en tarjeta de paletas:** Corrección geométrica en `SettingsView.tsx` para evitar que los swatches de color de Material You desborden el contenedor en pantallas móviles angostas.

---

## [1.7.9.9] - 2026-10-21

### Añadido
- **Estudio de Fondos Adaptativos (AppWallpaper Studio):** Soporte para 8 patrones vectoriales SVG de baja opacidad y soporte para fotografías personalizadas con desenfoque Gaussiano renderizado en GPU.

---

## [1.7.9.8] - 2026-10-21

### Corregido
- **Escudo Anti Ghost-Clicks en FAB:** Implementación de retardo de activación de 220ms y escudo de fase de captura para evitar pulsaciones accidentales a través de capas en móviles.

---

## [1.7.9.1] a [1.7.9.7] - 2026-10-21

### Añadido
- **Módulo de Archivos y Documentos por Materia (`DocumentsView.tsx`):**
  - Almacén de archivos PDF, presentaciones, enlaces a Google Drive y OneDrive asociados a asignaturas.
  - Base de datos IndexedDB dedicada (`AgendaDocsCacheDB`) para blobs sin sobrecargar la base de datos principal.
  - Filtros en tiempo real por formato (.pdf, .docx, .xlsx, .pptx, enlaces), buscador reactivo y ordenamiento por fecha/alfabético.

---

## [1.7.8] - 2026-10-16

### Añadido
- **Componente Universal M3Select (`M3Select.tsx`):**
  - Reemplazo total de elementos `<select>` nativos del sistema operativo por menús flotantes canónicos de Material Design 3 (`rounded-[22px]`, elevación de sombreado y checkmarks de selección activa).
  - Soporte de variantes `field` (para formularios) y `pill` (para barras de ordenamiento).

---

## [1.7.5] a [1.7.7] - 2026-10-16

### Añadido
- **Sistema de Temas Dinámicos Material You:**
  - 8 paletas cromáticas inspiradas en Google Pixel (Azul Google, Menta, Ámbar, Índigo, Carmesí, Teal, Púrpura, Slate).
  - Inyección reactiva en `:root` CSS Custom Properties con tiempo de conmutación $\le 1$ ms.
- **Formularios Canónicos Material Design 3:** Tarjetas elevadas (`rounded-[28px]`), inputs `Surface Container High` y switches ergonómicos.
- **Contraste WCAG Canónico:** Contraste $\ge 5:1$ en FABs de modo claro y erradicación de triplicados de acciones en el modo lectura.

---

## [1.7.0] a [1.7.4] - 2026-10-16

### Añadido
- **Directorio de Profesores Estilo Contactos:** Búsqueda continua, tarjetas de acción rápida, avatares squircles y directorio de cubículos.
- **Editor Full-Bleed de Apuntes (Estilo Google Docs):** Erradicación de tarjetas contenedoras, superficie completa para redacción y menú contextual de tres puntos (⋮).
- **Arquitectura Keep-Alive (Tab Retention):** Preservación de componentes montados en el DOM con alternancia CSS (`block` vs `hidden`) para transiciones de 0 ms y sin parpadeos.

---

## [1.6.0] a [1.6.9] - 2026-10-16

### Optimizado
- **Prevención de Sobrecalentamiento y Fuga de Memoria:** Clausura explícita de `ImageBitmap.close()`, consultas livianas de solo claves (`keys()`) en Dexie y debounce en alarmas locales.
- **Integración con SAF en Android:** Selector nativo de archivos con `ACTION_OPEN_DOCUMENT` para respaldo y restauración atómica en formato JSON.
- **Ajustes Agrupados Estilo Telegram:** Subvistas dedicadas con jerarquía de navegación LIFO en el botón físico Atrás de Android.

---

## [1.0.0] a [1.5.5] - 2026-10-14 a 2026-10-15

### Añadido
- **Lanzamiento Inicial de Agenda Universitaria:**
  - Horario semanal y diario con cálculo en vivo de clases.
  - Catálogo de asignaturas y cálculo de créditos.
  - Directorio de profesores y vinculación curricular.
  - Cuaderno de apuntes con editor WYSIWYG TipTap y fotos del pizarrón.
  - Arquitectura Offline-First con Dexie.js (IndexedDB).
  - Notificaciones locales programadas y soporte de instalación PWA.
