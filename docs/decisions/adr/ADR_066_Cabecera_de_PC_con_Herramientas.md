---
title: "ADR 066: Cabecera de PC con Herramientas"
date_created: 2026-12-30
date_modified: 2026-12-30
type: permanente
status: borrador
tags: [programacion, adr, ux, ui, pwa, windows]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 066: Cabecera de PC con Herramientas

## Estado
**En borrador (2026-12-30)**, en `borrador/recomendaciones-ux` de la web y de la nativa. Sin unir ni publicar.

## Contexto
- La cabecera de PC de la versión publicada tenía dos niveles, con un hueco para las secciones. Gustaban su forma y su grosor, pero casi todo su ancho quedaba vacío.
- El borrador la había reducido a una franja (ADR 056) y puesto la búsqueda en otra barra debajo (ADR 062): dos piezas y más alto en total.
- Agenda y Materias no tenían búsqueda propia.

## Decisión
1. **Vuelve la silueta de dos niveles**, solo con el acabado Suave y desde 1024 px. Mide unos 120 px.
2. **Arriba**: en el hueco, las secciones o un dato del apartado (el clima, los minutos de hoy); al lado, el título, el resumen y los botones.
3. **Abajo, a todo el ancho, lo que se usa** (`tools` de `SectionHeader`):
   - Horario: Semana, Horas y Día, la próxima clase y lo siguiente de la agenda. La semana sube una fila.
   - Agenda: búsqueda nueva y tipos. Campus: búsqueda nueva y filtros.
   - Materias: búsqueda nueva, «Con clase hoy», «Con pendientes» e Historial.
   - Docentes, Apuntes y Archivos: su búsqueda, el orden y los filtros. En Archivos, el tipo pasa a un menú.
   - Estudio: la materia, los sonidos y los tres ritmos.
4. **La fila de abajo se queda fija al desplazarse** en las listas largas (`pinTools`): el nivel de arriba se esconde tras la barra de la app.
5. **El buscador va en papel claro y los filtros en un velo del color del apartado**, para que lo primero que se vea sea buscar.
6. **Las búsquedas y los filtros que solo existen en la PC se ignoran si la ventana se estrecha**: no puede quedar un filtro que no se ve.

## Alternativas descartadas
- **Dejar la franja y la barra aparte.** Ocupa más alto y separa el título de lo que se busca.
- **Fijar toda la cabecera.** Tapa 120 px de la lista en una pantalla de portátil.
- **Buscar también dentro de Horario.** La barra de la app ya tiene «Buscar», y una semana se ve entera.

## Consecuencias
- Un apartado nuevo pasa sus controles por `tools`; `ListToolbar` sabe por `useInHeaderTools` si va dentro de la cabecera.
- Lo que se quede pegado al lado de una lista debe sumar `var(--pinned-tools, 0px)` a su `top`.
- El teléfono, la tableta y los demás acabados no cambian. Reemplaza, en la PC, la cabecera del ADR 056 y la barra del ADR 062.
