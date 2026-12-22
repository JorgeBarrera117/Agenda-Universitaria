---
title: "ADR 053: Guía visual única con 21 leyes de UX (web y Windows)"
date_created: 2026-12-22
date_modified: 2026-12-22
type: permanente
status: aceptado
tags: [programacion, adr, ux, diseno, consistencia, accesibilidad, pwa, windows]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 053: Guía visual única con 21 leyes de UX (web y Windows)

## Estado
**Aceptado (2026-12-22)** en la rama `borrador/clima-voz-actualizaciones-pwa`, sin publicar. La nativa de Android la sigue desde la 2.0.3 (rama `borrador/leyes-de-ux-y-avisos` de su repositorio), también sin publicar.

## Contexto
- El dueño pidió aplicar 21 leyes de UX a todos los apartados, menús, opciones, estilos, animaciones y ventanas, y mejorar la concordancia con el estilo que ya lleva la app.
- La auditoría de diciembre ([auditoría de leyes](../../ux/auditoria-leyes-de-ux.md)) y el ADR 020 ya habían resuelto la estructura. Lo que quedaba era **inconsistencia**: la misma cosa se veía distinta según la pantalla. «Elegido» tenía cinco aspectos, la materia era a veces un círculo y a veces un cuadrado, y el ícono blanco sobre un color claro no se leía.

## Decisión
1. **Elegido tiene un solo aspecto.** Relleno `primary-container`, ✓ y un anillo interior de 1,5 px. Lo dan `ChoiceChip` (filtros y opciones) y `optionCardClass` (tarjetas de opción). El relleno lleno (tinta) queda para cambiar de vista (`SegmentedControl`) y para la acción principal.
   - El anillo hace falta: en el papel beige el relleno tonal casi no se distinguía del fondo.
2. **La materia es un cuadrado redondeado; la persona, un círculo.** El color del ícono lo calcula `inkFor` (`ink.ts`), igual que en la nativa: claro u oscuro, el que se lea.
3. **La línea de ayuda de la cabecera da datos cuando los hay:** «3 en curso · 15 créditos», «3 archivos · 3,1 MB».
4. **Una sola barra de búsqueda, orden y filtros** en Docentes, Apuntes y Archivos. Los filtros solo muestran los tipos que existen.
5. **El avance se ve:** barra en las subtareas, «Faltan 3» y «¡Semana al día!» en la tarjeta de la semana, y un cierre propio al terminar todo lo de hoy.
6. **Un verbo por acción:** «Agregar archivo» en todas partes (antes «Vincular»), «copia» en vez de «respaldo» y «JSON» en los títulos y botones de Datos.
7. **Un botón lleno por bloque.** En Datos, guardar y compartir son botones y no tarjetas, para no confundirse con la opción elegida. En Permisos, los tres «Activar» son tonales.
8. **Medidas comunes:** deshabilitado al 40 %, pulsación al 95 % (piezas pequeñas) o 98 % (tarjetas), texto mínimo de 12 px, ejemplos con «Ej.: », tamaños de archivo con `formatBytes`.
9. **Barra superior y menú inferior en oscuro más hondos:** 14 % del color principal en vez de 28 %. Con «Papel y tinta», cuyo principal es casi blanco, salía un gris medio donde la fecha y las pestañas quedaban entre 3,5 y 4,2:1.

## Aplicación por apartados
El 22 de diciembre el dueño pidió repetir el trabajo a fondo, apartado por apartado: Horario, Agenda, Materias, Biblioteca, Estudio, Sala Local, Notificaciones y Ajustes. El detalle de cada uno va en la [auditoría](../../ux/auditoria-leyes-de-ux.md).

**Horario (hecho):**
- Semana y Día calculan sus tarjetas con la misma función (`classesOf`), con el mismo estado, docente y menú. Antes, Semana no mostraba al titular ni permitía unirse o abrir archivos.
- Lo que se elimina se puede deshacer; la confirmación se mantiene.
- El cruce de clases se avisa al elegir la hora. El repositorio sigue rechazándolo al guardar: el aviso ayuda, no sustituye la regla.
- La hora de fin se propone con lo que suele durar esa materia y nunca pisa un fin válido.
- Se puede crear la materia sin salir de la clase, solo con el nombre.

**Agenda (hecho):**
- «Pasar a mañana» (`canPostpone`) sale solo en lo pendiente que venció o es para hoy. No sale en lo que se repite cada año: le cambiaría la fecha para siempre.
- Eliminar un evento o una serie se deshace con `restoreMany`, que devuelve los mismos registros con su id. Las grabaciones de voz no se borran con el evento, así que el sonido también vuelve.
- La próxima clase de la materia sale de `nextClassOf`, que salta los días libres. Se propone; no se elige sola.
- El formulario advierte cuando ningún aviso elegido puede llegar ya. Usa `alertMoments`, el mismo cálculo que programa los avisos.
- Un solo reloj al minuto (`useMinuteNow`) para todas las tarjetas.

**Materias y Docentes (hecho):**
- `removeSubject`, `removeProfessor` y `deleteDocument` devuelven la función que deshace, con los mismos id. La materia usa la instantánea que ya tenían los asistentes de IA (`snapshotSubject`).
- Los archivos y las actividades de una materia eliminada se conservan sin materia; el diálogo lo dice con cantidades.
- `subjectRepository.update` mira si viene la clave `professorId`, no su valor: «ninguno» también es una elección.
- Las materias de un docente se calculan igual en todas partes: su lista más las que lo tienen de titular.
- Los avisos de nombre repetido o de cambio de docente advierten; no bloquean.
- Un pendiente abierto desde la ficha guarda a dónde volver (`DetailReturn`), como ya hacían las fichas de docente.
- `fileFormats.ts` reúne el color, el ícono y el nombre de cada tipo de archivo.

**Biblioteca (hecho):**
- La búsqueda de apuntes compara el texto que se lee (`noteSearch.ts`), no el HTML. Ese texto se prepara una vez por búsqueda, no con cada letra. Las palabras con «#» miran solo las etiquetas.
- `removeNote` y `removeImage` devuelven la función que deshace; las notas de voz se deshacen desde el lector. En el editor no cambia nada: ahí el deshacer es el del texto.
- Al deshacer una nota de voz que estaba dentro del texto, el texto solo se repone si nadie lo cambió entretanto. Si cambió, la grabación queda al final, en «Notas de voz».
- Un archivo puede quedar sin materia. Con varias materias la app no elige por el estudiante: guardarlo en la equivocada cuesta más que un toque.
- Cambiar el nombre de un archivo conserva su terminación: sin ella, el sistema no sabría con qué abrirlo.
- `fileFormats.ts` queda como única fuente de color, ícono, nombre y grupo de cada tipo de archivo.

**Estudio (hecho):**
- Terminar, saltar y reiniciar guardan una copia del estado del reloj. «Deshacer» la repone y quita la sesión que se guardó. Si iba corriendo, sigue contra su misma hora de fin (`useStudyControls.ts`).
- Las sesiones se pueden anotar a mano porque también se estudia sin el temporizador. No pueden terminar en el futuro. Si se cruzan con otra solo se avisa: puede ser a propósito.
- El aviso del sistema sale únicamente si la ventana no tiene el foco y el estudiante tiene activados los avisos. Estudio no pide el permiso al terminar una fase: sería interrumpir.
- `STUDY_THEME` reúne la paleta del apartado para los controles compartidos.
- La lógica del resumen y del registro vive en `studyStats.ts`, sin React, para poder probarla.

**Sala Local (hecho):**
- La recepción es la única que busca salas en la red (`RoomLobby`). Así la lista y los compañeros guardados parten de los mismos datos y no se contradicen.
- Quien retira a alguien puede dejar que vuelva (`allowBack`), pero esa persona tiene que pedir entrar otra vez: no se la mete de nuevo sin preguntarle.
- Los borradores viven en memoria y se borran al terminar la sala. No se guardan en el dispositivo porque la conversación tampoco se guarda.
- Al salir por decisión propia no hay pantalla de cierre. Solo aparece cuando la sala termina por otra causa, con su motivo.
- Los enlaces de los mensajes se detectan solo si empiezan por `http://` o `https://` y se abren con `openExternalUrl`; el texto nunca se interpreta como HTML.
- Los textos con cantidades, la lectura de invitaciones y los grupos de la conversación están en `roomText.ts` y `roomThread.ts` (`npm run test:sala`).

**Notificaciones (hecho):**
- La campana no copia el texto de la notificación. La notificación se lee cuando suena («Es mañana»); la campana, hoy. `alertRowText` escribe cada fila con la fecha vista desde hoy.
- Los avisos de una misma clase comparten fila. Se siguen programando por separado. Qué llega y cuándo, en el [ADR 054](ADR_054_Avisos_que_Llegan_e_Historial.md).
- El menú de PC y la pantalla del teléfono comparten sus listas (`AlertSections.tsx`); solo cambia el marco.
- El permiso se consulta con `useNotificationPermission`, que distingue pedirlo, bloqueado por el navegador y negado en el sistema. Cada caso tiene su salida (`NotificationPermissionNotice`).
- `NotificationService.canSchedule()` dice si el equipo avisa a su hora. En el navegador es falso y la interfaz lo reconoce en vez de prometerlo.
- Elegir un tono también lo hace sonar, como en los ajustes del teléfono.

**Ajustes (hecho):**
- Leer una copia y aplicarla son dos pasos: `prepareRestore` valida y resume, y solo `apply` toca la base de datos. `RestoreBackupDialog` compara la copia con lo actual. La transferencia por wifi sigue con `restoreFromRawJson`, porque ya confirma por su cuenta.
- La copia previa a restaurar lleva la hora en el nombre (`safetyCopyName`). En Windows, un archivo con el mismo nombre se sobrescribe, y la copia de hoy puede ser la que se está restaurando. Si no se puede guardar, no se restaura.
- Los pasos del bloqueo van en una ventana, no en la página: así «Atrás» cierra el paso. El código de recuperación pregunta antes de cerrarse y se puede cambiar por otro con el PIN (`renewRecoveryCode`).
- El buscador recorre una lista escrita a mano (`settingsSearch.ts`), con sinónimos. Una opción nueva en Ajustes se añade también ahí.
- `showToast` acepta una acción. «Deshacer» repone solo lo que ese cambio tocó.
- La vista previa de los menús usa las mismas variables de color que las barras reales y va junto a sus opciones.
- `SettingsSwitchRow` y `SettingsActionTile` son las únicas filas con interruptor y de acción de Ajustes.

## Alternativas descartadas
- **Rediseñar las pantallas desde cero:** el dueño pidió concordancia con el estilo actual, no otro estilo.
- **Quitar «Añadida: hoy», el botón flotante del historial de Estudio o los datos de las fichas de materia:** el dueño los quiso así o no hay decisión que lo respalde. Se consulta antes de quitar.
- **Agrandar los ⋮ a 44 px:** se mantienen en 36 px con área de toque de 44 px (`hit-44`).

## Consecuencias
- Un filtro u opción nuevos se hacen con `ChoiceChip`, y una tarjeta de opción con `optionCardClass`. No se escriben clases propias para «elegido».
- Un ícono o letra sobre un color elegido por el estudiante usa `fillWithInk`; nunca `text-white`.
- La nativa aplica las mismas reglas con sus piezas propias (`Modifier.optionSurface`, `OptionTile`, `PresetChip`, `FilterPill`): al cambiar una regla, hay que cambiarla en las dos.
