---
title: "ADR 047: Completar exámenes y recordatorios, y contrato único de límites"
date_created: 2026-12-19
date_modified: 2026-12-19
type: permanente
status: aceptado
tags: [programacion, adr, agenda, mcp, copias, ux]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 047: Completar exámenes y recordatorios, y contrato único de límites

## Estado
**Aceptado (2026-12-19)**: unido a `main` en la PWA; en la nativa, en la 0.5.124-borrador. Publicado en la 1.7.11.32.

## Contexto
- Solo las tareas se podían marcar como hechas. Un examen ya rendido o un recordatorio ya atendido seguía en «Próximos en tu agenda», en los widgets y en los avisos hasta que pasaba el día.
- Cada parte tenía sus propios límites. El MCP aceptaba notas de 2000 caracteres y lugares de 200; el formulario y la restauración de copias, 1000 y 80. Al restaurar una copia se recortaba lo que sobraba. Un `.agevent` recibido puede traer notas de 4000.

## Decisión
### Completar
- Se completan **tarea, examen, lección, foro y recordatorio**. Un cumpleaños y un día libre solo pasan.
- Se usa el campo `done`, que ya existía: no cambia el esquema de Dexie ni el de Room.
- Mismo botón que en las tareas, con la palabra de cada tipo (`agendaCompletion.ts`): Hecha, Rendido, Hecha, Hecho, Listo.
- Lo completado deja de avisar, incluidos los avisos de repaso del examen, y sale de Próximos, los widgets y la ficha de la materia. Queda en «Hechas y pasadas», con «Deshacer» en el aviso.
- **«Vencida» sigue siendo solo de las tareas.** Un examen pasado sin marcar dice «Ya pasó».
- Un recordatorio de **cada año** vuelve a quedar pendiente cuando su fecha pasa al año siguiente.
- `done` se guarda siempre en las tareas (sí o no). En lo demás, solo cuando está completado.

### Límites
- `AGENDA_LIMITS` (`features/agenda/types`): título 140, lugar 200, notas 4000, 40 pasos de 160.
- Lo usan el formulario, el repositorio, la restauración de copias y el MCP. Se eligió el valor más amplio de los que ya se aceptaban, para no recortar nada guardado.
- `electron/mcpProtocol.cjs` no puede importar de `src`: `npm run test:agenda` comprueba que anuncie los mismos números.
- El formato `.agevent` conserva su título y lugar de 120: lo leen versiones ya instaladas.

## Consecuencias
- Una versión anterior que restaure una copia nueva descarta el `done` de los exámenes y recordatorios, y recorta las notas a 1000.
- La herramienta `marcar_tarea_hecha` del MCP conserva su nombre, para no romper los clientes configurados, y acepta los cinco tipos.
