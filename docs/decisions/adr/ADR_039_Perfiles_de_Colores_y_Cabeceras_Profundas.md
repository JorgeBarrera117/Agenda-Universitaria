---
title: "ADR 039: Perfiles de colores y cabeceras profundas"
date_created: 2026-12-12
date_modified: 2026-12-13
type: permanente
status: propuesto
tags: [programacion, adr, react, tailwind, ux, accesibilidad, color, temas]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 039: Perfiles de colores y cabeceras profundas

## Estado
**Propuesto.** Está en la rama borrador `borrador/iconos-filtros` de la PWA. Pasa a `main` y a la
versión nativa solo con el visto bueno del dueño.

## Contexto
El 2026-12-12 el dueño pidió:
- colores más oscuros y elegantes para cada apartado, bien repartidos;
- que los botones de la cabecera («Compartir», «Importar», «Asesorías») se noten como botones;
- el mismo trato elegante en tarjetas, botones y menús ⋮, siguiendo el estilo de la app nativa;
- que todo se pueda configurar con la paleta, con un **perfil de colores predeterminado** para toda
  la interfaz.

Entre tres opciones (perfiles completos, apartados que salen de la paleta, colores fijos), eligió los
**perfiles completos**, con el actual («Elegante») como predeterminado.

## Decisión
1. **Tonos de los apartados como variables** (`shared/utils/areaTones.ts`):
   - `AREA_COLOR` apunta a `--area-schedule`, `--area-agenda`, etc.;
   - hay cuatro juegos: Profundos, Vivos, Tierra y Grafito;
   - todos reparten los siete tonos por el círculo de color;
   - todos llevan tinta clara `#F6F2EA` con 4,5:1 o más;
   - `index.css` trae los profundos como valor inicial.
2. **Ajuste nuevo `areaTones`** en `AppSettings`:
   - es opcional (sin valor, Profundos), así que no cambia el esquema de Dexie;
   - se guarda en las copias con una regla de lista cerrada en `settingsBackup.ts`.
3. **Perfiles de colores** (`features/settings/colorProfiles.ts`):
   - cada uno fija de una vez la paleta, los tonos de los apartados y el color de los menús de arriba y de abajo;
   - **Elegante** (Papel y tinta + Profundos) es el predeterminado;
   - Vivo, Tierra y Grafito son las alternativas;
   - el perfil activo se deduce de los ajustes, no se guarda: si se cambia una parte, aparece «Personalizado»;
   - no tocan el papel tapiz (el sello de cada agenda) ni el modo claro u oscuro.
4. **Cabecera profunda con tinta clara:**
   - con «Suave», la cabecera usa el tono del apartado (en oscuro, aclarado un 6 %);
   - dentro de la cabecera, los tokens del tema pasan a la tinta clara;
   - los botones secundarios son píldoras crema con el texto del color del apartado;
   - el chip del semestre queda translúcido, porque no se toca.
5. **Menú ⋮ como el de la nativa** (`M3KebabMenu`):
   - encabezado opcional con el nombre, una línea de contexto y el punto de color;
   - filas de 52 px en el teléfono;
   - cada ícono en una baldosa;
   - lo que borra va en baldosa roja, separado por una línea.
6. **Botones de tarjeta con el tono de su destino** (`areaVars` y las clases `area-filled`, `area-tonal` y `area-text`):
   - «Tomar apunte» usa el tono de Apuntes;
   - «Archivos», el de Archivos;
   - «Contacto» y «Correo», el de Docentes.

## Ampliación (2026-12-13): tarjetas de la Agenda

El dueño notó que las tarjetas de eventos seguían sin este trato. Desde la web `02fa38f` y la nativa
0.5.101 cambian así:
- **Fondo:** usan la superficie de las demás tarjetas, sin el tinte pastel de la materia.
- **Color de la materia:** va en una píldora tonal con el tipo y la materia (`.agenda-chip`). Fija la
  luminosidad para que se lea con cualquier color.
- **Fecha:** lleva su reloj.
- **«Hoy» y la casilla hecha:** van en el verde profundo de la Agenda.

## Consecuencias
- Con un toque se cambia el aspecto de toda la app, y cada parte sigue siendo configurable.
- Los colores de cada apartado se reconocen en todas partes: cabecera, botón de crear y botones que llevan a él.
- Las reglas `area-*` y las de la cabecera profunda van fuera de las capas de Tailwind, para ganar a
  las variantes de los botones. Por eso no se pueden pisar con utilidades: hay que cambiarlas en
  `index.css`.
- Portado a la versión nativa en 0.5.99-borrador (rama `borrador/compatibilidad-y-cabeceras`):
  `AreaTones` y `LocalAreaTones`, perfiles en `features/settings/ColorProfiles.kt`, cabeceras profundas
  en `ui/SectionChrome.kt`, fichas de Apuntes iguales y orden de Docentes. Su `AppMenu` ya tenía el
  encabezado y las baldosas.

## Alternativas descartadas
- **Apartados que salen de la paleta:** con paletas claras quedaban lavados y parecidos entre sí. El
  dueño quería tonos sobrios fijos por perfil.
- **Colores fijos sin perfiles:** no dejaban personalizar la interfaz entera.
- **Botones delineados en la cabecera profunda:** el dueño los vio como parte del título.
