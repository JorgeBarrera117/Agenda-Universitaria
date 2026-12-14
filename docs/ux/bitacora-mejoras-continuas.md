# Bitácora de mejoras continuas

Bucle pedido por el dueño el 14 de diciembre de 2026: buscar errores de todo tipo, arreglarlos y anotarlos hasta llegar al 95 % del límite de uso de 5 horas.

- **Rama:** `borrador/escritorio-simetria` (sin subir).
- **Datos:** los de ejemplo del navegador de pruebas; nunca los reales.
- **Comprobaciones de cada arreglo:**
  - `npx tsc -b --noEmit`;
  - lint con los mismos 16 avisos;
  - `npm run build`;
  - prueba en el navegador a 412 px (teléfono) y 1440 px (PC).

Cada entrada dice **qué se encontró** (con la medida o el mensaje), **qué se hizo** y **el commit**.

## Resumen de la sesión del 14 de diciembre de 2026

Se paró al 83 % del límite de 5 horas, para dejar margen para cerrar y para el resumen. Fueron 9 arreglos en 8 commits, todos en la rama borrador y sin subir:

| # | Qué se arregló | Dónde |
|---|---|---|
| 1–2 | Zona táctil de 44 px en ~150 botones, selectores e interruptores | Toda la app |
| 3 | El foco vuelve al ⋮ al cerrar el diálogo que abrió | Menús ⋮ |
| 4 | Archivos vacío sin buscador ni filtros; «archivo» en vez de «documento» | Biblioteca |
| 5 | Los enlaces web se validan y se completan con https:// | Biblioteca |
| 6 | El correo del docente se valida | Docentes |
| 7 | Los créditos de una materia van de 0 a 40, enteros | Materias |
| 8 | «¿Salir sin guardar?» en materia, docente, agenda y clase | Formularios |
| 9 | Los errores de formulario se quedan y se anuncian como alerta | Formularios |

**Pendiente para otra vuelta:**
- tras borrar algo desde su ficha, el foco cae en la página (entrada 3);
- revisar la versión nativa, que no tiene estos arreglos;
- probar en un teléfono real, porque todo se probó en el navegador a 412 px y 1440 px.

## Registro

### 1 · Botones que costaba acertar con el dedo (toda la app)

- **Qué se encontró:** a 412 px (teléfono), en 8 de las 11 subpantallas de Ajustes había botones con la zona para tocar por debajo de 44 px:
  - los selectores de opciones («Claro / Oscuro / Auto», «Lun - Vie»…) medían 109 × 40;
  - los interruptores, 52 × 32;
  - «Probar aviso» y «Conceder», 40 de alto;
  - «Elegir archivo .ics», 28 de alto.
  - Al tocar a 21 px del centro, solo 2 de 4 toques llegaban al botón. La regla de accesibilidad pide 44 × 44 (WCAG 2.5.8 y la guía de Apple).
- **Qué se hizo:** sin cambiar el tamaño que se ve, cada botón recibe una zona invisible que llega a 44 px (`hit-44`):
  - el componente `Button` la lleva siempre, salvo cuando se coloca por su cuenta (`absolute`, `fixed`, `sticky`);
  - también los selectores (`SegmentedControl`), los interruptores (`M3Switch`), 27 botones sueltos de 20 archivos y 5 estilos guardados en constantes (perfil, editor de apuntes, MCP, registro de estudio).
  - Comprobado que las tarjetas que se tocan enteras siguen funcionando: usan botones normales, no `Button`.
- **Resultado:** 4 de 4 toques en todas las subpantallas de Ajustes. El «Guardar» del perfil aparecía en la lista solo porque está desactivado mientras no hay cambios.
- **Commit:** ver abajo (`fix(ui): zona táctil de 44 px…`).

### 2 · Segunda pasada de zona táctil: 87 botones que la primera no vio

- **Qué se encontró:** en la Agenda, «Volver a todos los pendientes» y el círculo para marcar una tarea como hecha medían 40 × 40. Al tocar a 21 px del centro, ningún toque de 4 acertaba. El script de la entrada 1 cortaba la etiqueta `<button` en el `>` de `onClick={() => …}`, así que se saltaba todos los botones que tienen la acción antes de la clase.
- **Qué se hizo:**
  - el script ahora lee la etiqueta respetando las llaves;
  - hit-44 añadido a 87 botones de 39 archivos (editor de apuntes, bloqueo con PIN, formularios, selectores de fecha y hora, recortar foto, etc.);
  - se excluyen los que ya se colocan por su cuenta (`absolute`, `relative`…) o que dibujan con `before:` / `after:`.
- **Comprobado:**
  - ninguna barra que se desplaza de lado ganó un desplazamiento vertical, en el teléfono ni en PC (5 apartados más el editor);
  - en PC ninguna página se desborda a lo ancho.
- **Commit:** `fix(ui): segunda pasada de zona táctil…`

### 3 · El foco se perdía al cerrar un diálogo abierto desde ⋮

- **Qué se encontró:** en la ficha de una tarea, ⋮ → «Eliminar» abre el diálogo de confirmación. Al cerrarlo con Esc o «Cancelar», el foco caía en `BODY`. Con teclado o lector de pantalla había que empezar desde arriba de la página (WCAG 2.4.3).
  - La causa: `Modal` devuelve el foco al elemento que lo tenía al abrirse, pero ese era la opción del menú, que ya no existía.
- **Qué se hizo:** `M3KebabMenu` devuelve el foco a su botón ⋮ antes de ejecutar la opción y al cerrarse con Esc. Así vale para todos los menús ⋮ de la app.
- **Comprobado:**
  - ⋮ → Eliminar → Esc deja el foco en «Más opciones»;
  - la tarea «(prueba)» se creó, se abrió y se borró (solo queda el aviso «se eliminó»);
  - la validación del título vacío marca el campo, muestra «Escribe un título.» y pone el cursor en él.
- **Queda (menor):** después de borrar, la ficha desaparece y el foco cae en la página. Lo correcto sería llevarlo a la lista.
- **Commit:** `fix(a11y): el foco vuelve al ⋮…`

### 4 · Archivos vacío: buscador y filtros que no sirven

- **Qué se encontró:** con 0 archivos, «Archivos» mostraba igual el buscador, el botón de ordenar y 4 filtros («Todas (0)» y una pastilla por materia). Eran controles que no hacían nada, encima del mensaje vacío y su botón.
- **Qué se hizo:** con 0 archivos se esconden búsqueda, orden y filtros. Solo queda «Aún no has vinculado ningún archivo» con «Vincular mi primer archivo». Al vincular el primero, vuelven a aparecer.
- **Nombre:** la sección se llama «Archivos», pero el formulario decía «Vincular documento», «Volver al catálogo de documentos» y «Origen del documento». Ahora dice «archivo» en todo el formulario (un mismo nombre para una misma cosa).

### 5 · Los enlaces aceptaban cualquier texto

- **Qué se encontró:** «Vincular archivo → Enlace web» guardó «ejemplo sin protocolo» como dirección. Al tocar «Abrir», el navegador buscaba esa ruta dentro de la propia app. Además, la cabecera decía «1 archivo · 0 B»: los enlaces no ocupan espacio y «0 B» no informa nada.
- **Qué se hizo:**
  - `normalizeWebUrl`, en el hook `useSubjectDocuments`:
    - acepta «drive.google.com/…» sin `https://` y lo completa;
    - rechaza espacios, direcciones sin dominio y otros protocolos, con el mensaje «Esa dirección no es un enlace web. Cópiala desde el navegador…».
  - «Abrir» valida también los enlaces guardados antes; si uno no sirve, lo dice y no abre nada.
  - El tamaño solo se muestra si es mayor que 0.
- **Comprobado** con dos enlaces «(prueba)», que después se borraron:
  - el malo se rechaza;
  - `drive.google.com/prueba` se guarda como `https://drive.google.com/prueba`;
  - el malo antiguo muestra el aviso al abrirlo, sin abrir ninguna ventana.
- **Commit:** `fix(archivos): …`

### 6 · El correo del docente aceptaba cualquier texto

- **Qué se encontró:** «Nuevo docente» guardó «correo-sin-arroba» como correo. El botón «Correo» de la tarjeta abriría `mailto:correo-sin-arroba`, que no lleva a nadie.
- **Qué se hizo:** si se escribe un correo (sigue siendo opcional), debe tener la forma `nombre@dominio.algo`. Si no la tiene:
  - el campo queda marcado (`aria-invalid`);
  - se muestra «Revisa el correo: debe ser como nombre@universidad.edu» debajo del campo (`role="alert"`, enlazado con `aria-describedby`);
  - el cursor vuelve al campo.
  - El aviso se borra al escribir.
- **Comprobado** con «Docente (prueba)»: al editarlo y pulsar «Actualizar» sale el aviso y no se guarda. Después se borró.
- **Commit:** `fix(docentes): …`

### Revisado sin encontrar fallos

- **Consola:** sin errores al recorrer los 5 apartados y Ajustes. Los dos que aparecían eran de una carga anterior a un arreglo.
- **Agenda:**
  - el calendario del mes: días de 51 × 48 px, 4 de 4 toques; las flechas del teclado cambian de día y solo hay un día por parada de Tab;
  - el diálogo de borrar: el foco entra en «Cancelar», Esc lo cierra y es `aria-modal`.
- **Selector «Ordenar apuntes por»:** abre con Enter, las flechas cambian de opción (`aria-activedescendant`) y Esc lo cierra dejando el foco en su botón.
- **Hoja «Sonidos» de Estudio:** el foco entra al abrirla y vuelve a su botón al cerrarla con Esc.
- **Foco visible:** al recorrer Horario con Tab, todos los controles muestran un contorno de 2–3 px.
- **Tema oscuro:** sin texto de bajo contraste en los 5 apartados (3 alturas de desplazamiento en cada uno), revisado también a ojo en Horario y Estudio.
- **Anchura:** en PC (1440 px), ninguna página se desborda a lo ancho.

### 7 · Créditos de una materia: −5, 500 o 2,7 se guardaban

- **Qué se encontró:** el campo «Créditos» tenía `min="0"` y `max="40"`, pero el formulario usa `noValidate`, así que nada frenaba los valores fuera de rango. La vista previa ya mostraba «-5 créditos».
- **Qué se hizo:** al guardar se exige un número entero de 0 a 40. Si no lo es:
  - el aviso «Escribe un número entero de 0 a 40.» sale debajo del campo;
  - el campo queda marcado y el cursor vuelve a él.
- **Comprobado** con «Materia (prueba)» y −5: no se guarda, sale el aviso y el cursor va a «Créditos».

### 8 · Salir de un formulario perdía lo escrito sin avisar

- **Qué se encontró:** en «Nueva materia», tras escribir nombre y créditos, la flecha de volver cerraba el formulario y se perdía todo, sin preguntar. Lo mismo en docentes, agenda y clases. Solo «Vincular archivo» preguntaba «¿Salir sin guardar?».
- **Qué se hizo:**
  - `FormSheet`, el formulario común, recibe `dirty` y, si hay cambios, pregunta «¿Salir sin guardar?» («Seguir editando» / «Salir sin guardar»). Vale para la flecha, Esc y el botón Atrás de Android.
  - El hook nuevo `useFormDirty` compara los valores con los del momento de abrir.
  - Aplicado a materia, docente, agenda y clase. Cada uno dice qué se pierde: «La materia «…» no se guardará».
- **Comprobado** en el teléfono:
  - con cambios, pregunta; «Seguir editando» conserva el texto; «Salir sin guardar» sale y no guarda nada;
  - sin cambios, sale directo: nueva materia, nuevo evento de agenda, editar materia y editar clase.
- **Detalle menor:** a 412 px, «Salir sin guardar» ocupa dos líneas en su botón. Se deja así porque se entiende.
- **Commit:** `fix(formularios): …`

### 9 · Los errores de los formularios se borraban solos a los 6 segundos

- **Qué se encontró:** el aviso de error de un formulario (por ejemplo, «Esa dirección no es un enlace web. Cópiala desde el navegador…», de ~100 caracteres) desaparecía a los 6 s. Además se anunciaba como `status` cortés, igual que un «Guardado» (WCAG 2.2.1 y 4.1.3).
- **Qué se hizo:**
  - en `FormSheet`, el error se queda hasta que se toca o se vuelve a guardar (`durationMs={0}`);
  - `ContextualToast` usa `role="alert"` y `aria-live="assertive"` en los errores; los demás avisos siguen como `status`.
- **Comprobado** en «Vincular archivo» con los campos vacíos: «Completa el nombre y la dirección del enlace.» sigue visible a los 7,5 s, es `role="alert"` y se quita al tocarlo.
- **Visto de paso:** el perfil ya pregunta «Guardar y salir» si hay cambios, así que no necesitaba el arreglo de la entrada 8.
- **Commit:** `fix(a11y): …`

### 10 · Estudio: los controles del cronómetro vuelven a estar a la vista

- **Qué pidió el dueño (14 de diciembre de 2026):** «Sonidos», «Terminar esta sesión» y «Reiniciar ciclo» estaban escondidos tras ⋮ (hallazgo 02 de la auditoría) y le pareció mala idea.
- **Qué se hizo:**
  - **Sonidos:** botón directo junto a «Materia», con el ícono de su estado.
  - **Reiniciar ciclo** y **Terminar sesión** (o **Saltar descanso** durante una pausa): dos botones con texto bajo el botón principal, que solo aparecen cuando sirven.
  - Las dos acciones guardan los minutos ya estudiados, así que no hace falta pedir confirmación.
- **Comprobado:**
  - en PC, a 800 px de ancho de vista;
  - en el teléfono a 375 px: botones de 152 × 44 con el texto entero (13 px en el teléfono, 15 px desde `sm`).

