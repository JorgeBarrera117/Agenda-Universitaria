---
title: "ADR 028: Copias automáticas y recordatorio de copia en la versión nativa"
date_created: 2026-12-06
date_modified: 2026-12-06
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, copias, mediastore]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 028: Copias automáticas y recordatorio de copia en la versión nativa

## Estado
**Aceptado** como paso A15 del plan de migración (`docs/plan-migracion.md` de la nativa). Afecta solo
al proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.5.15-borrador). La app que se
publica no cambia.

## Contexto
- Todo vive solo en el teléfono. Si se pierde o se borra la app sin una copia, se pierde el semestre.
- La web (`backupScheduleService.ts`) resuelve esto con dos piezas:
  - una copia automática semanal donde se puede guardar sin preguntar (Android: Descargas; Windows:
    Documentos);
  - un recordatorio si pasan 14 días sin copia, como mucho cada 3 días.
- La web guarda las fechas en `localStorage`. La nativa no tiene `localStorage`; sus ajustes viven en
  una fila de Room (`appSettings`), que viaja en la copia completa.

## Decisión
1. **La lógica es común** (`features/settings/BackupSchedule.kt`): `checkBackup()` decide entre
   «copia automática», «recordar» o nada, con los mismos plazos de la web (7, 14 y 3 días) y solo si
   hay materias, horario o apuntes.
2. **Las fechas van en los ajustes, pero no viajan.** `lastBackupAt` ya era solo de la nativa; se suman
   `backupFirstSeenAt` y `backupReminderShownAt`. `forBackup()` quita las tres antes de exportar, y al
   importar se ignoran. Los interruptores (`autoBackupEnabled`, `backupReminderEnabled`) sí viajan, con
   los nombres de la web.
3. **La copia automática va a Descargas con MediaStore** (Android 10+). No pide permisos y el archivo
   queda visible para el estudiante. En Android 9 o anterior haría falta el permiso de almacenamiento,
   así que ahí solo hay recordatorio (`canAutoBackup = false`), como la web en el navegador.
4. **Se comprueba al abrir la app**, 6 segundos después (como la web), no con un trabajo en segundo
   plano. Guarda la copia que el estudiante eligió (`backupScope`: completa o solo datos).
5. **El recordatorio es el de la web**: «¿Hacemos una copia de seguridad?», con «Más tarde» y «Hacer
   una copia», que abre Ajustes directo en «Datos y copias».

## Consecuencias
- **A favor:** el mismo comportamiento que la app actual, probado en el emulador: el recordatorio
  aparece con 16 días sin copia y la copia automática deja el archivo en Descargas.
- **En contra:** si el estudiante no abre la app, no hay copia. Una copia en Descargas no protege si se
  pierde el teléfono: sigue siendo útil compartirla (WhatsApp, Drive).
- **Pendiente:** Windows (fase D) guardará en Documentos › Agenda Universitaria › Respaldos.

## Alternativas descartadas
- **WorkManager semanal.** Copiaría aunque la app no se abra, pero añade una dependencia y un trabajo
  en segundo plano que la web no tiene; se puede sumar más adelante.
- **Guardar las fechas en SharedPreferences.** Separaría parte del estado de los ajustes de Room; con
  la lista de claves propias el resultado es el mismo y todo queda en un lugar.
- **Guardar en la carpeta privada de la app.** No sirve de copia: se borra junto con la app.
