---
title: "ADR 011: Navegación de 4 pestañas y módulo Agenda (tareas, exámenes, recordatorios y días libres)"
date_created: 2026-11-21
date_modified: 2026-11-21
type: permanente
status: completado
tags: [programacion, adr, arquitectura, navegacion, material-design-3, dexie, notificaciones]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 011: Navegación de 4 pestañas y módulo Agenda

## Estado
Aprobado e implementado (después de v1.7.10.91).

---

## Contexto

- La comparación con apps similares (MyStudyLife, Power Planner, School Planner, iStudiez) mostró
  que a la agenda le faltaba lo que más usa un universitario: tareas y exámenes con fecha, un
  calendario del mes y días libres.
- La barra inferior ya tenía 5 pestañas (Horario, Materias, Profesores, Apuntes, Archivos).
  Material 3 recomienda de 3 a 5 destinos: una sexta pestaña dejaba botones angostos.
- Los avisos de clase en Android son alarmas que se repiten cada semana y no pueden saltarse un día.

## Decisión

### 1. Secciones y pestañas separadas (`shared/navigation/sections.ts`)
- **Sección** = cada vista existente. Todo el código (fichas, accesos directos, gesto de
  deslizar, botón Atrás) sigue hablando de secciones, así que no se reescribió nada.
- **Pestaña** = lo que se ve en la barra: Horario · Agenda · Materias (Materias | Profesores) ·
  Biblioteca (Apuntes | Archivos).
- Dentro de una pestaña con dos secciones, un botón segmentado M3 (`SectionSwitcher`) cambia de
  sección. Cada pestaña recuerda la última sección vista (localStorage) y muestra un aviso de una
  sola vez para quien buscaba la pestaña de antes.

### 2. Módulo `features/agenda` (feature-first + Repositorio)
- Modelo `AgendaEvent`: tarea (se marca hecha), examen (con lugar), recordatorio y día libre (puede
  abarcar varios días). Fechas como texto `YYYY-MM-DD` en hora local, sin corrimiento de zona.
- Tabla nueva `agendaEvents` en Dexie (versión 5): migración solo aditiva, no toca datos.
- `agendaRepository` + `useAgenda` (useLiveQuery), como el resto de los módulos.
- Vista: calendario del mes plegable, filtros, lista agrupada (Vencidas, Hoy, Mañana, Próximos 7
  días, Más adelante, Hechas) y, al tocar un día, sus clases del horario. En Horario, la franja
  «Próximos en tu agenda».

### 3. Avisos
- Eventos: un aviso de una sola vez (a la hora, 1 h, 1 o 2 días antes; sin hora, desde las 08:00).
- Días libres silencian los avisos de clase:
  - **PC (Electron):** los avisos semanales llevan `skipDates`; el proceso principal no avisa esos días.
  - **Android:** el día de la semana afectado se programa fecha por fecha durante 8 semanas
    (se recalcula cada día al abrir la app); los demás días siguen con la alarma semanal.
- La lógica está en funciones puras (`agendaNotifications.ts`), probadas aparte del servicio.

### 4. Datos
- El respaldo y el paso por QR incluyen la agenda. Un respaldo anterior no trae la sección y
  entonces la agenda actual se conserva. Borrar una materia conserva sus eventos, sin materia.

## Consecuencias
- ✅ Botones de la barra más anchos (4 en vez de 5) y una función central que faltaba.
- ✅ Cero cambios en los datos existentes; la navegación vieja sigue funcionando por dentro.
- ⚠️ En Android, si la app no se abre en 8 semanas, las clases del día de la semana con un día
  libre dejan de avisar hasta la próxima apertura (las demás siguen igual).
- ⚠️ Profesores, Apuntes y Archivos quedan a un toque más (selector dentro de la pestaña).

## Relacionado
- [[ADR_009_Transferencia_Local_por_QR_entre_Telefono_y_PC]]
- [[ADR_010_Accesibilidad_Tamano_de_Texto_y_Areas_Tactiles]]
