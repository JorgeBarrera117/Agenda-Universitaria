# Bitácora de mejoras continuas

Bucle pedido por el dueño el 14 de diciembre de 2026: buscar errores de todo tipo, arreglarlos y anotarlos hasta llegar al 95 % del límite de uso de 5 horas.

- **Rama:** `borrador/escritorio-simetria` (sin subir).
- **Datos:** los de ejemplo del navegador de pruebas; nunca los reales.
- **Comprobaciones de cada arreglo:**
  - `npx tsc -b --noEmit`;
  - lint con los mismos 16 avisos;
  - `npm run build`;
  - prueba en el navegador a 412 px (teléfono) y 1440 px (PC).

Cada entrada dice **qué se encontró** (con la medida o el mensaje), **qué se hizo** y **el commit**.

## Registro

### 1 · Botones que costaba acertar con el dedo (toda la app)

- **Qué se encontró:** a 412 px (teléfono), en 8 de las 11 subpantallas de Ajustes había botones con la zona para tocar por debajo de 44 px:
  - los selectores de opciones («Claro / Oscuro / Auto», «Lun - Vie»…) medían 109 × 40;
  - los interruptores, 52 × 32;
  - «Probar aviso» y «Conceder», 40 de alto;
  - «Elegir archivo .ics», 28 de alto.
  - Al tocar a 21 px del centro, solo 2 de 4 toques llegaban al botón. La regla de accesibilidad pide 44 × 44 (WCAG 2.5.8 y la guía de Apple).
- **Qué se hizo:** sin cambiar el tamaño que se ve, cada botón recibe una zona invisible que llega a 44 px (`hit-44`):
  - el componente `Button` la lleva siempre, salvo cuando se coloca por su cuenta (`absolute`, `fixed`, `sticky`);
  - también los selectores (`SegmentedControl`), los interruptores (`M3Switch`), 27 botones sueltos de 20 archivos y 5 estilos guardados en constantes (perfil, editor de apuntes, MCP, registro de estudio).
  - Comprobado que las tarjetas que se tocan enteras siguen funcionando: usan botones normales, no `Button`.
- **Resultado:** 4 de 4 toques en todas las subpantallas de Ajustes. El «Guardar» del perfil aparecía en la lista solo porque está desactivado mientras no hay cambios.
- **Commit:** ver abajo (`fix(ui): zona táctil de 44 px…`).

### 2 · Segunda pasada de zona táctil: 87 botones que la primera no vio

- **Qué se encontró:** en la Agenda, «Volver a todos los pendientes» y el círculo para marcar una tarea como hecha medían 40 × 40. Al tocar a 21 px del centro, ningún toque de 4 acertaba. El script de la entrada 1 cortaba la etiqueta `<button` en el `>` de `onClick={() => …}`, así que se saltaba todos los botones que tienen la acción antes de la clase.
- **Qué se hizo:**
  - el script ahora lee la etiqueta respetando las llaves;
  - hit-44 añadido a 87 botones de 39 archivos (editor de apuntes, bloqueo con PIN, formularios, selectores de fecha y hora, recortar foto, etc.);
  - se excluyen los que ya se colocan por su cuenta (`absolute`, `relative`…) o que dibujan con `before:` / `after:`.
- **Comprobado:**
  - ninguna barra que se desplaza de lado ganó un desplazamiento vertical, en el teléfono ni en PC (5 apartados más el editor);
  - en PC ninguna página se desborda a lo ancho.
- **Commit:** `fix(ui): segunda pasada de zona táctil…`

### 3 · El foco se perdía al cerrar un diálogo abierto desde ⋮

- **Qué se encontró:** en la ficha de una tarea, ⋮ → «Eliminar» abre el diálogo de confirmación. Al cerrarlo con Esc o «Cancelar», el foco caía en `BODY`. Con teclado o lector de pantalla había que empezar desde arriba de la página (WCAG 2.4.3).
  - La causa: `Modal` devuelve el foco al elemento que lo tenía al abrirse, pero ese era la opción del menú, que ya no existía.
- **Qué se hizo:** `M3KebabMenu` devuelve el foco a su botón ⋮ antes de ejecutar la opción y al cerrarse con Esc. Así vale para todos los menús ⋮ de la app.
- **Comprobado:**
  - ⋮ → Eliminar → Esc deja el foco en «Más opciones»;
  - la tarea «(prueba)» se creó, se abrió y se borró (solo queda el aviso «se eliminó»);
  - la validación del título vacío marca el campo, muestra «Escribe un título.» y pone el cursor en él.
- **Queda (menor):** después de borrar, la ficha desaparece y el foco cae en la página. Lo correcto sería llevarlo a la lista.
- **Commit:** `fix(a11y): el foco vuelve al ⋮…`

