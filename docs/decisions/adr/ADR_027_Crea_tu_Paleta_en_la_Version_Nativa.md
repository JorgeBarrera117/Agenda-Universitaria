---
title: "ADR 027: «Crea tu paleta» en la versión nativa con Material Color Utilities"
date_created: 2026-12-06
date_modified: 2026-12-06
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, material-you, color, hct]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 027: «Crea tu paleta» en la versión nativa con Material Color Utilities

## Estado
**Aceptado** como paso A10 del plan de migración (`docs/plan-migracion.md` de la nativa). Afecta solo
al proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.5.10-borrador). La app que se
publica no cambia.

## Contexto
- En la web, Ajustes → Apariencia → «+» abre «Crea tu paleta» (`CustomPaletteCreator.tsx`). El
  estudiante elige el color principal, el acento, el texto y el fondo, un estilo (Equilibrado,
  Vibrante, Expresivo, Fiel o Monocromo) y si quiere sus colores exactos. `paletteGenerator.ts`
  calcula los 19 colores de claro y de oscuro con la librería oficial de Google
  (`@material/material-color-utilities`, la de Material You en Android 12+), en el espacio de color
  HCT.
- La paleta se guarda ya calculada en `customPalette` (`seed`, `recipe`, `light`, `dark`) y viaja en
  la copia completa. Antes de pintarla, la web la pasa por su red de contraste
  (`ensureReadableTokens`).
- La nativa solo mostraba la paleta propia que llegaba en una copia de la web. No podía crearla ni
  editarla, y tampoco le aplicaba la red de contraste.
- El cálculo de HCT no es trivial: incluye el modelo de apariencia CAM16 y el resolvedor que busca el
  color con un tono y una viveza dados.

## Decisión
1. **Usar la versión Kotlin de la librería de Google:** `com.materialkolor:material-color-utilities`
   4.0.0 (MaterialKolor). Es multiplataforma, así que sirve también en el escritorio, y traduce el
   código de Google línea por línea (`Hct`, `TonalPalette`). Se eligió la 4.0.0 porque está compilada
   con Kotlin 2.2.20, el mismo del proyecto; las versiones siguientes piden Kotlin 2.3 o más.
2. **Portar `paletteGenerator.ts` tal cual** a `theme/PaletteGenerator.kt`: las mismas reglas por
   estilo, los mismos niveles de tono, colores exactos y fondo exacto (decisión 55), y el texto
   propio. `PaletteRecipe` lee y escribe la receta con los nombres de la web.
3. **Portar también la red de contraste** (`theme/ReadableTokens.kt`). La paleta propia pasa por ella
   antes de pintarse, como en `resolvePalette` de la web. Las paletas fijas ya llegan corregidas desde
   `tools/sync-theme.mjs`.
4. **El script de sincronización copia la semilla** de cada paleta fija (`AppPalette.seed`). Con ella
   arranca el creador cuando aún no hay paleta propia, como en la web.
5. **La pantalla copia la de la web** (`features/settings/PaletteCreator.kt`): vista previa en claro u
   oscuro, los cuatro mosaicos de color con su aviso de contraste y su «×» para volver a automático,
   las opciones del fondo, «Usar mis colores exactos», los estilos, «Restablecer» y «Usar esta paleta».
   Cada color se elige con el selector de A8 (`ColorPickerDialog`). En «Paleta de colores» se abre
   con la fila «Crea tu paleta» (o «Editar tu paleta»), encima de las paletas.

## Consecuencias
- **A favor:** una paleta creada en la nativa y una creada en la web, con la misma receta, salen
  iguales. Probado en el emulador con dos recetas: Vibrante, y Fiel con acento, fondo «Otro color»
  oscuro y texto propio. Los 38 colores de cada una coinciden con los que calcula
  `paletteGenerator.ts` de la web. La paleta viaja en la copia y la web la puede volver a editar.
- **En contra:** una dependencia más (el paquete pesa unos 240 KB; al reducir el APK con R8 queda
  solo lo que se usa). Habrá que subirla junto con Kotlin cuando el
  proyecto pase a 2.3.
- **Pendiente:** «Colores de la foto» (sacar la semilla del papel tapiz con foto propia, con
  `QuantizerCelebi` y `Score` de la misma librería) va con el paso A11.

## Alternativas descartadas
- **Escribir HCT a mano.** Son cientos de líneas de matemática de color (CAM16 y el resolvedor). Es
  fácil equivocarse en un decimal, y los colores dejarían de coincidir con los de la web.
- **`com.google.android.material.color.utilities`** (dentro de la librería Material de Android). Está
  marcada como interna (`@RestrictTo`), solo existe en Android y arrastraría la librería de vistas
  entera.
- **Generar en la web y mandar los colores.** La nativa debe crear su paleta sin conexión ni web.
