---
title: "ADR 022: Versión nativa con Kotlin y Compose Multiplatform (borrador)"
date_created: 2026-12-05
date_modified: 2026-12-07
type: permanente
status: propuesto
tags: [programacion, adr, android, kotlin, compose, multiplatform, rendimiento]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 022: Versión nativa con Kotlin y Compose Multiplatform (borrador)

## Estado
**Propuesto, en borrador.** El autor quiere una versión nativa por fluidez. Se construye aparte, en
`E:\proyectos\Agenda-Universitaria-Nativa\`, porque el disco C tiene poco espacio. La app actual
(React + Capacitor + Electron) sigue siendo la que se publica hasta que la nativa tenga todo.

**Avance (2026-12-05): etapa 1 hecha y probada en el emulador**, en claro y en oscuro. Funcionan el
tema, el papel tapiz, la barra flotante y Horario con datos importados de una copia (Compose
Multiplatform 1.9.0, Kotlin 2.2.20). El proyecto tiene git local, sin repositorio remoto todavía.

**Avance (2026-12-05): etapa 2 hecha y probada en el emulador.** Agenda (con repetición semanal y
lista de pasos), Materias, Docentes y Estudio (Pomodoro y resumen semanal) guardan en Room, según el
[ADR 023](ADR_023_Base_de_Datos_Nativa_con_Room.md). Quedan para después el calendario del mes, las
notificaciones (etapa 4), compartir y editar los bloques del horario.

**Avance (2026-12-05): etapa 3 hecha y probada en el emulador.** Biblioteca: los apuntes (lista con
búsqueda, filtros y etiquetas) se editan con la isla web del editor, según el
[ADR 024](ADR_024_Isla_Web_del_Editor_de_Apuntes.md); los archivos y enlaces se guardan en el teléfono
y se abren o comparten con otras apps. Quedan para después las notas de voz, la cámara directa, la
vista de página y exportar apuntes.

**Avance (2026-12-06): Ajustes y copias, probado en el emulador.** Pantalla de Ajustes (perfil, tema,
las 23 paletas y los 20 papeles tapiz de la web con intensidad y tamaño) y copias de ida y vuelta con
la web (completa o solo datos), según el [ADR 025](ADR_025_Ajustes_y_Copias_en_la_Version_Nativa.md).

## Contexto
- Hoy un solo código React/TypeScript (unas 65 000 líneas) se distribuye como PWA, Android (Capacitor)
  y Windows (Electron). En Android corre dentro de un WebView: cada pantalla es una página web.
- El autor nota menos fluidez que en una app nativa, sobre todo al desplazarse, al cambiar de pestaña
  y en teléfonos modestos. Una parte ya es nativa por necesidad: los widgets, las notificaciones y el
  temporizador del modo estudio (unas 7 000 líneas de Java).
- El estilo visual («Papel y tinta», acabado Suave, papel tapiz, barra flotante, ADR 021) se apoya en
  los colores de Material 3, el mismo sistema que usa Android.

## Decisión
1. **Kotlin + Compose Multiplatform.** La interfaz se escribe una vez en Compose y sale para Android y,
   después, para Windows (escritorio JVM). No se escribe una app Android aparte de la de Windows: un
   proyecto de una sola persona no puede mantener dos códigos nuevos más el actual.
2. **El mismo estilo.** Las paletas pasan tal cual a un `ColorScheme` de Material 3; el acabado Suave,
   el papel tapiz y la barra flotante se dibujan con Compose. Nada de WebView para la interfaz.
3. **Por etapas, sin tocar la app actual:**
   1. Base: tema, papel tapiz, barra de abajo y pantalla Horario, con datos importados de una copia de
      seguridad de la app actual (`version: 2`, ver `src/shared/utils/backup.ts`).
   2. Agenda, Materias, Docentes y Estudio, con base de datos propia.
   3. Apuntes: el editor tipo Word (TipTap, tablas, fórmulas) se mantiene como **isla web** dentro de la
      app nativa; rehacerlo en nativo no compensa.
   4. Ajustes, copias, Sala Local, campus, widgets (se reutiliza el Java actual) y escritorio.
4. **Datos.** En la etapa 1 se lee la copia de seguridad con `kotlinx.serialization` (como flujo, porque
   una copia completa puede pesar mucho) y se guarda solo el horario en un archivo JSON privado. En la etapa 2 se elige la base de datos (Room multiplataforma o SQLDelight) con su ADR.
5. **Misma identidad al final.** Cuando la nativa tenga todo, se publicará con el mismo `applicationId`
   (`com.agenda.universitaria`), la misma llave (`1f386dcf…fdda69`) y un `versionCode` mayor, para que
   se instale encima de la actual. Mientras sea borrador usa otro id (`com.agenda.universitaria.nativa`)
   y conviven en el teléfono.
6. **Herramientas.** Android Studio en `E:\Android Studio`. Gradle 8.14.3 con JDK 24 (el que ya compila
   la app actual; Gradle 8.14 no corre con el JDK 25 de Android Studio). Caché de Gradle en
   `E:\DevCache\gradle`.

## Actualización (2026-12-07): sin versión de Windows
El dueño descartó reescribir la versión de Windows (fase D del plan). La de escritorio actual, la PWA
empaquetada con Electron, le funciona bien y consume pocos recursos. La nativa queda solo para el
teléfono: el código sigue siendo Kotlin Multiplatform, pero solo se compila el destino Android.

## Consecuencias
- **A favor:** desplazamiento y animaciones nativas, arranque más rápido, menos memoria, mejor
  integración con Android; una sola interfaz para Android y Windows.
- **En contra:** durante la transición hay dos apps que mantener. La PWA no tiene equivalente maduro
  en Compose para web (Wasm en beta): se decidirá en su momento si se conserva la actual.
- **Riesgo:** es un proyecto de meses. Si se detiene a medias, la app actual sigue completa.

## Alternativas descartadas
- **Android nativo solo (Jetpack Compose sin multiplataforma):** obligaría a mantener Windows con el
  código web para siempre.
- **Optimizar solo el WebView:** se sigue haciendo en la app actual, pero no llega a la fluidez nativa.
- **Flutter o React Native:** otro lenguaje y otro sistema de diseño; Compose usa Material 3 de forma
  nativa, que es la base del estilo actual.
