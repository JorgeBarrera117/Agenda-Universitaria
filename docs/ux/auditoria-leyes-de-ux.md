# Auditoría con 15 leyes de UX (rama `ux/leyes-de-ux`)

**Fecha:** 3 dic 2026 · **Versión revisada:** 1.7.11.15 · **Tamaños:** PC 1366 × 768 y teléfono 390 × 844.

**Revisado:** Horario, Agenda, Materias y Docentes, Biblioteca (Apuntes y Archivos), Estudio, Sala Local, Ajustes y Campus virtual. También los formularios «Nueva clase» y «Nuevo en la agenda» (PC y teléfono), los menús ⋮, los desplegables (`M3Select`) y los botones flotantes del teléfono.

**Método:** capturas de cada pantalla con datos de ejemplo, en un perfil temporal, más las mediciones de la auditoría UX: densidad de controles, Fitts, sistema de diseño, proximidad y similitud. Ojo: esas mediciones cuentan también las pestañas que la app deja montadas y ocultas (HANDOFF §7). Por eso las conclusiones salen de las capturas y del código, no de los totales.

**Respetado:** el color propio de cada área en sus botones de agregar y en el selector de sección (ADR 016 §7) es una decisión documentada. No se cambia.

## Resultado por ley

| Ley | Estado | Evidencia |
|---|---|---|
| Ley de Tesler | ✅ | La complejidad la absorbe la app: «Identificar mis materias» empareja solo; la fecha por defecto, el aviso «1 día antes» y el día de la semana ya vienen puestos. |
| Carga cognitiva | 🔧 | En Campus virtual se veían a la vez tres formas de emparejar cursos. **Cambio:** «Pegar desde el campus» queda plegado cuando el inicio de sesión está disponible. |
| Ley de proximidad | 🔧 | En Materias, el selector «En curso / Historial» estaba en la fila de las cifras (3 materias · 15 créditos · 5 bloques), lejos de las fichas que filtra. **Cambio:** ahora va justo encima del catálogo. |
| Pico y final | ✅ | Guardar muestra un aviso con «Deshacer»; los estados vacíos terminan con una acción («Añadir a la agenda»). |
| Pareto (80/20) | 🔧 | En Horario competían dos botones rellenos: «Nueva Clase» (azul) y «Compartir» (magenta). **Cambio:** «Compartir» pasa a delineado; el único relleno es la acción principal. |
| Ley de similitud | 🔧 | «Compartir» en Horario era relleno; «Compartir plan» en Materias, delineado. «Nueva Clase» iba en mayúsculas; «Nueva materia» y «Nuevo apunte», no. **Cambio:** igualados («Nueva clase», «Compartir» delineado). |
| Divulgación progresiva | ✅ 🔧 | Ya se usaba («Ajustar los tiempos a mano», «Ver actividades», Ajustes por subpáginas). Se añadió el plegado del campus. |
| Estética y usabilidad | ✅ | Tokens de color del tema, 7 tamaños de letra y 3 pesos en toda la pantalla: sistema coherente. |
| Posición serial | ✅ | Navegación: Horario primero y Ajustes al final; en el teléfono, las cinco secciones abajo y Ajustes arriba a la derecha. |
| Reconocer en vez de recordar | ✅ | Los botones de icono tienen nombre accesible y la mayoría también texto; las materias se eligen por nombre, color e ícono. |
| Ley de Parkinson | ✅ | Formularios cortos con «Guardar» siempre visible arriba; repetir semanalmente y las subtareas no obligan a nada. |
| Región común | ✅ | Tarjetas por grupo en Ajustes, en las fichas y en los formularios. (Ver «Pendientes» sobre Sala Local.) |
| Efecto por defecto | ✅ | Tipo «Tarea», aviso «1 día antes», ritmo «Clásico» y «Restaurar valores por defecto» en Estudio. |
| Paradoja del usuario activo | ✅ | Estados vacíos con la acción a mano; la explicación larga queda en textos secundarios que no hace falta leer para usar la pantalla. |
| Conexión uniforme | ✅ | Navegación y fichas con el mismo patrón en todas las secciones; los selectores de sección comparten forma. |

✅ se cumple · 🔧 corregido en esta rama.

## Cambios en esta rama
1. `ScheduleView.tsx`: «Nueva Clase» → «Nueva clase»; «Compartir» de la cabecera de PC pasa a botón delineado.
2. `SubjectsView.tsx`: el selector «Materias en curso / Historial archivado» va en su propia fila, encima del catálogo.
3. `CampusPairing.tsx`: con «Identificar mis materias» disponible (Windows y Android), «Pegar desde el campus» queda dentro de «¿No se identificó algún curso? Otras formas de emparejarlo».

## Pendientes (no se cambiaron)
- **Botones flotantes del teléfono:** en Horario, «Compartir» flota en magenta junto al botón de agregar. Va así por la cápsula de ADR 016 §7; cambiarlo requiere revisar esa decisión.
- **Sala Local:** «Pasar todos mis datos a otro dispositivo» va suelto al pie, sin tarjeta. Es discreto a propósito; se podría agrupar en una tarjeta si se quiere más región común.
- **Saludo de temporada** («¡Felices fiestas!»): ocupa el primer lugar de Horario en diciembre. Se puede cerrar por hoy; no se tocó.

## Rediseño profundo (ADR 020)
Siguiente paso tras esta auditoría: rediseñar cada apartado con las mismas leyes, por entregas en ramas borrador.
La entrega 1 (`borrador/rediseno-1-horario-agenda`) añade la cabecera común `SectionHeader`, el color de
Agenda y la regla «color del apartado = acciones, color del tema = selección». Detalle en
[ADR 020](../decisions/adr/ADR_020_Rediseno_con_Leyes_de_UX.md).
