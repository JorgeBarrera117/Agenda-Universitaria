---
title: "ADR 043: Varios avisos y más repeticiones en la Agenda"
date_created: 2026-12-16
date_modified: 2026-12-16
type: permanente
status: propuesto
tags: [programacion, adr, agenda, notificaciones, recordatorios, repeticion, compatibilidad, copias]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 043: Varios avisos y más repeticiones en la Agenda

## Estado
**Propuesto (2026-12-16)**, en la rama `borrador/agenda-avisos`. Solo la PWA (web, Android y Windows); la versión nativa todavía no lo tiene.

## Contexto
El dueño pidió poder configurar los recordatorios de los eventos: cuándo avisar, que avise cada día hasta la entrega y con qué frecuencia se repite un evento («tarea, recordatorio, cumpleaños, etc.»).

Lo que había:
- Un solo aviso por evento (`remind`): a la hora, 1 hora, 1 día o 2 días antes. Los exámenes, además, avisos de repaso.
- «Se repite» solo al crear, cada semana o cada 2 semanas, hasta 30 fechas (eventos reales unidos por `seriesId`).
- Los cumpleaños no se repetían.

Restricciones:
- `remind` lo leen las versiones anteriores de la PWA y la versión nativa (`REMINDER_LEADS`, `AGENDA_LEAD_MINUTES`). Un valor nuevo ahí podría romperlas o dejarlas sin aviso.
- La nativa ignora las claves que no conoce (`ignoreUnknownKeys`). La PWA, al restaurar una copia, solo conserva los campos que valida.
- Muchas partes leen la tabla directamente (agenda, widgets, contadores, avisos, MCP, copias).

## Decisión

### 1. Varios avisos a la vez
- Nuevos plazos: 15 y 30 minutos, 3 horas, 3 días y 1 semana, además de los de siempre. Hasta 5 a la vez.
- **Campo nuevo `reminders`** con la lista completa. `remind` se sigue guardando con el aviso «clásico» compatible: el primero de la lista que entienden las versiones anteriores o, si no hay ninguno, el más parecido que avise **antes** (15 o 30 min → 1 hora; 3 horas → 1 día; 3 días o 1 semana → 2 días).
- **Regla de lectura** (`eventAlertLeads`): `reminders` manda solo mientras `remind` siga siendo su versión compatible. Si otra versión, la nativa o el MCP cambiaron `remind`, gana ese cambio y la lista se ignora. Así nunca suena un aviso que el estudiante quitó en otro lado.
- Con un solo aviso clásico no se guarda `reminders`: el evento queda igual que antes.

### 2. Aviso en un día y hora concretos
- Campo `remindAt`: hasta 3 momentos `"YYYY-MM-DDTHH:mm"` en hora local, validados (un 30 de febrero se descarta).
- No se copian a una repetición: cada fecha tendría el mismo momento.

### 3. «Avisarme cada día»
- Campo `dailyReminder: { days, time }`: desde 2, 3, 5, 7 o 14 días antes hasta el día del evento, a la hora elegida (19:00 al activarlo).
- El día del evento solo avisa si esa hora es antes del evento.
- Una tarea marcada como hecha deja de avisar (igual que los demás avisos).

### 4. Más formas de repetir
- Al crear: cada día, cada semana, cada 2 semanas o cada mes, hasta 30 fechas, como antes con eventos reales y `seriesId`. «Cada mes» conserva el día y usa el último del mes si no existe (31 ene → 28 feb → 31 mar).
- **Cada año** (campo `yearly`), solo para cumpleaños y recordatorios, y se puede cambiar al editar. Un cumpleaños nuevo empieza con «Cada año».
  - No crea copias: **la fecha guardada avanza sola** al año siguiente cuando pasa (`rollYearly`, al abrir la app y a medianoche). Así la agenda, los widgets, las copias y la versión nativa ven la fecha correcta sin cambios en cada sitio.
  - Mientras tanto, los avisos ya usan la fecha del próximo año (`effectiveDate`).
  - Un 29 de febrero cae el 28 en los años que no son bisiestos.

### 5. Notificaciones
- `alertMoments` reúne todos los momentos futuros de un evento y quita los que caen en el mismo minuto.
- El primer aviso conserva el id de notificación de siempre; los demás usan un id derivado de `evento:tipo:clave`.
- El máximo de avisos de la agenda programados a la vez sube de 100 a 150 (los más cercanos). Android admite unos 500 en total.

### 6. Copias y transferencias
`parseAgendaEvents` valida y conserva `reminders`, `remindAt`, `dailyReminder` y `yearly`. Un respaldo de una versión anterior no los tiene y el evento queda con su `remind`.

## Consecuencias
- Positivas: el estudiante elige cuántos avisos quiere y cuándo; las entregas pueden avisar cada día; los cumpleaños no hay que crearlos cada año.
- Una versión anterior o la nativa ven un solo aviso (el compatible) y no avisan cada día. No se rompen.
- Editar un evento en la nativa y volver a la PWA puede dejar solo el aviso de la nativa: es a propósito (regla de lectura).
- El MCP todavía crea y cambia solo el aviso clásico.

## Alternativas descartadas
- **Poner los valores nuevos en `remind`:** la nativa y las versiones anteriores no los conocen.
- **Cumpleaños con copias para varios años:** llena la agenda y hay que decidir hasta cuándo.
- **Mostrar las fechas anuales sin moverlas (solo en pantalla):** habría que cambiar cada lugar que lee la tabla; los widgets nativos y la versión nativa no lo verían.
- **Repetición sin fin («regla» tipo calendario) para todo:** cambia cómo se marca «hecha» una tarea de una fecha concreta. Se deja para más adelante si hace falta.

## Pruebas
`npm run test:agenda` (11 pruebas con datos inventados): compatibilidad de `remind`, momentos de aviso, aviso diario, valores inválidos, repeticiones por día, semana y mes, fechas anuales y el servicio de avisos.

## Relacionado
- [[ADR_019_Integracion_con_el_Campus_Virtual_iCal]] (las actividades del campus siguen creándose con el aviso clásico)
