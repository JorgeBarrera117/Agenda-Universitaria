---
title: "ADR 025: Ajustes y copias de seguridad en la versión nativa"
date_created: 2026-12-06
date_modified: 2026-12-06
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, svg, copias-de-seguridad]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 025: Ajustes y copias de seguridad en la versión nativa

## Estado
**Aceptado** para la versión nativa (ADR 022), entre las etapas 3 y 4. Afecta solo al proyecto
`E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.4.0-borrador). La app que se publica no cambia.

## Contexto
- La nativa solo importaba copias de la web. No exportaba copias ni tenía Ajustes: el tema seguía al
  sistema, la paleta era siempre «Papel y tinta» y el papel tapiz, siempre «Campus», dibujado a mano.
- La web tiene 23 paletas (13 hechas a mano y 10 generadas, todas pasadas por `ensureReadableTokens`)
  y 20 papeles tapiz en SVG. Copiarlos a mano los haría divergir con el primer cambio.
- Una copia de la nativa tiene que abrirse en la web, y al revés, sin perder el perfil ni la
  personalización.
- La base nativa ya tiene la tabla `settings` (clave → JSON) desde la etapa 2 (ADR 023).

## Decisión
1. **Paletas y papeles tapiz se generan desde la web.** `tools/sync-theme.mjs <repo web>` carga los
   módulos TypeScript de la web con Vite (`createServer` + `ssrLoadModule`, sin tocar su configuración)
   y escribe dos archivos Kotlin: `theme/Palettes.generated.kt` (`WEB_PALETTES`, ya con la red de
   contraste aplicada) y `ui/WallpaperPatterns.generated.kt` (`WALLPAPER_PATTERNS`, el SVG tal cual).
   No se editan a mano.
2. **Un dibujante mínimo de SVG en Kotlin** (`ui/SvgTile.kt`) lee solo lo que usan esos papeles
   tapiz: `g` con translate/rotate/scale, `path`, `circle`, `ellipse`, `line`, `polyline`, `rect` y
   `text`, relleno y trazo «black»/«none», grosor, puntas, uniones, punteado y tipo de letra. Todo se
   pinta con la tinta de la paleta a la intensidad elegida, como hace la máscara CSS de la web. El
   mosaico se dibuja una vez en un `ImageBitmap` y se repite con un `ImageShader`.
3. **Los ajustes son un objeto JSON con los nombres de la web** (`AppSettings` de
   `src/features/settings/types.ts`), guardado en `settings` con la clave `appSettings`. No hay cambio
   de esquema. La nativa lee tema, paleta, paleta propia, papel tapiz (estilo, intensidad, tamaño),
   nombre, carrera y semestre. Lo que la web guarda y la nativa aún no usa (avisos, tonos…) se conserva
   y vuelve a salir en la copia. `lastBackupAt` es solo de la nativa y no viaja.
4. **La app espera a tener los ajustes antes de dibujar**, para no mostrar un instante la paleta de
   fábrica. Los íconos de la barra de estado siguen al tema de la app, no al del sistema.
5. **Exportar escribe el formato de la web** (`version: 2`, `scope` `full` o `data`) como flujo:
   los apuntes se leen de a uno y cada archivo pasa a base64 por partes, directo al archivo de salida.
   La copia completa lleva `documents` (con `dataUrl` o enlace) y `settings`; la de solo datos, ninguno
   de los dos. `images` y `audios` van vacíos: la nativa guarda las fotos dentro del apunte. Si falla a
   medias, el archivo se borra. Qué copia se pidió sobrevive a que Android cierre la app con el
   «Guardar como» delante.
6. **Importar valida los ajustes como la web** (`parseSettingsBackup`): tema y paleta de las listas
   conocidas, paleta propia con su semilla y sus 19 colores en claro y oscuro, papel tapiz conocido,
   intensidad 0–100, tamaño 50–200 y textos con su largo máximo. Lo que no es válido se ignora y se
   conserva lo actual. La foto propia de fondo de la web no viaja (todavía): queda «sin dibujo».
7. **La pantalla de Ajustes** se abre desde el birrete o el engranaje del Horario: Perfil; Apariencia
   (tema, página de paletas y página de papel tapiz con intensidad y tamaño); Copias (completa, solo
   datos, importar con confirmación, fecha de la última copia); Acerca de.

## Consecuencias
- **A favor:** la nativa se ve como la web con cualquiera de sus paletas y papeles tapiz; la copia es
  de ida y vuelta entre las dos apps; un cambio de paleta o papel tapiz en la web llega con un comando.
- **En contra:** el dibujante de SVG solo entiende lo que hoy usan los papeles tapiz: uno nuevo con
  degradados, `use` o `opacity` necesitaría ampliarlo. El texto con solo trazo (el «dx» de Campus) se
  aproxima con el estilo de trazo del texto de Compose.
- **Corrección durante la prueba:** `PaperPalette` era un valor de arranque que leía `WEB_PALETTES`, y
  esta a su vez usaba `argb` del mismo archivo: según cuál se cargara primero, la lista seguía en null y
  la app se cerraba al abrir. Ahora es perezosa.
- **Pendiente:** la foto propia como papel tapiz, crear la paleta propia en la nativa (hoy llega de la
  web), la isla del editor con la paleta propia (usa «Papel y tinta»), foto de perfil, avisos y copias
  automáticas.

## Alternativas descartadas
- **Copiar las paletas y los SVG a mano.** Divergen con el primer cambio en la web.
- **Convertir los SVG a imágenes PNG.** No se pueden teñir con la paleta sin perder nitidez, y el
  tamaño elegido (50–200 %) los volvería borrosos.
- **Librería de SVG (AndroidSVG, Coil SVG).** Solo Android; la etapa 4 necesita Windows, y la
  dependencia sería mucho más grande que el subconjunto que se usa.
- **Una tabla de Room por ajuste.** Obliga a migrar el esquema con cada ajuste nuevo y no deja guardar
  los de la web que la nativa aún no usa.
- **Armar la copia entera en memoria con `kotlinx.serialization`.** Con archivos en base64 una copia
  puede pesar cientos de MB: en un teléfono de 2 GB, el sistema cerraría la app.
