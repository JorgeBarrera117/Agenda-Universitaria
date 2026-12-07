---
title: "ADR 035: Legibilidad sobre el papel tapiz y menús en la versión nativa"
date_created: 2026-12-07
date_modified: 2026-12-07
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, accesibilidad, contraste, ux, menus, papel-tapiz]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 035: Legibilidad sobre el papel tapiz y menús en la versión nativa

## Estado
**Aceptado**, a pedido del dueño, entre los pasos C6b y C6c del plan de migración. Afecta al proyecto
`E:\proyectos\Agenda-Universitaria-Nativa\` (desde la versión 0.5.42-borrador). La app que se publica
no cambia.

## Contexto
- El dueño pidió que los colores y los textos «no se pierdan con el papel tapiz», pensando en quien
  tiene dificultad para leer, en todos los apartados: menús, tarjetas y menús desplegables. También pidió
  mejorar lo que pasa al presionar las tarjetas de materias, docentes y apuntes, y la vista previa del
  Horario. Pidió analizarlo con la guía UI UX Pro Max (contraste ≥ 4.5:1, objetivos táctiles ≥ 44 px,
  estado al presionar y tokens del tema en vez de colores fijos).
- El papel tapiz es el sello de personalización del dueño: la solución tiene que adaptarse a él, no
  quitarlo.
- Lo que se midió:
  - Las paletas fijas cumplen 4.5:1 en casi todo. La excepción es el principal sobre
    `surfaceContainerHigh` en modo claro: Morado 3.81, Ámbar 4.24 y Rosa 3.98.
  - El problema mayor era el texto directamente sobre el papel tapiz:
    - el título y el subtítulo de las páginas a pantalla completa;
    - la barra superior al 95 % de opacidad;
    - el pie y el botón de texto de la recepción de la Sala Local.
  - Varios extractos usaban `onSurface` con transparencia (0.78 y 0.82 en los apuntes, 0.6–0.8 en el
    calendario y el resumen del día).
  - Los menús eran el desplegable gris de Material: sin indicar sobre qué se actuaba, «Eliminar» igual
    que el resto y filas bajas.
  - Tocar una clase abría directo «Editar clase»: no había forma de ver sin riesgo de cambiar algo.

## Decisión
1. **Superficies opacas detrás del texto, sin tocar el papel tapiz:**
   - el encabezado de `FullScreenPage` va sobre `surface` al 96 % con una línea `outlineVariant`, y la
     barra inferior de esas páginas lleva la misma línea;
   - la barra superior (`AppTopBar`) es opaca;
   - `WallpaperNote` es la pieza común para avisos sueltos: una placa de `surface` al 92 % con texto de
     13 sp;
   - lo que era un botón de texto suelto pasa a `TonalButton`.
2. **Principal legible siempre:** `AppColors.withReadablePrimary()` en `ReadableTokens.kt`, aplicada en
   `AgendaTheme` a toda paleta (también a «Tu paleta»):
   - oscurece el principal (o lo aclara en modo oscuro) lo justo para llegar a 4.5:1 sobre `cardBg`,
     `surface` y `surfaceContainerHigh`;
   - vuelve a comprobar `onPrimary`;
   - si ya cumple, devuelve los mismos colores.
   `Palettes.generated.kt` no se toca (lo genera la web).
3. **Menos transparencia en el texto:**
   - los extractos usan `onSurfaceVariant`, sin alfa;
   - las transparencias que quedan en el calendario y en el resumen del día suben a 0.65–0.92;
   - `TonalButton` gana un borde `outlineVariant` para no fundirse con tarjetas del mismo tono.
4. **`AppMenu` / `AppMenuItem` / `AppMenuDivider` (`ui/AppMenu.kt`)** reemplaza los cinco
   `DropdownMenu`:
   - tarjeta opaca de 22 dp con borde y sombra;
   - un encabezado con el nombre del elemento y una barra del color de su materia;
   - íconos en círculos de color, filas de 52 dp y texto de 15 sp, con una línea opcional que explica
     la acción;
   - lo que borra va en rojo, al final y tras una línea;
   - `selected` marca la opción vigente (el orden de la Biblioteca).
5. **Tarjetas con respuesta al presionar y acciones a mano:**
   - `SoftCard` gana `onLongClick` (`combinedClickable` con la etiqueta «Ver acciones» para lectores de
     pantalla) y se hunde al 97 % mientras se presiona;
   - mantener presionado un apunte (lista y cuadrícula), una materia o un docente abre su `AppMenu`;
   - los diálogos de borrar materia y docente se extrajeron (`SubjectDeleteDialog`,
     `ProfessorDeleteDialog`) para usarlos desde la ficha y desde la lista.
6. **Vista previa de la clase (`ClassPreviewSheet`):** tocar una clase (Día o Semana) abre una hoja
   inferior opaca. Muestra:
   - la materia, y la hora en grande con el día y la duración;
   - el aula o la plataforma, el docente y lo pendiente de esa materia;
   - «Entrar a la clase virtual» si hay enlace;
   - «Editar clase», «Ver materia» (cambia a Materias con la ficha abierta) y «Eliminar» (con
     confirmación).
7. **Cuadrícula de apuntes:**
   - una franja con el color de la materia;
   - el título en 16 sp y un extracto de hasta 5 líneas en 13 sp (o «Apunte sin contenido escrito
     aún.», como la web);
   - las etiquetas como chips;
   - un pie con un reloj, la fecha y las notas de voz;
   - ⋮ en la ficha, y las dos fichas de cada fila con la misma altura (`IntrinsicSize.Min`).

## Consecuencias
- ✅ El texto se lee igual con fotos claras, oscuras o muy cargadas de papel tapiz, y en claro y oscuro.
- ✅ Una sola pieza de menú: los menús futuros (C6c, C7) salen con el mismo estilo sin repetir código.
- ✅ Tocar una clase ya no arriesga cambios: editar es un paso explícito.
- ⚠️ La nativa se separa un poco de la web en estos puntos (la web no tiene vista previa de clase ni
  menús al mantener presionado). Si la web los adopta, este ADR sirve de guía.
- ⚠️ El principal corregido puede verse un tono más oscuro que en la web en Morado, Ámbar y Rosa
  (solo en modo claro).
- ⚠️ El toque largo no se descubre solo: el ⋮ sigue en las tarjetas de apuntes, y en materias y docentes
  la ficha tiene las mismas acciones.

## Pruebas (0.5.42-borrador)
En el Xiaomi del dueño, con dos combinaciones de paleta y papel tapiz (Papel + Navidad, y Arena del
Desierto + Panal), en claro y oscuro:
- La ficha de la materia muestra el encabezado sobre la placa; el ⋮ abre el menú nuevo con el nombre,
  la barra de color y «Eliminar materia» en rojo.
- Mantener presionada una materia en la lista abre Ver materia, Editar, Compartir y Eliminar.
- Mantener presionado un apunte abre Detalles, Compartir y Eliminar.
- Tocar una clase abre la vista previa. «Ver materia» abre la ficha de la materia en Materias.
- La cuadrícula de apuntes muestra la franja, el extracto, los chips y las filas con la misma altura.
- No se borró ni se editó ningún dato real.

## Relacionado
- [[ADR_021_Estilo_Papel_y_Tinta_sobre_el_Papel_Tapiz|ADR 021 - Estilo Papel y tinta sobre el papel tapiz]] (tokens de color y red de contraste de la web).
- [[ADR_020_Rediseno_con_Leyes_de_UX|ADR 020 - Rediseño con leyes de UX]] (el papel tapiz como identidad).
