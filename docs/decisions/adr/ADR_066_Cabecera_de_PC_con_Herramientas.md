---
title: "ADR 066: Cabecera de PC con Herramientas"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: aceptado
tags: [programacion, adr, ux, ui, pwa, windows]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 066: Cabecera de PC con Herramientas

## Estado
**Aceptado (2026-12-30)**. Publicado el 2026-12-30 en la 1.7.11.37 (web y Windows) y en la nativa 2.0.4 (Android).

## Contexto
- La cabecera de PC de la versión publicada tenía dos niveles, con un hueco para las secciones. Gustaban su forma y su grosor, pero casi todo su ancho quedaba vacío.
- El borrador la había reducido a una franja (ADR 056) y puesto la búsqueda en otra barra debajo (ADR 062): dos piezas y más alto en total.
- Agenda y Materias no tenían búsqueda propia.

## Decisión
1. **Vuelve la silueta de dos niveles**, solo con el acabado Suave y desde 1024 px. Mide lo mismo en todos los apartados (117 px): al cambiar de pestaña, el contenido no salta.
2. **Arriba**: en el hueco, las secciones o un dato del apartado (el clima, los minutos de hoy, lo que vence en la Agenda); al lado, el título, el resumen y los botones.
3. **Abajo, a todo el ancho, lo que se usa** (`tools` de `SectionHeader`):
   - Horario: Semana, Horas y Día, la próxima clase y lo siguiente de la agenda. La semana sube una fila.
   - Agenda: búsqueda nueva y tipos. Campus: búsqueda nueva y filtros.
   - Materias: búsqueda nueva, «Con clase hoy», «Con pendientes» e Historial.
   - Docentes, Apuntes y Archivos: su búsqueda, el orden y los filtros. En Archivos, el tipo pasa a un menú.
   - Estudio: las materias a un clic (en un menú por debajo de 1280 px), los sonidos y los tres ritmos.
4. **La fila de abajo se queda fija al desplazarse** en las listas largas (`pinTools`): el nivel de arriba se esconde tras la barra de la app. En Agenda y Campus, solo si la ventana mide 760 px de alto o más, para que quepa el calendario.
5. **El buscador va en papel claro y los filtros en un pozo más oscuro del color del apartado** (`HEADER_WELL_DEPTH`), para que lo primero que se vea sea buscar. Un velo claro dejaba el texto en 3:1 con los tonos «Vivos»; `test:colores` exige 4.5:1 con todos los tonos y paletas.
6. **Las búsquedas y los filtros que solo existen en la PC se ignoran si la ventana se estrecha**: no puede quedar un filtro que no se ve.
7. **Buscar con el teclado**: «/» lleva al buscador de la cabecera y Esc borra y luego sale. Al escribir, el buscador dice cuántos resultados hay.

## Alternativas descartadas
- **Dejar la franja y la barra aparte.** Ocupa más alto y separa el título de lo que se busca.
- **Fijar toda la cabecera.** Tapa 120 px de la lista en una pantalla de portátil.
- **Buscar también dentro de Horario.** La barra de la app ya tiene «Buscar», y una semana se ve entera.

## Consecuencias
- Un apartado nuevo pasa sus controles por `tools`; `ListToolbar` sabe por `useInHeaderTools` si va dentro de la cabecera.
- Lo que se quede pegado al lado de una lista debe sumar `var(--pinned-tools, 0px)` a su `top`.
- En la web, el teléfono, la tableta y los demás acabados no cambian. Reemplaza, en la PC, la cabecera del ADR 056 y la barra del ADR 062.

## En Android
El dueño lo aprobó primero en Apuntes y Archivos y después en todos los apartados («Sí, a todos», 2026-12-30).
1. **Una sola pieza**: el buscador, el orden y las materias van dentro de la cabecera de color (`tools` de `SectionHeaderCard`). En Archivos, el tipo pasa a un botón con menú, como en la PC: las dos cabeceras miden lo mismo.
2. **Se encoge al bajar** (`PinnedHeaderState`): cuando el buscador llega a la barra de la app, lo sustituye en el mismo sitio una fila fija con el buscador y los filtros en un menú. Al volver arriba, reaparece la cabecera entera.
3. **En la fila fija no se escribe**: tocar su buscador lleva al de la cabecera. Con pocos resultados la lista vuelve arriba, y un campo en la fila fija desaparecería con el teclado abierto.
4. **Mismo pozo oscuro** que en la PC para filtros y datos (`headerWell`), con su prueba de contraste.
5. **En pantalla ancha**, dos niveles como en la PC: el resumen junto a las pestañas, y el buscador, los filtros y «Importar» en una fila. Con menos de 560 dp de alto (teléfono girado) no se fija nada: taparía demasiada lista.
6. **Materias, Docentes, Agenda y Campus** siguen el mismo modelo. Materias, Agenda y Campus estrenan buscador, con las reglas de la web (palabras sueltas, sin tildes). En Materias se filtra «Con clase hoy», «Con pendientes» y «Archivadas»; un filtro sin materias no se ofrece.
7. **Buscar en la Agenda o en el Campus** quita lo que va entre la cabecera y la lista («Esta semana», el calendario, «Tu campus»): lo encontrado queda justo debajo. En la Agenda salen todas las fechas, también lo hecho y pasado.
8. **Horario**: la clase en curso o la próxima va en la cabecera (`HeaderClassTile`) y sustituye al resumen plegado. Al desplegarla, la cabecera dice cómo va el día y debajo sale la clase con lo que sigue, sin repetir nada.
9. **Estudio**: la materia, los sonidos y los tres ritmos están en la cabecera y salen de la tarjeta del temporizador y de «Ritmo», que conserva los tiempos propios y lo que empieza solo.
10. Horario y Estudio no llevan fila fija: no tienen nada que buscar.
