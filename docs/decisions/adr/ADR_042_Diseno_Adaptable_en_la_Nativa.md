---
title: "ADR 042: Diseño adaptable en la nativa, como la PWA"
date_created: 2026-12-13
date_modified: 2026-12-13
type: permanente
status: propuesto
tags: [programacion, adr, compose, ux, responsive, adaptable]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 042: Diseño adaptable en la nativa, como la PWA

## Estado
**Propuesto.** Está en la rama borrador `borrador/compatibilidad-y-cabeceras` de la nativa (versiones
0.5.106 a 0.5.108). Pasa a `main` solo con el visto bueno del dueño.

## Contexto
El 2026-12-13 el dueño pidió: «en modo horizontal en el celular haz que la app tome forma de su versión
de escritorio como lo hace la PWA». Luego lo precisó: «haz que la app se adapte como lo hace la PWA».

La PWA se adapta al ancho de la ventana con los cortes de Tailwind: sm 640, md 768, lg 1024, xl 1280
y 2xl 1536 px.
- Desde md, la barra de abajo se esconde (`md:hidden`) y las pestañas pasan a la barra de arriba como
  una cápsula. Hasta xl solo la pestaña activa muestra su nombre.
- Con el teléfono girado y por debajo de lg, la barra de arriba no muestra la línea de la fecha
  (`landscape:max-lg:hidden`).
- Las listas se vuelven cuadrículas, con más columnas según el ancho.

La nativa, en cambio, se veía igual en vertical y girada. Era una sola columna estirada, con la barra
de abajo ocupando un alto que en horizontal es escaso. Un teléfono girado mide unos 800-1000 dp de
ancho, es decir, md.

## Decisión
1. **Los mismos cortes que la web, en dp.** El archivo `ui/Adaptive.kt` define:
   - `WindowSize(width, height)` con las marcas `sm`, `md`, `lg`, `xl` y `xxl`;
   - `wide`, que vale md o más;
   - `shortLandscape`, que vale ancho mayor que alto y por debajo de lg;
   - `columns(base, sm, md, lg, xl, xxl)`, que imita a `grid-cols-*`.

   `App.kt` lo mide con `BoxWithConstraints` y lo reparte con `LocalWindowSize`. El dp y el px de CSS
   miden casi lo mismo, así que los cortes valen tal cual.
2. **Navegación en pantalla ancha:**
   - `AppBottomNav` se esconde;
   - `AppTopBar` recibe las pestañas (`TopBarTabs`) entre el saludo y los botones; hasta xl solo la
     activa lleva el nombre;
   - el botón de crear de cada pestaña flota en la esquina de abajo (`FloatingTabAction`, el mismo de
     la opción «Flotante»);
   - con el teléfono girado, la barra de arriba no muestra la línea de fecha y estado.
3. **Cuadrículas como en la web.** Una fila de tarjetas con el mismo alto es un elemento de la lista
   perezosa (`gridItems`, o `chunked` en las listas que no son perezosas):

   | Lista | Columnas |
   |---|---|
   | Materias | 1 · sm 2 · lg 3 · xl 4 |
   | Docentes | 1 · md 2 · xl 3 |
   | Fichas de apuntes | 2 · sm 3 · lg 4 · xl 5 · 2xl 6 |
   | Archivos | 1 · md 2 · xl 3 · 2xl 4 |
   | Clases del día | 1 · md 2 · lg 3 · 2xl 4 |

   La vista Semana reparte el ancho entre los días, con un mínimo de 172 dp por columna. Si no caben
   todos, se desliza sin encajar día por día.
4. **Páginas completas centradas.** En Ajustes, fichas y formularios (`FullScreenPage`), el contenido
   mide 768 dp como máximo y queda al centro, como `max-w-3xl` de la web.
5. **Recortes de pantalla.** Las barras y las listas respetan los bordes seguros horizontales
   (`safeDrawing`), para que nada quede debajo de la cámara al girar.

6. **El editor de apuntes en tableta (0.5.107).** El dueño mostró el editor de la PWA en pantalla
   ancha y pidió esa misma vista para tabletas. La isla web de la nativa (ADR 024) usaba siempre la
   versión de teléfono. Ahora, con al menos 768 × 560 px, toma el diseño de escritorio de la PWA:
   - la cinta acoplada arriba, con «Volver», las pestañas, el título y deshacer/rehacer;
   - la regla en centímetros y la hoja centrada sobre fondo gris;
   - una barra de estado abajo con:
     - las palabras;
     - la materia y las etiquetas, que abren la ventana de datos de la app nativa;
     - las vistas Normal, Hoja y Enfoque;
     - el zoom.

   El corte es el mismo `WIDE_EDITOR_QUERY` de la web. Un teléfono girado no llega a 560 px de alto, así
   que sigue con la barra de abajo. Las piezas están en `tools/island/WideChrome.tsx`, y
   `IslandEditor.tsx` (en `editor.patch`) solo las conecta. En tableta, la vista de hoja empieza
   encendida y se recuerda aparte de la del teléfono.

7. **Paneles dobles en pantalla grande (0.5.108).** Desde lg (1024 dp), como las cuadrículas
   `lg:grid-cols-[…]` de la web:
   - **Agenda:** «Esta semana» y el calendario en un panel fijo de 380 dp a la izquierda; la cabecera,
     los filtros y el día o la lista a la derecha.
   - **Horario:** «Próximos en tu agenda» (380 dp) al lado de la jornada, en vez de al final.
   - **Estudio:** el ritmo y la semana en una columna de 380 dp (420 dp desde xl) al lado del
     temporizador.

   `TwoPaneList` (en `Adaptive.kt`) pone dos listas perezosas lado a lado. Cada una se desplaza sola,
   así que el panel de la izquierda queda quieto como el `lg:sticky` de la web. La cabecera de la
   Agenda va arriba del panel derecho y no a todo el ancho: así la lista sigue siendo perezosa.

## Alternativas descartadas
- **Bloquear la orientación vertical.** No es lo que pidió el dueño, y en una tableta deja la app
  estirada.
- **Window Size Classes de Material 3 (compact / medium / expanded).** Tienen otros cortes (600 y
  840 dp), y el pedido era que se adaptara *como la PWA*. Con los mismos cortes en las dos, cada decisión
  de diseño se toma una sola vez.
- **`LazyVerticalGrid` en cada pestaña.** Las pestañas mezclan cabeceras, filtros y tarjetas en una
  sola `LazyColumn`. Cambiarla por una cuadrícula obligaría a marcar cada elemento de ancho completo y
  a rehacer las animaciones. Las filas de tarjetas encajan en la lista que ya existe.

## Consecuencias
- Girado, el teléfono muestra el doble de contenido: sin la barra de abajo, con la barra de arriba más
  baja y con las tarjetas en columnas.
- La vista Semana y la lista de clases del día no muestran la hora libre entre clases cuando hay
  columnas, igual que la web («solo en el teléfono, donde la lista es una columna»).
- Una pantalla nueva con una lista de tarjetas debe decidir sus columnas con `LocalWindowSize`.

## Conceptos
- [[Diseño adaptable]] · [[Puntos de corte]] · [[Composition Local]]
