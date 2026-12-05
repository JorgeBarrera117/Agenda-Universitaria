---
title: "ADR 021: Estilo «Papel y tinta» con el papel tapiz como protagonista"
date_created: 2026-12-04
date_modified: 2026-12-04
type: permanente
status: aceptado
tags: [programacion, adr, ux, diseno, tema, papel-tapiz, tailwind]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 021: Estilo «Papel y tinta» con el papel tapiz como protagonista

## Estado
**Aceptado.** Se desarrolló en la rama borrador `borrador/estilo-papel-y-tinta` y, con el visto bueno del
autor, se publicó en la versión 1.7.11.18 (2026-12-04). La paleta «Papel y tinta» y el acabado «Suave» son
opcionales: los valores por defecto no cambian.

---

## Contexto

El autor compartió tres diseños de referencia (una tienda, un planificador y una agenda de visitas). Tienen en común:
- un fondo neutro cálido;
- tarjetas blancas muy redondeadas, sin contorno;
- un solo acento oscuro («tinta») para lo elegido;
- una tira de días con el número de fecha;
- huecos libres marcados en la lista del día;
- una barra inferior que flota en cápsula.

La primera propuesta (fondo liso) chocaba con un principio del autor: **el papel tapiz es el toque de
personalización de la app** y no se quita ni se relega. La decisión, entonces, es adaptar ese estilo para
que conviva con el papel tapiz: este hace de lienzo y la interfaz flota encima.

## Decisión

1. **Paleta «Papel y tinta»** (`paper`, hecha a mano en `theme.ts`):
   - claro: fondo arena `#ECE8E1`, tarjetas blancas y principal casi negro `#24211D`;
   - oscuro: carbón cálido con principal crema.

   Con «teñir con el tema», el patrón del papel tapiz queda en tono sepia. No es un color semilla de Material You,
   porque el algoritmo tonal no produce un principal casi negro.
2. **Acabado de tarjetas «Suave»** (`cardSurfaceStyle: 'soft'`): tarjeta opaca, sin borde y con una sombra amplia y
   tenue (`--md-elevation-soft`). Es opaca a propósito: el papel tapiz se luce en los espacios entre tarjetas y
   el texto se lee igual sobre cualquier patrón o foto. Se suma al selector de Ajustes como cuarta opción.
3. **Barra inferior flotante**, solo con el acabado Suave (variante `soft:` en `index.css`):
   - se despega 12 px de los bordes y toma forma de cápsula opaca con sombra;
   - la pestaña activa va en una píldora del color principal;
   - **conserva el nombre de todas las pestañas** (reconocer en vez de recordar, ADR 020), a diferencia de las referencias.
4. **Tira de días del Horario** (para todos los estilos):
   - cada día es su propia píldora sobre el papel tapiz, con el nombre, el **número del día de esta semana** y el número de clases;
   - el día elegido va en el color principal;
   - el punto de «hoy» usa el token principal en vez de ámbar fijo.

   La fecha sale del mismo reloj por minuto del pulso del campus (`todayDateKey` en `useCampusPulse`), así cambia a medianoche
   y el render se mantiene puro.
5. **Hueco libre entre clases** (vista Día, solo en teléfono, donde la lista es una columna): desde 30 minutos libres
   aparece una tarjeta punteada «1 h libre · 10:00 – 11:00». Es informativa y no tiene botón, para no prometer
   una acción que no existe.

6. **Colores de la foto del papel tapiz** (fase 2): con una foto propia de fondo, Ajustes → Apariencia muestra
   «Usar los colores de mi foto».
   - `seedColorFromImage` (en `paletteGenerator.ts`, que se sigue cargando aparte) reduce la foto a unos
     12 000 píxeles, la cuantiza a 128 colores (Celebi) y elige el principal con `Score`. Es el mismo método
     que usa Android 12+ con el fondo de pantalla.
   - Con ese color y la receta por defecto se crea la paleta propia (`colorPalette: 'custom'`).
   - Si la foto casi no tiene color (grises), lo dice y no cambia nada.
   - Como solo hay una paleta propia, si ya existe se pide confirmación antes de reemplazarla.
   - Es una acción explícita, no automática: subir otra foto no cambia los colores sin que el estudiante lo pida.

7. **Eco del papel tapiz en la tarjeta del día** (fase 3, solo con el acabado Suave). El bloque destacado del
   resumen de la jornada («En curso ahora» o «Próxima clase») repite el papel tapiz, como la tarjeta con
   paisaje de la referencia:
   - **Con foto propia:** la foto llena el bloque con un velo negro del 60 % al 72 %, y el texto blanco pasa de
     4.5:1 aunque la foto sea clara.
   - **Con patrón** (o el de temporada): fondo del color principal con el dibujo encima, en el color del texto
     al 14 %.

   La barra de avance usa el color del texto y «Tomar apunte» pasa a la variante tonal, para que no desaparezcan
   sobre el color principal. `useWallpaperEcho` decide qué repetir. La lectura de la foto propia
   (`useCustomWallpaperImage`) se sacó de `AppWallpaper` a ese mismo archivo, para no duplicarla.

8. **Tira de la Agenda** (fase 4, para todos los estilos):
   - Con el calendario plegado, la semana es la misma tira de píldoras que el Horario: nombre corto, número y
     los puntos de estado (pendiente, vencida, hecha o pasada).
   - Hoy lleva contorno del color principal y el día elegido va relleno. Sobre él, los puntos cambian a colores
     que se vean encima (claro sobre el principal, rojo claro para lo vencido).
   - Los días libres conservan su fondo rojo suave.
   - El mes desplegado no cambia. El teclado (flechas, Inicio, Fin) sigue igual.
   - Los chips de estado de cada evento («Hecha», «Vencida», «Ya pasó») llevan un punto delante, como los
     estados de la referencia. Siguen apareciendo solo cuando el grupo no lo deja claro (ADR 020); no se
     añadieron chips redundantes.

9. **Vista Semana del Horario** (fase 5, para todos los estilos):
   - Desaparece la caja gris que envolvía la semana. Cada día es su propia tarjeta sobre el papel tapiz, con
     sombra difusa y sin contorno en el acabado Suave.
   - El encabezado de cada día lleva la misma píldora con fecha que la tira («Lun 30»), en el color principal si
     es hoy, y debajo del nombre cuántas clases tiene. Reemplaza el chip «Hoy» y el relleno tonal de la columna.
   - Entre dos clases del mismo día con 30 minutos o más de separación aparece «30 min libre», como en la vista
     Día. Aquí se muestra también en la PC, porque cada columna es una lista.

10. **Agenda en teléfono y PC** (fase 6):
    - **Tarjeta «Esta semana»**, encima del calendario: arriba en el teléfono y fija a la izquierda en la PC
      (llena el hueco que dejaba el calendario plegado). Muestra las tareas de la semana (lunes a domingo)
      hechas sobre el total («1 / 4 tareas hechas»), con su barra, y el próximo examen. Con el acabado Suave
      repite el papel tapiz, igual que la tarjeta del día del Horario. Sin tareas ni exámenes esa semana, no
      aparece.
    - El eco se sacó a un lugar común: `echoSurface` (en `useWallpaperEcho.ts`) da el fondo y el color del
      texto, y `WallpaperEchoLayer` pinta el dibujo. Lo usan las dos tarjetas.
    - **Lista como línea de tiempo**: cada evento lleva a la izquierda una píldora con el día («mié 2»;
      el mes solo si no es el actual). Hoy va en el color principal y lo vencido en rojo. Si varios eventos
      caen el mismo día, la píldora sale una vez y los siguientes quedan unidos por un hilo. La tarjeta ya
      no repite el día: solo la hora, o hasta cuándo dura un día libre.
    - **Día elegido como línea de tiempo**: las clases y los eventos van juntos y por hora, con la hora a la
      izquierda («Todo el día» si no tiene). Antes eran dos bloques («Clases» y «En tu agenda»). El
      encabezado lleva la píldora con fecha.
    - En el teléfono, con la fecha o la hora a la izquierda, el ícono del tipo se oculta para dejarle sitio al
      título. El tipo sigue escrito en el renglón de arriba («Tarea · Física»).

11. **Materias** (fase 7, para todos los estilos):
    - Cada tarjeta muestra la semana de la materia en siete píldoras (L M X J V S D) de ancho completo. Los
      días con clase van rellenos del color de la materia, como su ícono, y hoy lleva contorno del color
      principal. Es el mismo motivo de las tiras del Horario y la Agenda. El lector de pantalla oye «Clases
      los lunes y miércoles» (o «Sin clases en el horario»).
    - El pie pierde la línea divisoria; quedan los apuntes y archivos (solo los que hay) y «Tomar apunte». El
      número de clases sale del pie porque la semana ya lo muestra, y sigue en la cabecera y en la ficha.

12. **Estudio y Biblioteca** (fase 8):
    - **Reloj de Estudio sobre el papel tapiz** (solo con el acabado Suave): el aro y el tiempo van en un panel
      propio que repite el papel tapiz, como la tarjeta del día del Horario. El riel del aro y el tiempo toman
      el color del texto. El aro sigue en el color de la materia y, sin materia, en el del texto, para que no
      desaparezca sobre el color principal. Los controles quedan fuera del panel y no cambian. Sin eco, el
      panel no existe (`display: contents`).
    - **«Esta semana» en píldoras** (todos los estilos): siete píldoras, de lunes a domingo, que se llenan
      según lo estudiado ese día. Hoy va en el color principal y los días que faltan, atenuados. Los minutos
      exactos se oyen en el lector de pantalla y se ven en «Ver la semana día por día».
    - **Tarjetas de apuntes** (todos los estilos): la materia lleva su punto de color y la fecha va en una
      píldora, como los estados y fechas de la Agenda.

13. **Ficha de la materia** (fase 9, para todos los estilos):
    - «Horario semanal» empieza con la misma tira de la semana de la tarjeta en Materias, con un ancho
      máximo para que no se estire en la PC.
    - Cada clase es un bloque redondeado, sin líneas divisorias, con una píldora del día a la izquierda
      («Lun»; «Hoy / Vie» en el color principal si es hoy). Al lado van la hora con la duración
      («10:30 – 12:30 · 2 h») y el aula.
    - El encabezado conserva el color de la materia: es su identidad, no lleva el eco del papel tapiz.
    - En la tira, los días sin clase usan un velo del color del texto en vez de blanco, para verse
      igual sobre la tarjeta teñida y sobre una blanca.

14. **Docentes** (fase 10, para todos los estilos):
    - En cada tarjeta, las materias que imparte van en píldoras con el punto de color de cada una. Si el
      nombre es largo, se parte en renglones en vez de cortarse (lo que ADR 020 quería evitar con las cápsulas
      que truncaban).
    - El pie pierde la línea divisoria, como en Materias.
    - En la ficha, «Materias que imparte» empieza con la tira de la semana: los días en que da clase, según
      las clases de sus materias (sin contar las que tienen asignado a otro docente). Cada materia dice
      sus días («MAT-101 · Lun y Mié»).

15. **Filas de las fichas sin líneas divisorias** (fase 11, para todos los estilos):
    - En `DetailKit`, `DetailRow` es un bloque redondeado con el tono del contenedor, y `DetailRows` las
      separa con espacio en vez de líneas. El círculo del ícono pasa a la superficie de la tarjeta con el
      ícono en el color principal. Así se ven igual que las clases en la ficha de la materia.
    - Aplica a todas las fichas que usan el kit: evento de la Agenda, archivo, docente y materia.
      También a los archivos y enlaces del campus en la ficha de un evento.
    - De paso, la fecha en la ficha de un evento ya no se repite («Lunes 7 de diciembre · lun 7 dic»).
      Ahora dice cuánto falta o cuánto pasó: «Hoy», «Mañana», «Ayer», «en 3 días», «hace 5 días».

16. **Archivos de la Biblioteca** (fase 12):
    - En cada tarjeta, el formato va como chip con el punto de su color («● PDF», «● ENLACE») delante
      del tamaño y la fecha. Es el mismo chip de estado con punto de la referencia.
    - El pie pierde la línea divisoria. La materia va en píldora con su punto de color, como en Docentes,
      en lugar del ícono diminuto.
    - El estado vacío (sin ningún archivo) muestra los cuatro formatos que admite (PDF, Word, presentación
      y enlace) como fichas de colores, para decir qué se puede guardar antes de leer. El recuadro es de
      borde punteado y, con el acabado Suave, pasa a sombra sin borde.
    - El botón «Vincular mi primer archivo» usa el color del área (`AREA_COLOR.documents`, el mismo del
      botón flotante) en vez de dos azules fijos por tema. Con el filtro sin resultados se mantiene el
      ícono de carpeta.

17. **Formularios y editores** (fase 13, solo con el acabado Suave):
    - Se cambia el kit compartido (`FormSheet`, `FormSection`, `formInputClass`, `SegmentedControl`,
      `M3Select` en su variante de campo y `PhoneField`), así llega a todos los formularios a la vez:
      evento de la Agenda, clase, materia, docente, vincular archivo y cambiar de materia.
    - `FormSheet` ya no envuelve todo en una tarjeta con divisores: cada `FormSection` es su propia
      tarjeta (`md-card`, 24 px) y el papel tapiz se ve entre ellas, como en el resto de las vistas.
      Se decide con el ajuste y no con la variante `soft:`, porque la regla de `.md-card` del acabado
      Suave fuerza la sombra y la tarjeta envolvente no se podría apagar solo con clases.
    - Los campos son bloques rellenos del tono del contenedor, sin contorno; el contorno en tinta
      aparece al enfocarlos.
    - El botón segmentado (tipo de evento, modalidad, origen del archivo) pasa a píldora, como las
      tiras de días.
    - Con los demás acabados los formularios quedan igual que antes.

18. **Ventanas y menús** (fase 14, solo con el acabado Suave, con la variante `soft:`):
    - `Modal` (y con él `ConfirmDialog` y todas las ventanas) pierde el contorno y las dos líneas
      divisorias: la del título y la de los botones. Se separan por aire, como las fichas.
    - El menú ⋮ (`M3KebabMenu`) y la lista de `M3Select` pierden el contorno; la sombra ya los
      despega. Sus opciones pasan a esquinas de 16 px, a juego con las tarjetas.
    - No se añade el «asa» de hoja inferior a las ventanas: daría a entender que se pueden
      arrastrar para cerrar, y no se puede.

19. **Editor de apuntes** (fase 15, solo con el acabado Suave, con la variante `soft:`):
    - Teléfono: la barra de herramientas flota como cápsula, igual que la barra de navegación. Se
      separa del borde con margen y no con `bottom`, porque `bottom` va en línea para subir la barra
      sobre el teclado.
    - Vista normal: el texto va en una hoja (tarjeta de 28 px) y el papel tapiz se ve alrededor. El
      espacio que dejaba libre la barra pasa a margen de la hoja.
    - Vista de hoja en PC: las páginas A4 quedan sobre el papel tapiz en lugar del gris del
      contenedor, como ya pasaba en el teléfono.
    - La cinta y la barra de estado de PC no cambian: son la parte «Word» del editor (ADR del editor)
      y sus líneas ayudan a leerlas como herramientas.

20. **Sala local** (fase 16, solo con el acabado Suave):
    - En el vestíbulo, la tarjeta «Cómo te verán en la sala» repite el papel tapiz (`echoSurface`),
      como la tarjeta del día del Horario, con la etiqueta «Así te verán» sobre el nombre. Es la
      identidad del estudiante ante sus compañeros, así que lleva el sello de personalización.
    - Los campos de la sala (`ROOM_INPUT`: dirección, PIN, nombre de la sala, PIN de salas cercanas y adjuntos) son
      bloques rellenos sin contorno, como los de los formularios.
    - Las ventanas de compartir y pasar datos ya usan `Modal`, así que tienen el estilo de la
      decisión 18. El interior de una sala abierta no se pudo probar en el navegador (hace falta
      la red local de la app instalada).

21. **Barra superior flotante en PC y tableta** (fase 17, solo con el acabado Suave, desde `md`):
    - El `Navbar` deja de ir pegado arriba con su línea inferior: flota como cápsula (28 px, margen
      de 8 px; 20 px a los lados desde `xl`), con la misma sombra que la barra inferior del teléfono.
      En el teléfono no cambia: ahí la navegación ya flota abajo.
    - Las pestañas se asientan en un velo y la activa va en tinta (`primary`), como en la barra
      inferior, en lugar del contenedor de acento.
    - `--header-gap` (index.css, 0,75 rem solo con Suave en `md` o mayor) se suma a la posición de
      `StickyToolbar`, para que la búsqueda fija quede justo debajo de la cápsula y no tapada.
    - De paso, dos arreglos de la barra para todos los acabados: en tableta (768 px) desbordaba
      a lo ancho porque la columna del título no se encogía; ahora se encoge y el título se recorta.
      La fecha ya no se mete debajo de las pestañas en tamaños justos, y «Sala Local» no se parte
      en dos renglones.

22. **Estados vacíos y avisos** (fase 18):
    - Nuevo componente compartido `EmptyState` (`src/shared/components/EmptyState.tsx`): recuadro de
      borde punteado con una ficha de ícono, título, explicación y una acción. Lleva `md-card`, así
      que sigue el acabado elegido (con Suave, sin borde y con la sombra amplia). Acepta una
      ilustración propia (`art`) en lugar del ícono.
    - Lo usan la Agenda, Apuntes, Docentes, Materias (sin materias y sin resultados en la pestaña)
      y Archivos (con sus fichas de formatos como `art`). Antes cada vista armaba el suyo, con
      tamaños distintos, y el de Apuntes usaba grises y un azul fijos (`slate`, `#00639B`) en vez de
      los tokens del tema.
    - El botón «Borrar filtro» de Docentes pasa de unos 28 px de alto a 36 px, tonal como el de la
      Agenda.
    - Los avisos emergentes (`ContextualToast`) no cambian: ya son una píldora oscura con ícono,
      que es el lenguaje de la referencia, y se leen igual sobre cualquier papel tapiz.

23. **Ajustes** (fase 19, solo con el acabado Suave):
    - Portada: la tarjeta «Mi perfil» (`StudentCredential`) repite el papel tapiz con `echoSurface`,
      como la del Horario y la de la Sala local. La píldora del semestre pasa a un velo del color del
      texto y el lápiz a la superficie de tarjeta, para leerse sobre la foto o el patrón.
    - `SettingsGroup` y `SettingsRow`: las filas son bloques redondeados (20 px) del tono del
      contenedor, separados por aire en lugar de divisores, con el ícono en un círculo de la
      superficie de tarjeta. Es el mismo bloque de las fichas (decisión 15).
    - Las separaciones entre secciones de las subvistas (`SettingsBlock`, Apariencia, Copias,
      Mi perfil y dos de `SettingsView`) quedan sin línea, separadas por aire. Las listas de permisos
      y del creador de paletas conservan sus divisores: ahí separan filas de una misma lista.

24. **Asesorías y contacto de Docentes** (fase 20):
    - Directorio de asesorías (todos los acabados): usaba grises, ámbar y verde fijos (`slate`,
      `amber`, `emerald`); ahora solo tokens del tema. Cada docente es un bloque redondeado, el
      cubículo va en píldora con ícono de lugar (sin repetir «Cubículo:», que queda para el lector de
      pantalla) y las asesorías en texto con sus saltos de línea. El botón «Cerrar» pasa a
      `ModalActions`, como en las demás ventanas.
    - Hoja de contacto (solo con Suave): las opciones (Llamar, WhatsApp, Telegram, Guardar…) dejan
      la lista con contorno y líneas y pasan a bloques propios separados por aire.

25. **Campus virtual** (fase 21, solo con Suave):
    - «Cómo se conecta» (Android y Windows): las dos opciones (enlace o archivo) son bloques
      redondeados; la elegida conserva su relleno del color principal y la otra va sobre un velo del
      color del texto, sin contorno.
    - Cada curso importado es un bloque sobre el mismo velo, sin contorno. En su línea de tiempo
      (borde izquierdo) cada actividad lleva un punto del color principal, el mismo motivo de las
      píldoras con punto.
    - Emparejar materias: el desplegable y cada curso sin materia pasan a bloques separados por aire,
      sin líneas divisorias.
    - Se usa el velo y no `surface-container` porque estas listas van dentro de tarjetas cuyo fondo
      cambia con el tema; el velo se ve igual sobre cualquiera.

26. **Lector de apuntes** (fase 22, solo con Suave):
    - Cabecera de las fichas (`DetailHero`, compartida por apuntes, agenda, docentes, archivos y
      estudio): los chips (fecha, etiquetas) pasan a píldoras y los botones grandes (Foto, Nota de
      voz, Compartir…) también, como el botón «Editar» de la barra.
    - La hoja del apunte conserva su papel liso con esquinas más amplias. «Fotos del pizarrón» y
      «Notas de voz» dejan la línea divisoria y pasan a bloques sobre el velo dentro de la hoja.
    - «Detalles del apunte»: cada dato es un bloque, sin divisores, como las filas de Ajustes.
    - La cabecera conserva el tinte de la materia y no lleva el eco del papel tapiz: en el lector
      la identidad es la materia; el papel tapiz ya se ve alrededor de la hoja.

27. **Revisión del modo oscuro** (fase 23): se midió el contraste del texto en Horario, Agenda,
    Materias, Docentes, Biblioteca, Estudio, Ajustes y el lector, en oscuro con Papel y Suave.
    Hubo dos fallos, y ninguno venía del rediseño:
    - Tarjetas teñidas con el color de la materia (todos los acabados): en oscuro, la mezcla al
      20 % (`.dark:root .md-card.card-tinted`) era más específica que la variante tonal OKLCH, que
      nunca llegaba a aplicarse. Con una materia ámbar o clara, el texto secundario quedaba entre
      3.3:1 y 4.1:1. La regla oscura de la variante tonal ahora fija también el fondo.
    - Vista previa en las tarjetas de apuntes: la hoja en miniatura sigue clara en oscuro, pero la
      regla global que aclara los grises `slate` volvía claro su texto (1.96:1). El gris oscuro
      lleva ahora el modificador importante (`dark:text-slate-700!`), que gana a esa regla.
    Tras los cambios ninguna de esas pantallas queda por debajo de 4.5:1 (3:1 en texto grande).

28. **Pantalla de bloqueo** (fase 24, solo con Suave): detrás del PIN se ve el papel tapiz elegido
    (`AppWallpaper secondary`, como en la Sala Local), y el ícono, el mensaje, los puntos y el
    teclado van juntos en una tarjeta redondeada. Así el teclado se lee bien sobre el dibujo y la
    primera pantalla ya lleva la seña de la app. Con los demás acabados no cambia: sin tarjeta, el
    dibujo quedaría detrás de las teclas.

29. **Modo estudio en sesión** (fase 25, solo con Suave):
    - «Tu ciclo»: las sesiones y pausas pasan a píldoras, como la semana de la tarjeta «Esta
      semana» (fase 8).
    - Reiniciar y Saltar pierden el contorno: el relleno tonal ya los separa.
    - Los avisos «¡Hora de una pausa!» y «¡Pausa terminada!» toman la esquina de los bloques
      (20 px).
    - «Tu semana de estudio»: cada materia es un bloque sobre el velo, sin divisores.
    - Los verdes fijos de las pausas se mantienen: marcan el descanso igual en cualquier paleta.

30. **Detalle de la agenda** (fase 26):
    - Cabecera (todos los acabados): el estado lleva su punto, igual que en las tarjetas de la
      lista, y se añade una píldora con el día y la hora («lun 7 dic · 18:00»), para verlos sin
      bajar a «Cuándo y dónde».
    - Subtareas (solo con Suave): cada paso es un bloque sobre el velo, separado por aire.

31. **Botones flotantes** (fase 27, solo con Suave):
    - El botón de agregar pasa a ser redondo, sin el borde blanco, y su cápsula de debajo (selector
      de sección o Compartir) toma el fondo de las tarjetas. Ambos, y la píldora extendida con el
      nombre, llevan la sombra amplia de la barra inferior flotante (`SOFT_FLOATING_SHADOW` en
      `floatingStyles.ts`), para que el botón, la cápsula y la barra se vean de la misma familia.
    - Se mantiene el color propio de cada área (ADR 016 y 020): así se reconoce la sección en la
      que se está.

32. **Semana del Horario en PC y tableta** (fase 28, solo con Suave): las columnas de días ya eran
    tarjetas con la fecha en píldora (fase 5). Faltaba lo que más pesaba en pantalla ancha:
    - El día sin clases deja el recuadro punteado, que ocupaba toda la columna, y pasa a un velo
      suave, sin borde, que sigue abriendo «Nueva clase» al tocarlo.
    - El tiempo libre entre clases («30 min libre») pasa a una píldora sobre el velo, sin contorno.
    - En tableta (768 px) las cinco columnas siguen desplazándose de lado, como antes: al abrir la
      vista Semana se muestra hoy y las flechas permiten moverse.

33. **Resumen de la jornada («Hora libre», fase 29, solo con Suave):**
    - El avance del día pasa de segmentos a un punto por clase, alineado con el texto de estado.
      Con una sola clase, el segmento ocupaba todo el ancho y parecía una línea divisoria.
    - En la clase en curso o la próxima, la hora, el aula y el docente van en píldoras, y también
      «Empieza en…». El fondo es un velo del color del texto (`bg-current/15`), que se lee igual
      sobre el eco del papel tapiz que sobre el color principal.

34. **«Próximos en tu agenda»** (fase 30, solo con Suave): cada evento deja las líneas divisorias y
    pasa a ser un bloque sobre el velo. El día y la hora van en una píldora al lado del tipo
    («Examen · Mañana · 10:00»), y «Vencida» es una píldora con su punto, en el rojo de error.
    Con los demás acabados el texto sigue como antes («Tarea · mié 2 dic»).

35. **Pestañas de carpeta en Materias y Biblioteca** (reemplazada por la 36; fase 31, idea del dueño; solo con Suave,
    tableta y PC). Las referencias fueron pestañas de carpeta y formas que encajan entre sí.
    - El selector Materias | Docentes y Apuntes | Archivos deja el control segmentado centrado
      y pasa a pestañas de carpeta (`FolderTabs`). La activa sale de la cabecera de la sección:
      tiene su mismo papel y se une a ella con dos esquinas curvas hacia fuera (degradados radiales
      de 12 px). Lleva el punto del color de su área.
    - La otra pestaña queda detrás: más baja y teñida con el color de su área al 22 %. Así la
      sección vecina se reconoce como en el botón flotante del teléfono. Su texto queda en 4.8:1.
    - Para que la pestaña se vea, la cabecera de esas dos secciones pasa del velo translúcido
      (superficie al 70 %, casi del color del papel) al papel de las tarjetas (`--folder-fill`).
      Lo hace una regla de `index.css` que solo actúa cuando hay pestañas
      (`:has(> .folder-tabs-row) .section-header`). La variable no depende de `.md-card` porque la
      pestaña no lleva esa clase: su sombra caería sobre la cabecera.
    - Mantiene el grupo de radio accesible y el cambio con las flechas del teclado. En el teléfono
      siguen los botones flotantes, y con los demás acabados, el control segmentado.

36. **Cabecera con piezas encajadas en Materias y Biblioteca** (fase 32, idea del dueño a partir de
    una referencia de formas que encajan; solo con Suave, en tableta y PC). Reemplaza las pestañas
    de carpeta de la decisión 35.
    - La cabecera y el selector son una sola pieza de papel (`--folder-fill`). Arriba a la derecha
      sube con el título; arriba a la izquierda deja un hueco donde encajan las dos secciones como
      piezas sueltas (`SectionTabPieces`); abajo sigue a todo el ancho con la ayuda y las acciones.
    - Donde la parte alta se une al cuerpo hay una esquina curva hacia dentro de 24 px (degradado
      radial). Las piezas quedan a 8 px de la cabecera y sus esquinas miden 16 px (24 − 8), así su
      borde sigue la curva con un margen parejo.
    - La pieza activa es del papel de la cabecera, con el punto del color de su área; la otra va
      teñida con su color al 20 % (texto a 7.3:1 en oscuro).
    - La sombra es un filtro `drop-shadow` (`--notched-shadow`) para que siga la silueta, hueco y
      esquina incluidos; `box-shadow` solo dibujaría rectángulos.
    - Cada vista dibuja su propia cabecera (`SectionHeader`); App les pasa las dos secciones por un
      contexto (`SectionTabsContext`). La disposición se elige en JS (`useMediaQuery` + ajuste Suave)
      porque cambia la estructura, no solo el estilo.
    - Grupo de radio accesible con flechas. Como al cambiar se oculta una cabecera y aparece otra,
      el foco pasa a la pieza activa de la que queda a la vista. En el teléfono siguen los botones
      flotantes, y con los demás acabados, el control segmentado.

37. **Avisos, importar, permisos, novedades y temporada** (fase 33; solo con Suave).
    - Avisos emergentes (`ContextualToast`): de cápsula de vidrio oscuro a cápsula de papel con la
      sombra de los botones flotantes. El icono va en un chip teñido con el color del tipo de aviso
      (verde, ámbar, rojo, azul) y la acción en tinta. En oscuro: texto a 13.7:1.
    - Ventanas de importar (materia, docente, horario, apunte): la tarjeta de cabecera y la sección
      «Ya tienes…» pasan a bloques de papel con velo; las clases recibidas, a píldoras; el resumen
      de la importación, a un bloque blanco dentro del velo.
    - Permisos (primer inicio y Ajustes → Permisos): cada permiso en su bloque de papel en vez de
      filas con línea divisoria, e icono redondo.
    - Novedades tras actualizar (`WhatsNewModal`): cada versión en su bloque en vez de separadas
      por una línea. La ventana de actualización redondea sus notas e icono.
    - Saludo de temporada: de franja del color primario a tarjeta de papel (`--folder-fill`) con la
      sombra suave, como las demás del Horario.

38. **Cabecera de papel en todos los apartados y búsquedas visibles** (fase 34, pedido del dueño).
    - Con Suave, en tableta y PC, todas las cabeceras usan la pieza de papel de la decisión 36. En el
      hueco encaja, por orden: las dos secciones del apartado; los controles de vista (Semana | Día
      del Horario); o una pieza con un dato (`NotchPiece`): la fecha de hoy en Agenda y lo estudiado
      esta semana en Estudio. Así todas tienen la misma silueta.
    - Barras de búsqueda, orden y cambio de vista (con cualquier acabado y paleta): antes usaban el
      gris del tema (`surface-container-high`), que con algunas paletas casi se confunde con el
      fondo. Ahora llevan el papel de las tarjetas y el borde `outline` del tema, como los campos
      delineados de M3. Borde frente al fondo: 4.31:1 (paleta por defecto, claro), 3.35:1 (por
      defecto, oscuro), 3.67:1 (Papel claro) y 4.95:1 (Papel oscuro), sobre el mínimo de 3:1 de
      WCAG 1.4.11. Con Suave suman la sombra suave.

39. **Barra superior en pantallas medianas, avatar por defecto y sello de Navidad** (fase 35, pedido
    del dueño).
    - El nombre y el estado del estudiante se recortaban en tableta y PC chica: la barra repartía el
      ancho en tres columnas iguales. Ahora la rejilla de tres columnas (pestañas centradas) empieza
      en xl (1280 px); antes es una fila flexible. Hasta xl, Sala Local y Ajustes van solo con ícono
      y en las pestañas solo la activa lleva texto (las demás, ícono, título y nombre accesible).
      Con eso caben el nombre, la fecha y el estado, que en tableta también se muestran.
    - Avatar sin foto ni nombre: una silueta de persona en un fondo tonal, en vez del ícono de la
      app (el avatar es de la persona, no de la agenda). Las iniciales saltan signos.
    - Navidad: el gorro de Santa da paso a un sello redondo de papel con una rama de acebo a tinta
      (`HollyBadge`), del mismo trazo que los dibujos del papel tapiz, pegado en la esquina del
      avatar.

40. **Mi perfil en bloques con vista previa** (fase 36, pedido del dueño).
    - El formulario deja de ser una sola tarjeta con campos apilados y pasa a tres bloques
      (`md-card`; con Suave, papel de 28 px con su sombra): foto con vista previa, «Tus datos» y
      «Estado en la barra superior». Cada bloque lleva un título con ícono en un círculo tonal.
    - Vista previa en vivo: junto a la foto se ve el saludo tal como saldrá en la barra superior
      («Hola, Ana», la fecha y el estado o la conectividad) y la carrera, mientras se escribe y
      antes de guardar.
    - Con Suave la foto es redonda; los campos usan `formInputClass` (bloques rellenos); las frases
      rápidas son píldoras y la elegida va en tinta. En PC, Nombre y Carrera van en dos columnas y
      los contadores de caracteres junto a su etiqueta.

41. **Ajustes en bloques de papel: Semestre, Avisos y Apariencia** (fase 37, pedido del dueño).
    - El patrón de «Mi perfil» pasa a componentes comunes en `SettingsPrimitives`:
      `SettingsPaperBlock` (tarjeta propia con título de ícono redondo, ayuda y un hueco a la derecha
      para un interruptor o una acción), `SettingsStack`, `SettingsVeil` (zona interior; con Suave,
      un velo sin borde) y `SettingsFieldLabel`. El chip de opción `settingsChipClass` pone la
      elegida en tinta con Suave.
    - Semestre y horario: tres bloques. «Vista predeterminada» y «Días visibles» se juntan en
      «Cómo se abre el horario», porque son la misma decisión.
    - Notificaciones y avisos: cuatro bloques (Recordatorios, Cuándo y cómo, Resumen del día,
      Sonidos). Los interruptores generales van en el título del bloque; el permiso del sistema y
      «¿Cuánto antes?» van en velos; los sonidos de cada sección van como fichas con su nombre.
    - Apariencia y tema: modo de luminosidad, paleta, «Crea tu paleta», papel tapiz, acabado de
      tarjetas y Modo Ultra Fluidez, cada uno en su bloque. «Crea tu paleta» deja de ir anidado
      en la paleta y tiene su propio bloque con botón de cerrar. Sus filas de color, con Suave,
      son velos sueltos en lugar de una lista con divisores, y los estilos son píldoras. El papel
      tapiz se queda tal cual (es la identidad); solo cambia su envoltorio y sus píldoras.

42. **General en bloques, saludo de temporada en la cabecera y botones de tinta** (fase 38, pedido
    del dueño).
    - Ajustes → General usa los mismos bloques de papel (tamaño del texto, formato de hora y, en
      Windows, «Esta computadora» e Integración MCP). Con Suave, la opción elegida va en tinta.
    - El saludo de temporada pasa a la cabecera de cada apartado (PC, desde 1024 px): una cápsula
      compacta en el hueco libre a la derecha del título, en todos los menús, en lugar de una fila
      propia al final del Horario. En teléfono y tableta sigue como tarjeta al final del Horario.
      Cerrarlo en una cabecera lo cierra en todas (`useSeasonGreeting`, con un evento de ventana).
    - Botones de cabecera con Suave: los secundarios (Compartir, Importar, Asesorías) son píldoras
      de velo sin borde con el texto en tinta; la acción principal va en tinta con su ícono dentro
      de un círculo del color del apartado. Así el color del apartado se mantiene (el mismo del
      botón flotante que la reemplaza al desplazarse) sin competir con el papel.

43. **Botones flotantes en papel y tinta** (fase 39, pedido del dueño).
    - Con Suave, el botón de agregar va en tinta (el color principal) con su ícono dentro de un
      círculo del color del apartado, igual que la acción principal de la cabecera que reemplaza
      al desplazarse.
    - La cápsula bajo él (selector de sección o Compartir) es del papel de la cabecera
      (`--folder-fill`). En reposo cada botón es solo el círculo del color de su área; el elegido
      (o Compartir al tocarlo) se extiende como una píldora de tinta con el círculo del lado de la
      cápsula, para que no salte al extenderse, y el nombre hacia dentro.
    - El color del área viaja en la variable `--area` (`areaStyle`) en lugar de un fondo en línea:
      así el acabado decide dónde va. Sin Suave los botones siguen con el fondo sólido de su área.

44. **Tarjetas de clase, materia y apunte en papel con lomo** (fase 40, pedido del dueño).
    - Con Suave, las tarjetas con color propio (`.card-tinted`: clases del Horario, materias,
      docentes, filas de la Agenda, Estudio) dejan el relleno pastel y son del mismo papel que
      todas. El color va en un lomo de 4 px a la izquierda, como el separador de un cuaderno, con
      un lavado muy leve que nace del lomo y se desvanece (10 % en claro, 18 % en oscuro). Así se
      separan del papel de alrededor (las columnas del Horario) y se reconoce la materia de un
      vistazo.
    - Las tarjetas de apunte llevan el mismo lomo sin teñirse (`.card-spine`, con `--card-tint`).
      Su hoja en miniatura pierde el borde y tiene esquinas más redondas.
    - Los íconos de materia (`SubjectBadge` y el de la tarjeta de materia) y los avatares de
      docente son círculos planos, como los de los botones flotantes. El ⋮ queda solo sobre el
      papel y muestra el velo al pasar el cursor. «Tomar apunte» y «Archivos» son píldoras de velo
      con el texto en tinta, como los botones secundarios de la cabecera.
    - Sin Suave nada cambia.

45. **Tarjetas con cinta de color arriba y estructura limpia** (fase 41, reemplaza el lomo de la 44).
    - El dueño mostró referencias de tarjetas blancas con un acento de color y eligió la cinta
      arriba. El lomo lateral y su lavado se quitan: `.card-tinted` y `.card-spine` son papel liso
      con una cinta de 44 × 6 px centrada en el borde superior, del color de la materia o la
      categoría (`--card-tint`), como un trozo de cinta adhesiva que sujeta la hoja.
    - Estructura de la referencia: el ícono de materia y el de apunte son círculos con un aro fino
      (`ring` con separación del color del papel; `shadow-none!` porque la sombra global de
      `.shadow-md` lleva `!important` y taparía el aro). El aula y los créditos son etiquetas en
      píldora de velo; una línea divisoria separa el pie, y «Tomar apunte» y «Archivos» pasan a
      píldoras en tinta: la acción de la tarjeta, como el botón de la referencia.
    - En el Horario, el aula de la clase es una etiqueta en píldora y el nombre va en negrita.
    - En las tarjetas de docente, cada materia que imparte lleva su ícono sobre su color
      (`SubjectBadge` xs) en lugar del punto, para reconocerla igual que en su tarjeta (pedido del
      dueño). Este cambio se ve con todos los acabados.
    - Sin Suave nada más cambia.

46. **«Papel y tinta» con «Suave» por defecto, solo en instalaciones nuevas** (tras publicar la 1.7.11.18, pedido del dueño).
    - Al publicar la 1.7.11.18, el dueño no vio el estilo en su teléfono ni en su PC: era opcional y
      sus apps conservaban su paleta y su acabado. Eligió que lo vea por defecto **solo quien instala
      por primera vez**, sin cambiar la apariencia a quien ya usaba la agenda.
    - `DEFAULT_SETTINGS` no cambia, porque también completa los ajustes guardados por versiones
      anteriores. Las instalaciones nuevas empiezan con `NEW_INSTALL_APPEARANCE` (`paper` + `soft`).
    - Los ajustes solo se guardan cuando el estudiante cambia algo, así que su ausencia no distingue
      una instalación nueva. `freshInstall.ts` mira las marcas del uso normal (`agenda_last_seen_version`,
      `agenda_desktop_notification_asked`, `agenda_permissions_intro_v1`); sin ninguna, `useAppSettings`
      guarda los ajustes iniciales con el estilo nuevo y la marca `agenda_settings_seeded_v1`. Así se
      conservan en los inicios siguientes, cuando ya existan esas marcas.
    - La ventana de permisos del primer inicio contaba los ajustes guardados como uso anterior; ahora
      ignora los sembrados (con la marca) y sigue apareciendo en las instalaciones nuevas.
    - Probado en el navegador con un origen limpio: instalación nueva → `paper` + `soft`, ventana de
      permisos y «Lo nuevo»; instalación anterior sin ajustes guardados → paleta y acabado de siempre,
      sin guardar nada.

47. **La barra inferior flotante se separa del contenido** (pedido del dueño tras usar la 1.7.11.18 en Android).
    - Con «Suave», la barra del teléfono es del mismo papel que las tarjetas y su sombra difusa casi no
      se ve en oscuro: el dueño la confundía con el contenido que pasaba por debajo.
    - Sin cambiar colores: un contorno fino en tinta (`ring-1` de `on-surface` al 12 %) y una sombra que
      también sube recortan la cápsula.
    - Un velo bajo la barra (`SOFT_NAV_SCRIM_CLASS` en `BottomNav.tsx`): el color de fondo de la app sube
      en degradado unos 7 rem desde el borde inferior, así el contenido se desvanece antes de llegar a la
      barra. Va debajo de la barra y de los botones flotantes (`z-30`), no recibe toques y solo existe en
      el teléfono con «Suave».
    - Se descartó teñir la barra de otro color: rompía la paleta, y el papel tapiz sigue viéndose por
      encima del velo.

48. **Contraste con cualquier paleta** (pedido del dueño: con su paleta Ámbar, en claro y oscuro, el contenido no se veía bien).
    - Medido en sus capturas: en claro, con «Suave», las tarjetas de Ámbar (`#F1E1CB`) eran **más oscuras**
      que el fondo (`#FCEEE0`) y, sin borde, se fundían con él (1,05:1). Varias paletas predefinidas
      (Ámbar, Rosa, Verde, Morado, Rosé, Turquesa) tienen la tarjeta más oscura que el fondo en claro.
    - Con «Suave» en claro, el papel de tarjetas, cabeceras y barras se aclara hacia el blanco
      conservando un 30 % del color de la paleta (`--color-md-card-bg-base` + regla en `index.css`): queda
      siempre más claro que el fondo, como una hoja. «Papel y tinta», de tarjeta blanca, no cambia; en
      oscuro y con los demás acabados todo sigue igual.
    - Red de contraste al aplicar cualquier paleta (`readableTokens.ts`, desde `resolvePalette`): si un
      texto (`onSurface`, `onSurfaceVariant`, el principal usado como texto) no llega a 4,5:1 sobre la
      tarjeta y el fondo, o el texto sobre un relleno tampoco, se oscurece o aclara el mismo color hasta
      cumplir. Ninguna paleta predefinida cambia; protege las propias y las tomadas de una foto.
    - Se descartó corregir la separación de la tarjeta en los tokens: alteraba casi todas las paletas en
      oscuro y con los demás acabados.
    - «En línea» de la barra superior pasa a `emerald-800` en claro (3,76:1 → por encima de 4,5:1).

49. **«Suave» es el acabado de tarjetas por defecto en PC y teléfono** (pedido del dueño).
    - `DEFAULT_SETTINGS.cardSurfaceStyle` y `applyCardSurface()` pasan a `soft`. Lo ve quien no eligió un
      acabado: las instalaciones nuevas y quienes nunca guardaron ajustes. Quien eligió uno en Ajustes →
      Apariencia lo conserva. La paleta por defecto no cambia (decisión 46).

50. **Cabecera con piezas también en el teléfono; solo queda el botón flotante de agregar** (pedido del dueño, rama `borrador/cabecera-telefono`).
    - Con «Suave», `SectionHeader` usa la cabecera de papel con hueco en todos los tamaños, no solo desde
      tableta. En el teléfono: título `text-xl`, márgenes de 16 px y la ayuda con las acciones una debajo
      de la otra. Las acciones secundarias (Compartir, Asesorías, Importar) van siempre en la cabecera.
    - En el teléfono, las piezas de sección ocultan la cuenta y la pieza que no está activa muestra solo su
      ícono (el nombre queda para lectores de pantalla), para que las dos piezas y el título quepan en 375 px.
      El selector Semana | Día mide 192 px y el hueco respeta el ancho de lo que encaja (`min-w-max`).
    - Con «Suave», `FabCapsule` no se monta: desaparecen el selector de sección flotante y el Compartir
      flotante de Horario, y no se reserva su espacio bajo el botón de agregar. En PC, al bajar, ya no
      aparece la cápsula: se cambia de sección o se comparte desde la cabecera, subiendo.
    - En el teléfono, el dato junto al título (el semestre en Horario, los pendientes en Agenda) baja a la
      fila de las acciones, a la derecha, en el hueco libre junto a «Compartir» (pedido del dueño). Así la
      parte alta solo lleva el título y la cabecera ocupa menos. Desde tableta vuelve junto al título.
    - Sin «Suave» (Elevada, Cristal, Con borde) todo sigue como antes, con la cápsula flotante.

51. **Rótulos de lista y filtro elegido que se ven sobre el papel tapiz** (pedido del dueño, rama `borrador/apariencia-compacta`).
    - Con «Suave», los rótulos de lista («Hoy, viernes · 1 clase», «Directorio alfabético · 2 docentes»,
      `LIST_HEADER_CLASS`) llevaban un velo del mismo color que el fondo y se perdían. Ahora son una pieza
      de papel del ancho de su texto (`--folder-fill`), redonda y con la sombra de las tarjetas, como las
      piezas de la cabecera.
    - La píldora de filtro elegida (`filterChipClass`: «Todo» en Agenda, «Todas» en Archivos, «Todos» en
      Apuntes) era tonal clara y se confundía con las blancas sin elegir. Con «Suave» va en tinta (relleno
      del color principal), como ya lo hacían las de Ajustes; `settingsChipClass` queda igual a `filterChipClass`.

52. **La barra inferior flotante tiene un color fijo por modo** (pedido del dueño).
    - Con «Suave», la barra ya no toma el fondo de tarjeta de la paleta: usa `--soft-nav-fill`, blanco
      (#FFFFFF) en claro y grafito (#232326) en oscuro (`index.css`). Se reconoce igual con cualquier
      paleta; el contorno, la sombra y el degradado de la decisión 47 se conservan. La pestaña activa
      sigue en tinta, del color de la paleta.

53. **Color en un solo bloque compacto** (Ajustes → Apariencia y tema).
    - «Modo de luminosidad» y «Paleta» se unen en el bloque «Color». En el teléfono las paletas van en
      una fila deslizable (círculos de 44 px, degradado a la derecha que avisa que hay más) con «+» fijo al
      inicio. La elegida se centra sola en la fila. Desde tableta se ven todas, en varias filas. Antes,
      una cuadrícula de cinco filas ocupaba media pantalla del teléfono. Las flechas del teclado pasan
      de una paleta a la siguiente.
    - «Crea tu paleta»: los cuatro colores (Principal, Acento, Texto, Fondo) son mosaicos de dos en dos
      en vez de cuatro filas; las opciones del fondo se abren debajo, a todo el ancho. «Restablecer» y
      «Usar esta paleta» van en una fila. Los textos de ayuda se acortan.

54. **El papel tapiz, plegado y después de las opciones de toda la app.**
    - El orden de Apariencia es: Color, Acabado de tarjetas, Modo Ultra Fluidez y al final Papel tapiz.
    - La galería se pliega (`WallpaperPicker`): se ve una fila con la miniatura y el nombre del fondo
      actual y «Cambiar», que abre las categorías y las miniaturas en la categoría del fondo puesto.
      «Ajustar fondo» ya estaba plegado. El papel tapiz no se quita ni se esconde: sigue siendo el sello
      de la agenda; solo deja de ocupar media página.

55. **«Otro color» de fondo, tal cual con «Usar mis colores exactos»** (pedido del dueño).
    - Antes solo se tomaba el tono del color elegido y el fondo salía en una variante clara (un ámbar
      daba un durazno). Ahora, con colores exactos, el fondo de la app en claro es ese color y los
      contenedores salen de él (`applyExactBackground` en `paletteGenerator.ts`).
    - Lo único que se adapta es el texto automático: oscuro sobre un fondo claro, claro sobre uno oscuro.
      Con un fondo oscuro las tarjetas también son oscuras, y con «Suave» no se aclaran
      (`--soft-card-keep` en `theme.ts` e `index.css`). Si el estudiante eligió su color de texto, se respeta.
    - En oscuro se usa tal cual si ya es oscuro; si es claro, el fondo oscuro de su mismo tono.
    - Sin colores exactos sigue como antes: Material You toma solo el tono.

56. **El saludo de temporada, en una píldora bajo la cabecera** (pedido del dueño, entre tres opciones).
    - En el teléfono y la tableta era una tarjeta al final del Horario, junto al botón de agregar. Ahora
      es una píldora de una sola línea («¡Felices fiestas! · Faltan 21 días para Navidad», con ✕ para
      ocultarla por hoy) justo debajo de la cabecera del Horario. En PC sigue en la cabecera.

57. **El segmento elegido, en tinta** (pedido del dueño).
    - Con «Suave», el botón segmentado tonal (Semana | Día en la cabecera del Horario, Claro | Oscuro |
      Auto en Apariencia y los demás de Ajustes) marcaba el elegido con un tonal claro casi igual al
      carril, y no se sabía cuál estaba activo. Ahora va en tinta (relleno del color principal), como la
      píldora de filtro elegida (decisión 51). Sin «Suave» no cambia.

58. **Cambio de pestaña más ligero** (pedido del dueño: que cambiar de sección no se sienta lento).
    - Cada vista recibía `isActive` como prop. Al cambiar de pestaña se volvían a dibujar enteras la
      que entraba y la que salía, aunque solo el botón flotante, el botón Atrás de Apuntes y el reloj de
      Estudio dependen de ello. Ahora App avisa la pestaña visible a `activeTabStore.ts`
      (`useSyncExternalStore`) y solo esas piezas se suscriben (`WhenTabVisible`, `TabBackButton` en
      `ActiveTab.tsx`). En modo desarrollo, el trabajo de React por cambio bajó de 50–57 ms a 0–3 ms en
      Apuntes, Estudio y Horario. En la versión compilada, en PC, ese trabajo ya era de 5–7 ms y queda en
      4–6 ms, sin cuadros de más de 50 ms. La ganancia real se espera en teléfonos lentos; falta medirla
      en uno.
    - La barra superior se memoriza (`memo`, con sus funciones estables) para no redibujarse en cada
      cambio de App. Con la pestaña sí cambia, porque en PC marca la pestaña activa.
    - La animación de entrada de pestaña pasa de 310 a 220 ms.
    - El código de las pestañas se precarga como mucho 800 ms después de abrir (antes hasta 4 s) y
      también al empezar a tocar la barra de abajo (`onNavIntent`). El esqueleto de carga aparece con
      200 ms de retraso (`.view-skeleton-delayed`), así no parpadea cuando el código llega a tiempo, y
      con «Suave» usa piezas de papel.

59. **Widgets de Android en Papel y tinta** (pedido del dueño: llevar los widgets al estilo de la app).
    - Los widgets de Horario y apuntes y de Horario por día pasan del fondo de pantalla del tema a una
      hoja de papel (`WidgetThemeHelper.paper`: en claro, la tarjeta mezclada con 70 % de blanco, como
      `--folder-fill`; en oscuro, la tarjeta). Las filas, los botones y las píldoras sin elegir son una
      aguada de tinta (`wash`, el color del texto al 5,5–8 % sobre el papel). Lo elegido (pestaña, día,
      filtro) y lo urgente (insignia «HOY») van en tinta (`primary`). Todo sale del tema que manda la
      app, sin colores fijos; solo las vistas previas del selector los usan, porque no ejecutan código.
    - Una sola fila para todas las listas (`widget_list_item.xml` + `WidgetRowBinder`): ícono de la
      materia, título, hora en tinta y, debajo, la insignia en píldora y el detalle. En el widget por día
      la insignia «HOY» se quita (el título ya dice el día), el título es el nombre del día con «Hoy»,
      «Mañana» o «En N días» debajo, y «Hoy» solo aparece cuando se mira otro día.
    - Tocar un widget abre la app en su sección (`WidgetOpenTarget` → evento `widgetOpen` →
      `useWidgetOpen`): una fila de Apuntes abre ese apunte; una de la Agenda, la ficha del evento. El
      intent va directo a `MainActivity` (no a un receptor que después abre la actividad, que Android
      10+ puede bloquear). Antes los datos del elemento tocado llegaban a la app pero nadie los leía.
    - Las listas van dentro de la actualización (`RemoteCollectionItems`, Android 12+; ver
      `WidgetCollection`). Con el servicio de siempre, en Android 17 el sistema dejaba «diferida» la
      actualización y el widget no cambiaba al tocar un filtro. En Android 7–11 sigue el servicio.
    - El texto de los apuntes se limpia antes de recortarlo (`noteSnippet`). Recortar primero dejaba
      etiquetas partidas a la vista (`<img class="rounded…`, `<li data-checked…`). También se decodifican
      las entidades (`&iacute;` → «í»). El aula ya no sale repetida («Aula Aula 204»).

60. **Widget de Agenda** (pedido del dueño).
    - Muestra las tareas sin hacer (también las atrasadas, hasta 30 días), los exámenes, los
      recordatorios y los días libres de los próximos 60 días, con filtros Todo, Tareas y Exámenes. Arriba
      lleva un resumen («Esta semana: 2 tareas · 1 examen»).
    - La app manda fechas, no etiquetas. «Hoy», «Mañana», «Atrasada» o «jue 11 dic» se calculan al
      dibujar el widget, que también se redibuja al cambiar el día. Así no quedan viejas si la app no se
      abre en días.
    - Va en tinta lo atrasado, lo de hoy y los exámenes de los próximos 2 días; lo demás va en aguada.

61. **Widget de Pomodoro** (pedido del dueño).
    - No tiene temporizador propio. Lee el estado que la app ya guarda para la notificación del modo
      estudio (`StudyTimerNotifier`), y sus botones envían a `StudyTimerReceiver` las mismas acciones que
      esa notificación. Así funciona con la app cerrada, y la app se pone al día al volver con los
      eventos de siempre.
    - Nueva acción `START`: arranca también la primera sesión, cosa que `RESUME` (solo con una sesión
      empezada) no hacía. La app la recibe como «resume» (`studyTimer.start`).
    - `StudyTimerNotifier.render()` redibuja el widget en cada cambio. Mientras corre, la cuenta
      regresiva la lleva el sistema (`Chronometer`), sin despertar la app; en pausa se ve el tiempo fijo.
    - Muestra la fase en una píldora: concentración en tinta, descanso en el contenedor secundario del
      tema y en pausa en aguada. Debajo, la sesión y la materia, y las sesiones del ciclo como puntos.
    - Con el temporizador en marcha, el estado del widget es el de la app: lo empezado desde el widget
      aparece en Estudio y en la notificación en curso.

62. **La barra inferior va al revés que la pantalla** (pedido del dueño; cambia la decisión 52).
    - Con «Suave», la barra es grafito (#232326) en modo claro y blanca en modo oscuro. Así contrasta
      con el contenido que pasa por debajo y se distingue de las tarjetas, que son del color contrario.
    - Sus colores están en `index.css` (`--soft-nav-fill`, `--soft-nav-ink`, `--soft-nav-ink-muted`,
      `--soft-nav-ring`) y no siguen a la paleta.
    - La píldora de la pestaña activa sí la sigue: lleva el fondo de la app (`--color-md-surface`) y el
      ícono en la tinta de la paleta (`--color-md-primary`). Resulta clara sobre la barra oscura y oscura
      sobre la clara, como en el modo contrario.
    - Los otros acabados (Elevada, Cristal, Con borde) no cambian.

63. **La barra inferior vuelve a los colores de la paleta, con sombra gris** (pedido del dueño; reemplaza
    las decisiones 52 y 62).
    - La barra invertida de la decisión 62 no convenció. Con «Suave», la barra toma el fondo de tarjeta
      de la paleta (en oscuro, el mismo tono de las tarjetas Suave), y la pestaña activa va en tinta
      (`--color-md-primary` / `--color-md-on-primary`).
    - Lo que la separa del contenido es la sombra (`--soft-nav-shadow`, `index.css`): gris oscura en modo
      claro y gris clara en modo oscuro, donde funciona como un halo.
    - La sombra lleva `!` en Tailwind. La regla global `.shadow-xs` (con `!important`) pisaba la sombra
      y el contorno de la barra flotante desde la decisión 47 sin que se notara.

64. **Color propio para la barra de abajo** (pedido del dueño; Ajustes → Apariencia y tema → «Barra de
    abajo»).
    - Opciones: «Paleta» (por defecto, la decisión 63), ocho colores sugeridos (Grafito, Azul tinta, Vino,
      Bosque, Blanco, Arena, Lavanda, Menta) y «Otro color», que abre el selector de color M3 de la app.
      Es un solo color para claro y oscuro. Se guarda en `navBarColor` ('#RRGGBB') y viaja en la copia de
      seguridad (regla `hex`).
    - `applyNavBarColor` (`theme.ts`) fija en línea, sobre `:root`, las variables `--nav-*` (todos los
      acabados) y `--soft-nav-*` (Suave). En línea mandan sobre las de claro y oscuro de `index.css`; con
      «Paleta» se quitan y cada clase de `BottomNav` cae en su color de la paleta
      (`var(--nav-fill, var(--color-md-surface-container))`).
    - La tinta se elige sola, casi blanca o casi negra según el contraste. Los textos inactivos llevan esa
      tinta al 72 %; la píldora activa va en tinta con el ícono del color de la barra. Así cualquier color
      se lee. La sombra gris por modo de la decisión 63 se mantiene.

## Alternativas descartadas
- **Fondo liso por defecto en el estilo cálido:** se ve como las referencias, pero borra la identidad de la app.
- **Barra solo con íconos, como en las referencias:** obliga a recordar qué es cada ícono.
- **Cristal como acabado del estilo:** sobre foto obliga a subir la opacidad para leer (ya pasó en Horario y Ajustes).

## Consecuencias
- Quien no elija la paleta ni el acabado Suave ve las tiras de días, los huecos libres, la vista Semana y la Agenda en línea de tiempo, pero sin el eco del papel tapiz.
- `CardSurfaceStyle` y la validación de la copia de seguridad aceptan `'soft'`; una copia con `'soft'` restaurada
  en una versión anterior se rechaza campo por campo, como cualquier valor desconocido.
- Pendiente: probar en un teléfono real con una versión de prueba en borrador antes de pedir el visto bueno
  para `main`.
