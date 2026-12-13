---
title: "ADR 041: Apartados con el color de la paleta"
date_created: 2026-12-13
date_modified: 2026-12-13
type: permanente
status: propuesto
tags: [programacion, adr, react, compose, ux, color, paletas]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 041: Apartados con el color de la paleta

## Estado
**Propuesto.** Está en las ramas borrador: `borrador/iconos-filtros` en la PWA y
`borrador/compatibilidad-y-cabeceras` en la nativa (versión 0.5.104). Pasa a `main` solo con el
visto bueno del dueño.

## Contexto
El 2026-12-13 el dueño probó la nativa en su teléfono con la paleta Mocha Café y preguntó para qué
sirve la paleta si casi no se nota.

La causa: desde el ADR 039, cada apartado tiene su color propio. Horario es burdeos, Agenda verde,
Materias índigo, Apuntes coñac y Estudio ciruela. Esos colores ocupan lo más visible de cada pantalla:
- la cabecera;
- las pestañas;
- el botón de crear.

La paleta solo quedaba en el fondo, en las tarjetas y en los menús. Además, el Estudio tenía sus
propios morados fijos (`StudyPalette.kt` y las variables `--study-*`), que no seguían a nadie.

El dueño pidió:
- que los colores propios de cada apartado queden **solo en los perfiles de colores**;
- que, si se elige **solo una paleta**, todos los apartados sigan el orden de colores de esa paleta.

## Decisión
1. **Un juego nuevo de tonos, «De la paleta»** (`areaTones = "palette"`), junto a Profundos, Vivos,
   Tierra y Grafito. Con él, los siete apartados toman el mismo color: el principal de la variante
   clara de la paleta, llevado a un tono hondo.
2. **El tono hondo se calcula en HCT** (Material Color Utilities en la web, MaterialKolor en la
   nativa). Se conservan el matiz y la viveza, y el tono baja desde 40 hasta que la tinta clara de la
   cabecera (`#F6F2EA`) se lee con 4,6:1 o más. La prueba también se hace con el aclarado del 6 % que
   lleva el modo oscuro. Así, la regla del ADR 039 (tinta clara con 4,5:1 o más) se cumple con
   cualquier paleta, también con las propias. Una prueba en la nativa (`SectionTonesTest`) lo comprueba
   con todas las paletas.
3. **El orden de la paleta:**
   - el principal hondo va a la cabecera, las pestañas y el botón de crear;
   - el principal y sus contenedores ya venían de la paleta en los chips, los anillos y las marcas.

   La miniatura de la opción muestra ese orden en cuatro puntos.
4. **Elegir una paleta suelta activa «De la paleta».** Pasa al tocar una paleta, crear o editar la
   paleta propia o sacarla de la foto. Elegir un perfil fija sus propios tonos, como antes. Desde
   «Colores de los apartados» se puede volver a un juego fijo; entonces el perfil queda «Personalizado».
5. **El Estudio también sigue a la paleta** cuando los apartados vienen de ella. Cambian el acento
   (aro, Iniciar, bloque activo), el chip «Concentración» y su tinta. No cambian el carbón del
   temporizador ni el verde del descanso, porque distinguen concentración y pausa.
   - En la web, con `data-area-tones="palette"` en `:root` y `color-mix`.
   - En la nativa, con `SectionTones.fromPalette` y `StudyPalette.tintedWith`.
6. **Los widgets** usan los mismos colores (`resolveAreaColors` / `sectionTonesFor`).

## Consecuencias
- La paleta se nota en toda la agenda: con Azul Océano, todo es azul; con Mocha Café, todo café.
- Con «De la paleta» se pierde la pista de color para saber en qué apartado se está. Quedan el título
  de la cabecera, su ícono y la pestaña marcada del menú. Quien quiera un color por apartado elige un
  perfil o un juego fijo.
- El valor `"palette"` es nuevo en `areaTones`. Una copia de una versión anterior no lo conoce y cae
  en «Profundos», sin error.
- Los perfiles no cambian, y quien ya tenía un juego fijo lo conserva: nada cambia hasta que se elige
  una paleta.

## Alternativas descartadas
- **Repartir los apartados entre los colores de la paleta** (principal para Horario, secundario para
  Materias, etc.): las paletas solo traen un color con fuerza y el resto son contenedores claros. Los
  apartados quedaban desparejos, y volvía el «un color por apartado» que el dueño quiere solo en los
  perfiles.
- **Usar el principal tal cual, sin hacerlo hondo:** con paletas claras (Melocotón, Lima Neón) la
  tinta clara de la cabecera no se leía.
- **Quitar los juegos fijos y dejar solo la paleta:** se perdían los perfiles, que al dueño sí le
  gustan.
