---
title: "ADR 048: Bandeja de novedades del campus"
date_created: 2026-12-19
date_modified: 2026-12-19
type: permanente
status: aceptado
tags: [programacion, adr, campus, agenda, dexie, ux]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 048: Bandeja de novedades del campus

## Estado
**Aceptado (2026-12-19)**: publicado en la 1.7.11.32 (web, Android y Windows, mismo código). La versión nativa queda para después. Es la fase 2 del [[ADR_019_Integracion_con_el_Campus_Virtual_iCal]].

## Contexto
- Al sincronizar el campus, la agenda se actualizaba en silencio: si el docente movía un examen, el evento cambiaba de día y nadie lo decía.
- Lo que el docente quitaba del campus seguía en la agenda sin ninguna señal.
- No había forma de saberlo después: `campusEvents` guarda cómo está cada actividad **ahora**, no qué cambió. Tras cada lectura se pierde la fecha anterior. El [[ADR_044_Campana_de_Avisos]] dejó fuera el campus por ese motivo.

## Decisión

### 1. Dónde se ve
- Selector **`Agenda | Campus`** en la pestaña Agenda, con las mismas piezas que Materias | Docentes. Solo aparece con un enlace guardado o después de importar un archivo.
- «Campus» es una **bandeja**, no una segunda agenda. Cada novedad dice qué pasó (Nueva, Cambió de fecha, Retirada, Volvió al campus), la fecha de antes y la de ahora.
- Tocar una novedad la marca leída y abre la ficha del evento; Atrás vuelve a la bandeja. Si el estudiante ya borró ese evento, se lo dice.
- Lo no leído se cuenta en el selector («Campus · 3») y tiene una fila en la campana de avisos.
- Filtros: todo, sin leer, nuevas, cambios de fecha, retiradas. «Marcar todo como leído» se puede deshacer.

### 2. Dónde se guarda: una tabla nueva, `campusNews`
Versión **9** de Dexie, que solo añade `campusNews: 'id, at, eventId, course'`. La 8 y las anteriores no se tocan.

| Opción | Por qué sí o por qué no |
|---|---|
| **Tabla nueva `campusNews`** (elegida) | Una actividad puede tener varias novedades con su propia fecha y su propio «leído». Se borra sin tocar lo importado ni la agenda. |
| Campos en `campusEvents` (`fechaAnterior`, `leido`) | Solo cabe el último cambio. Esa tabla va en las copias: mezclaría lo del equipo con lo recibido. |
| Campos en `AgendaEvent` | Se pierden al restaurar con una versión anterior (mismo motivo del ADR 019). |
| Calcularlo al abrir, sin guardar | Imposible: la lectura anterior ya no existe. |
| `localStorage` | Sin transacción con la importación: un cierre a medias dejaría el cambio aplicado y sin anotar. |

- La comparación y la anotación ocurren **en la misma transacción** que guarda lo recibido.
- Es un registro **de este equipo**: no va en copias ni transferencias, y se vacía al restaurar una copia que reemplaza la agenda.
- Se borra solo a los **60 días**, y al ignorar un curso.

`CampusEvent` gana un campo opcional sin índice, `inCalendar`: `true` si vino en la última lectura, `false` si se retiró, ausente si no se sabe. Sí va en las copias.

### 3. Cómo se compara (`utils/campusNews.ts`, funciones puras)
- Se compara por **actividad**: la apertura y el cierre de un cuestionario son una sola novedad.
- La **primera** importación es el punto de partida y no genera novedades.
- Lo que ya pasó no es novedad. Tampoco lo de un curso ignorado ni lo que el estudiante borró.
- Se avisa del cambio de fecha aunque el estudiante haya puesto otra a mano: su fecha **no se toca** y la tarjeta lo aclara.
- «Identificar mis materias» lee otros meses, así que solo anota cambios de fecha; nunca «nueva» ni «retirada».

### 4. «Retirada»: solo cuando se puede afirmar
Que algo falte en el calendario no siempre significa que lo quitaron: puede haber salido del periodo exportado.

| Lectura | Qué se puede decir |
|---|---|
| Mismo enlace con «recientes y próximos» | Su ventana solo avanza: si algo futuro ya vino y ahora falta, se retiró. |
| Archivo u otro periodo | Solo entre la primera y la última fecha recibidas, y en los cursos que vinieron. |
| Primera vez, otro enlace o cambio de enlace a archivo | Nada: no es el mismo calendario. |
| Calendario vacío | Nada: puede ser un fallo del campus. |

**No se borra nada de la agenda.** La ficha dice «Ya no aparece en el campus» y el estudiante decide: puede tener notas, pasos o apuntes en ese evento.

### 5. Lo no leído se junta
La bandeja dice cómo está la actividad, no cada paso: dos cambios de fecha son uno (de la primera a la última); uno que se deshace desaparece; una «Nueva» que se mueve sigue siendo «Nueva» con la fecha correcta; una retirada reemplaza lo anterior, y si vuelve antes de leerla no queda rastro.

### 6. Se dice cuándo no se actualiza solo (añadido el 22 dic 2026)
Sin el enlace (se importó un archivo, se restauró una copia o se pasó de la app anterior a la nativa), la agenda parecía conectada y al día, pero no se enteraba de nada nuevo. Le pasó al dueño.

- `campusAutoState` (`utils/campusAuto.ts`; `CampusAuto.kt` en la nativa), función pura: `unused`, `working`, `noLink`, `failing` y, solo en el navegador, `manual`.
- **`failing`** exige un fallo posterior a la última lectura correcta y más de 24 h desde ella. Un fallo suelto no se avisa: la siguiente revisión suele lograrlo. Se guarda en `lastErrorAt`, un campo opcional de la conexión (sin versión nueva de la base).
- **Dónde se ve:** la fila de Ajustes («Falta el enlace» o «Revisar», en vez de «Conectado»), Ajustes → Campus virtual, «Tu campus» en la Agenda y una tarjeta fijada en la campana, que lleva directo a pegar el enlace.
- **«Más tarde»** la esconde 14 días (`reminderHiddenUntil`); conectar el enlace la quita.
- En el navegador no se recuerda en la campana, porque allí el enlace no se puede leer: solo se explica en Ajustes y en la Agenda.

## Consecuencias
- **Positivas:** se ve qué movió el docente y cuándo; nada cambia ni se borra en silencio; la comparación se prueba sin navegador.
- **Negativas:**
  - Cada equipo tiene su bandeja: leer en el teléfono no marca leído en la PC.
  - Importar un archivo `.ics` **más viejo** que el anterior puede anotar cambios que no son reales.
  - Tras actualizar la app, las retiradas se detectan desde la **segunda** lectura: en la primera aún no se sabe qué venía antes.
- **Pendiente:** la versión nativa (Room), «todo lo importado agrupado por curso» dentro de la bandeja y el aviso del sistema en Windows cuando cambia una fecha con la ventana oculta (hoy solo avisa de lo nuevo).

## Verificación
- `npm run test:campus`: 41 pruebas, 19 de ellas de la comparación entre lecturas (`scripts/campus-novedades.test.mjs`).
- En el navegador con datos «(prueba)», ya borrados, en 320, 375 y 1366 px, con tema claro y oscuro: primera lectura sin novedades; segunda con 2 nuevas, 2 movidas y 1 retirada; repetirla no añade nada; abrir, volver, marcar, deshacer y filtrar; un fallo del campus; un evento borrado; y generar y restaurar una copia.
- Falta probarlo en Android y Windows empaquetados y con el campus real del autor.

## Relacionado
- [[ADR_019_Integracion_con_el_Campus_Virtual_iCal]]
- [[ADR_044_Campana_de_Avisos]]
