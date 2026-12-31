# Decisiones de arquitectura (ADR)

Un **ADR** (Architecture Decision Record) explica *por qué* el proyecto es como es: el contexto, la
decisión, las alternativas descartadas y sus consecuencias. Antes de cambiar algo estructural, lee el
ADR correspondiente; si lo cambias, actualízalo o escribe uno nuevo.

## Dónde viven

- **Fuente principal:** la bóveda de Obsidian del autor
  (`01_Proyectos/Agenda-Universitaria/02-Decisiones/`). Ahí se escriben primero.
- **Copia en el repositorio:** [`adr/`](adr/) contiene la serie completa (001–019) copiada tal cual, para
  que cualquier persona o IA que clone el proyecto en otra computadora la tenga. Los enlaces
  `[[Nombre]]` son enlaces internos de Obsidian: el nombre indica la nota (las de conceptos no están en
  el repositorio).
- **Serie original en inglés** (ADR-001 a ADR-003, en esta carpeta): las primeras decisiones, anteriores
  a la serie de Obsidian. Se conservan por historia; la serie de `adr/` es la vigente.

Al crear un ADR nuevo: escríbelo en Obsidian y cópialo a `adr/` con el mismo nombre de archivo, y
añádelo a la tabla de abajo.

## Serie vigente

| ADR | Decisión | Estado |
|---|---|---|
| [001](adr/ADR_001_Seleccion_Stack_y_Arquitectura.md) | Stack (React, TS, Vite, Dexie, Capacitor, Electron) y arquitectura offline-first | Completado |
| [002](adr/ADR_002_Widget_Nativo_Android_RemoteViews.md) | Widgets nativos de Android con RemoteViews | Completado |
| [003](adr/ADR_003_Navegacion_LIFO_Hardware_Back_Button.md) | Botón «Atrás» con pila LIFO centralizada (`useBackButton`) | Completado |
| [004](adr/ADR_004_Seguridad_Anti_XSS_y_CSP.md) | Defensa en profundidad: DOMPurify, CSP y ProGuard | Completado |
| [005](adr/ADR_005_Atomic_Design_Tokens_y_Diseno_Visual.md) | Tokens de diseño y componentes atómicos (Material Design 3) | Completado |
| [006](adr/ADR_006_Estrategia_Multicanal_de_Respaldo_Local_First.md) | Respaldos locales multicanal y descargas en Android | Completado |
| [007](adr/ADR_007_Diseno_Responsivo_Multi_Resolucion_y_Orientacion_Landscape.md) | Diseño responsivo, densidad y orientación horizontal | Completado |
| [008](adr/ADR_008_Distribucion_Dual_GitHub_y_Google_Play.md) | Android en GitHub y Google Play con *product flavors* | Completado |
| [009](adr/ADR_009_Transferencia_Local_por_QR_entre_Telefono_y_PC.md) | Pasar datos teléfono ↔ PC por wifi con un QR | Completado |
| [010](adr/ADR_010_Accesibilidad_Tamano_de_Texto_y_Areas_Tactiles.md) | Tamaño de texto ajustable y áreas táctiles accesibles | Completado |
| [011](adr/ADR_011_Navegacion_Agrupada_y_Modulo_Agenda.md) | Navegación de 4 pestañas y módulo Agenda | Completado |
| [012](adr/ADR_012_Modo_Estudio_y_Agenda_con_Series_y_Subtareas.md) | Modo estudio (Pomodoro), series y subtareas en la agenda | Completado |
| [013](adr/ADR_013_Sala_de_Intercambio_Local.md) | Sala de Intercambio Local (anfitrión en estrella, SSE, cifrado con PIN) | Completado |
| [014](adr/ADR_014_Autoguardado_de_Apuntes_y_Editor_Ampliado.md) | Autoguardado de apuntes y editor ampliado (cinta, A4, APA, fórmulas) | Implementado |
| [015](adr/ADR_015_Servidor_MCP_de_Solo_Lectura_en_Escritorio.md) | Servidor MCP en escritorio: lectura y cambios con aprobación del estudiante | Prototipo |
| [016](adr/ADR_016_Editor_de_Escritorio_Tipo_Word_y_Botones_Flotantes.md) | Editor de apuntes tipo Word en la PC y botones flotantes en cápsula | Implementado |
| [017](adr/ADR_017_Permisos_al_Primer_Inicio_y_Copia_de_Seguridad_Completa.md) | Permisos al primer inicio y copia de seguridad completa | Implementado |
| [018](adr/ADR_018_MCP_por_Streamable_HTTP_y_Herramientas_Completas.md) | MCP por Streamable HTTP y herramientas para toda la app | Implementado |
| [019](adr/ADR_019_Integracion_con_el_Campus_Virtual_iCal.md) | Integración con el campus virtual (Moodle) por calendario iCal | Aceptado (fases 1, 3 y 4 publicadas; la 2 en borrador, ADR 048) |
| [020](adr/ADR_020_Rediseno_con_Leyes_de_UX.md) | Rediseño de los apartados con 15 leyes de UX (cabecera común, color por apartado) | Implementado (publicado en la 1.7.11.16) |
| [021](adr/ADR_021_Estilo_Papel_y_Tinta_sobre_el_Papel_Tapiz.md) | Estilo «Papel y tinta» con el papel tapiz como protagonista (acabado Suave, barra flotante, tira con fecha) | Aceptado (1.7.11.18) |
| [022](adr/ADR_022_Version_Nativa_con_Compose_Multiplatform.md) | Versión nativa con Kotlin y Compose Multiplatform, por etapas y en el disco E | Propuesto (borrador; etapas 1 a 3 hechas) |
| [023](adr/ADR_023_Base_de_Datos_Nativa_con_Room.md) | Base de datos de la versión nativa: Room multiplataforma con SQLite propio | Aceptado (etapa 2 nativa) |
| [024](adr/ADR_024_Isla_Web_del_Editor_de_Apuntes.md) | Editor de apuntes como isla web (WebViewAssetLoader y puente de mensajes) en la versión nativa | Aceptado (etapa 3 nativa) |
| [025](adr/ADR_025_Ajustes_y_Copias_en_la_Version_Nativa.md) | Ajustes y copias en la versión nativa: paletas y papeles tapiz generados desde la web, mini dibujante de SVG y copia `version: 2` en flujo | Aceptado (versión nativa 0.4.0) |
| [026](adr/ADR_026_Avisos_en_la_Version_Nativa.md) | Avisos de clases y de la agenda en la versión nativa: lista calculada en código común (8 días, fechas sueltas) y programada con AlarmManager | Aceptado (versión nativa 0.5.0) |
| [027](adr/ADR_027_Crea_tu_Paleta_en_la_Version_Nativa.md) | «Crea tu paleta» en la versión nativa: el generador de la web portado con Material Color Utilities (MaterialKolor) y la red de contraste | Aceptado (versión nativa 0.5.10) |
| [028](adr/ADR_028_Copias_Automaticas_en_la_Version_Nativa.md) | Copias automáticas y recordatorio de copia en la versión nativa: lógica común, fechas propias que no viajan y Descargas con MediaStore | Aceptado (versión nativa 0.5.15) |
| [029](adr/ADR_029_Bloqueo_de_la_App_en_la_Version_Nativa.md) | Bloqueo de la app en la versión nativa: lógica común con el formato de la web (PBKDF2), preferencias propias que no viajan, androidx.biometric y una ventana a pantalla completa | Aceptado (versión nativa 0.5.17) |
| [030](adr/ADR_030_Notas_de_Voz_en_la_Version_Nativa.md) | Notas de voz en la versión nativa: audio en Room (tabla `note_audios`, base 3), la grabadora y el reproductor de la web en la isla con dos módulos cambiados al compilarla, y `/audios/<id>` en el origen de la isla | Aceptado (versión nativa 0.5.29) |
| [031](adr/ADR_031_Aviso_Fijo_del_Estudio_en_la_Version_Nativa.md) | Aviso fijo del Estudio en la versión nativa: un solo `StudyTimer` por proceso guardado en `SharedPreferences`, el receptor aplica los botones y alarmas con los mismos métodos (sin cola de eventos) y las sesiones se guardan también con la app cerrada | Aceptado (versión nativa 0.5.33) |
| [032](adr/ADR_032_Widget_Horario_por_Dia_en_la_Version_Nativa.md) | Widget «Horario por día» en la versión nativa: la app guarda una foto de los datos (tema, días visibles y clases) en `SharedPreferences` y el widget, portado a Kotlin con los mismos layouts de la app actual, solo la dibuja | Aceptado (versión nativa 0.5.37) |
| [033](adr/ADR_033_Pasar_Datos_por_QR_en_la_Version_Nativa.md) | Pasar datos por QR en la versión nativa: mismo protocolo v1 que la app actual y la PC (AES-256-GCM, servidor temporal), copia como flujo en archivos de la caché, QR con ZXing core y cámara con CameraX, sin Play Services | Aceptado (versión nativa 0.5.39) |
| [034](adr/ADR_034_Sala_Local_en_la_Version_Nativa.md) | Sala Local en la versión nativa: mismo protocolo v3 que la app actual (SSE, PBKDF2 + AES-256-GCM, firma ECDSA convertida entre DER y P1363), motor del anfitrión portado a Kotlin, anuncio UDP en el puerto 47811, sin Bluetooth ni Play Services | Aceptado (versión nativa 0.5.40) |
| [035](adr/ADR_035_Legibilidad_y_Menus_en_la_Version_Nativa.md) | Legibilidad sobre el papel tapiz y menús en la versión nativa: encabezados y barra superior opacos, principal corregido a 4.5:1, `AppMenu` con encabezado y color de materia, mantener presionado en tarjetas, vista previa de la clase y cuadrícula de apuntes rediseñada | Aceptado (versión nativa 0.5.42) |
| [036](adr/ADR_036_Campus_Virtual_en_la_Version_Nativa.md) | Campus virtual en la versión nativa: Room v5 con lo recibido del campus, enlace en preferencias propias fuera de las copias, lector `.ics` y reglas de importación portadas de la web, y «Identificar mis materias» en una WebView aparte con el mismo `campusPageScripts` | Aceptado (versión nativa 0.5.45) |
| [037](adr/ADR_037_Fluidez_Gestos_y_Animaciones_en_la_Version_Nativa.md) | Fluidez, gestos y animaciones en la versión nativa: compilación optimizada en el teléfono (R8 probado y apagado), pestañas en un `HorizontalPager`, transiciones y presión comunes en `ui/Motion.kt`, la Agenda abre con «Hoy», papel tapiz rediseñado y foto corregida | Aceptado (versión nativa 0.5.48) |
| [038](adr/ADR_038_Senales_de_Toque_y_Registro_de_Estudio_en_la_Version_Nativa.md) | Señales de toque y registro de estudio en la versión nativa: piezas de sección con su color de área (sin bordes «neón»), íconos en todas las opciones, selectores con forma de menú desplegable y registro de sesiones del Pomodoro por día, hora y materia | Aceptado (versión nativa 0.5.49) |
| [039](adr/ADR_039_Perfiles_de_Colores_y_Cabeceras_Profundas.md) | Perfiles de colores (Elegante predeterminado, Vivo, Tierra, Grafito) que fijan paleta, tonos de los apartados y menús; tonos como variables `--area-*`, cabeceras profundas con tinta clara, menú ⋮ con encabezado como la nativa y botones de tarjeta con el tono de su destino | Propuesto (rama `borrador/iconos-filtros`) |
| [040](adr/ADR_040_Apariencia_por_Capas.md) | Apariencia por capas: «Modo» primero, perfil de colores compacto, «Personalizar» con sub-páginas (Paleta y apartados, Papel tapiz, Tarjetas, Menús) y un solo «Menús» para el de arriba y el de abajo; Ultra Fluidez al final | Propuesto (ramas borrador) |
| [041](adr/ADR_041_Apartados_con_el_Color_de_la_Paleta.md) | Apartados «De la paleta»: elegir una paleta suelta pinta los siete apartados (y el Estudio) con su color principal llevado a un tono hondo en HCT con 4,5:1 para la tinta clara; los colores propios por apartado quedan para los perfiles | Propuesto (ramas borrador; nativa 0.5.104) |
| [042](adr/ADR_042_Diseno_Adaptable_en_la_Nativa.md) | Diseño adaptable en la nativa con los cortes de la PWA (sm 640 … 2xl 1536 dp): desde md las pestañas suben a la barra de arriba, el botón de crear flota y las listas pasan a cuadrículas con las mismas columnas que la web; en tableta el editor de apuntes toma la cinta, la regla y la barra de estado de escritorio, y desde lg Agenda, Horario y Estudio usan paneles dobles | Propuesto (rama borrador nativa; 0.5.106–0.5.108) |
| [043](adr/ADR_043_Varios_Avisos_y_Repeticiones_en_la_Agenda.md) | Varios avisos por evento (lista `reminders` con `remind` compatible para la nativa y versiones anteriores), avisos en un día y hora, «Avisarme cada día» hasta el evento, repetir cada día, semana, 2 semanas o mes, y cumpleaños y recordatorios «cada año» que avanzan solos de fecha | Aceptado (v1.7.11.29) |
| [044](adr/ADR_044_Campana_de_Avisos.md) | Campana de avisos en la barra superior: lo que va a sonar en 7 días, lo pendiente (vencidas, cumpleaños), interruptor y permiso; barra que se adapta al ancho para que quepa desde 320 px | Aceptado (v1.7.11.29) |
| [045](adr/ADR_045_Transiciones_y_Regreso_al_Origen.md) | Salida y entrada suaves entre pantallas con View Transitions (solo el contenido, `navTransition` y `useNavState`; fundido breve con Ultra Fluidez) y regreso al origen: desde notificaciones y Avisos se vuelve a Avisos, «Tomar apunte» vuelve al Horario | Aceptado (v1.7.11.29) |
| [046](adr/ADR_046_Compartir_Unificado_y_QR_Universal.md) | Compartir unificado en dos hojas inferiores, escáner QR universal, protocolo `agenda-share://v1` (inline sin red y LAN cifrado por bloques de 512 KiB) y formato `.agevent` | Implementado (Nativa 0.5.118 · PWA v1.7.11.30) |
| [047](adr/ADR_047_Completar_Eventos_y_Contrato_de_Limites.md) | Completar también exámenes (Rendido), lecciones, foros y recordatorios (Listo) con el campo `done` que ya existía; `AGENDA_LIMITS` como contrato único de formulario, repositorio, copias y MCP | Aceptado (1.7.11.32) |
| [048](adr/ADR_048_Bandeja_de_Novedades_del_Campus.md) | Selector `Agenda \| Campus` con la bandeja de novedades: qué apareció, qué cambió de fecha y qué se retiró; tabla `campusNews` (Dexie 9) solo de este equipo, comparación con funciones puras y «Retirada» solo cuando se puede afirmar | Aceptado (1.7.11.32) |
| [049](adr/ADR_049_Metadatos_de_Biblioteca_en_Dexie.md) | Metadatos de Biblioteca (archivos y enlaces de cada materia) migrados de `localStorage` a Dexie **v10** (`subjectDocuments`) con migración idempotente; binarios se mantienen en `AgendaDocsCacheDB` y respaldo `version: 2` compatible | Aceptado (1.7.11.32) |
| [050](adr/ADR_050_Canal_de_Android_y_Paso_a_la_Nativa.md) | Apartado opcional `android` en `version.json` para que la app de Android pase a la nativa 2.0.0 (mismo identificador y llave, `versionCode` 200000) sin que Windows ni la web avisen; todo se publica desde el repositorio público | Aplicado (1.7.11.33 + nativa 2.0.0) |
| [051](adr/ADR_051_Voz_Propia_en_los_Avisos.md) | Grabación propia para el aviso de un evento (nativa: tabla `agenda_sounds`; web y Windows: `agendaSounds`, Dexie v11); en Windows la reproduce la interfaz y en el navegador no hay avisos programados | Aplicado (nativa 2.0.1); web y Windows en borrador |
| [052](adr/ADR_052_Clima_de_Tu_Ciudad.md) | El clima de tu ciudad (Open-Meteo, ubicación aproximada o ciudad escrita, guardado sin conexión), en el hueco de la cabecera del Horario (con su página por horas y la ubicación) y en el resumen del día, con aviso de paraguas en clases presenciales; widget en Android e ícono de la bandeja en Windows | Aplicado (nativa 2.0.1 y 2.0.2); web y Windows en borrador |
| [053](adr/ADR_053_Guia_Visual_con_21_Leyes_de_UX.md) | Guía visual única con 21 leyes de UX: un solo aspecto para «elegido» (`ChoiceChip`, `optionCardClass`), materia cuadrada y persona redonda con tinta legible (`inkFor`), cabeceras con datos, un verbo por acción y barras más hondas en oscuro | Aceptado; web y Windows en borrador |
| [054](adr/ADR_054_Avisos_que_Llegan_e_Historial.md) | La campana se llena según llegan los avisos, con historial de 30 días (tabla `alertLog`, Dexie v12, solo de este equipo), y un resumen del día con clases, agenda, campus, clima y estudio | Aceptado; web y Windows en borrador |
| [055](adr/ADR_055_Decoracion_en_un_Lienzo_y_Modo_Ligero.md) | Nieve y fuegos de temporada en un solo lienzo a 20 dibujos por segundo, en pausa cuando no se ven (de 93 % a 8 % de un núcleo con la app quieta), y Modo Ultra Fluidez automático en computadoras modestas |
| [056](adr/ADR_056_Contenido_Primero_y_Atajos.md) | El contenido primero: alta rápida con «Más opciones» en las dos versiones; buscador general, atajos, semana por horas, fichas en panel lateral y clic derecho en PC; nombres fijos en la barra, «+» único y deslizar tareas en Android | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [057](adr/ADR_057_Fotos_y_Texto_en_los_Apuntes.md) | Las fotos de un apunte se arrastran a los lados y el texto las rodea si se quiere («Texto al lado»); un solo arrastre para mouse y dedo, paginado y Word que cuentan las fotos a los lados | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [058](adr/ADR_058_Todas_las_Opciones_del_Editor.md) | Panel «Todas las opciones» con buscador en el editor de apuntes (`Alt+Q` en PC), y un solo editor para la web y la app de Android | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [059](adr/ADR_059_Tablas_a_Medida_y_Diagramas.md) | Tablas con columnas y filas que se arrastran (también con el dedo), que se mueven enteras, y diagramas: objetos unidos con líneas o flechas que los siguen, guardados como una imagen que se puede volver a abrir | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [060](adr/ADR_060_Barra_del_Editor_a_Mano.md) | Barra del editor: tamaño de letra real, más herramientas a la vista en el teléfono, mini barra al elegir texto, favoritas y últimas usadas | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [061](adr/ADR_061_Botones_que_se_Explican.md) | Barra del editor: botones más grandes en la PC, ayuda con atajo, motivo de lo apagado y «Tabla» con ocho botones | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [062](adr/ADR_062_Tarjetas_Buscadores_y_Filtros_Alineados.md) | Un solo buscador, filtros hasta el borde de la pantalla y tarjetas con sus datos en columna | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [063](adr/ADR_063_Importar_por_QR_o_Archivo.md) | «Importar» lee códigos QR además de archivos, también en Archivos | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [064](adr/ADR_064_Fichas_de_un_Vistazo.md) | Fichas: una sola pieza para cada dato, con el ícono siempre en el mismo sitio, rótulo pequeño y valor grande y completo | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [065](adr/ADR_065_Mi_Perfil_y_Adornos_de_la_Foto.md) | Mi perfil: 63 adornos propios como datos compartidos con Android, uno encima y otro detrás de la foto; notas largas plegables en las fichas | Aceptado (v1.7.11.37 y nativa 2.0.4) |
| [066](adr/ADR_066_Cabecera_de_PC_con_Herramientas.md) | Cabecera de PC de dos niveles: secciones en el hueco, y búsqueda, filtros y datos del apartado en la fila de abajo, que queda fija | Aceptado (v1.7.11.37 y nativa 2.0.4) |
