import { compareVersions } from '../utils/version';
import { APP_INFO } from './appInfo';

/**
 * Historial de cambios ("Novedades") que viaja dentro de la app: se consulta sin internet desde
 * Ajustes → Acerca de la agenda y alimenta el aviso "Lo nuevo" tras actualizar.
 *
 * Al publicar una versión, su entrada se agrega AQUÍ primero (la más nueva arriba); de ella salen
 * también los "highlights" de public/version.json y las notas de la Release en GitHub.
 */
export type ChangeKind = 'nuevo' | 'mejora' | 'correccion';

export interface ChangeItem {
  kind: ChangeKind;
  text: string;
}

export interface ChangelogEntry {
  version: string;
  /** Fecha de publicación (YYYY-MM-DD). */
  date: string;
  /** Tema de la versión en pocas palabras. */
  title: string;
  changes: ChangeItem[];
}

export const CHANGE_GROUP_LABELS: Record<ChangeKind, string> = {
  nuevo: 'Nuevo',
  mejora: 'Mejoras',
  correccion: 'Correcciones',
};

export const CHANGELOG: readonly ChangelogEntry[] = [
  {
    version: '1.7.11.36',
    date: '2026-12-22',
    title: 'Cambiar de apartado ahora es inmediato',
    changes: [
      { kind: 'mejora', text: 'Los apartados y las pantallas aparecen al instante, aunque tengas muchas actividades. Quitamos la animación circular al abrir pantallas, que hacía esperar.' },
      { kind: 'correccion', text: 'Si tocabas dos apartados seguidos, la barra a veces ignoraba el segundo toque. Ya responde siempre.' },
      { kind: 'mejora', text: 'La Agenda ya no se traba al abrirla cuando tienes muchas actividades.' },
    ],
  },
  {
    version: '1.7.11.35',
    date: '2026-12-22',
    title: 'La agenda va más ligera en la computadora',
    changes: [
      { kind: 'mejora', text: 'La nieve de Navidad y los fuegos de Año Nuevo se ven igual, pero ya casi no cargan la computadora. Si notabas lenta la agenda en estas fechas, era por eso.' },
      { kind: 'mejora', text: 'La decoración de temporada se detiene cuando usas otra ventana o hay algo abierto encima, y no aparece mientras escribes un apunte.' },
      { kind: 'mejora', text: 'En computadoras con pocos recursos, el Modo Ultra Fluidez se activa solo y te avisa una vez. Puedes apagarlo en Ajustes → Apariencia.' },
    ],
  },
  {
    version: '1.7.11.34',
    date: '2026-12-22',
    title: 'El clima en tu Horario y tu voz en los avisos',
    changes: [
      { kind: 'nuevo', text: 'El clima de tu ciudad en la cabecera del Horario y el pronóstico de cada día. Al tocarlo ves las próximas 24 horas, la semana y el tiempo a la hora de tus clases.' },
      { kind: 'nuevo', text: 'El resumen del día incluye el clima y te dice si conviene llevar paraguas a una clase.' },
      { kind: 'nuevo', text: 'Graba tu voz para el aviso de una actividad, por ejemplo un saludo de cumpleaños. En Windows suena al llegar el aviso; en el navegador puedes grabarla y llevarla en tu copia.' },
      { kind: 'nuevo', text: 'En Windows, el clima también aparece al pasar el ratón por el ícono de la agenda, junto al reloj.' },
      { kind: 'nuevo', text: 'Si el campus no se está actualizando solo, porque falta el enlace o porque dejó de funcionar, te lo dicen Ajustes, Agenda → Campus y la campana.' },
      { kind: 'mejora', text: 'Las versiones nuevas quedan fijadas en la campana. En Windows se descargan mientras usas la agenda y te avisa cuando están listas para instalar.' },
      { kind: 'mejora', text: 'Horario, a fondo: cada clase dice si ya terminó, está en curso o es la próxima, ves lo que sigue después y entras a la reunión con un toque. Desde Semana también puedes unirte y abrir los archivos.' },
      { kind: 'mejora', text: 'Crear una clase es más rápido: la hora de fin se propone sola, te avisa si se cruza con otra y puedes crear la materia ahí mismo.' },
      { kind: 'mejora', text: 'Agenda, a fondo: con «Pasar a mañana» mueves lo que no alcanzaste, y al elegir la materia te propone la fecha de su próxima clase.' },
      { kind: 'mejora', text: 'En el calendario puedes pasar de semana sin abrir el mes, y tocar el examen de «Esta semana» abre su ficha.' },
      { kind: 'mejora', text: 'Al anotar algo, lo principal va junto arriba, y te avisa si los avisos que elegiste ya pasaron para esa fecha.' },
      { kind: 'mejora', text: 'Materias, a fondo: las tarjetas van por orden alfabético y dicen cuántos pendientes tienes. En su ficha ves primero lo que tiene fecha límite, y tocarlo lo abre en la Agenda.' },
      { kind: 'mejora', text: 'Al crear una materia o un docente basta el nombre: cada uno sale con un color distinto, te avisa si ya existe y desde ahí mismo creas la materia o el docente que falte.' },
      { kind: 'mejora', text: 'Docentes, a fondo: los encuentras sin escribir tildes, por materia o por teléfono, y en «Asesorías» tocas a uno para abrir su ficha.' },
      { kind: 'mejora', text: 'Los archivos de cada materia tienen una lista más clara: tocas para abrir, y puedes compartirlos o agregar varios a la vez.' },
      { kind: 'mejora', text: 'Biblioteca, a fondo: buscas apuntes y archivos sin escribir tildes y por materia; en Apuntes, al escribir «#» te propone tus etiquetas.' },
      { kind: 'mejora', text: 'Cambia el nombre, la materia o las etiquetas de un apunte sin abrirlo, y el nombre de un archivo desde su menú.' },
      { kind: 'mejora', text: 'Agrega varios archivos a la vez, también fotos, con materia o sin ella. Para guardar un enlace basta pegar la dirección.' },
      { kind: 'mejora', text: 'Estudio, a fondo: el reloj dice a qué hora terminas y cuántas sesiones faltan para el descanso largo. Si cortas una sesión o reinicias el ciclo por error, toca «Deshacer».' },
      { kind: 'mejora', text: 'Al terminar una sesión empiezas el descanso desde el mismo aviso, estés donde estés. Si tienes otra ventana delante, en Windows y en el navegador te llega también un aviso del sistema.' },
      { kind: 'mejora', text: 'En el registro de estudio puedes agregar lo que estudiaste sin el temporizador y corregir la materia, la hora o los minutos de una sesión.' },
      { kind: 'mejora', text: 'Sala Local, a fondo: quien quiere entrar aparece primero, invitas con un solo mensaje y, al pegarlo, se llenan la dirección y el PIN.' },
      { kind: 'mejora', text: 'Al crear una sala te sugiere el nombre de la clase que tienes ahora y recuerda tus opciones. Si retiras a alguien por error, puedes dejar que vuelva.' },
      { kind: 'mejora', text: 'En la conversación, los mensajes seguidos van juntos, los enlaces se abren al tocarlos y un botón te avisa de los nuevos. Lo que estabas escribiendo no se pierde si sales a mirar tu agenda.' },
      { kind: 'mejora', text: 'La campana ahora se llena a medida que llegan los avisos de tus clases, tu agenda y el campus. Los de otros días quedan en «Historial» durante 30 días.' },
      { kind: 'mejora', text: 'Toca «Resumen de hoy» y verás todo tu día junto: qué te queda, el clima, tus clases, tu agenda, lo vencido, el campus, lo que estudiaste y lo de mañana. Su aviso ahora también cuenta tus actividades.' },
      { kind: 'mejora', text: 'Desde la campana marcas como hecha una tarea vencida o la pasas a mañana.' },
      { kind: 'mejora', text: 'En Ajustes ves cómo te llegará el aviso de una clase tuya mientras eliges cuándo, y al tocar un tono lo escuchas.' },
      { kind: 'mejora', text: 'Si falta el permiso para avisar, la agenda te explica cómo darlo. En el navegador te dice qué avisos no pueden sonar.' },
      { kind: 'mejora', text: 'Ajustes, a fondo: un buscador encuentra cualquier opción aunque la llames de otra forma («letra», «fondo», «huella»), y el menú te dice si te falta una copia o si tu campus está conectado.' },
      { kind: 'mejora', text: 'Al elegir el color y la forma de los menús ves cómo quedan en el momento. Si no te gusta un perfil de colores o quitas tu foto de fondo, toca «Deshacer».' },
      { kind: 'mejora', text: 'Al cerrar el semestre te propone el nombre del que sigue, y si perdiste el código de recuperación de tu PIN puedes crear otro.' },
      { kind: 'mejora', text: 'Las novedades de cada versión van agrupadas: lo nuevo, las mejoras y las correcciones.' },
      { kind: 'mejora', text: 'Si eliminas por error una clase, algo de la agenda, una materia, un docente, un apunte, una foto, un archivo o una sesión de estudio, toca «Deshacer» y vuelve tal como estaba.' },
      { kind: 'mejora', text: 'Un repaso visual de toda la app: lo que eliges se ve igual en todas partes, con su ✓ y su borde, y los íconos de las materias se leen bien sobre cualquier color.' },
      { kind: 'mejora', text: 'Las cabeceras muestran datos útiles, como tus clases por semana o cuánto ocupan tus archivos, y Docentes, Apuntes y Archivos comparten la misma barra para buscar y ordenar.' },
      { kind: 'mejora', text: 'Ves cuánto avanzas: barra en las subtareas, lo que falta de la semana y un aviso cuando terminas todo lo de hoy.' },
      { kind: 'mejora', text: 'En modo oscuro, los menús de arriba y de abajo se leen mejor. En Ajustes, las copias de seguridad y los permisos son más fáciles de entender.' },
      { kind: 'correccion', text: 'En Apuntes, «Todos» muestra siempre el total, también con un filtro puesto.' },
      { kind: 'correccion', text: 'Un paso escrito en una tarea ya no se pierde si guardas sin tocar «+», y las tarjetas de la agenda respetan el formato de 12 horas.' },
      { kind: 'correccion', text: 'Si dejas una materia «Sin docente asignado», ya no sigue apareciendo con el docente anterior.' },
      { kind: 'correccion', text: 'Buscar una #etiqueta en Apuntes ya la encuentra, y «Copiar texto» conserva los párrafos y las listas.' },
      { kind: 'correccion', text: 'En el teléfono, el chat privado de la Sala Local ya no se sale de la pantalla, y tocar a un compañero guardado encuentra su sala en la misma red.' },
      { kind: 'correccion', text: 'En la campana, las fechas de tus actividades se leen desde hoy: ya no dice «mañana» en un aviso de otro día.' },
      { kind: 'correccion', text: 'Restaurar una copia ya no reemplaza tus datos sin preguntar: antes ves qué trae la copia y qué tienes ahora, y se guarda una copia de lo actual por si te equivocas de archivo.' },
      { kind: 'correccion', text: 'El código de recuperación del PIN ya no se pierde si tocas «Atrás» mientras se muestra.' },
      { kind: 'correccion', text: 'El aviso de prueba ya respeta con cuánta anticipación elegiste que te avise.' },
    ],
  },
  {
    version: '1.7.11.33',
    date: '2026-12-21',
    title: 'Lista para la nueva app de Android',
    changes: [
      { kind: 'mejora', text: 'En Android, la Agenda ya reconoce la nueva app nativa que viene en camino: cuando se publique, te avisará y la instalará encima, sin que pierdas tus datos ni tus ajustes.' },
    ],
  },
  {
    version: '1.7.11.32',
    date: '2026-12-19',
    title: 'Novedades del campus y exámenes que se marcan como rendidos',
    changes: [
      { kind: 'nuevo', text: 'Si conectas tu campus virtual, la Agenda tiene un apartado «Campus» que te dice qué actividad es nueva, cuál cambió de fecha (la de antes y la de ahora) y cuál se retiró. La campana de avisos cuenta las que no has leído.' },
      { kind: 'nuevo', text: 'Ahora también puedes completar exámenes, lecciones, foros y recordatorios, no solo tareas. Lo completado deja de avisar y sale de Próximos en tu agenda.' },
      { kind: 'mejora', text: 'Los archivos de la Biblioteca se guardan en la misma base que el resto de tu agenda. Al actualizar se pasan solos, sin que tengas que hacer nada.' },
      { kind: 'mejora', text: 'En la computadora, la hoja para compartir se ve en dos columnas, y puedes moverte con las flechas del teclado entre los apartados del menú.' },
      { kind: 'mejora', text: 'Los mensajes de error y de aviso tienen el mismo aspecto en toda la app y se leen mejor en claro y en oscuro.' },
      { kind: 'correccion', text: 'Con el bloqueo por PIN puesto, ya no se puede llegar con el teclado a la agenda que queda detrás.' },
      { kind: 'correccion', text: 'Al cambiar de apartado ya no se enciman las dos pantallas, y en el teléfono la franja de la hora no parpadea en blanco.' },
      { kind: 'correccion', text: 'La ficha que abriste desde un aviso ya no se vuelve a abrir sola al cerrar Avisos o Ajustes.' },
      { kind: 'correccion', text: '«Aún no tienes materias» y mensajes parecidos ya no aparecen un instante mientras se cargan tus datos.' },
    ],
  },
  {
    version: '1.7.11.31',
    date: '2026-12-18',
    title: 'Enviar y recibir por QR directo entre PC y teléfono',
    changes: [
      { kind: 'nuevo', text: 'En Windows ahora puedes tocar «Recibir un elemento del teléfono (mostrar QR)» para recibir un archivo, apunte, evento, materia, docente, enlace o horario desde tu celular sin abrir Sala Local.' },
      { kind: 'nuevo', text: 'En el teléfono ahora tienes «Enviar a mi PC (escanear QR)» al compartir cualquier elemento, y si escaneas el QR de recepción desde «Escanear un código QR» puedes elegir al instante qué enviar.' },
      { kind: 'mejora', text: 'En «Compartir y pasar datos» las opciones Enviar y Recibir toda tu agenda aparecen directamente en un toque, y en Windows se quita el escáner con cámara para mostrar siempre códigos QR.' },
    ],
  },
  {
    version: '1.7.11.30',
    date: '2026-12-18',
    title: 'Compartir unificado, QR universal y transición circular',
    changes: [
      { kind: 'nuevo', text: 'Hoja inferior unificada «Compartir y pasar datos» desde Horario: escáner QR universal destacado arriba, compartir horario por QR o archivo, Sala Local y transferencia completa entre dispositivos.' },
      { kind: 'nuevo', text: 'En eventos, materias, docentes, apuntes, archivos y enlaces: toca «Compartir» para pasarlos por código QR (al instante sin Wi-Fi si son ligeros, o por red local cifrada por bloques para archivos y apuntes con fotos/audios), enviarlos a la Sala Local o compartirlos por otra app (incluye el formato .agevent).' },
      { kind: 'mejora', text: 'Al abrir fichas, formularios, Avisos o Ajustes, la pantalla se expande en círculo desde donde tocaste y se contrae hacia ese mismo punto al volver (con fundido breve en Ultra Fluidez).' },
      { kind: 'mejora', text: 'Tarjetas unificadas en Próximos en tu agenda, Agenda del día, Avisos y la nueva sección «Pendiente en la agenda» dentro de cada materia, con insignia de tipo, casilla táctil más cómoda, alerta visual en vencidas y contador de pasos.' },
      { kind: 'mejora', text: 'Mayor contraste en los botones, barra de escritura y avisos del chat de la Sala Local, además de soporte para compartir eventos de agenda dentro de la sala.' },
    ],
  },
  {
    version: '1.7.11.29',
    date: '2026-12-16',
    title: 'Avisos a tu medida y campana de avisos',
    changes: [
      { kind: 'nuevo', text: 'Un evento de la agenda puede tener varios avisos (por ejemplo, un día antes y una hora antes), un aviso en el día y la hora que elijas, o «Avisarme cada día» hasta que llegue.' },
      { kind: 'nuevo', text: 'Los eventos pueden repetirse cada día, cada semana, cada 2 semanas o cada mes, y los cumpleaños y recordatorios «cada año» pasan solos al año siguiente.' },
      { kind: 'nuevo', text: 'Campana de avisos en la barra de arriba: muestra lo que va a sonar en los próximos 7 días y lo pendiente (tareas vencidas, cumpleaños de hoy). Al tocar un aviso se abre su ficha.' },
      { kind: 'mejora', text: 'Al volver de una ficha llegas a donde la abriste: si la abriste desde una notificación o desde Avisos, vuelves a Avisos; si tomaste un apunte desde el Horario, vuelves al Horario.' },
      { kind: 'mejora', text: 'Las pantallas entran y salen con una transición suave en toda la app. Con Ultra Fluidez queda solo un fundido corto.' },
      { kind: 'mejora', text: 'Los botones, las opciones y los selectores llevan íconos, y los mensajes de abajo usan los colores del menú con un ícono según lo que hiciste.' },
      { kind: 'mejora', text: 'Las filas que se deslizan de lado (filtros, días, paletas, papel tapiz…) tienen flechas para moverte a la izquierda y a la derecha.' },
      { kind: 'correccion', text: 'Los botones de los diálogos de confirmación tienen el mismo tamaño, y los mensajes ya no ponen el nombre entre comillas.' },
      { kind: 'correccion', text: 'Los botones Apuntes, Archivos y Estudiar de la ficha de una materia quedan alineados.' },
    ],
  },
  {
    version: '1.7.11.28',
    date: '2026-12-14',
    title: 'Controles del cronómetro a la vista',
    changes: [
      { kind: 'mejora', text: 'En Estudio, «Reiniciar ciclo» y «Terminar sesión» (o «Saltar descanso» en la pausa) están a la vista bajo el botón principal, y los sonidos tienen su propio botón junto a «Materia»; ya no hay que buscarlos en el menú ⋮.' },
    ],
  },
  {
    version: '1.7.11.27',
    date: '2026-12-14',
    title: 'Diseño más ordenado y formularios más seguros',
    changes: [
      { kind: 'mejora', text: 'Diseño más ordenado, al estilo de las apps de Apple: la barra de arriba cambia con una animación suave, los textos usan menos tamaños y las esquinas son iguales en toda la app.' },
      { kind: 'mejora', text: 'En la computadora, las fichas y los formularios se ven en dos columnas y el contenido aprovecha mejor el ancho de la pantalla.' },
      { kind: 'mejora', text: 'Los botones de la barra de arriba (volver, ⋮) resaltan y se reconocen mejor como botones.' },
      { kind: 'mejora', text: 'Los botones pequeños son más fáciles de tocar con el dedo, sin cambiar cómo se ven.' },
      { kind: 'mejora', text: 'Si sales de un formulario con algo escrito, la app pregunta «¿Salir sin guardar?» en lugar de perderlo.' },
      { kind: 'correccion', text: 'Los enlaces web de Archivos se revisan antes de guardarse, y «drive.google.com/…» se completa solo con https://.' },
      { kind: 'correccion', text: 'El correo de un docente y los créditos de una materia se revisan antes de guardar.' },
      { kind: 'correccion', text: 'La ficha de una materia ya no muestra dos barras arriba al volver de otro apartado.' },
      { kind: 'correccion', text: 'Los mensajes de error de los formularios ya no desaparecen solos antes de que alcances a leerlos.' },
    ],
  },
  {
    version: '1.7.11.26',
    date: '2026-12-13',
    title: 'Arreglos de Android y formato de imagen',
    changes: [
      { kind: 'mejora', text: 'En el editor de apuntes, al tocar una imagen o una nota de voz aparece resaltado el apartado «Formato de imagen» en la barra de herramientas; la barra ya no cambia sola.' },
      { kind: 'correccion', text: 'En Android, la franja de la hora y la de abajo toman el color de la app en lugar de verse grises.' },
      { kind: 'correccion', text: 'En Android, al abrir la app se ve su logo y no una imagen de ejemplo.' },
    ],
  },
  {
    version: '1.7.11.25',
    date: '2026-12-13',
    title: 'Nuevo diseño, igual al de la nueva app',
    changes: [
      { kind: 'nuevo', text: 'Nuevo diseño, igual al de la nueva app: pestañas tipo navegador en Materias y Biblioteca, cabeceras con el color de cada apartado y tarjetas más claras en todas las pantallas.' },
      { kind: 'nuevo', text: 'La Agenda empieza por «Hoy»: tus clases y pendientes del día, en orden, arriba de todo.' },
      { kind: 'nuevo', text: 'En la Agenda hay tres tipos nuevos: lección, foro y cumpleaños, con íconos en los filtros y en las tarjetas.' },
      { kind: 'nuevo', text: 'Cada materia muestra cuándo es tu próxima clase («Próxima clase: mañana 08:00» o «En clase ahora»).' },
      { kind: 'nuevo', text: 'En Estudio, un registro de tus sesiones, y el ritmo (Clásico, Rápido, Deep Work o Propio) se pliega con su resumen.' },
      { kind: 'nuevo', text: 'En Ajustes → Apariencia y tema eliges un perfil de colores, la forma de la barra de abajo (en cápsula o pegada abajo) y dónde va el botón de crear.' },
      { kind: 'mejora', text: 'Biblioteca: buscador, orden y filtros más cómodos; los apuntes se ven en tarjetas, en cuadrícula o en lista.' },
      { kind: 'mejora', text: 'Los avisos de borrar o confirmar salen en el centro de la pantalla, y los menús ⋮ muestran arriba el nombre de lo que vas a tocar.' },
      { kind: 'mejora', text: 'Ajustes tiene filas y bloques más fáciles de leer.' },
      { kind: 'correccion', text: 'En Estudio, saltar una sesión ya no marca todo el ciclo como hecho.' },
      { kind: 'correccion', text: 'Todas las tarjetas de apuntes de la cuadrícula miden lo mismo.' },
    ],
  },
  {
    version: '1.7.11.24',
    date: '2026-12-08',
    title: 'Campus virtual: iniciar sesión sin que se cierre',
    changes: [
      { kind: 'correccion', text: 'Si al iniciar sesión en tu campus la página se cerraba sola sin dejarte escribir, ya no pasa: la agenda espera a que entres con tu cuenta, aunque el campus te haya abierto como invitado.' },
      { kind: 'mejora', text: 'Si pegas un enlace de moodle.org (la comunidad mundial de Moodle) en lugar del de tu universidad, la agenda te lo avisa y te explica dónde sacar el enlace correcto.' },
    ],
  },
  {
    version: '1.7.11.23',
    date: '2026-12-04',
    title: 'Elige el color de la barra de abajo',
    changes: [
      { kind: 'nuevo', text: 'Ahora puedes elegir el color de la barra de abajo en Ajustes → Apariencia y tema → «Barra de abajo»: los colores de tu paleta, uno de los sugeridos o el que tú quieras. El texto se ajusta solo para que se lea.' },
    ],
  },
  {
    version: '1.7.11.22',
    date: '2026-12-04',
    title: 'La barra de abajo con tus colores',
    changes: [
      { kind: 'mejora', text: 'La barra de abajo vuelve a tomar los colores de tu paleta y se separa del contenido con una sombra gris: oscura en modo claro y clara en modo oscuro.' },
    ],
  },
  {
    version: '1.7.11.21',
    date: '2026-12-04',
    title: 'Widgets nuevos de Agenda y Pomodoro',
    changes: [
      { kind: 'nuevo', text: 'Nuevo widget «Agenda: lo próximo» para la pantalla de inicio: tus tareas pendientes (también las atrasadas), exámenes, recordatorios y días libres, con filtros Todo, Tareas y Exámenes y un resumen de la semana.' },
      { kind: 'nuevo', text: 'Nuevo widget de Pomodoro: empieza, pausa, salta o detén tu sesión de estudio desde la pantalla de inicio, aunque la app esté cerrada. Es el mismo temporizador de Estudio.' },
      { kind: 'mejora', text: 'Los widgets de Horario y Apuntes y de Horario por día tienen el estilo Papel y tinta y siguen los colores de tu tema.' },
      { kind: 'mejora', text: 'Al tocar una clase, un apunte o un evento en un widget, la app se abre justo ahí.' },
      { kind: 'mejora', text: 'La barra de abajo va al revés que la pantalla: oscura en modo claro y clara en modo oscuro.' },
      { kind: 'correccion', text: 'Los apuntes en el widget muestran su texto limpio, sin restos como «<img…» o «&iacute;», y el aula ya no sale repetida («Aula Aula 204»).' },
    ],
  },
  {
    version: '1.7.11.20',
    date: '2026-12-04',
    title: 'Apariencia más compacta y cambios de pestaña más rápidos',
    changes: [
      { kind: 'mejora', text: 'Ajustes → Apariencia es más corta: el modo y la paleta van en un solo bloque «Color», con las paletas en una fila que se desliza; «Crea tu paleta» ocupa la mitad; y el papel tapiz va al final, con su galería plegada.' },
      { kind: 'mejora', text: 'La barra de abajo tiene un color fijo, blanco en claro y grafito en oscuro, que se reconoce con cualquier paleta.' },
      { kind: 'mejora', text: 'Con «Suave», lo elegido se ve en tinta: Semana | Día, Claro | Oscuro | Auto y el filtro «Todo» de Agenda, Apuntes y Archivos.' },
      { kind: 'mejora', text: 'Los rótulos de las listas, como «Hoy, viernes» o «Directorio alfabético», ya no se pierden sobre el papel tapiz.' },
      { kind: 'mejora', text: 'El saludo de Navidad es una píldora de una línea bajo la cabecera del Horario, en vez de una tarjeta al final.' },
      { kind: 'mejora', text: 'Cambiar de pestaña es más ligero: ya no se vuelve a dibujar la sección entera, la animación es más corta y cada pestaña se prepara antes de tocarla.' },
      { kind: 'correccion', text: 'Con «Usar mis colores exactos», el fondo de «Otro color» sale tal cual lo eliges y no como un tono parecido; solo el texto automático se adapta.' },
    ],
  },
  {
    version: '1.7.11.19',
    date: '2026-12-04',
    title: 'Cabecera de papel en el teléfono y colores más claros',
    changes: [
      { kind: 'mejora', text: 'Con «Suave», el teléfono tiene la misma cabecera de papel que la PC: las secciones (Materias | Docentes, Apuntes | Archivos), Semana | Día y Compartir van arriba, y el único botón flotante es el de agregar.' },
      { kind: 'mejora', text: '«Suave» es ahora el acabado de tarjetas por defecto, y quien instala la agenda por primera vez empieza con «Papel y tinta». Si ya elegiste otro estilo, se conserva.' },
      { kind: 'mejora', text: 'La barra de abajo del teléfono se distingue mejor del contenido: tiene un contorno fino y lo que pasa por debajo se desvanece.' },
      { kind: 'correccion', text: 'Con «Suave» en modo claro, las tarjetas ya no se confunden con el fondo en paletas como Ámbar, Rosa o Verde.' },
      { kind: 'correccion', text: 'Los textos y botones se leen bien con cualquier paleta, también con las que creas tú o tomas de una foto.' },
    ],
  },
  {
    version: '1.7.11.18',
    date: '2026-12-04',
    title: 'Nuevo estilo «Papel y tinta» para tu agenda',
    changes: [
      { kind: 'nuevo', text: 'Nueva paleta «Papel y tinta» y acabado «Suave»: tarjetas de papel sobre tu papel tapiz, con la barra de abajo flotando. Actívalos en Ajustes → Apariencia.' },
      { kind: 'nuevo', text: '«Usar los colores de mi foto»: si tu papel tapiz es una foto, la agenda puede tomar sus colores.' },
      { kind: 'mejora', text: 'Con «Suave», cada apartado tiene una cabecera de papel con sus pestañas encajadas, el saludo de temporada y botones en tinta.' },
      { kind: 'mejora', text: 'Con «Suave», las tarjetas de clases, materias y apuntes llevan una cinta de color arriba, el ícono en un círculo y sus acciones más a la mano.' },
      { kind: 'mejora', text: 'Con «Suave», Ajustes se ordena en bloques, y los botones flotantes, avisos y ventanas siguen el mismo estilo.' },
      { kind: 'mejora', text: 'En las tarjetas de docentes, cada materia que imparte muestra su ícono.' },
      { kind: 'correccion', text: 'En modo oscuro, las tarjetas de color y el texto de la vista previa de los apuntes se leen mejor.' },
    ],
  },
  {
    version: '1.7.11.17',
    date: '2026-12-04',
    title: 'Ortografía en Windows y actualizaciones más fáciles en Android',
    changes: [
      { kind: 'correccion', text: 'Windows: en los apuntes, el clic derecho sobre una palabra subrayada en rojo muestra cómo podría escribirse y «Agregar al diccionario».' },
      { kind: 'mejora', text: 'Windows: los demás campos de texto también tienen menú del clic derecho, con sugerencias de ortografía, cortar, copiar y pegar.' },
      { kind: 'mejora', text: 'Android: antes de actualizar, la agenda revisa que haya espacio en el teléfono y te dice cuánto liberar si falta.' },
      { kind: 'mejora', text: 'Android: si el instalador no puede actualizar, la agenda te explica qué hacer y te ofrece descargarla desde GitHub.' },
      { kind: 'mejora', text: 'Android: el archivo de la actualización se borra después de instalarla y deja libres unos 20 MB.' },
    ],
  },
  {
    version: '1.7.11.16',
    date: '2026-12-03',
    title: 'Un diseño más claro en toda la agenda',
    changes: [
      { kind: 'mejora', text: 'Todos los apartados tienen la misma cabecera: el título con su dato clave y, a la derecha, un solo botón destacado para agregar, en el color del apartado.' },
      { kind: 'mejora', text: 'Agenda tiene su propio color, el verde: «Nuevo en la agenda» y su botón flotante. El botón flotante de Horario va en su magenta.' },
      { kind: 'mejora', text: 'Horario: «Semana | Día» es un selector más claro, las flechas para ver más días van sobre la propia semana, «Compartir» queda como botón secundario y el saludo de temporada pasa al final.' },
      { kind: 'mejora', text: 'Materias y Docentes: las cifras van bajo el título («5 en curso · 16 créditos»), Importar y Compartir se unen en un solo menú y «En curso | Historial» solo aparece si tienes historial.' },
      { kind: 'mejora', text: 'Agenda, Apuntes y Archivos: los filtros tienen la misma forma y altura, y en Archivos solo aparecen los tipos que tienes.' },
      { kind: 'mejora', text: 'Estudio: cabecera más limpia, la semana se abre con un solo botón y el ritmo se explica en palabras.' },
      { kind: 'mejora', text: 'Sala Local: las opciones de la sala y los controles del anfitrión quedan plegados con un resumen de lo elegido.' },
      { kind: 'mejora', text: 'Ajustes: el menú se agrupa por tarea, cada opción dice su estado en una línea y los permisos sin activar llevan un punto rojo.' },
      { kind: 'mejora', text: 'Ajustes: «Cerrar el semestre» va al final, la hora del resumen diario solo aparece si está encendido y las formas secundarias de guardar y restaurar quedan plegadas.' },
      { kind: 'mejora', text: 'Campus virtual: «Pegar desde el campus» queda guardado en «Otras formas de emparejarlo», porque «Identificar mis materias» ya lo hace solo.' },
      { kind: 'mejora', text: 'Todas las confirmaciones son iguales: la acción dice lo que hace («Eliminar», «Quitar»), en rojo si borra, y el foco empieza en «Cancelar».' },
      { kind: 'mejora', text: 'Menús de tres puntos: la opción de eliminar va separada al final y en rojo.' },
    ],
  },
  {
    version: '1.7.11.15',
    date: '2026-12-03',
    title: 'Tu campus virtual en la agenda',
    changes: [
      { kind: 'nuevo', text: 'Ajustes → Campus virtual: trae a tu agenda las tareas, exámenes y lecciones de tu campus Moodle. Pegas el enlace de exportación de su calendario (Android y Windows) o importas el archivo .ics (también en la web).' },
      { kind: 'nuevo', text: 'Android y Windows: «Identificar mis materias» abre la página de tu campus para que inicies sesión y empareja tus cursos con tus materias por su nombre, también los que aún no tienen actividades. La agenda no ve ni guarda tu contraseña.' },
      { kind: 'nuevo', text: 'Al iniciar sesión también llegan las actividades de todo el semestre, con su enunciado completo y los archivos y enlaces del profesor, para verlos sin internet. Las tareas que ya pasaron entran como hechas.' },
      { kind: 'nuevo', text: 'Con el enlace guardado, la agenda se actualiza sola al abrirla y cada hora. En Android, el teléfono revisa tu campus cada media hora aunque la agenda esté cerrada y te avisa de las actividades nuevas.' },
      { kind: 'nuevo', text: 'Tocar el aviso de una tarea, examen o recordatorio abre su ficha. La ficha de cada actividad del campus tiene «Abrir en el campus».' },
      { kind: 'mejora', text: 'Si no reconoces un curso, puedes ver sus actividades, abrirlo en el campus o pegar su página «Próximos eventos». Si el campus le da otro nombre que la materia elegida, la agenda te ofrece corregirlo.' },
      { kind: 'mejora', text: 'Importar otra vez no duplica nada y respeta lo que editaste o borraste.' },
    ],
  },
  {
    version: '1.7.11.14',
    date: '2026-11-30',
    title: 'Asistentes de IA en toda la agenda',
    changes: [
      { kind: 'nuevo', text: 'Windows: los asistentes de IA que se conectan por dirección (como Antigravity) ya pueden usar la agenda. En Ajustes → General → Integración MCP (IA) eliges el puerto, ves o regeneras el token y copias la configuración lista.' },
      { kind: 'nuevo', text: 'Windows: el asistente puede leer y cambiar todos los apartados: materias, horario, agenda, apuntes, sesiones de estudio y ajustes, y llevarte a otro apartado. Lee las imágenes y audios de un apunte sin llenar su memoria.' },
      { kind: 'nuevo', text: 'Windows: el asistente puede agregar imágenes, audios y archivos de tu computadora a tus apuntes y a la Biblioteca, copiar fotos y audios entre apuntes y leer los archivos de tus materias.' },
      { kind: 'nuevo', text: 'Windows: también maneja docentes, días libres, sesiones de estudio y materias archivadas, abre un apunte en pantalla y guarda una copia de seguridad en un archivo.' },
      { kind: 'nuevo', text: 'Windows: en Ajustes → Integración MCP (IA) eliges qué áreas puede cambiar el asistente y copias la configuración exacta para tu cliente (Antigravity, Cursor, Claude Code, VS Code, Gemini CLI, Claude Desktop…).' },
      { kind: 'mejora', text: 'Windows: puedes dejar que el asistente aplique los cambios sin preguntar; borrar siempre te pregunta, y todo se puede deshacer.' },
      { kind: 'correccion', text: 'Windows: la copia de seguridad automática semanal vuelve a guardarse cuando eliges «Copia completa».' },
    ],
  },
  {
    version: '1.7.11.13',
    date: '2026-11-30',
    title: 'Permisos, copia completa y fotos y audios fáciles de mover',
    changes: [
      { kind: 'nuevo', text: 'Apuntes: las fotos se agrandan o achican con los puntos de sus esquinas y se mueven arrastrando el asa de arriba (en la PC, también arrastrando la foto), como en Word o Canva. Las notas de voz se mueven con el asa de su izquierda. En el teléfono y en la PC.' },
      { kind: 'nuevo', text: 'Al instalar la agenda, una ventana muestra los permisos que usa (notificaciones, micrófono, cámara y, en Android, dispositivos cercanos e instalar actualizaciones) con un botón para activar cada uno. Si la cierras, están en Ajustes → Permisos.' },
      { kind: 'nuevo', text: 'Copia de seguridad completa: además de tus datos guarda tu perfil, tu foto, los colores, el papel tapiz (también tu foto de fondo), tus preferencias y los archivos de las materias. Elige «Copia completa» o «Solo datos» en Ajustes → Datos y copias de seguridad.' },
      { kind: 'correccion', text: 'Al restaurar una copia, los apuntes conservan el formato APA y su configuración de página.' },
      { kind: 'nuevo', text: 'Notas de voz: «Compartir» en su menú ⋮ las manda por WhatsApp, Telegram, correo o Drive, y en la PC «Guardar audio» las guarda como archivo. Van en su formato original (liviano); llegan como archivo de audio, no como nota de voz.' },
    ],
  },
  {
    version: '1.7.11.12',
    date: '2026-11-30',
    title: 'Editor tipo Word, asistentes de IA y Sala Local',
    changes: [
      { kind: 'nuevo', text: 'Windows: un asistente de IA como Claude Desktop puede consultar tu horario, tu agenda y tus apuntes. Actívalo en Ajustes → General → Asistentes de IA y copia la configuración para Claude Desktop. Viene desactivado y no responde si la agenda está bloqueada con PIN o huella.' },
      { kind: 'nuevo', text: 'Windows: si lo permites, el asistente también puede crear y editar eventos de la agenda, marcar tareas como hechas y crear apuntes. Cada cambio te pide aprobación (Aprobar o Rechazar) y se puede deshacer; el asistente nunca borra nada.' },
      { kind: 'nuevo', text: 'Sala Local: «Salas en esta red» muestra las salas abiertas en tu wifi; entras con el PIN sin escribir la dirección.' },
      { kind: 'nuevo', text: 'Sala Local: si se cerró la app o saliste, la sala aparece con «Volver a entrar», sin pedir el PIN otra vez. Si saliste, el anfitrión te acepta desde su sala de espera.' },
      { kind: 'mejora', text: 'Sala Local: al crear una sala decides si se ve en la red («Visible en esta red»).' },
      { kind: 'nuevo', text: 'PC: el editor de apuntes se parece a Word: barra de título con la cinta arriba, galería de estilos, fuente y tamaño a la vista, y barra de estado con las vistas Normal, Hoja y Enfoque y el zoom.' },
      { kind: 'nuevo', text: 'PC: buscar y reemplazar dentro del apunte (Ctrl+F y Ctrl+H).' },
      { kind: 'nuevo', text: 'PC: panel de navegación con los títulos del apunte para saltar entre secciones (Vista › Panel de navegación).' },
      { kind: 'nuevo', text: 'PC: interlineado (1,0 a 2,0) en el grupo Párrafo.' },
      { kind: 'nuevo', text: 'PC: «Archivo» a pantalla completa con la información del apunte, exportar, compartir e imprimir.' },
      { kind: 'nuevo', text: 'La hoja del apunte es blanca, como el papel, también en modo oscuro. Puedes volver al color del tema en Vista › Hoja blanca.' },
      { kind: 'mejora', text: 'PC: en pantallas grandes el editor ocupa todo el ancho y la cinta se alinea a la izquierda, como en Word.' },
      { kind: 'mejora', text: 'PC: la materia y las etiquetas del apunte pasan a la barra de estado y dejan la hoja libre.' },
      { kind: 'correccion', text: 'Las listas desplegables ya no hacen saltar la página al abrirse (por ejemplo, al cambiar la materia de un apunte).' },
      { kind: 'nuevo', text: 'PC: menú propio al hacer clic derecho sobre el texto (cortar, copiar, pegar, formato y buscar).' },
      { kind: 'nuevo', text: 'PC: la cinta se ordena como Word (Archivo, Inicio, Insertar, Referencias y Vista) y sus grupos llevan nombre.' },
      { kind: 'nuevo', text: 'PC: Inicio suma Portapapeles (pegar, cortar, copiar y copiar formato con la brocha), agrandar y achicar la fuente, mostrar las marcas de párrafo (¶) y el grupo Edición.' },
      { kind: 'nuevo', text: 'PC: Insertar tabla eligiendo filas y columnas en una cuadrícula, y «Página en blanco».' },
      { kind: 'nuevo', text: 'PC: Referencias crea una tabla de contenido con los títulos del apunte; las normas APA pasan a esta pestaña.' },
      { kind: 'nuevo', text: 'PC: regla sobre la hoja y zoom de un toque (100 %, una página y ancho de página) en Vista.' },
      { kind: 'nuevo', text: 'PC: pestaña Disposición con márgenes (normal, estrecho, moderado y ancho), tamaño de hoja (A4 o Carta) y la sangría y el espaciado del párrafo, como en Word.' },
      { kind: 'nuevo', text: 'PC: número de página en el pie de cada hoja (Insertar › Número de página), también al imprimir.' },
      { kind: 'nuevo', text: 'Al crear un apunte eliges primero su nombre, materia y etiquetas en una ventana; la hoja queda solo para escribir (en el teléfono y en la PC).' },
      { kind: 'nuevo', text: 'El nombre del apunte, arriba, se toca para cambiar el nombre, la materia o las etiquetas mientras escribes.' },
      { kind: 'nuevo', text: '«Cambiar nombre» en el menú ⋮ de cada apunte, sin abrirlo.' },
      { kind: 'mejora', text: 'Tabletas: el editor de apuntes usa el diseño de la PC (cinta arriba, barra de estado); en tableta vertical la cinta se compacta para caber.' },
      { kind: 'mejora', text: 'Teléfono: el editor de apuntes tiene una sola barra, abajo. Volver, el nombre, deshacer, la vista de hoja y el menú ⋮ (buscar, compartir y exportar) van junto a las herramientas, y el apartado (Inicio, Insertar, Disposición, Referencias y Vista, como en la PC) se elige en «Inicio ▾»: queda mucho más alto para leer lo que escribes.' },
      { kind: 'nuevo', text: 'Teléfono: buscar y reemplazar dentro del apunte, desde el menú ⋮ del editor.' },
      { kind: 'nuevo', text: 'Teléfono: Disposición (márgenes, tamaño de hoja, número de página, sangría y espaciado), tabla de contenido en Referencias e interlineado en Inicio.' },
      { kind: 'mejora', text: 'La exportación a Word conserva el tamaño de hoja, los márgenes, el número de página y la sangría, el espaciado y el interlineado de cada párrafo.' },
      { kind: 'mejora', text: 'Nombres claros en toda la app: Materia, Docente, Clase, Apunte y Archivo. «Profesores» pasa a «Docentes» y los botones flotantes dicen lo que abren («Nueva clase», «Nueva materia»…).' },
      { kind: 'mejora', text: 'Botones flotantes: el selector Materias | Docentes y Apuntes | Archivos va en una cápsula con el nombre de la sección elegida, y la columna queda sobre la barra inferior.' },
      { kind: 'mejora', text: 'El botón de agregar toma el color de la sección (Materias, Docentes, Apuntes y Archivos), también en la PC.' },
      { kind: 'mejora', text: 'La barra inferior solo muestra el número de pendientes de la Agenda, y Estudio tiene su propio ícono para no confundirse con el reloj del Horario.' },
      { kind: 'mejora', text: 'Botones sin extensiones de archivo («Importar materia», «Compartir contacto») y «Volver» en Ajustes, vengas de donde vengas.' },
      { kind: 'mejora', text: 'Accesibilidad: textos de al menos 11 px y animaciones que se detienen con «reducir movimiento».' },
      { kind: 'mejora', text: 'Íconos y botones más uniformes; se quitaron acciones repetidas.' },
    ],
  },
  {
    version: '1.7.11.11',
    date: '2026-11-29',
    title: 'Agenda, apuntes y Sala Local más cómodos',
    changes: [
      { kind: 'mejora', text: 'Agenda: en el teléfono el calendario se pliega a la semana actual, así lo vencido y lo de hoy se ven sin desplazarte. Tócalo para ver el mes completo.' },
      { kind: 'nuevo', text: 'Agenda: leyenda bajo el calendario (pendiente, vencida, hecha y día libre) y días libres con su propio color.' },
      { kind: 'nuevo', text: 'Agenda: «Deshacer» en el aviso al marcar una tarea como hecha.' },
      { kind: 'mejora', text: 'Agenda: en la PC la lista ocupa todo el ancho, sin media fila vacía.' },
      { kind: 'mejora', text: 'Apuntes: en la PC la barra de herramientas muestra todas las herramientas a la vez.' },
      { kind: 'mejora', text: 'Apuntes: en el teléfono, fotos y notas de voz van en un botón «+» y queda más espacio para el formato.' },
      { kind: 'mejora', text: 'Apuntes: el título ya no se ve dos veces; sube a la barra superior al desplazarte.' },
      { kind: 'correccion', text: 'Apuntes: en la vista de hoja, Enter en la última línea pasa a la página siguiente en vez de quedarse en el margen inferior.' },
      { kind: 'mejora', text: 'Sala Local: usa tu papel tapiz, ocupa toda la pantalla y tiene la misma barra superior que el resto de la app.' },
      { kind: 'mejora', text: 'Teclado: el foco se ve claramente en toda la app; el calendario y la barra del editor se recorren con las flechas.' },
      { kind: 'correccion', text: 'Agenda: si falta el título al guardar, el aviso aparece junto al campo.' },
    ],
  },
  {
    version: '1.7.11.10',
    date: '2026-11-28',
    title: 'Editor de fórmulas más cómodo en el teléfono',
    changes: [
      { kind: 'correccion', text: 'Con el teclado matemático abierto, los botones Cancelar e Insertar del editor de fórmulas ya se ven.' },
      { kind: 'mejora', text: 'Al cerrar el editor de fórmulas, el teclado matemático también se cierra.' },
    ],
  },
  {
    version: '1.7.11.9',
    date: '2026-11-28',
    title: 'Fórmulas matemáticas en los apuntes',
    changes: [
      { kind: 'nuevo', text: 'Inserta fórmulas matemáticas (Insertar → √): se ven dibujadas y se editan ahí mismo, con plantillas de fracciones, potencias, raíces, integrales, límites y más.' },
      { kind: 'nuevo', text: 'En el teléfono, el editor de fórmulas trae un teclado matemático con números, fracciones, exponentes y letras griegas.' },
      { kind: 'nuevo', text: 'Las fórmulas se ven en el modo lectura y salen al imprimir, en Word y en Markdown.' },
      { kind: 'mejora', text: 'Barra del editor ordenada por uso y con íconos más claros, como las tijeras del salto de página.' },
      { kind: 'mejora', text: 'En la Sala Local apareces con tu nombre y foto de Mi perfil; Editar solo cambia el color.' },
      { kind: 'mejora', text: 'Se quitaron los avisos de secciones movidas en Materias y Biblioteca.' },
      { kind: 'correccion', text: 'Si un apunte abierto se borra, el autoguardado lo vuelve a crear con lo que escribiste.' },
    ],
  },
  {
    version: '1.7.11.8',
    date: '2026-11-28',
    title: 'Normas APA y mayúsculas en los apuntes',
    changes: [
      { kind: 'nuevo', text: 'Apartado APA en el editor: formato APA 7 por apunte (Times New Roman 12, doble espacio, sangría y márgenes de 2,54 cm), también al imprimir y en Word con número de página.' },
      { kind: 'nuevo', text: 'Portada de estudiante APA y sección Referencias con sangría francesa, ordenada de la A a la Z.' },
      { kind: 'nuevo', text: 'Generador de referencias APA (libro, artículo o página web) con la cita en el texto, como (Pérez et al., 2021).' },
      { kind: 'nuevo', text: 'Botón Aa para cambiar a MAYÚSCULAS, minúsculas, Tipo oración o Cada Palabra En Mayúscula, sin perder el formato.' },
      { kind: 'correccion', text: 'Al escribir con el teclado abierto, el cursor ya no se esconde bajo el encabezado.' },
    ],
  },
  {
    version: '1.7.11.7',
    date: '2026-11-28',
    title: 'Apuntes con autoguardado y estilo Word',
    changes: [
      { kind: 'nuevo', text: 'Los apuntes se guardan solos mientras escribes. Si el teléfono cierra la app en segundo plano, al volver se abre el apunte donde lo dejaste.' },
      { kind: 'nuevo', text: 'Vista de hoja: el apunte se ve en hojas A4 reales, como en Word, con saltos de página automáticos. En la PC se abre así; en el teléfono, en vista normal.' },
      { kind: 'nuevo', text: 'Barra del editor por apartados (Inicio, Insertar, Tabla, Vista y Archivo): fuente, tamaño, alineación, sangría, subíndice, superíndice, color y más.' },
      { kind: 'nuevo', text: 'Inserta tablas con sombreado, enlaces, símbolos (π, ±, √…), saltos de página y fechas desde un calendario.' },
      { kind: 'nuevo', text: 'Exporta tus apuntes a Word o Markdown, e imprímelos o guárdalos como PDF.' },
      { kind: 'mejora', text: 'Pasar datos por QR abre directo las opciones de enviar o recibir, sin pasar por la Sala Local.' },
      { kind: 'mejora', text: 'En la PC: selectores centrados, Nueva Clase y Compartir con su color, y el historial de materias junto a las estadísticas.' },
      { kind: 'correccion', text: 'En el navegador del teléfono, la barra del editor ya se ve encima del teclado.' },
    ],
  },
  {
    version: '1.7.11.6',
    date: '2026-11-23',
    title: 'Acerca de la agenda, más clara',
    changes: [
      { kind: 'mejora', text: 'Acerca de la agenda: arriba, en una sola tarjeta, la versión, Buscar actualizaciones y si tu app está al día.' },
      { kind: 'mejora', text: 'Novedades de la versión más compactas: las 3 principales y el resto en Ver todas las novedades.' },
      { kind: 'mejora', text: 'El mensaje para ti se abre con Leer mensaje completo, y la autoría y la privacidad van en un pie breve.' },
    ],
  },
  {
    version: '1.7.11.5',
    date: '2026-11-23',
    title: 'Sala de Intercambio Local',
    changes: [
      { kind: 'nuevo', text: 'Sala Local: comparte horarios, materias, contactos docentes, apuntes y archivos con compañeros cercanos, sin internet. Se entra con un código QR o con la dirección y el PIN.' },
      { kind: 'nuevo', text: 'Funciona por wifi, con el punto de acceso de un teléfono o, entre teléfonos Android, por Bluetooth (Salas cercanas), sin red.' },
      { kind: 'nuevo', text: 'Guardar en mi agenda sin duplicados: combina, actualiza o guarda como nuevo lo que recibes.' },
      { kind: 'nuevo', text: 'Chats privados 1 a 1 y archivos pesados (hasta 300 MB) con barra de progreso, velocidad y opción de cancelar.' },
      { kind: 'nuevo', text: 'El anfitrión decide: sala de espera, bloquear la entrada, solo lectura, texto, chats privados, retirar a alguien y cerrar la sala para todos.' },
      { kind: 'nuevo', text: 'Compañeros guardados: tu foto de Mi perfil en la sala, la etiqueta Compañero y entrada sin espera para tus compañeros.' },
      { kind: 'nuevo', text: 'La sala sigue conectada en segundo plano y con la pantalla bloqueada, con avisos de mensajes y del cierre de la sala.' },
      { kind: 'mejora', text: 'Los selectores Materias | Profesores y Apuntes | Archivos usan el color de cada sección y un fondo sólido.' },
    ],
  },
  {
    version: '1.7.11.4',
    date: '2026-11-22',
    title: 'La app se ve mejor en la PC',
    changes: [
      { kind: 'mejora', text: 'En la PC las pantallas ya no se estiran: Ajustes, Estudio, Materias, Biblioteca y el editor de apuntes usan un ancho cómodo.' },
      { kind: 'mejora', text: 'Horario en la PC: Próximos en tu agenda va junto al resumen del día.' },
      { kind: 'nuevo', text: 'En la PC también flotan, al bajar, los selectores Materias | Profesores y Apuntes | Archivos y el botón Compartir del Horario.' },
      { kind: 'correccion', text: 'Los botones flotantes ya no desaparecen al desplazarse.' },
      { kind: 'correccion', text: 'En la PC el botón de agregar queda alineado con los demás botones flotantes.' },
    ],
  },
  {
    version: '1.7.11.3',
    date: '2026-11-22',
    title: 'Tomar apunte directo y la notificación en vivo de vuelta',
    changes: [
      { kind: 'mejora', text: 'Tomar apunte abre directo el editor con la materia ya elegida (Horario y Materias).' },
      { kind: 'mejora', text: 'La notificación del Estudio vuelve a mostrarse en vivo en la barra de estado, con el ícono de la app y el cronómetro del Estudio.' },
      { kind: 'correccion', text: 'Los títulos de las listas (como Lunes · 1 clase) se leen sobre cualquier foto de fondo.' },
      { kind: 'correccion', text: 'La casilla de las tareas en la Agenda queda alineada con su menú.' },
    ],
  },
  {
    version: '1.7.11.2',
    date: '2026-11-22',
    title: 'Pantallas más claras en toda la app',
    changes: [
      { kind: 'nuevo', text: 'La notificación del Estudio muestra el tiempo en grande, la fase, una barra de avance y el botón Saltar; cada cambio de fase avisa en la misma tarjeta.' },
      { kind: 'nuevo', text: 'Horario: vista Semana con columnas que se deslizan en el celular, y la vista se elige sola (Día en el celular, Semana en la PC).' },
      { kind: 'nuevo', text: 'Las clases virtuales con enlace tienen el botón Unirse a Zoom, Meet o Teams.' },
      { kind: 'nuevo', text: 'Estudio: botón de sonidos en el temporizador y desglose de tu semana día por día.' },
      { kind: 'nuevo', text: 'Materias: botón para compartir el plan completo.' },
      { kind: 'mejora', text: 'Agenda: el día elegido se ve en un solo bloque, un solo botón para agregar y el aviso de pendientes lleva directo a lo vencido.' },
      { kind: 'mejora', text: 'Tarjetas más limpias: los datos se ven como texto y solo los botones parecen botones.' },
      { kind: 'mejora', text: 'Los botones flotantes se apartan al bajar por las listas para no tapar las tarjetas.' },
      { kind: 'mejora', text: 'Mejor lectura en modo Cristal y sobre foto de fondo en Ajustes y en las pestañas principales.' },
      { kind: 'mejora', text: 'Desde Próximos en tu agenda puedes marcar una tarea como hecha.' },
    ],
  },
  {
    version: '1.7.11.1',
    date: '2026-11-22',
    title: 'Sonidos para cada fase del Estudio',
    changes: [
      { kind: 'nuevo', text: 'Cinco sonidos nuevos para el Estudio (Pulso digital, Campana zen, Marimba cálida, Chime de cristal y Alarma clásica suave), cada uno con la fase para la que es ideal.' },
      { kind: 'nuevo', text: 'Un sonido propio para cada fase: al empezar, fin de enfoque, fin de descanso corto y fin de descanso largo (cierre de ciclo).' },
      { kind: 'mejora', text: 'El Estudio toma el color de tu tema cuando no eliges materia, también en la notificación.' },
      { kind: 'mejora', text: 'La notificación del Estudio muestra un reloj de arena (y una taza en la pausa), como un temporizador.' },
      { kind: 'mejora', text: 'Elegir un sonido es más claro: botón de escuchar más grande, el tono elegido bien marcado y el origen como texto.' },
    ],
  },
  {
    version: '1.7.11.0',
    date: '2026-11-22',
    title: 'Nueva pestaña Estudio',
    changes: [
      { kind: 'nuevo', text: 'Pestaña Estudio (Pomodoro): sesiones de concentración con pausas, perfiles Clásico 25/5/15, Inicio rápido y Deep Work o tus propios tiempos, y cuánto estudiaste cada semana por materia.' },
      { kind: 'nuevo', text: 'En Android, el Estudio se ve en vivo en las notificaciones con la cuenta regresiva y los botones Pausar y Detener, aunque cierres la app.' },
      { kind: 'nuevo', text: 'Pausas con aviso y sonido: «¡Hora de una pausa!», cuánto falta para volver y tu ciclo de sesiones. Puedes elegir si las pausas y las sesiones empiezan solas.' },
      { kind: 'nuevo', text: 'Sonidos por sección: Horario, Agenda y Estudio (al empezar, en la pausa y al volver) suenan distinto. Ajústalos en Ajustes → Notificaciones → Sonidos.' },
      { kind: 'nuevo', text: 'Agenda: tareas y exámenes que se repiten cada semana, subtareas que marcas desde la ficha y avisos de repaso antes de cada examen.' },
      { kind: 'mejora', text: 'Finalizar semestre también limpia de la agenda lo que ya pasó y las tareas hechas.' },
      { kind: 'mejora', text: 'Los apuntes y «Vincular documento» siguen el mismo diseño que las demás fichas y formularios.' },
    ],
  },
  {
    version: '1.7.10.99',
    date: '2026-11-22',
    title: 'Botones flotantes con color propio',
    changes: [
      { kind: 'mejora', text: 'Cada área tiene su color en los botones flotantes (Materias, Profesores, Apuntes y Archivos), sin importar el tema elegido: se ven sobre cualquier fondo.' },
      { kind: 'mejora', text: 'En el teléfono, Compartir del Horario ahora flota debajo del botón de agregar; al tocarlo abre una hoja con Compartir horario, Importar horario y Pasar datos con otro dispositivo.' },
    ],
  },
  {
    version: '1.7.10.98',
    date: '2026-11-22',
    title: 'Fichas y formularios renovados',
    changes: [
      { kind: 'mejora', text: 'Las fichas de materia, catedrático, archivo y evento de la agenda se ven igual: arriba su tarjeta con color y las acciones más usadas (Apuntes, Contacto, Abrir, Marcar como hecha), y debajo sus datos.' },
      { kind: 'nuevo', text: 'Los formularios muestran una vista previa en vivo; toca el ícono de la vista previa para elegir color e ícono.' },
      { kind: 'nuevo', text: 'Teléfono del docente con selector de país: el código se pone solo y WhatsApp y Telegram siempre funcionan.' },
      { kind: 'nuevo', text: 'Nuevos íconos de docente: personas de distintos tipos (asesor, tutor, coordinador, conferencista…).' },
      { kind: 'mejora', text: 'Eliminar un archivo ahora pide confirmación, y «Cambiar de materia» te devuelve a donde estabas.' },
      { kind: 'mejora', text: 'En PC, el día elegido de la agenda aparece junto al calendario.' },
      { kind: 'mejora', text: 'Botones flotantes y «Mostrar hechas y pasadas» más visibles sobre cualquier fondo, y el botón de agregar con un ícono propio en cada apartado.' },
    ],
  },
  {
    version: '1.7.10.97',
    date: '2026-11-21',
    title: 'Tu agenda, más completa',
    changes: [
      { kind: 'nuevo', text: 'Ficha de cada evento de la agenda: estado, fecha, hora, lugar, materia, aviso y notas, con Editar, Marcar como hecha, Compartir y Eliminar.' },
      { kind: 'mejora', text: 'Lo que ya pasó y las tareas hechas ya no desaparecen: están en «Hechas y pasadas» y cada tarjeta dice si está Hecha, Vencida o Ya pasó.' },
      { kind: 'mejora', text: 'En PC, al elegir un día su panel aparece a la derecha del calendario y la lista.' },
      { kind: 'mejora', text: 'En Horario, «Próximos en tu agenda» ahora va debajo del horario.' },
      { kind: 'nuevo', text: 'Horario de asesoría de los profesores: elige los días y las horas con el reloj y se escribe solo.' },
    ],
  },
  {
    version: '1.7.10.96',
    date: '2026-11-21',
    title: 'Calendario y reloj con tu estilo',
    changes: [
      { kind: 'mejora', text: 'Elegir fecha y hora ahora usa un calendario y un reloj de Material 3 con los colores de tu tema, iguales en el teléfono y en la PC.' },
      { kind: 'mejora', text: 'En el reloj eliges la hora y luego los minutos tocando o deslizando, o escríbelos con el teclado. Respeta el formato de 12 o 24 horas de Ajustes.' },
    ],
  },
  {
    version: '1.7.10.95',
    date: '2026-11-21',
    title: 'Avisos que sí llegan',
    changes: [
      { kind: 'correccion', text: 'En Android 14 o más nuevo los avisos (de clases y de la agenda) no se programaban. Ahora llegan sin tener que activar nada en Ajustes del teléfono.' },
      { kind: 'correccion', text: 'El botón de agregar vuelve a su lugar de siempre en Horario y Agenda; solo sube en Materias y Biblioteca para dejar sitio a sus botones.' },
      { kind: 'mejora', text: 'Los títulos de la Agenda (Vencidas, Hoy, Mañana…) se leen mejor con cualquier tema y papel tapiz.' },
    ],
  },
  {
    version: '1.7.10.94',
    date: '2026-11-21',
    title: 'Tus clases desde la Agenda',
    changes: [
      { kind: 'mejora', text: 'Al elegir un día en la Agenda, cada clase muestra el ícono de su materia y al tocarla se abre su ficha.' },
      { kind: 'mejora', text: 'El botón para salir del día ahora dice «Cerrar».' },
    ],
  },
  {
    version: '1.7.10.93',
    date: '2026-11-21',
    title: 'Cambia de sección con un toque',
    changes: [
      { kind: 'mejora', text: 'En el teléfono, Materias | Profesores y Apuntes | Archivos ahora son botones flotantes debajo del botón de agregar: el elegido muestra su nombre y el otro solo su ícono.' },
      { kind: 'mejora', text: 'Si mueves el botón de agregar, esos botones lo siguen. En PC el selector sigue arriba.' },
    ],
  },
  {
    version: '1.7.10.92',
    date: '2026-11-21',
    title: 'Nueva pestaña Agenda',
    changes: [
      { kind: 'nuevo', text: 'Agenda: anota tareas, exámenes, recordatorios y días libres, con calendario del mes y avisos a la hora, 1 hora, 1 día o 2 días antes.' },
      { kind: 'nuevo', text: 'Los días libres (feriados, vacaciones) silencian los avisos de tus clases.' },
      { kind: 'nuevo', text: 'En Horario, «Próximos en tu agenda» te muestra lo urgente y te lleva a ese día.' },
      { kind: 'mejora', text: 'Barra de 4 pestañas: Horario, Agenda, Materias (con Profesores) y Biblioteca (Apuntes y Archivos). Se cambia con el selector de arriba.' },
      { kind: 'mejora', text: 'Las copias de seguridad y el paso de datos por QR incluyen la agenda.' },
    ],
  },
  {
    version: '1.7.10.91',
    date: '2026-11-21',
    title: 'Horario semanal con tu estilo',
    changes: [
      { kind: 'correccion', text: 'En la vista Semana del horario (la de PC), las tarjetas ahora tienen el color de cada materia, la sombra de Elevada y el mismo diseño que el resto de la app.' },
    ],
  },
  {
    version: '1.7.10.90',
    date: '2026-11-21',
    title: 'Contactos y tarjetas con tu color',
    changes: [
      { kind: 'nuevo', text: 'Contacto del profesor: elige llamar, abrir WhatsApp o Telegram, guardarlo en tus contactos o enviarlo a otra app.' },
      { kind: 'mejora', text: 'Las tarjetas de Horario, Materias y Profesores toman el color que elegiste, en una variante clara en modo claro y una profunda en modo oscuro.' },
      { kind: 'mejora', text: 'Con el acabado Elevada, todas las tarjetas (también las de Ajustes) se ven de verdad elevadas.' },
      { kind: 'mejora', text: 'Apuntes y Archivos siguen ahora tu paleta y tu acabado de tarjetas, igual que el resto de la app.' },
    ],
  },
  {
    version: '1.7.10.89',
    date: '2026-11-21',
    title: 'Cristal sin tirones',
    changes: [
      { kind: 'mejora', text: 'El acabado Cristal ahora va igual de fluido que el sólido en teléfonos y tabletas, con el mismo aspecto esmerilado.' },
      { kind: 'mejora', text: 'La barra de búsqueda flota sola al bajar, sin la franja de fondo de lado a lado.' },
    ],
  },
  {
    version: '1.7.10.88',
    date: '2026-11-21',
    title: 'Más fluida en todos lados',
    changes: [
      { kind: 'mejora', text: 'Desplazarte y cambiar de sección es más rápido, sobre todo en teléfonos: la app ya no redibuja todo al moverte por la pantalla.' },
      { kind: 'mejora', text: 'En Android se quitaron los desenfoques pesados que frenaban el scroll, sin cambiar el aspecto general.' },
      { kind: 'mejora', text: 'En teléfonos con poca memoria (3 GB o menos) el Modo Ultra Fluidez se activa solo. Puedes apagarlo en Ajustes cuando quieras.' },
    ],
  },
  {
    version: '1.7.10.87',
    date: '2026-11-21',
    title: 'Tu perfil, más a mano',
    changes: [
      { kind: 'mejora', text: 'Toca tu foto en la barra superior para ir directo a Mi perfil.' },
      { kind: 'mejora', text: 'En Mi perfil, el botón Guardar está arriba y, si sales con cambios sin guardar, la app te pregunta antes.' },
    ],
  },
  {
    version: '1.7.10.86',
    date: '2026-11-16',
    title: 'Tu estilo, a tu manera',
    changes: [
      { kind: 'mejora', text: 'Crea tu paleta: tus colores se usan exactos, ahora puedes elegir también el color del texto, y hay vista previa arriba y un botón para restablecer.' },
      { kind: 'mejora', text: 'Los acabados de tarjeta (Elevada, Cristal y Con borde) ahora se distinguen claramente y tienen vista previa.' },
      { kind: 'mejora', text: 'La intensidad del papel tapiz llega al 100 % y tiene atajos: Sutil, Medio, Intenso y Máximo.' },
    ],
  },
  {
    version: '1.7.10.85',
    date: '2026-11-16',
    title: 'De teléfono a teléfono',
    changes: [
      { kind: 'nuevo', text: 'Pasa tus datos de un teléfono a otro con un código QR: en el inicio, Compartir → Pasar datos con otro dispositivo. Funciona por wifi o con el punto de acceso de uno de los teléfonos, sin internet.' },
      { kind: 'mejora', text: 'Se pasa todo, incluida la sección Archivos, cifrado y con un código que sirve una sola vez.' },
    ],
  },
  {
    version: '1.7.10.84',
    date: '2026-11-16',
    title: 'Tus archivos también viajan',
    changes: [
      { kind: 'mejora', text: 'Al pasar datos entre el teléfono y la PC ahora también se pasa la sección Archivos (PDF, documentos y enlaces de cada materia).' },
      { kind: 'mejora', text: 'En el inicio, el menú de tres puntos ahora es el botón «Compartir», y los ⋮ de las tarjetas se ven como botones.' },
    ],
  },
  {
    version: '1.7.10.83',
    date: '2026-11-16',
    title: '20 fondos y fiestas de fin de año',
    changes: [
      { kind: 'nuevo', text: '15 papeles tapiz nuevos (Cuaderno, Matemáticas, Química, Panal, Olas, Espacio, Circuito y más), ordenados por categorías en Ajustes → Apariencia y tema.' },
      { kind: 'nuevo', text: 'Navidad (1–30 de diciembre): fondo navideño, nieve, gorrito en tu foto y cuenta atrás para Navidad.' },
      { kind: 'nuevo', text: 'Año Nuevo (31 de diciembre – 31 de enero): fuegos artificiales, chispas de fogata y un fondo con el año viejo, las 12 uvas y el reloj.' },
      { kind: 'mejora', text: 'Pasar datos entre el teléfono y la PC ahora también está en el menú ⋮ del inicio.' },
    ],
  },
  {
    version: '1.7.10.82',
    date: '2026-11-16',
    title: 'Más fácil de leer y de tocar',
    changes: [
      { kind: 'nuevo', text: 'Ajustes → General → Tamaño del texto: elige Pequeño, Normal, Grande o Muy grande y las letras de toda la app cambian al instante.' },
      { kind: 'mejora', text: 'Los botones de las ventanas (Cancelar, Guardar, Eliminar…) y las opciones del menú ⋮ son más grandes y fáciles de tocar; «Cancelar» ahora tiene contorno.' },
      { kind: 'mejora', text: 'La clase en curso se resalta con el color de tu tema (sin el borde verde brillante) y muestra cuánto falta para que termine.' },
    ],
  },
  {
    version: '1.7.10.81',
    date: '2026-11-15',
    title: 'Pasa tus datos entre el teléfono y la PC',
    changes: [
      { kind: 'nuevo', text: 'Pasa tus materias, horario y apuntes entre el teléfono y la computadora por tu wifi: la app de Windows muestra un código QR y el teléfono lo escanea. Sin cables ni internet.' },
      { kind: 'nuevo', text: 'Los datos viajan cifrados y el código sirve una sola vez. Antes de reemplazar nada, el dispositivo que recibe te muestra lo que llega y te pide confirmar.' },
    ],
  },
  {
    version: '1.7.10.80',
    date: '2026-11-15',
    title: 'Ajustes más completos y bloqueo con PIN',
    changes: [
      { kind: 'nuevo', text: 'Bloqueo de la app con PIN (y huella en Android), con un código de recuperación por si lo olvidas.' },
      { kind: 'nuevo', text: 'Ajustes → General: elige ver las horas en formato de 12 o de 24 horas. «Iniciar con Windows» ahora está aquí.' },
      { kind: 'nuevo', text: 'Resumen del día: un aviso a la hora que elijas con las clases que tienes hoy.' },
      { kind: 'mejora', text: 'Elige con cuánta anticipación te avisa cada clase: 5, 10, 15, 30 minutos o 1 hora.' },
      { kind: 'nuevo', text: 'Copia de seguridad automática cada semana (teléfono y Windows) y un recordatorio si llevas tiempo sin hacer una.' },
    ],
  },
  {
    version: '1.7.10.79',
    date: '2026-11-15',
    title: 'Tu próxima clase, con su ícono',
    changes: [
      { kind: 'mejora', text: 'En el horario, «Próxima clase» y «En curso» muestran el ícono y el color de la materia.' },
      { kind: 'mejora', text: 'En los avisos de clase del teléfono, arriba va el ícono de la agenda y al lado del texto el ícono de la materia en su color.' },
    ],
  },
  {
    version: '1.7.10.78',
    date: '2026-11-15',
    title: 'Íconos de tus materias',
    changes: [
      { kind: 'mejora', text: 'Los avisos de clase muestran el ícono y el color de la materia, en el teléfono y en la computadora.' },
      { kind: 'mejora', text: 'Los widgets muestran el ícono de cada materia junto a sus clases y apuntes.' },
      { kind: 'correccion', text: 'El widget de horario por día solo muestra los días que usas (Ajustes → Días visibles y los días con clases).' },
    ],
  },
  {
    version: '1.7.10.77',
    date: '2026-11-15',
    title: 'Un mensaje para ti',
    changes: [
      { kind: 'nuevo', text: 'En Ajustes → Acerca de la agenda hay un mensaje de ánimo para ti: no te rindas, siempre hay una razón para seguir adelante.' },
    ],
  },
  {
    version: '1.7.10.76',
    date: '2026-11-15',
    title: 'Borra clases desde la ficha',
    changes: [
      { kind: 'nuevo', text: 'Elimina una clase del horario desde el menú ⋮ de la ficha de la materia o con «Eliminar esta clase» al editarla.' },
      { kind: 'mejora', text: 'Antes de borrar, la app te dice exactamente qué clase se quita (materia, día y horas).' },
    ],
  },
  {
    version: '1.7.10.75',
    date: '2026-11-15',
    title: 'Edita desde la ficha de la materia',
    changes: [
      { kind: 'nuevo', text: 'En la ficha de una materia, toca una clase del horario para editarla o usa «+» para agregar clases con la materia, el docente y el aula ya elegidos.' },
      { kind: 'mejora', text: 'Cada tarjeta de la ficha lleva a su propia edición: un lápiz para los datos de la asignatura y «Asignar catedrático» si aún no tiene.' },
      { kind: 'correccion', text: 'En el teléfono, los selectores vuelven a mostrar el nombre de la materia o del docente elegido.' },
    ],
  },
  {
    version: '1.7.10.74',
    date: '2026-11-15',
    title: 'Horario más rápido de armar',
    changes: [
      { kind: 'nuevo', text: 'Al crear una clase puedes marcar todos los días en que la tienes, con el mismo horario o uno distinto para cada día.' },
      { kind: 'mejora', text: 'Las tarjetas de la vista semanal muestran el ícono de cada materia y su nombre completo.' },
    ],
  },
  {
    version: '1.7.10.73',
    date: '2026-11-15',
    title: 'Horario semanal renovado',
    changes: [
      { kind: 'correccion', text: 'El horario respeta los «Días visibles» de Ajustes: con «Lun - Sáb» ya no aparece el domingo, y si hoy queda fuera se abre el siguiente día.' },
      { kind: 'mejora', text: 'Las tarjetas de la vista semanal tienen un diseño más claro: color de la materia, hora, aula y docente con iconos, y «En curso» en la clase actual.' },
    ],
  },
  {
    version: '1.7.10.72',
    date: '2026-11-15',
    title: 'Actualizaciones en PC',
    changes: [
      { kind: 'correccion', text: 'En la computadora, «Descargar y actualizar» ya instala la nueva versión: antes la agenda se cerraba y no se actualizaba.' },
      { kind: 'mejora', text: 'Al actualizar en la computadora se ve el asistente con el progreso de la instalación, y al pulsar «Terminar» la agenda se abre actualizada.' },
    ],
  },
  {
    version: '1.7.10.71',
    date: '2026-11-15',
    title: 'Audios y fotos en el texto',
    changes: [
      { kind: 'nuevo', text: 'Las notas de voz ahora van dentro del texto del apunte, donde estaba el cursor, y se escuchan ahí mismo.' },
      { kind: 'nuevo', text: 'Mueve fotos y notas de voz a cualquier parte del apunte: tócalas, elige «Mover» y toca el sitio nuevo.' },
      { kind: 'nuevo', text: 'Cambia el tamaño de las fotos arrastrando su esquina y ponlas a un lado con el texto alrededor.' },
      { kind: 'nuevo', text: 'Edita tus fotos como en WhatsApp: recorta, gira, dibuja y escribe encima.' },
      { kind: 'mejora', text: 'En PC y en la web, el cursor muestra la mano sobre todo lo que se puede tocar.' },
    ],
  },
  {
    version: '1.7.10.70',
    date: '2026-11-15',
    title: 'Apuntes personales',
    changes: [
      { kind: 'nuevo', text: 'Ahora puedes crear apuntes personales que no pertenecen a ninguna materia: elige «Personal» en el selector del apunte.' },
      { kind: 'nuevo', text: 'En Apuntes, la pastilla «Personal» junto a «Todos» reúne tus ideas, pendientes y notas sin materia.' },
      { kind: 'mejora', text: 'Al crear un apunte con una materia o «Personal» abiertos, ya viene elegida esa clasificación.' },
    ],
  },
  {
    version: '1.7.10.69',
    date: '2026-11-14',
    title: 'Fotos HEIC, sin problema',
    changes: [
      { kind: 'nuevo', text: 'Ya puedes usar fotos HEIC/HEIF (el formato de iPhone y de muchos Samsung) en tu foto de perfil, en los apuntes y en el papel tapiz. Se convierten en tu teléfono, sin internet.' },
    ],
  },
  {
    version: '1.7.10.68',
    date: '2026-11-14',
    title: 'Tu perfil, a tu estilo',
    changes: [
      { kind: 'mejora', text: 'En Ajustes, la tarjeta «Mi perfil» invita a personalizarlo: tócala para cambiar tu foto, nombre, carrera y meta.' },
      { kind: 'nuevo', text: 'Al elegir tu foto de perfil puedes moverla y acercarla para encuadrar solo la parte que quieres, como en WhatsApp.' },
    ],
  },
  {
    version: '1.7.10.67',
    date: '2026-11-14',
    title: 'Ves lo que escribes',
    changes: [
      { kind: 'correccion', text: 'Al escribir o editar un apunte largo, el cursor ya no queda escondido detrás de la barra de formato ni del teclado: el texto sube solo para que veas lo que escribes.' },
    ],
  },
  {
    version: '1.7.10.66',
    date: '2026-11-14',
    title: 'Listas de tareas en tus apuntes',
    changes: [
      { kind: 'nuevo', text: 'Crea listas de tareas con casillas en tus apuntes (botón «Lista de tareas» de la barra). Al marcar una casilla se tacha todo el texto de esa tarea.' },
      { kind: 'mejora', text: 'Puedes marcar y desmarcar tareas también desde el modo lectura, sin entrar al editor.' },
    ],
  },
  {
    version: '1.7.10.65',
    date: '2026-11-14',
    title: 'Resaltador de colores',
    changes: [
      { kind: 'nuevo', text: 'Resalta texto en tus apuntes con 7 colores: amarillo, verde, celeste, rosa, naranja, morado y rojo. Está junto a negrita, cursiva y subrayado.' },
      { kind: 'mejora', text: 'Los resaltados se leen bien en modo claro y oscuro, y la app recuerda el último color que usaste.' },
    ],
  },
  {
    version: '1.7.10.64',
    date: '2026-11-14',
    title: 'Barra de apuntes más práctica',
    changes: [
      { kind: 'mejora', text: 'Cámara, galería y micrófono quedan siempre a la vista en la barra del editor; el formato se ordena por uso (negrita, cursiva y listas primero).' },
      { kind: 'correccion', text: 'Los avisos como «Nota de voz guardada en el apunte» ya se ocultan solos y no tapan la barra.' },
    ],
  },
  {
    version: '1.7.10.63',
    date: '2026-11-13',
    title: 'Notas de voz en tus apuntes',
    changes: [
      { kind: 'nuevo', text: 'Graba notas de voz dentro de un apunte: desde el menú ⋮ del apunte o con el micrófono de la barra del editor. Puedes pausar, escucharla y ponerle nombre antes de guardarla.' },
      { kind: 'nuevo', text: 'Cada grabación tiene su reproductor para escucharla, adelantar, cambiarle el nombre o eliminarla.' },
      { kind: 'mejora', text: 'Las notas de voz se incluyen en las copias de seguridad y al compartir un apunte.' },
      { kind: 'correccion', text: 'Al borrar una materia también se borran las fotos y grabaciones de sus apuntes, que antes quedaban ocupando espacio.' },
    ],
  },
  {
    version: '1.7.10.62',
    date: '2026-11-13',
    title: 'Ventanas más cómodas en celular y PC',
    changes: [
      { kind: 'mejora', text: 'En el celular, las ventanas emergentes salen desde abajo, a todo el ancho; en la computadora siguen centradas.' },
      { kind: 'mejora', text: 'Los botones «Cancelar», «Guardar» o «Siguiente» quedan siempre a la vista, aunque el contenido sea largo.' },
      { kind: 'correccion', text: 'Las listas para elegir (materia, orden…) ya no salen cortadas dentro de las ventanas. En el celular se abren desde abajo con opciones grandes.' },
    ],
  },
  {
    version: '1.7.10.61',
    date: '2026-11-13',
    title: 'Instalador de Windows con opciones',
    changes: [
      { kind: 'nuevo', text: 'El instalador de Windows te deja elegir para quién y en qué carpeta instalar, y al terminar puedes abrir la agenda o solo finalizar.' },
      { kind: 'correccion', text: 'Las actualizaciones de Windows esperan a que el sistema libere los archivos en vez de pedir «Reintentar».' },
      { kind: 'mejora', text: 'La versión de Windows pesa menos y se instala más rápido.' },
    ],
  },
  {
    version: '1.7.10.60',
    date: '2026-11-13',
    title: 'Instalación sin errores en Windows',
    changes: [
      { kind: 'correccion', text: 'El instalador de Windows ya no muestra «No se puede cerrar Agenda Universitaria»: cierra la agenda, espera a que termine y la vuelve a abrir al instalar.' },
      { kind: 'mejora', text: 'En «Aplicaciones instaladas» de Windows la agenda aparece con su nombre y su versión real.' },
    ],
  },
  {
    version: '1.7.10.59',
    date: '2026-11-13',
    title: 'Instalador y actualizaciones para Windows',
    changes: [
      { kind: 'nuevo', text: 'Instalador para Windows: crea accesos en el escritorio y en el menú Inicio, y se abre más rápido que la versión portable.' },
      { kind: 'nuevo', text: 'En Windows, las actualizaciones se descargan e instalan desde la app, como en Android: la agenda se cierra y vuelve a abrirse ya actualizada.' },
    ],
  },
  {
    version: '1.7.10.58',
    date: '2026-11-13',
    title: 'Guarda sin salir del apunte',
    changes: [
      { kind: 'mejora', text: '«Guardar» ya no cierra el apunte: guarda y puedes seguir escribiendo. Para salir, usa la flecha «Volver».' },
      { kind: 'mejora', text: 'La cabecera del apunte muestra «Guardado a las HH:mm ✓» después de cada guardado.' },
      { kind: 'nuevo', text: 'Si sales con cambios sin guardar, ahora puedes elegir «Guardar y salir».' },
      { kind: 'nuevo', text: 'Versión portable para Windows: avisa de tus clases aunque cierres la ventana y pide permiso para enviar notificaciones.' },
    ],
  },
  {
    version: '1.7.10.57',
    date: '2026-11-12',
    title: 'Selector de color propio',
    changes: [
      { kind: 'mejora', text: 'El gotero de «Crea tu paleta» abre el selector de color de la app en vez del de Android.' },
      { kind: 'nuevo', text: 'El selector tiene un cuadro de intensidad y brillo para llegar a cualquier color, además del matiz, tonos sugeridos y el código HEX.' },
      { kind: 'mejora', text: 'El color de las materias usa el mismo selector mejorado.' },
    ],
  },
  {
    version: '1.7.10.56',
    date: '2026-11-12',
    title: 'Tu paleta, a tu manera',
    changes: [
      { kind: 'nuevo', text: '«Crea tu paleta» ahora tiene tres colores: Principal, Acento y Fondo. El fondo puede ser neutro, suave o marcado, y tomar el tono que quieras.' },
      { kind: 'nuevo', text: 'Cinco estilos para tu paleta: Equilibrado, Vibrante, Expresivo, Fiel y Monocromo.' },
      { kind: 'mejora', text: 'El color de acento se ve en el botón flotante, la pestaña activa y las etiquetas. El texto siempre queda legible, combines los colores que combines.' },
    ],
  },
  {
    version: '1.7.10.55',
    date: '2026-11-12',
    title: 'Apariencia más ordenada',
    changes: [
      { kind: 'mejora', text: 'Apariencia y tema está dividida en tres bloques: Color, Fondo y Tarjetas y rendimiento.' },
      { kind: 'mejora', text: 'Las paletas se muestran como círculos de color; el «+» al final abre «Crea tu paleta».' },
      { kind: 'mejora', text: 'Los controles finos del papel tapiz (intensidad, escala y desenfoque) quedan dentro de «Ajustar fondo».' },
    ],
  },
  {
    version: '1.7.10.54',
    date: '2026-11-12',
    title: 'Más colores y tu propia paleta',
    changes: [
      { kind: 'nuevo', text: '10 paletas nuevas en Ajustes → Apariencia y tema: Coral Tropical, Mostaza Retro, Lima Neón, Menta Fresca, Cielo Glaciar, Índigo Nocturno, Orquídea, Mocha Café, Arena del Desierto y Piedra Cálida.' },
      { kind: 'nuevo', text: '«Crea tu paleta»: elige cualquier color, mira cómo queda en claro y oscuro, y la app calcula el resto. Aparece como «Tu paleta» y también colorea el widget.' },
      { kind: 'mejora', text: 'La barra superior, el selector Semana/Día y la lista de Profesores ahora siguen los colores de la paleta elegida.' },
    ],
  },
  {
    version: '1.7.10.53',
    date: '2026-11-12',
    title: 'Novedades dentro de la app',
    changes: [
      { kind: 'nuevo', text: 'Consulta lo que trajo cada versión en Ajustes → Acerca de la agenda → Novedades de la versión, también sin internet.' },
      { kind: 'nuevo', text: 'Después de actualizar, un aviso «Lo nuevo» te cuenta qué cambió. Aparece una sola vez por versión.' },
    ],
  },
  {
    version: '1.7.10.52',
    date: '2026-11-12',
    title: 'Fin de semestre e historial de materias',
    changes: [
      { kind: 'nuevo', text: 'Finaliza el semestre desde Ajustes → Semestre y horario: guarda un respaldo, pon el nombre del nuevo semestre y elige si limpiar el horario y archivar las materias.' },
      { kind: 'nuevo', text: 'Materias tiene dos pestañas, «En curso» e «Historial». Las archivadas muestran su semestre y conservan apuntes y archivos.' },
      { kind: 'mejora', text: '¿Archivaste algo por error? Menú ⋮ → «Mover a en curso».' },
      { kind: 'mejora', text: 'Al programar una clase nueva solo aparecen las materias en curso.' },
    ],
  },
  {
    version: '1.7.10.51',
    date: '2026-11-12',
    title: 'Encabezados más limpios',
    changes: [
      { kind: 'correccion', text: 'Los encabezados fijos ya no muestran un fondo cuadrado al hacer scroll: solo la cápsula redondeada, flotando.' },
    ],
  },
  {
    version: '1.7.10.50',
    date: '2026-11-12',
    title: 'Íconos de tus materias',
    changes: [
      { kind: 'correccion', text: 'Cada materia muestra su ícono personalizado al leer un apunte, en Profesores, en la ficha del catedrático y al elegir sus materias.' },
    ],
  },
  {
    version: '1.7.10.49',
    date: '2026-11-12',
    title: 'Fichas con animación',
    changes: [
      { kind: 'mejora', text: 'Las fichas de materia y de catedrático se cierran con una animación suave, también con el botón atrás del teléfono.' },
    ],
  },
  {
    version: '1.7.10.48',
    date: '2026-11-12',
    title: 'Fichas de materias y catedráticos',
    changes: [
      { kind: 'nuevo', text: 'Toca una materia (o una clase en el Horario) para ver su ficha: horario semanal, catedrático y accesos a apuntes y archivos.' },
      { kind: 'nuevo', text: 'Toca un catedrático para llamar, escribir o compartir su contacto y ver su cubículo, asesorías y materias.' },
      { kind: 'mejora', text: 'Las fichas se enlazan entre sí y el botón atrás te devuelve paso a paso a donde estabas.' },
    ],
  },
  {
    version: '1.7.10.47',
    date: '2026-11-12',
    title: 'Encabezados fijos',
    changes: [
      { kind: 'mejora', text: 'Los encabezados de Ajustes, formularios, apuntes y fichas se quedan arriba al hacer scroll, con sus acciones siempre a mano.' },
      { kind: 'mejora', text: 'En el editor de apuntes, en teléfonos angostos «Guardar» se muestra como ✓ para que el título se lea mejor.' },
    ],
  },
  {
    version: '1.7.10.46',
    date: '2026-11-12',
    title: 'Buscador renovado',
    changes: [
      { kind: 'correccion', text: 'Ya no aparece una franja oscura detrás del buscador al volver desde otra pestaña.' },
      { kind: 'mejora', text: 'El buscador es igual en Profesores, Apuntes y Archivos: más alto, fácil de tocar y con textos que no se cortan.' },
    ],
  },
  {
    version: '1.7.10.45',
    date: '2026-11-12',
    title: 'Buscador siempre a mano',
    changes: [
      { kind: 'nuevo', text: 'En Profesores, Apuntes y Archivos el buscador se queda fijo arriba al hacer scroll. En Archivos, el orden también.' },
    ],
  },
  {
    version: '1.7.10.44',
    date: '2026-11-12',
    title: 'Tarjetas más claras',
    changes: [
      { kind: 'mejora', text: 'En Materias, Horario y Profesores el nombre de la materia y del catedrático van primero; código, aula y créditos pasan a chips discretos.' },
      { kind: 'mejora', text: 'En Profesores, el cubículo y las asesorías se leen completos.' },
    ],
  },
  {
    version: '1.7.10.43',
    date: '2026-11-12',
    title: 'Comparte materias y tu horario',
    changes: [
      { kind: 'nuevo', text: 'Comparte una materia con su horario y catedrático (.agclass) desde su menú ⋮.' },
      { kind: 'nuevo', text: 'Comparte tu horario completo (.agschedule) desde el menú ⋮ del Horario.' },
      { kind: 'nuevo', text: 'Al abrirlos ves qué se agrega, qué ya tenías y qué choca con tu horario, y eliges fusionar o reemplazar.' },
    ],
  },
  {
    version: '1.7.10.42',
    date: '2026-11-11',
    title: 'Comparte catedráticos',
    changes: [
      { kind: 'nuevo', text: 'Comparte un catedrático como archivo .agcontact: quien lo recibe lo abre directo en su agenda.' },
      { kind: 'nuevo', text: 'Botón «Importar (.agcontact)» en Profesores.' },
      { kind: 'correccion', text: 'Al asignar una materia a otro catedrático ya no queda repetida en el anterior.' },
    ],
  },
  {
    version: '1.7.10.41',
    date: '2026-11-11',
    title: 'Actualiza desde la app',
    changes: [
      { kind: 'nuevo', text: 'Descarga e instala las actualizaciones sin salir de la app, con barra de progreso y verificación de autenticidad.' },
    ],
  },
  {
    version: '1.7.10.40',
    date: '2026-11-11',
    title: 'Comparte archivos y contactos',
    changes: [
      { kind: 'nuevo', text: 'Comparte cualquier archivo de tus materias (PDF, Word, imágenes…) con su contenido real.' },
      { kind: 'nuevo', text: 'Comparte el contacto de un catedrático listo para WhatsApp.' },
      { kind: 'mejora', text: 'Las actualizaciones viven ahora en Ajustes → Acerca de la agenda.' },
    ],
  },
  {
    version: '1.7.10.39',
    date: '2026-11-11',
    title: 'Comparte apuntes',
    changes: [
      { kind: 'nuevo', text: 'Comparte e importa apuntes (.agnote) por WhatsApp, Telegram o Drive.' },
      { kind: 'nuevo', text: 'Copia fotos de tus apuntes a otras apps y pega imágenes dentro del apunte.' },
      { kind: 'nuevo', text: '20 tonos de notificación, modo Ultra Fluidez y perfil estudiantil con foto.' },
      { kind: 'correccion', text: 'El respaldo enviado por WhatsApp ya no llega vacío.' },
    ],
  },
  {
    version: '1.7.9.12',
    date: '2026-10-22',
    title: 'Versión para Windows',
    changes: [
      { kind: 'nuevo', text: 'Instalador para Windows (PC) y apertura de documentos en sus programas predeterminados.' },
      { kind: 'mejora', text: 'Horario semanal adaptado a pantallas de laptop y escritorio.' },
    ],
  },
];

/** Entradas hasta la versión dada (las posteriores aún no están instaladas), de la más nueva a la más vieja. */
export function changelogUpTo(version: string = APP_INFO.version): ChangelogEntry[] {
  return CHANGELOG.filter((entry) => compareVersions(entry.version, version) <= 0);
}

/** Entradas posteriores a `since` y hasta la versión instalada (lo nuevo desde la última vez). */
export function changelogSince(since: string, version: string = APP_INFO.version): ChangelogEntry[] {
  return changelogUpTo(version).filter((entry) => compareVersions(entry.version, since) > 0);
}
