---
title: "ADR 023: Base de datos de la versión nativa con Room multiplataforma"
date_created: 2026-12-05
date_modified: 2026-12-05
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, room, sqlite, multiplatform, persistencia]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 023: Base de datos de la versión nativa con Room multiplataforma

## Estado
**Aceptado** para la etapa 2 de la versión nativa (ADR 022). Solo afecta al proyecto
`E:\proyectos\Agenda-Universitaria-Nativa\`. La app actual sigue con Dexie e IndexedDB.

## Contexto
- En la etapa 1, la versión nativa guardaba solo el horario en un archivo JSON. La etapa 2 suma la
  agenda, las materias, los docentes y el modo estudio, que se crean, editan y consultan a diario. Un
  archivo que se reescribe entero en cada cambio ya no sirve.
- La base tiene que funcionar en Android y, en la etapa 4, en Windows (escritorio JVM). Por eso el
  código de la base debe vivir en `commonMain`.
- La app actual tiene una regla para su esquema: nunca se edita una versión existente; los cambios van
  en una versión nueva (`this.version(n)` en Dexie). La nativa necesita el mismo cuidado.
- Hubo dos candidatas, las dos sobre SQLite: **Room multiplataforma** (AndroidX, de Google) y
  **SQLDelight** (Cash App).

## Decisión
1. **Room multiplataforma** (`androidx.room` 2.8) con el controlador `sqlite-bundled`. Este
   controlador trae su propio SQLite y se comporta igual en Android y en Windows.
2. **Entidades con los mismos nombres de campo que la app web.** Una copia de seguridad `version: 2`
   se lee y se guarda sin traducir nada. Las listas (subtareas de una tarea, avisos de repaso, materias
   de un docente) se guardan como texto JSON en una columna, con un `TypeConverter`.
3. **Cadena por capas, como en la web.** Pantalla → estado de la pantalla → repositorio → DAO de Room.
   Las pantallas no tocan los DAO. Los repositorios exponen `Flow`, así la interfaz se actualiza sola
   tras cada cambio, como `useLiveQuery` en la app actual.
4. **Esquema versionado y exportado.** `exportSchema = true` guarda cada versión en
   `composeApp/schemas/`. Regla: nunca se edita una versión publicada; se sube el número y se añade una
   migración.
5. **Importar es reemplazar.** Una copia se importa dentro de una sola transacción (`@Transaction`):
   se borra y se escribe todo, o no se toca nada.

## Consecuencias
- **A favor:** consultas comprobadas al compilar (KSP); documentación y soporte de Google; las mismas
  piezas sirven para Android y escritorio; la interfaz reacciona sola a los cambios.
- **En contra:** Room necesita KSP (otro plugin y un poco más de tiempo de compilación). En
  multiplataforma, los métodos de los DAO tienen que ser `suspend` o devolver `Flow`.
- **Migración desde la etapa 1:** si existe el archivo `agenda.json` de la etapa 1, se pasa a la base
  al abrir la app y se borra.

## Alternativas descartadas
- **SQLDelight.** El SQL se escribe a mano y se generan las clases. Es muy bueno, pero añade otro
  lenguaje al proyecto y se aleja de lo que usa Android por defecto. Para una sola persona, Room tiene
  más ejemplos y menos piezas.
- **Seguir con archivos JSON.** Es simple, pero reescribe todo en cada cambio y no permite consultar
  por fechas ni por materia.
- **DataStore.** Sirve para preferencias, no para tablas con relaciones. Para la configuración del
  Pomodoro alcanza con una tabla de ajustes dentro de la misma base.
