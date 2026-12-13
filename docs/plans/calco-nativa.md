# Plan: la PWA con el aspecto de la versión nativa

Pedido del dueño (2026-12-13): «que la PWA y todas sus opciones se vean como en la app nativa en todos
los aspectos en todos los apartados».

- **Rama:** `borrador/calco-nativa` (sale de `borrador/iconos-filtros`). Pasa a `main` solo con el OK del dueño.
- **Referencia:** el código de la nativa en `E:\proyectos\Agenda-Universitaria-Nativa` (cada pieza de
  Compose dice en su comentario de qué componente de la web salió) y capturas del teléfono de prueba
  (Galaxy A20s, serie `R9TMB08LL4J`; ver `tools/telefono.sh` de la nativa).
- **Qué no cambia:** el editor de apuntes tipo Word, porque la nativa lo toma de la PWA (isla, ADR 024).
  Tampoco los datos ni el esquema de Dexie.

## Método, sección por sección

1. Capturar la misma pantalla en la PWA (Navegador a 412 × 890) y en la nativa con los mismos datos de prueba.
2. Anotar aquí las diferencias de forma, tamaño, color, íconos y textos.
3. Copiar la pieza de Compose a React usando los tokens `var(--color-md-…)`, sin colores fijos.
4. Probar en el teléfono (412 px), en la tableta (768–1100 px) y en la PC.
5. Pasar `tsc`, `lint` (sin avisos nuevos) y `build`.
6. Hacer un commit por pieza.

## Estado

| # | Pieza | Estado |
|---|---|---|
| 1 | Barra de arriba y barra de abajo | **Iguales.** La nativa copia la web, con las mismas opciones (cápsula flotante o acoplada, botón de crear dentro o flotante). |
| 2 | Cabecera de Materias y Biblioteca: pestañas de navegador; la activa se une a la cabecera y no se repite el título | **Hecho** (`78f0aa9`, `SectionBrowserTabs`) |
| 3 | Biblioteca, barra de búsqueda: campo rectangular, «Ordenar» y vista como botones cuadrados, píldoras de filtro como `FilterPill` (también en Archivos; la píldora es común, así que Agenda y Ajustes también cambian) | **Hecho** |
| 4 | Biblioteca, tarjeta de apunte de la cuadrícula: la materia arriba, título de 16 px, caja gris con el extracto, etiquetas y fecha con reloj; sin lomo de color. **Falta** la vista en lista | **Hecho** |
| 5 | Materias, tarjeta de materia: sin lomo, ícono de 44 px, nombre de 17 px, aula y créditos en pastillas, «Próxima clase». **El dueño eligió conservar** el docente, el aula, «1 apunte» y «Tomar apunte» | **Hecho** |
| 6 | Horario, tarjeta de la jornada: hora en negrita junto al aula y el docente debajo, en líneas con ícono (no en pastillas); título de 17 px; «⏱ Mañana 08:00» | **Hecho** |
| 7 | Agenda: «Hoy» siempre arriba, con su tarjeta («Hoy, domingo 13 de diciembre · N clases · M en la agenda») y las clases del día junto a sus eventos; fila de clase como `ClassRow` (también en el día elegido). «Esta semana» ya era igual | **Hecho** |
| 8 | Estudio: «Ritmo» plegado con su resumen, como `RhythmCard`; dentro, «Personalizar ritmo» con los tiempos, los interruptores y «Restaurar». El temporizador, «Tu ciclo» y «Esta semana» ya eran iguales | **Hecho** |
| 9 | Ajustes, página principal: ya era casi igual. Las filas toman `SettingsRow` de la nativa: ícono en cuadrado redondeado de 36 px, título de 15 px, ayuda de 13 px y valores en cápsula. Subpáginas: el bloque común `SettingsPaperBlock` toma `PaperBlock` de la nativa (ícono en cuadrado de 36 px, título de 16 px, ayuda de 13 px, radio de 24 px). El resto ya venía de la web. Revisadas General y Apariencia | **Hecho** |
| 10 | Ventanas y menús: los avisos cortos (`ConfirmDialog`) van centrados como tarjeta también en el teléfono, como `AppAlertDialog` (radio de 24 px, fondo de tarjeta, texto de 15 px, sin franja en los botones). Los menús ⋮ ya eran `AppMenu`; solo la letra queda en 15 px en todos los tamaños. Los formularios siguen como hoja desde abajo | **Hecho** |

## Diferencias ya vistas (PWA → nativa)

**3. Búsqueda en Biblioteca** (`LibraryScreen.kt`)

- El campo es un rectángulo redondeado, no una píldora, y dice «Buscar o #etiqueta».
- Ordenar es un botón cuadrado redondeado con solo el ícono: sin flecha y sin «Modificación».
- La vista en lista también es un botón cuadrado redondeado, no un círculo.
- Filtros:
  - el chip elegido es claro, con una ✓ al final («Todos (8) ✓»), no oscuro;
  - los chips de materia llevan un cuadrito del color de la materia con su ícono.

**4. Tarjeta de apunte** (`LibraryScreen.kt`, `NoteCard`)

- No lleva la franja de color arriba.
- Arriba va una fila con la materia (cuadrito de color, ícono y nombre) y el menú ⋮.
- Debajo, el título en negrita y una caja gris con la vista previa.
- Las etiquetas van como chips (`#prueba`, `#tema de examen`).
- Abajo, la fecha con un ícono de reloj. No hay pie con un punto y la materia.

**5. Tarjeta de materia** (`CoursesScreen.kt`, `SubjectCard`)

- No lleva la franja de color arriba.
- Cabecera: ícono en un cuadrado de 40 dp del color de la materia, el nombre, el código debajo y una flecha › a la derecha.
- Un chip de créditos («4 créditos»).
- Los días van en círculos: rellenos con el color de la materia los días con clase, grises los demás, y hoy con contorno.
- Abajo, «Próxima clase: lun 08:00».
- La nativa no muestra «1 apunte» ni «Tomar apunte» en la tarjeta. **Decisión del dueño (2026-12-13): la PWA los conserva.**
- La cabecera de Materias en la nativa trae «Importar»; la PWA trae «Compartir ▾». Esto es una diferencia de funciones: no tocarla sin preguntar.

**6. Horario** (`ui/ScheduleScreen.kt`)

- La nativa muestra «Clase en curso · 3 de 4 completadas» con una barra de segmentos.
- Debajo, la tarjeta oscura «EN CURSO» con la materia, la hora, el aula y el progreso («27 % · faltan 1 h 27 min»).
- Falta comparar con la «Resumen de la jornada» de la PWA usando los mismos datos.

**7. Agenda** (`AgendaScreen.kt`)

- Cada evento lleva a la izquierda una pastilla con la fecha («HOY 13»).
- A su lado, una tarjeta con el tipo en versalitas, el título y la hora y el aula.
- Filtros: Todo, Tareas, Exámenes, Recordatorios, Lecciones, Foros y Cumpleaños.
- Tarjeta «Esta semana: 0 / 1 tarea hecha».

**9. Ajustes** (`SettingsScreen.kt`)

- Tarjeta oscura «Personaliza tu perfil».
- Grupos «TU SEMESTRE», «PERSONALIZAR» y «DATOS Y SEGURIDAD».
- Cada fila lleva un ícono, el título, una línea de ayuda, el valor a la derecha («Lun - Vie», «Activas», «24 h», «720p», «0.2 MB») y una flecha ›.

## Datos de prueba

Para capturar con los mismos datos en las dos apps, usa una copia JSON sintética con todo marcado
«(prueba)». La entrada del 2026-12-13 de la bitácora nativa explica cómo importarla en el Galaxy.
En el navegador, usa un perfil temporal; nunca los datos reales del dueño.

- 4b. Apuntes, vista en lista: una tarjeta por apunte como `NoteCard` de la nativa. **Hecho**.
