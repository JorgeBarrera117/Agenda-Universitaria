---
title: "ADR 012: Modo estudio (Pomodoro), agenda con repeticiones y subtareas, y patrón común de fichas"
date_created: 2026-11-22
date_modified: 2026-11-22
type: permanente
status: completado
tags: [programacion, adr, arquitectura, dexie, notificaciones, ux, material-design-3]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 012: Modo estudio, agenda con repeticiones y subtareas, y patrón común de fichas

## Estado
Aprobado e implementado (después de v1.7.10.99).

---

## Contexto

- Las fichas (materia, catedrático, archivo, evento, apunte) y los formularios se veían distintos
  entre sí; la de archivo usaba colores fijos que no seguían el tema.
- Los estudiantes repiten entregas cada semana, dividen tareas en pasos y necesitan repasar con
  tiempo para los exámenes.
- Faltaba una forma de estudiar con método (bloques de concentración) y saber cuánto se estudia.

## Decisión

### 1. Patrón común de fichas y formularios (`shared/components/detail/DetailKit.tsx`)
- `DetailScreen` (encabezado: volver · título · **Editar** · ⋮), `DetailHero` (tarjeta con el
  color del elemento y las **acciones que más se usan en ese contexto**: Apuntes, Contacto, Abrir,
  Marcar como hecha, Estudiar), `DetailSection` + `DetailRow` (filas de datos).
- `FormSheet` acepta `preview`: los formularios muestran la misma tarjeta en vivo. Color e ícono se
  eligen tocando el avatar de la vista previa (`AppearancePicker`, hoja modal).
- Botones flotantes bajo el botón de agregar: color fijo por área (no dependen del tema), solo
  ícono en reposo; se extienden con su nombre al tocarlos. Posición compartida con `useBelowFabSlot`.

### 2. Agenda: repeticiones, subtareas y repaso (sin cambiar índices de Dexie)
- **Repetición = eventos reales** (uno por fecha, máx. 30) con `seriesId` compartido, en lugar de
  una regla de recurrencia. Así el calendario, los avisos y el respaldo funcionan sin cambios;
  al eliminar se ofrece «Solo esta» o toda la serie.
- `checklist` (subtareas, solo tareas) y `study` (repaso 7/3/1 días antes a las 18:00, solo
  exámenes) son campos opcionales; el respaldo los valida campo por campo.

### 3. Modo estudio (`features/study`)
- **Pestaña propia «Estudio»** (5.ª de la barra, el máximo que recomienda Material 3), en vez de un
  botón dentro de la Agenda: es una actividad independiente. Un punto verde en la pestaña indica
  una sesión en marcha. «Estudiar» en las fichas de materia y examen abre la pestaña mediante un
  evento (`agenda:study-open`), sin acoplar las fichas a la navegación de App.
- El temporizador guarda la **hora de fin**, no un contador: es correcto aunque la pantalla se
  cierre, la app pase a segundo plano o el sistema la congele. Estado en un store externo
  (`useSyncExternalStore`) persistido en localStorage; `StudyTimerHost` (siempre montado) detecta el
  fin, guarda la sesión, suena el tono y vibra.
- En Android, **notificación en curso nativa** (`StudyTimerPlugin` + `StudyTimerNotifier` +
  `StudyTimerReceiver`): cronómetro del sistema en cuenta regresiva (no se actualiza cada segundo),
  «actualización en vivo» de Android 16 y botones Pausar/Reanudar/Detener. Una alarma exacta
  termina cada fase aunque la app esté cerrada (la pausa empieza sola, con su tono). Lo que se toca
  ahí se guarda como eventos con hora y la app los aplica en orden al volver: **el estado de la app
  manda** y la notificación solo la refleja.
- **Sonidos por sección** (Horario, Agenda y Estudio: empezar, pausa, volver), sin repetir: elegir
  un tono usado lo intercambia. En Android, un canal por tono en uso (el sonido de un canal no se
  puede cambiar); en Windows cada aviso lleva su tono y lo reproduce la app.
- Tabla Dexie nueva `studySessions` (versión 6, migración sin tocar datos) e incluida en el respaldo.
- País del teléfono por **zona horaria** (America/Guayaquil → Ecuador), más fiable que el idioma.

## Consecuencias
- ✅ Todas las pantallas de consulta y edición se leen igual; menos código duplicado.
- ✅ Funciones nuevas 100 % sin conexión y dentro de las copias de seguridad.
- ⚠️ Editar un evento de una serie cambia solo esa fecha (no «toda la serie»).
- ⚠️ En escritorio y web el aviso de fin de sesión solo llega con la app abierta.
