---
title: "ADR 038: Señales de toque y registro de estudio en la versión nativa"
date_created: 2026-12-07
date_modified: 2026-12-07
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, ux, accesibilidad, pomodoro, room]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 038: Señales de toque y registro de estudio en la versión nativa

## Estado
**Aceptado.** Afecta al proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.5.49-borrador).
La app que se publica no cambia.

## Contexto
El 2026-12-07 el dueño pidió:
- que las piezas del hueco de la cabecera (Materias | Docentes, Apuntes | Archivos, los minutos de
  Estudio) lleven su color, para que se note que se pueden tocar;
- íconos en las opciones que no tenían (por ejemplo Auto, Claro y Oscuro);
- que los selectores (elegir materia, fecha u hora) se vean como menús desplegables;
- en Estudio, un registro detallado de cada uso del Pomodoro: día, hora y materia (o sin materia).

A mitad del trabajo añadió una condición: **nada de estilos «neón»**. Los bordes de color brillante
que se probaron primero desentonaban; todo debe seguir el papel y la tinta de la app.

## Decisión
1. **Piezas de sección con su color de área** (`ui/SectionChrome.kt`):
   - la elegida va rellena de su color (`AreaColor`) con el nombre en blanco;
   - la otra usa el papel de la cabecera con un tinte leve (10–12 %) y el ícono en su color, sin borde;
   - `NotchSegmented` (Semana | Día) acepta un color: el del Horario;
   - `NotchPiece` acepta `onClick`: con él lleva el ícono en el color del área y una flecha `›`.
     En la Agenda, «Hoy» vuelve al día de hoy. En Estudio, los minutos abren el registro;
   - se añade `AreaColor.Study` (rojo tomate, `#C62828`), porque la web no tiene color para Estudio;
   - `areaInk` aclara un poco el color del área en el tema oscuro (30 % hacia blanco) para que se lea.
2. **Íconos en todas las opciones de `SegmentedChoice`:** recibe `icon: (T) -> ImageVector?`. Con más
   de tres opciones, el ícono va encima del nombre. La elección se anima con `animateColorAsState`.
   Se pusieron íconos en las 17 llamadas: tema, tipo de evento, repetición, modalidad, vista del Horario,
   días visibles, calidad de fotos, ritmo del Pomodoro, importar, Sala Local, archivo o enlace, etc.
3. **Selectores con forma de menú desplegable:** `PickerRow` (materia, fecha, hora, unos 18 usos)
   tiene ahora:
   - el relleno de los campos de la app (`surfaceContainerHigh`) con un borde discreto (`outlineVariant`);
   - el ícono en una pastilla;
   - una flecha `⌄` en un círculo al final;
   - el rol `DropdownList` para los lectores de pantalla;
   - un leve hundimiento al tocarlo.
   El selector de materia del campus sigue el mismo patrón.
4. **Registro de estudio** (`features/study/StudyLog.kt`):
   - lista cada `StudySession` agrupada por día local, con la hora de inicio, la materia (o
     «Sin materia») y los minutos;
   - periodos Semana, Mes y Todo, y un resumen: tiempo total, sesiones, promedio, la más larga y días
     estudiados;
   - filtro por materia con chips del color de cada materia y sus minutos en el periodo;
   - tocar una sesión abre un menú para borrarla, con «Deshacer»;
   - nuevo `deleteSession` en el DAO (una consulta `DELETE`). **No cambia el esquema** de Room;
   - se abre desde la pieza de minutos de la cabecera o con «Registro de sesiones» en la tarjeta de la
     semana. Ocupa toda la pantalla (`onFullScreen`) y Atrás la cierra.

## Consecuencias
- Las secciones, selectores y piezas que se pueden tocar se distinguen sin romper el estilo Suave.
- El registro solo muestra lo que ya se guardaba: la base no guarda si la sesión terminó o se cortó.
  Por eso se muestra la hora de inicio y los minutos de concentración, no una hora de fin, que con
  pausas sería falsa.
- Borrar una sesión resta sus minutos de todas las estadísticas, también de la tarjeta de la semana.

## Alternativas descartadas
- **Bordes de color brillante en las piezas y los selectores:** el dueño los vio como «neón».
- **Guardar más datos por sesión (fin, completada):** cambiaría el esquema de Room y el de las copias,
  compartido con la app actual. No hace falta para lo pedido.
- **Mostrar el registro en un diálogo:** con muchas sesiones queda apretado. Una página propia permite
  filtros y desplazamiento.
