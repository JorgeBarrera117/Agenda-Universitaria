# Auditoría de diseño: hacia una app ordenada como las de Apple

- **Fecha:** 14 de diciembre de 2026
- **Rama:** `borrador/escritorio-simetria`
- **Tamaños de pantalla medidos:** teléfono de 412 px y PC de 1440 px.
- **Datos:** los de ejemplo del navegador de pruebas; los datos reales no se tocaron.
- **Referencias:**
  - la guía **UI/UX Pro Max** (incluida en el repositorio);
  - el **DESIGN.md de Apple** de [awesome-design-md](https://github.com/VoltAgent/awesome-design-md);
  - las pautas de accesibilidad **WCAG 2.2**.

Cada hallazgo trae una **medida** tomada en la app. Lo que no se pudo medir se dice al final.

## Qué toma de Apple esta auditoría

El DESIGN.md de Apple describe su web, no sus apps. Aun así, sus reglas de orden sirven para cualquier pantalla:

| Regla de Apple | En números |
|---|---|
| Un solo color para todo lo que se toca | un acento, nada más |
| Las tarjetas no llevan sombra | se separan con una línea finísima de 1 px, `rgba(0,0,0,.08)` |
| Pocos tamaños de letra, siempre los mismos | texto normal de 17 px; nunca menos de 12 px |
| Pocos tipos de esquina | 8 px en controles pequeños, 18 px en tarjetas, píldora en botones de acción |
| Todo lo que se toca mide al menos 44 × 44 px | ícono redondo de 44 px |
| Un solo botón principal por pantalla | el resto son enlaces o botones suaves |
| Al pulsar, el botón se encoge un poco | `scale(0.95)` |

---

## Resumen

| Gravedad | Cantidad |
|---|---|
| Ya corregido en esta tanda | 1 |
| Mayor (molesta o confunde) | 8 |
| Accesibilidad (incumple WCAG) | 2 |
| Menor | 3 |

**Lo que ya está bien:**
- No hay ningún texto suelto sobre el papel tapiz: 0 en los 5 apartados.
- Las tarjetas son opacas: fondo blanco al 100 % en el tema claro.
- Los campos de los formularios miden 44 px de alto.
- La barra de arriba y la de Ajustes o de una ficha ya miden lo mismo y quedan alineadas.

---

## Hallazgos

### 00 · Corregido · Fichas: dos barras arriba

**Qué pasaba (tu captura):** en la ficha de *Calidad del Software* se veían a la vez la barra de la app y la de la ficha.

**Causa:** la app guardaba **un solo** apartado con ficha abierta y lo borraba al cambiar de apartado. Al pasar de la ficha de una materia a la de su docente (o a Apuntes) y volver, la ficha seguía abierta, pero la app ya no lo sabía y volvía a mostrar su barra.

**Prueba tras el arreglo:** ficha de la materia → ficha del docente → «Volver» deja **una sola barra** (la de la materia).

**Arreglo:** ahora se guarda el **conjunto** de apartados que tienen una ficha abierta. Commit `666c8b2`.

### 01 · Mayor · Hay botones de tres puntos (⋮) de 4 tamaños distintos

El mismo botón cambia de tamaño según el apartado, y en los más pequeños cuesta acertar con el dedo.

```
Horario (teléfono)     28 × 28 px
Ficha / Horario (PC)   32 × 32 px
Materias, Biblioteca   40 × 40 px
Estudio                44 × 44 px
```

**Arreglo:** un único componente de ⋮ con zona táctil de 44 × 44 px y un ícono de 20 px, igual en todas partes.

### 02 · Mayor · Un menú ⋮ que tiene una sola opción

En Estudio, el menú ⋮ solo contiene «Sonidos: activados». Hay que tocar dos veces para algo que podría hacerse con un toque.

**Arreglo:** cambiarlo por un botón de campana que active o desactive el sonido directamente. Un menú se justifica a partir de 2 o 3 opciones.

### 03 · Mayor · Los menús y ventanas emergentes se confunden con la tarjeta de debajo

El menú ⋮ es blanco y se abre encima de una tarjeta también blanca.

```
sombra del menú:   rgba(0,0,0,0) 0 0 0 0   → no tiene sombra
borde del menú:    1 px rgb(224,224,224) sobre blanco → contraste 1,3:1
```

Apple no pone sombra a las tarjetas, pero **sí a lo que flota encima**: menús, ventanas emergentes y hojas.

**Arreglo:** en menús, ventanas emergentes y diálogos (no en las tarjetas), añadir:
- una sombra suave, por ejemplo `0 8px 30px rgba(0,0,0,.18)`;
- el fondo un poco más claro u oscuro que la tarjeta de debajo.

### 04 · Mayor · Demasiados botones principales compitiendo

En Materias, en PC, hay 3 botones llenos de color oscuro «Tomar apunte», uno por tarjeta, además de «Nueva materia». En el teléfono se suma un botón flotante. Todos gritan igual, así que la vista no sabe adónde ir primero.

```
Materias (teléfono): «Tomar apunte» ×3 (lleno) + botón flotante «Nueva materia»
Estudio:             «Iniciar concentración» (lleno) + botón flotante de historial
```

**Arreglo (regla de Apple):**
- **un** botón lleno por pantalla: la acción principal del apartado;
- las acciones de cada tarjeta, como «Tomar apunte», en estilo suave: texto o píldora clara del color de la materia.

### 05 · Mayor · Los botones flotantes tapan el contenido (teléfono)

- **Materias:** el botón flotante «Nueva materia» queda encima del «Tomar apunte» de la segunda tarjeta.
- **Estudio:** el botón de historial tapa el texto de la tarjeta «Ritmo».

**Arreglo:** dejar al final de la lista un margen igual al alto del botón flotante más 16 px, para que el último elemento se pueda ver y tocar entero.

### 06 · Accesibilidad · Muchos elementos táctiles miden menos de 44 px

Medido en el teléfono (412 px):

| Apartado | Elementos de menos de 44 px |
|---|---|
| Horario | 23 de 33 |
| Materias | 14 de 21 |
| Biblioteca | 6 de 20 |
| Agenda | 6 de 65 |
| Estudio | 5 de 15 |

Los peores:
```
Nombre de materia como enlace («ver ficha»)   119 × 18 px   ← incumple WCAG 2.5.8 (mínimo 24 px)
Opciones de una clase (⋮)                      28 × 28 px
Agregar clase el lunes (+)                     32 × 32 px
Ocultar el saludo por hoy (×)                  36 × 36 px
Avatar del perfil                              36 × 36 px
Sala Local / Ajustes                           40 × 40 px
```

**Arreglo:** que toda la tarjeta de la materia abra su ficha, en vez de un enlace de 18 px. A los íconos, darles una zona táctil de 44 px aunque el dibujo siga pequeño.

### 07 · Mayor · Demasiados tamaños de letra

Cada apartado usa entre 7 y 9 tamaños distintos, y en todos aparecen letras de 10 y 11 px:

```
Agenda   9 tamaños: 10 11 12 13 14 15 16 18 24
Horario  7 tamaños: 11 12 13 14 16 17 24
Materias 8 tamaños: 10 11 12 13 14 16 17 24
```

Apple se queda con pocos tamaños y nunca baja de 12 px.

**Arreglo:** una escala de 5 tamaños para toda la app:

| Uso | Tamaño |
|---|---|
| Título | 24 |
| Encabezado | 17 |
| Texto | 15 |
| Secundario | 13 |
| Etiqueta | 12 |

Fuera 10 y 11 px.

### 08 · Mayor · Demasiados tipos de esquina redondeada

Cada apartado mezcla entre 4 y 6 radios distintos, además de la píldora:

```
Horario: 14 16 20 24 28 + píldora
Agenda:  12 16 18 20 24 + píldora
```

**Arreglo:** solo 3 radios:
- 12 px para controles (campos, chips);
- 20 px para tarjetas y menús;
- píldora para los botones.

### 09 · Mayor · En PC, el contenido de fichas y formularios queda lejos de la barra

A 1440 px de ancho:

```
botón Volver:           x = 16
botón Editar:           x = 1424
contenido de la ficha:  x = 336 … 1104   (columna de 768 px)
```

El botón de volver queda a 320 px del contenido, y la vista salta de un extremo al otro.

**Arreglo, una de dos:**
- **(a) Como el iPad:** dejar «Volver» en el borde y centrar el título de la barra sobre la columna del contenido.
- **(b)** Aprovechar el ancho en la ficha, con dos columnas en PC:
  - izquierda: los datos y los botones «Apuntes / Archivos / Estudiar»;
  - derecha: el horario y el docente.

### 10 · Mayor · Campos de formulario de 14 px en el teléfono

```
Nombre, código, créditos, aula: tamaño de letra 14 px
```

En iPhone, el navegador amplía la página al tocar un campo con letra de menos de 16 px, y luego hay que alejarla a mano. Apple usa 17 px para el texto.

**Arreglo:** 16 px en los campos de texto del teléfono.

### 11 · Menor · El formulario de materia repite el nombre 3 veces

En «Nueva materia», «Nombre de la materia» aparece tres veces seguidas:
1. en la vista previa;
2. como título de la sección («Nombre»);
3. como etiqueta del campo.

**Arreglo:** quitar el título de sección «Nombre» y dejar solo la etiqueta del campo.

### 12 · Menor · El saludo de temporada se repite en los 5 apartados

«¡Felices fiestas! Faltan 11 días para Navidad.» aparece, en letra de 11 y 12 px, en la cabecera de Horario, Agenda, Materias, Biblioteca y Estudio. Repetido cinco veces deja de ser un detalle y se vuelve ruido.

**Arreglo:** mostrarlo solo en Horario, que es la pantalla de inicio. Al cerrarlo, que desaparezca de todos los apartados.

### 13 · Menor · Los dibujos del papel tapiz se ven dentro del cronómetro

En Estudio, el cuadro oscuro del cronómetro muestra los dibujos de temporada (árboles, bastones, regalos) detrás de «25:00». Es justo el número en el que uno debe concentrarse.

**Arreglo:** fondo liso en ese cuadro, o los dibujos con una opacidad de un tercio.

---

## Estado (14 de diciembre de 2026, rama `borrador/escritorio-simetria`)

| Hallazgo | Estado | Commit |
|---|---|---|
| 00 Dos barras en las fichas | Corregido | `666c8b2` |
| 01 Botón ⋮ de 4 tamaños | Corregido: 36 px con zona táctil de 44 px e ícono de 18 px | `0ac1d69` |
| 02 Menú de una opción | Corregido: botón directo de sonido cuando no hay sesión | `0de3f69` |
| 03 Menús que se confunden | Corregido: contorno suave más sombra difusa | `45fe986` |
| 04 Botones principales en competencia | Corregido: píldora suave del color de la materia; «Editar» de las fichas, suave | `0ac1d69`, `497cee7` |
| 05 Botones flotantes que tapan | Sin cambio: medido de nuevo, al final de cada lista nada queda tapado | — |
| 06 Zonas táctiles < 44 px | Corregido con la utilidad `hit-44` | `0ac1d69` |
| 07 Escala de letra | Corregido: 12 · 13 · 15 · 17 · 20 · 24 | `d197d92` |
| 08 Esquinas | Corregido: 8 · 12 · 16 · 24 · píldora | `d197d92` |
| 09 Fichas y formularios en PC | Corregido: dos columnas alineadas con la barra | `e67de98` |
| 10 Campos de 14 px | Corregido: 16 px en el teléfono | `0de3f69` |
| 11 Nombre repetido en el formulario | Corregido (materia y docente) | `0de3f69` |
| 12 Saludo en los 5 apartados | Corregido: solo en Horario | `0de3f69` |
| 13 Dibujos dentro del cronómetro | Se quedan: el dueño lo decidió el 14 de diciembre de 2026 (el papel tapiz es el sello de la app) | — |

### Medidas que corregí al volver a revisar

- **03:** el menú sí tenía sombra. Mi medida inicial cortaba el valor: era `0 25px 50px -12px`, que solo cae hacia abajo. El problema era el de arriba y los lados, que no tenían sombra, y eso es lo que se arregló.
- **06:** los nombres de materia «de 18 px» no eran un problema: toda la tarjeta se puede tocar (`STRETCHED_CARD_BUTTON_CLASS`), y el medidor solo veía el texto.
- **05:** el tapado del botón flotante solo ocurre mientras se desplaza. Al llegar al final de cada lista, nada queda debajo.

### Medido después de los arreglos

| Medida | Antes | Después |
|---|---|---|
| Tamaños de letra por apartado, a 1440 px | 7 a 9 | 5 a 7 (los extra son el cronómetro y las iniciales de avatares diminutos) |
| Radios por apartado, a 1440 px | 4 a 6 | 3 o 4 |

Nada se desborda a 412, 1024, 1280 ni 1440 px.

## Por dónde empezar (más impacto con menos trabajo)

| Orden | Hallazgos | Trabajo |
|---|---|---|
| 1 | 01 + 06: un solo botón ⋮ de 44 px y zonas táctiles de 44 px | poco |
| 2 | 05: que los botones flotantes no tapen nada | poco |
| 3 | 02 + 12: campana de sonido directa y saludo solo en Horario | poco |
| 4 | 10 + 11: campos de 16 px y formulario sin repeticiones | poco |
| 5 | 03: sombra solo en lo que flota | poco |
| 6 | 04: un botón principal por pantalla | medio |
| 7 | 09: fichas y formularios en PC | medio |
| 8 | 07 + 08: escala de letra (5 tamaños) y de esquinas (3) | alto: toca toda la app |

## Lo que no se midió

- Los **diálogos de confirmación**, el **acordeón «Ritmo»** y las ventanas emergentes de **Agenda**: solo se vieron por encima, sin medidas.
- El **tema oscuro**: todas las medidas son del tema claro.
- **Tu papel tapiz y tu paleta morada** (los de tu captura): las medidas son de los datos de prueba, con el papel tapiz de temporada.
- **Contraste dentro de las cabeceras de color**: el medidor automático confundió el fondo de algunas. Las cabeceras revisadas a mano tienen buen contraste, por ejemplo el título «Estudio»: color claro rgb(246,242,234) sobre morado rgb(85,60,107).
