---
title: "ADR 020: Rediseño de los apartados con 15 leyes de UX"
date_created: 2026-12-03
date_modified: 2026-12-03
type: permanente
status: en curso
tags: [programacion, adr, ux, diseno, accesibilidad, react, tailwind, sistema-de-diseno]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 020: Rediseño de los apartados con 15 leyes de UX

## Estado
En curso. Se entrega por apartados en ramas borrador (`borrador/rediseno-N-<apartados>`, que salen de
`ux/leyes-de-ux`) con una versión de prueba en borrador cada vez. Ninguna se une a `main` sin el visto bueno
del autor.

| Entrega | Rama | Apartados | Estado |
|---|---|---|---|
| 1 | `borrador/rediseno-1-horario-agenda` | Base común, Horario y Agenda | Hecha, probada en escritorio (perfil temporal) |
| 2 | `borrador/rediseno-2-materias-docentes` | Materias y Docentes | Hecha, probada en escritorio (perfil temporal) |
| 3 | `borrador/rediseno-3-biblioteca` | Biblioteca (Apuntes y Archivos) | Hecha, probada en escritorio (perfil temporal) |
| 4 | `borrador/rediseno-4-estudio` | Estudio | Hecha, probada en escritorio (perfil temporal) |
| 5 | `borrador/rediseno-5-sala-local` | Sala Local (recepción y sala abierta) | Hecha, probada en escritorio (perfil temporal) |
| 6 | `borrador/rediseno-6-ajustes` | Ajustes (menú, Apariencia, Semestre, Notificaciones y Datos) | Hecha, probada en escritorio (perfil temporal) |
| 7 | `borrador/rediseno-7-modales` | Confirmaciones y menús de tres puntos | Hecha, probada en escritorio (perfil temporal) |

---

## Contexto

La auditoría con 15 leyes de UX (`docs/ux/auditoria-leyes-de-ux.md`, 3 dic 2026) encontró 11 leyes ya
cumplidas y corrigió 4 con cambios puntuales. Después el autor pidió un rediseño **profundo**: reordenar cada
pantalla con las leyes, con una sola acción principal por pantalla, lo más usado arriba, menos elementos,
lo avanzado plegado y la misma estructura de cabecera, filtros y lista en todas las secciones.

Al revisar el código aparecieron incoherencias de color y de forma que rompían la **conexión uniforme** y
la **ley de similitud**:
- En Horario, «Nueva clase» y su botón flotante usaban el acento del tema; «Compartir», el magenta del área.
- En Agenda, «Nuevo» usaba el primario del tema y el flotante, el acento. Agenda no tenía color propio.
- En Materias, Docentes, Apuntes y Archivos, el botón de la cabecera ya usaba el color del área.
- Cada sección armaba su cabecera a mano, con alturas de 36 a 40 px y radios de 16 px o redondos.

## Decisión

### 1. Color del apartado = acciones; color del tema = selección
- `AREA_COLOR` (`floatingStyles.ts`) suma **Agenda `#2E7D32`** (verde; contraste con texto blanco 5,1:1).
- El color del apartado se usa en sus **acciones**: el botón de agregar de la cabecera, su botón flotante
  (`DraggableFAB` ya toma `AREA_COLOR` de cualquier apartado que lo tenga) y la cápsula flotante (selector
  de sección o «Compartir» de Horario). Así se mantiene la decisión del autor de un color por apartado.
- La **selección** (Semana | Día, filtros de la agenda, día elegido) sigue con los colores del tema.
  Motivo: en la primera prueba «Semana» elegido y «Nueva clase» quedaban los dos rellenos en magenta y
  competían (Pareto). La regla deja **un solo relleno fuerte** por cabecera.

### 2. Cabecera común `SectionHeader`
`src/shared/components/SectionHeader.tsx`: título, dato clave al lado (semestre, pendientes de hoy), una
línea de ayuda y, a la derecha y siempre en este orden:
1. **Controles de vista** (siempre visibles, también en el teléfono).
2. **Acciones secundarias** delineadas (`SECTION_SECONDARY_BUTTON`, 40 px). Solo en PC y tableta: en el
   teléfono van en la cápsula flotante.
3. **Una acción principal** rellena, en el color del apartado, de 40 px. Se oculta al desplazarse
   (variante `scrolled:`) cuando aparece su botón flotante del mismo color: nunca hay dos «agregar» a la vista.

Todos los cortes son en `sm` (640 px), igual que el botón flotante; antes Horario cortaba en `md` y entre
640 y 767 px no había botón de agregar hasta desplazarse.

### 3. `SegmentedControl` con tono `tonal`
Nuevo `tone="tonal"`: el segmento activo usa el contenedor secundario en vez del primario relleno. Se usa
en las cabeceras. El tono `filled` sigue por defecto para no cambiar los formularios.

### 4. Horario
- Cabecera con `SectionHeader`: Semana | Día como control segmentado (antes, dos botones hechos a mano),
  «Compartir» delineado y «Nueva clase» en magenta.
- **Proximidad:** las flechas para ver más días salen de la cabecera y van sobre la cuadrícula que mueven,
  en la fila de los nombres de los días (donde la columna del borde ya está cortada). Solo aparece la del
  lado que tiene días ocultos; antes se veían las dos con una deshabilitada.
- **Pareto y posición serial:** el saludo de temporada pasa del primer lugar al final; lo primero es el horario.

### 5. Agenda
- Cabecera con `SectionHeader`: el chip «N para hoy o vencidas» junto al título y «Nuevo en la agenda»
  (antes «Nuevo», poco claro) en verde. El botón flotante, también verde, dice lo mismo.
- **Similitud:** los filtros pasan a píldoras de 40 px, la misma forma y altura que el resto de los botones
  de la cabecera.
- Se conserva el calendario plegado a una semana en el teléfono (lo pendiente entra en la primera pantalla).

### 6. Materias (entrega 2)
- **Carga cognitiva:** el número de materias se veía cuatro veces (insignia, tarjeta de cifras, selector de
  sección y «Materias en curso (5)»). Las tres tarjetas de cifras se quitan y su contenido pasa a la línea
  de ayuda de la cabecera: «5 en curso · 16 créditos · 8 clases por semana». El catálogo sube una fila.
- **Similitud y conexión uniforme:** «Importar materia» (tonal) y «Compartir plan» (delineado) se unen en un
  menú «Compartir», igual que el de Horario. Queda un solo relleno: «Nueva materia».
- **Divulgación progresiva:** «En curso | Historial» solo aparece cuando hay historial; con «Historial (0)»
  era un control que no hacía nada. Usa el tono `tonal`.
- **Glosario:** el pie de cada ficha dice «2 clases» (antes «2 bloques») y omite los contadores en cero.
- Los botones de los estados vacíos usan el color de Materias, como la cabecera y el botón flotante.

### 7. Docentes (entrega 2)
- **Pareto:** la fila «Consultar asesorías y cubículos» pasa a botón secundario «Asesorías» en la cabecera;
  bajo la cabecera quedan la búsqueda y la lista.
- **Énfasis:** cada ficha tenía «Correo» relleno (tres o más botones rellenos a la vez compitiendo con
  «Nuevo docente»). «Contacto» y «Correo» pasan a botones tonales iguales: tienen el mismo peso.
- Sin la insignia con el número de docentes, que repetía el selector y el «3 docentes» de la lista.

### 8. `SectionHeader`: `secondaryOnPhone`
En Materias y Docentes la cápsula flotante del teléfono ya lleva el selector de sección, así que las
acciones secundarias se quedan en la cabecera también en el teléfono (`secondaryOnPhone`).

### 9. Píldora de filtro común (entrega 3)
`filterChipClass(selected, colored)` en `surfaces.ts`: 40 px de alto, redonda, tonal del tema al elegirla
o con el color de la materia (`colored`). La usan los filtros de Agenda, Apuntes y Archivos. Antes había
tres estilos: píldoras de ~26 px en Apuntes (difíciles de tocar), «Todas» relleno en azul fijo en Archivos
y los tipos en una caja aparte con «Tipo:». En el teléfono se deslizan de lado; desde 640 px bajan en filas.

### 10. Apuntes (entrega 3)
- Cabecera común: «Importar» delineado y «Nuevo apunte» en terracota. Sin la insignia con el total, que
  repetían el selector de sección y «Todos (6)».
- **Carga cognitiva:** cada ficha mostraba la materia tres veces (ícono arriba, ícono en la hoja y nombre
  cortado al pie, «Inteligencia d…»). Se quita el ícono de la hoja; su pie solo aparece si hay fotos o
  notas de voz, y el nombre del pie usa todo el ancho libre.

### 11. Archivos (entrega 3)
- El total y el tamaño pasan de una insignia junto al título a la línea de ayuda.
- «Vincular archivo» pasa a **«Agregar archivo»** (cabecera y botón flotante): «vincular» no se entendía
  y los demás apartados dicen «Nueva clase», «Nuevo apunte»…
- **Divulgación progresiva (Hick):** los filtros por tipo solo muestran los tipos que tienen archivos, y la
  fila entera se oculta si hay un solo tipo.

### 12. Estudio (entrega 4)
- **Conexión uniforme:** cabecera común y a lo ancho (antes, centrada en 1024 px, con otro borde que las
  demás pestañas). Lo estudiado en la semana va en la línea de ayuda, sin insignia.
- **Carga cognitiva:** fuera los cuatro puntos bajo el reloj (repetían la barra «Tu ciclo») y la frase
  «Toca ▶ para empezar…» (el botón se explica solo); el aviso de abajo solo sale con el reloj en marcha o
  en una pausa. «Esta semana» se abría con dos botones: queda «Ver la semana día por día» y el total es un dato.
- **Reconocer en vez de recordar y proximidad:** el código «25/5/15 · cada 4» del panel Ritmo pasa a la
  frase «25 min de estudio y 5 de pausa; cada 4 sesiones, una pausa larga de 15 min.», justo bajo los perfiles
  que la cambian (antes la frase estaba en el temporizador, lejos de los controles).
- **Divulgación progresiva:** «Restaurar valores por defecto» solo aparece cuando hay algo que restaurar
  (antes se veía siempre, deshabilitado).

### 13. Sala Local (entrega 5)
Es una pantalla encima de la app, como Ajustes: conserva su cápsula `PageHeader` (volver · título) y los
colores del tema (no es un apartado con color propio).
- **Un solo relleno por pestaña:** «Unirse a sala | Crear sala» pasa al tono `tonal`; antes «Unirse a sala»
  elegido y «Entrar con PIN» o «Abrir sala» eran dos rellenos del mismo azul. El «4 cifras | 6 cifras» también.
- **Divulgación progresiva y efecto por defecto:** en «Crear sala» quedan el nombre y «Abrir sala»; el PIN,
  la sala de espera, la visibilidad en la red y la cercanía van en «Opciones de la sala», plegadas, con un
  resumen de lo elegido («PIN de 4 cifras · con sala de espera · visible en esta red»): los valores por
  defecto sirven casi siempre y se reconocen sin abrir nada.
- **Pareto:** con cámara (teléfono), el código QR es la forma principal de entrar; la dirección y el PIN se
  pliegan tras «Escribir la dirección y el PIN». Sin cámara (PC) se ven siempre, porque son la única vía
  además de «Salas en esta red».
- **Región común:** «Pasar todos mis datos a otro dispositivo» estaba suelto al pie, sin tarjeta y a lo ancho
  de las dos columnas. Pasa a una tarjeta propia, en la PC bajo la identidad (columna izquierda), con la
  aclaración «Copia completa con un código QR, sin abrir una sala».
- **Proximidad:** el aviso «Todos en la misma red wifi…» salía solo en la PC y lejos de las acciones; ahora
  va al pie de la tarjeta de unirse o crear, también en el teléfono.
- **Sala abierta, controles del anfitrión:** los seis interruptores se veían siempre y empujaban «Cerrar sala
  para todos» fuera de la pantalla. Van plegados en «Controles del anfitrión», con el resumen de lo activo
  («Entrada cerrada · sala de espera · chats privados…»).
- **Estado vacío con salida:** «Todavía no hay nada en la sala» era texto suelto sobre el papel tapiz y pedía
  buscar «el clip». Ahora es una tarjeta con el botón «Compartir algo» (si puedes publicar).
- Componente nuevo de fila plegable con resumen (`aria-expanded`/`aria-controls`); en la entrega 6 pasa a
  `src/shared/components/Disclosure.tsx` para usarlo también en Ajustes.

### 14. Ajustes (entrega 6)
Conserva su cápsula `PageHeader` y los colores del tema, como Sala Local.
- **Región común y reconocer en vez de recordar:** los grupos del menú se nombran por lo que se quiere hacer
  («Tu semestre», «Personalizar», «Datos y seguridad», «La agenda»). Antes «Apariencia» estaba en
  «Preferencias de estudio» y «Fotografías» junto a «Notificaciones». Lo más usado va primero en cada grupo.
- **Carga cognitiva:** los resúmenes de las filas caben en una línea en el teléfono y dicen el estado
  («Semestre 2026-I», «Claro · Clásico Pastel»); sin jerga («respaldo JSON» pasa a «Respaldo y pasar a otro
  dispositivo»). La línea bajo «Ajustes» dice algo útil: «Todo se guarda en este dispositivo».
- **Atención:** un permiso sin activar se marca con un punto rojo y borde (`valueTone="attention"` de
  `SettingsRow`), el mismo aviso de «pendiente» que las insignias de la barra; antes era texto gris.
- **Selección tonal:** los selectores de Apariencia (Claro | Oscuro | Auto), Semestre (vista y días) y
  Fotografías pasan al tono `tonal`: el único relleno de la página es la acción («Guardar»).
- **Posición serial:** en «Semestre y horario», «Cerrar el semestre» (algo de una vez por semestre, antes
  «Transición de ciclo académico» en medio) pasa al final, delineado. En «Datos y copias», primero el estado
  de las copias, después guardar y restaurar, y al final pasar los datos al teléfono.
- **Divulgación progresiva y Pareto en Datos:** quedan «Guardar en Descargas» y «Compartir respaldo»; «Guardar
  como…» y «Copiar el texto» van en «Más formas de guardar», y «Restaurar pegando texto» en «Más formas de
  restaurar». Sin la cabecera «Almacenamiento y respaldos», que repetía el título; el pie dice «Tus datos viven
  solo en este dispositivo · 0,08 MB usados» (antes «0.08 MB / 53940 MB»).
- **Similitud y Fitts en Notificaciones:** los chips de «Cuándo y cómo avisarte» y «¿Cuánto antes?» usan la
  píldora común de 40 px (antes 32 px con esquinas distintas). La hora del resumen del día solo aparece con el
  resumen encendido. «Conceder» y «Probar aviso» pasan a 40 px.
- **Apariencia:** «Papel Tapiz Adaptativo» pasa a «Papel tapiz», «Escala del Patrón» a «Tamaño del dibujo» y
  «Desenfoque Suave (Blur)» a «Desenfoque». «Por defecto» (enlace de 11 px) pasa a «Restablecer» de 40 px, y
  «Cambiar» la foto deja de ser un botón relleno diminuto.

### 15. Confirmaciones y menús (entrega 7)
- **Conexión uniforme y similitud:** las 15 confirmaciones de la app (eliminar materia, docente, apunte, foto,
  nota de voz, clase, archivo, entrada de la agenda; quitar el enlace del campus; retirar a alguien o cerrar la
  Sala Local; salir sin guardar; no se pudo guardar) se armaban a mano con cuatro estilos: grises y rojos fijos
  de 32 px («Confirmar», «Confirmar baja»), el botón `danger`, botones redondos con `#BA1A1A` y los de la
  sala. Ahora todas usan `ConfirmDialog` (`src/shared/components/ConfirmDialog.tsx`): «Cancelar» delineado a la
  izquierda y la acción con su verbo a la derecha, en rojo si borra o quita algo.
- **Efecto por defecto:** el foco empieza en «Cancelar»; Intro o Espacio nunca borran por error.
- **Glosario:** el botón repite el verbo del título («¿Eliminar materia?» → «Eliminar»). El texto dice qué se
  borra, qué se conserva y que no se puede deshacer. Los títulos de la sala pasan a pregunta.
- **Tres salidas:** cuando hay una segunda salida («Eliminar las 5 fechas», «Salir sin guardar»), va encima,
  delineada en rojo y a todo el ancho; «Guardar y salir» o «Reintentar» quedan como acción principal.
- **Proximidad en los menús de tres puntos:** la opción destructiva queda separada por un divisor (antes iba
  pegada a «Editar»), con el mismo rojo de los diálogos. El menú pasa de 230 a 248 px para que «Archivos
  vinculados (0)» no se corte en el teléfono.
- No se cambian `Modal`, `ModalActions` ni `FormSheet`: ya cumplían (hoja inferior en el teléfono, acciones
  pegadas abajo, foco atrapado y Atrás de Android).

## Alternativas descartadas
- **Todo en el color del apartado, también la selección:** dos rellenos del mismo color en la cabecera; la
  acción principal deja de destacar.
- **Quitar los colores por apartado y usar solo el tema:** el autor eligió mantenerlos.
- **Flechas de la semana centradas en vertical:** tapaban el ícono de la tarjeta del borde a 1024 px.
- **Mantener las tarjetas de cifras de Materias con otro diseño:** repetían datos y empujaban el catálogo.
- **Dar a Sala Local un color de apartado y usar `SectionHeader`:** es una pantalla superpuesta, como Ajustes;
  su cabecera debe parecerse a la de Ajustes (volver), no a la de las pestañas.
- **Quitar «Sala Local con compañeros» de Datos y copias:** no es una copia, pero ayuda a descubrir la sala;
  se deja al final, en «Pasar datos con el teléfono».
- **Confirmar con «Deshacer» en un aviso en vez de un diálogo:** más rápido, pero los datos viven solo en el
  dispositivo y la papelera no existe; un diálogo claro es más seguro mientras no haya cómo recuperar lo borrado.

## Pruebas
- `npx tsc -b --noEmit`, `npm run lint` (16 avisos, la línea base) y `npm run build`.
- App de escritorio con perfil temporal y datos de ejemplo, capturas a 1366 × 768, 1024 × 768 y
  390 × 844 (teléfono recién instalado, con el calendario plegado).
- Falta: un teléfono real con la versión de prueba.

## Relacionado
- [[ADR_016_Editor_de_Escritorio_Tipo_Word_y_Botones_Flotantes]] §7 (cápsula y color por área).
- `docs/ux/auditoria-leyes-de-ux.md`.
