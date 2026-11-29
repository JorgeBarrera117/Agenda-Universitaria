---
title: "ADR 007: Diseño Responsivo Multi-Resolución, Optimización de Densidad y Orientación Landscape"
date_created: 2026-10-16
date_modified: 2026-10-16
type: permanente
status: completado
tags: [programacion, adr, arquitectura, ui, ux, responsive, mobile, desktop]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 007: Diseño Responsivo Multi-Resolución, Optimización de Densidad y Orientación Landscape

## Estado
Aprobado e Implementado (v1.5.8)

---

## Contexto y Problemática

La aplicación [[Agenda-Universitaria]] fue concebida como una PWA multiplataforma de alto rendimiento, orientada a estudiantes universitarios que alternan diariamente entre dispositivos móviles (teléfonos inteligentes Android e iOS) y computadoras portátiles o de escritorio en aulas, laboratorios y bibliotecas.

Durante las pruebas de ergonomía y usabilidad en entornos reales de campus universitario, se identificaron tres cuellos de botella severos en la interfaz del visualizador de horarios (`ScheduleView.tsx`):

### 1. Cuello de Botella Horizontal en Laptops de 1366x768 (Estrangulamiento de Columnas a ~180px)
La resolución de pantalla **1366 × 768 píxeles** (HD estándar) representa el formato más utilizado a nivel global en computadoras portátiles de gama económica, laptops institucionales de laboratorios universitarios y equipos de estudio de los alumnos. 

En la vista semanal de horario académico (distribución de 7 días: Lunes a Domingo, o 6 días: Lunes a Sábado), el contenedor principal debe dividir el ancho útil de la pantalla (típicamente ~1300px descontando scrollbars y márgenes del sistema) en 6 o 7 columnas concurrentes, resultando en un ancho promedio por columna de **aproximadamente 170px a 185px**.

En la implementación previa, la tarjeta individual de clase (`ScheduleCard`) implementaba una partición horizontal interna en dos subcolumnas:
* **Subcolumna Izquierda (Información):** Ícono de la materia, código de asignatura, nombre completo de la materia, aula física, catedrático y rango horario.
* **Subcolumna Derecha (Acciones):** Una columna vertical dedicada con tres botones circulares de acción (`Button variant="action-*"`: Tomar Apunte, Editar Clase, Eliminar Clase), que consumían entre 36px y 44px de ancho físico directo.

```
┌─────────────────────────────────────────────────────────────────┐
│ TARJETA ANTERIOR EN COLUMNA DE 180px: ESTRANGULAMIENTO SEVERO   │
├──────────────────────────────────────────┬──────────────────────┤
│ [Icono] MAT-101                          │  (O) Tomar Apunte    │
│                                          │                      │
│ Estructuras                              │  (O) Editar Clase    │
│ de Datos                                 │                      │
│ y                                        │  (O) Eliminar Clase  │
│ Algoritmos                               │                      │
│ II                                       │                      │
│                                          │  [Columna derecha de │
│ 07:00 - 09:00 | Lab 3                    │   acciones roba 44px]│
│ Prof. Carlos Mendoza                     │                      │
│                                          │                      │
│ [Ancho útil de texto: apenas ~125px!]    │                      │
└──────────────────────────────────────────┴──────────────────────┘
```

> [!WARNING] El Síntoma Visual
> Al restar los paddings internos de la tarjeta (`p-3`, 12px a cada lado = 24px) y el espacio reservado para la columna de botones (44px), el área efectiva disponible para el título de la materia se reducía a escasos **110px - 125px**. 
> Nombres comunes de asignaturas universitarias (e.g., *"Arquitectura de Software y Sistemas Distribuidos"*, *"Estructuras de Datos y Algoritmos II"*, *"Formulación y Evaluación de Proyectos"*) se partían grotescamente en **4 a 5 líneas verticales**. Cada tarjeta se inflaba a más de 220px de altura, provocando un desalineamiento visual caótico y una fatiga cognitiva inmediata.

---

### 2. Cuello de Botella Vertical en Viewports de 768px (El Síndrome del "Scroll Fatigue")
En una pantalla de 768px de alto, la altura vertical efectiva para el contenido web ("viewport height") se encuentra severamente limitada por el entorno del sistema operativo:
* Barra de tareas de Windows: ~48px.
* Barra de pestañas, barra de direcciones URL y marcadores del navegador: ~85px - 110px.
* **Altura vertical neta disponible para la aplicación:** apenas **~600px a 620px**.

En la disposición anterior, el espacio vertical disponible se consumía antes de llegar a la primera fila de clases:
1. Barra de navegación superior fija (`Navbar`): consumía **72px** (`h-18`).
2. Centro de Control en Vivo (*Active / Next Class Card*): consumía **~145px** debido a paddings amplios (`p-5`), fuentes grandes (`text-2xl`) y botones sobredimensionados.
3. Selector de días de Lunes a Domingo (*Segmented Control*): consumía **~85px** verticales.

> [!IMPORTANT] Inconsistencia Arquitectónica del Selector de Días
> En la **vista semanal** de escritorio, el selector de días de Lunes a Domingo era **100% redundante**: las columnas de toda la semana ya se encontraban renderizadas en paralelo frente a los ojos del usuario. Mantener ese selector consumía 85px verticales de oro sin aportar ningún valor funcional, obligando al usuario a desplazarse verticalmente de forma constante solo para ver el inicio de su jornada.

---

### 3. Crisis de Usabilidad en Teléfonos Móviles en Modo Horizontal (Landscape)
Cuando un estudiante rota su teléfono móvil a orientación horizontal (por ejemplo, al apoyarlo en un atril de clase, utilizar un teclado Bluetooth externo o revisar su horario en el escritorio), el viewport experimenta una inversión drástica de relación de aspecto:
* Resolución vertical típica en landscape: **entre 360px y 412px**.
* Con un `Navbar` rígido de 64px a 72px y una barra de pestañas inferior fija (`BottomNav`) de 68px a 75px, **más de 145px (el 40% de toda la pantalla vertical)** quedaban secuestrados permanentemente por barras fijas de navegación.
* La ventana visible útil para el horario o las notas quedaba reducida a una estrecha ranura de ~200px, tornando la experiencia frustrante y prácticamente inutilizable.

---

## Opciones Consideradas

### Opción A: Ocultar los botones de acción bajo un menú desplegable contextual (Kebab Menu `...`)
* **Descripción:** Reemplazar los tres botones de acción por un solo botón de tres puntos que abra un popover / dropdown con las opciones de apunte, edición y borrado.
* **Desventajas:**
  * Introduce **fricción por doble clic** (*click fatigue*): Para una de las tareas más críticas de la app (tomar apuntes rápidos al ingresar al aula o editar un bloque lectivo), el estudiante tendría que presionar el menú y luego apuntar a la opción.
  * Los menús flotantes absolutos dentro de contenedores con `overflow-x-auto` o `overflow-hidden` generan problemas de *clipping* y requieren portales de React complejos (`createPortal`).

### Opción B: Truncar agresivamente el nombre de la materia en una sola línea (`truncate`)
* **Descripción:** Forzar `text-ellipsis` en una sola línea de texto para que el título nunca crezca verticalmente.
* **Desventajas:**
  * En columnas de 125px, materias como *"Cálculo Diferencial e Integral"*, *"Cálculo Vectorial"* y *"Cálculo de Probabilidades"* se truncarían indistintamente como *"Cálculo..."*, impidiendo que el estudiante reconozca cuál es su materia sin hacer clic en cada una. Inaceptable a nivel de diseño instruccional universitario.

### Opción C: Forzar exclusivamente la vista diaria en resoluciones menores a 1440px
* **Descripción:** Inhabilitar la cuadrícula semanal completa en pantallas de 1366x768 y forzar al usuario a ver un día a la vez.
* **Desventajas:**
  * Destruye la propuesta de valor principal de la aplicación en computadoras portátiles: la visión holística de la semana académica para planificar entregas y sesiones de estudio.

### Opción D: Reestructuración Ergonómica Integral Multi-Resolución y Adaptación Landscape (Elegida)
* **Descripción:** Abordar el problema mediante un rediseño holístico de densidad de interfaz, economía vertical y reorganización geométrica de los componentes sin suprimir ninguna funcionalidad ni añadir clics innecesarios:
  1. **Reubicación de botones de acción en la cabecera superior derecha** de la tarjeta (`flex items-center justify-between`), adoptando un tamaño atómico ultra-compacto (`icon-xs`: 24x24px / 28x28px).
  2. **Liberación del 100% del ancho horizontal** de la tarjeta para el título de la asignatura, permitiendo hasta 2 líneas limpias (`line-clamp-2`).
  3. **Ocultación condicional del selector de días redundante** en la vista semanal de pantallas desktop (`hidden sm:grid` en el contenedor y `viewMode === 'weekly' ? 'block sm:hidden' : 'block'`).
  4. **Compactación del Centro de Control en Vivo** a una barra de estado delgada de alta densidad con layout horizontal flexible.
  5. **Adaptación de altura para modo horizontal (`landscape:*`)** en `Navbar` y `BottomNav`, reduciendo drásticamente la huella vertical en dispositivos rotados.
  6. **Contención de cuadrícula semanal con scroll suave** (`min-w-[1260px]` / `custom-scrollbar`) para garantizar anchos mínimos de columna en monitores con escalado alto.

---

## Decisión

Se aprueba formalmente la adopción de la **Opción D: Reestructuración Ergonómica Integral Multi-Resolución y Adaptación Landscape**.

Esta decisión se materializa a través de 6 intervenciones arquitectónicas y de diseño de componentes:

### 1. Reorganización Geométrica de la Tarjeta de Clase (`ScheduleCard`)
Se erradica la división en subcolumnas horizontales (izquierda información, derecha acciones). En su lugar, se adopta un flujo vertical puro estructurado en 4 capas semánticas:

```mermaid
flowchart TD
    subgraph TarjetaAnterior ["Diseño Anterior (División Horizontal Asimétrica)"]
        direction TB
        A1["Fila Contenedora (flex row)"]
        A1 --> B1["Columna Izquierda (Info)<br/>Ancho: ~125px<br/>Texto partido en 5 líneas"]
        A1 --> C1["Columna Derecha (Acciones)<br/>Ancho: 44px<br/>3 Botones apilados verticalmente"]
    end

    subgraph TarjetaNueva ["Nuevo Diseño (Flujo Vertical de 4 Niveles - 100% Ancho)"]
        direction TB
        N1["Nivel 1: Cabecera Unificada (flex justify-between)<br/>[Icono Asignatura + Código Badge]  ───>  [Botones Acción icon-xs]"]
        N2["Nivel 2: Título de la Materia (100% Ancho Disponible)<br/>h4 font-black line-clamp-2 leading-snug"]
        N3["Nivel 3: Metadatos y Ubicación (Borde superior sutil)<br/>Rango Horario en Badge Mono + Aula Física / Virtual + Catedrático"]
        N4["Nivel 4: Estado Dinámico<br/>Badge pulsante 'EN CURSO AHORA' (si coincide con la hora actual)"]
        
        N1 --> N2
        N2 --> N3
        N3 --> N4
    end
```

#### Implementación en Código (`ScheduleView.tsx`):
```tsx
{/* 1. Cabecera compacta: Ícono + Código y Botones de Acción Superiores */}
<div className="flex items-center justify-between gap-1 pt-0.5">
  <div className="flex items-center gap-1.5 min-w-0">
    <div
      className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-white shadow-2xs shrink-0 ring-1 ring-white/60"
      style={{ backgroundColor: subject?.color || '#006BBB' }}
      title={subject?.name}
    >
      <SubjectIcon icon={subject?.icon} className="w-3.5 h-3.5 text-white" />
    </div>

    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black text-white bg-cove-navy shadow-2xs tracking-wider truncate max-w-[65px] sm:max-w-[85px]">
      {subject?.code || 'CLASE'}
    </span>
  </div>

  {/* Botones de Acción Superiores alineados a la derecha */}
  <div className="flex items-center gap-1 shrink-0">
    {onNavigateToNotes && (
      <Button
        variant="action-indigo"
        size="icon-xs"
        onClick={() => onNavigateToNotes(slot.subjectId)}
        title="Tomar apunte"
        aria-label="Tomar apunte"
        icon={<FileEdit className="w-3 h-3 text-white" />}
      />
    )}
    <Button
      variant="action-blue"
      size="icon-xs"
      onClick={() => handleOpenEdit(slot)}
      title="Editar clase"
      aria-label="Editar clase"
      icon={<Edit2 className="w-3 h-3 text-white" />}
    />
    <Button
      variant="action-rose"
      size="icon-xs"
      onClick={() => setSlotToDelete(slot)}
      title="Eliminar clase"
      aria-label="Eliminar clase"
      icon={<Trash2 className="w-3 h-3 text-white" />}
    />
  </div>
</div>

{/* 2. Nombre de la Materia (100% de Ancho Disponible) */}
<h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white group-hover:text-cove-blue dark:group-hover:text-cove-sky transition-colors leading-snug line-clamp-2">
  {subject?.name || 'Materia'}
</h4>
```

---

### 2. Supresión Condicional del Selector de Días Redundante
Se incorpora la directiva de visibilidad adaptativa:
```tsx
{/* Visible solo en vista diaria en desktop, o en pantallas móviles */}
<div className={viewMode === 'weekly' ? 'block sm:hidden' : 'block'}>
  {/* Selector de días Segmented Control */}
</div>
```
* **Ahorro neto vertical:** **85px** inmediatos en pantallas de escritorio.
* **Preservación contextual:** En teléfonos móviles (donde `sm:` no aplica), el selector de días sigue disponible para conmutar rápidamente la vista diaria.

---

### 3. Compactación del Centro de Control en Vivo
El banner superior de estado de clase en vivo (`activeClassNow` / `nextClassToday`) se transformó de una tarjeta masiva de 145px a una barra de información aerodinámica:
* Padding vertical calibrado a `p-3 sm:py-3 sm:px-5` (reducción del 40%).
* Disposición horizontal en una sola fila elástica: `flex flex-col sm:flex-row sm:items-center justify-between gap-2`.
* Botón de llamada a la acción (*Call to Action* "Tomar Apunte") redimensionado a tamaño `sm` con alineación vertical centrada.
* Altura final resultante: **~58px**, liberando casi **90px** para la cuadrícula académica.

---

### 4. Calibración Ergonómica para Orientación Móvil Horizontal (`landscape:*`)
Aprovechando las variantes de orientación de Tailwind CSS v4, se introdujeron reglas de compresión espacial cuando la relación de aspecto del dispositivo es apaisada:

| Componente | Altura / Padding Modo Portrait | Altura / Padding Modo Landscape | Ahorro Porcentual |
| :--- | :--- | :--- | :---: |
| **`Navbar`** | `h-14 sm:h-16 lg:h-18` (56px a 72px) | `landscape:h-12` (48px) | **-33%** |
| **`Navbar Logo`** | `w-10 h-10` a `w-11 h-11` | `landscape:w-8 landscape:h-8` | **-27%** |
| **`BottomNav`** | `py-2 safe-area-pb` (~68px) | `py-1.5 landscape:py-0.5` (~44px) | **-35%** |
| **`BottomNav Iconos`**| `w-5 h-5` | `landscape:w-4 landscape:h-4` | **-20%** |
| **`BottomNav Texto`** | `text-[10px]` | `landscape:text-[9px]` | **-10%** |

En un teléfono con 380px de altura en horizontal, el consumo combinado de navegación pasa de 145px a escasos **92px**, restituyendo más de **50px** netos de espacio de trabajo para el usuario.

---

### 5. Cuadrícula Semanal con Límites Mínimos de Ancho y Custom Scrollbar
Para evitar que en pantallas de 1366px con alta densidad o escalado DPI (125% o 150%) las columnas de la semana se compacten por debajo de los 180px:
* Vista de 7 días: `grid-cols-7 min-w-[1260px] 2xl:min-w-0` (garantiza al menos 180px por columna).
* Vista de 6 días: `grid-cols-6 min-w-[1080px] 2xl:min-w-0`.
* Vista de 5 días: `grid-cols-5 min-w-[900px] xl:min-w-0`.
* Implementación de una barra de desplazamiento delgada y estéticamente refinada (`custom-scrollbar`) en `src/index.css`:
```css
.custom-scrollbar::-webkit-scrollbar {
  height: 6px;
  width: 6px;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: rgba(148, 163, 184, 0.4);
  border-radius: 9999px;
}
```

---

### 6. Nuevo Token Atómico en `Button.tsx` (`icon-xs`)
Para sustentar los botones superiores de la tarjeta sin sacrificar accesibilidad táctil ni generar colisiones:
```tsx
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'icon-xs' | 'icon-sm' | 'icon-md';

// En el mapeo de clases:
'icon-xs': 'w-6 h-6 sm:w-7 sm:h-7 rounded-full p-0 shrink-0',
```

---

## Consecuencias

### Consecuencias Positivas
1. **Recuperación Masiva de Espacio Vertical:** Se recuperan entre **175px y 210px** de altura vertical en el primer pantallazo (*above the fold*) en pantallas de 1366x768. La malla de clases comienza de inmediato sin necesidad de scroll forzado.
2. **Legibilidad Óptima de Asignaturas:** Al contar con el 100% del ancho horizontal (180px en lugar de 125px), los nombres largos de asignaturas se acomodan perfectamente en 1 o 2 líneas, reduciendo la altura promedio de las tarjetas en un **35%**.
3. **Ergonomía Profesional en Modo Landscape:** Los estudiantes que utilizan tablets compactas o teléfonos en atriles con teclado externo pueden navegar sus materias, horarios y notas con fluidez total sin barras gigantes que asfixien la vista.
4. **Cero Pérdida de Capacidades:** Todos los accesos directos de alta frecuencia (Tomar Apunte con selector directo de materia, Edición de Bloque y Eliminación) permanecen a un solo toque/clic de distancia en la cabecera de la tarjeta.
5. **Consistencia con Atomic Design:** El nuevo tamaño `icon-xs` amplía la paleta de componentes primitivos del sistema de diseño ([[Atomic_Design_Tokens_y_Densidad_UI]]), permitiendo su reutilización en futuras vistas densas.

### Consecuencias Negativas y Mitigaciones
1. **Tamaño de Puntero Reducido (`icon-xs`):**  
   * *Compromiso:* Un botón de 24x24px a 28x28px se encuentra por debajo de los 48x48px recomendados por las pautas WCAG para interfaces estrictamente táctiles.  
   * *Mitigación:* Esta vista semanal con botones `icon-xs` se renderiza exclusivamente en entornos de escritorio (`sm:` en adelante) donde el dispositivo de entrada principal es un ratón o trackpad de alta precisión. En dispositivos móviles táctiles puros rige la vista diaria (`daily`), donde las tarjetas se despliegan en ancho completo con botones amplios de 36px a 44px (`icon-sm` / `icon-md`).
2. **Scrollbar Horizontal en Monitores HD con 7 Días Habilitados:**  
   * *Compromiso:* En laptops de 1366px configuradas para mostrar los 7 días de la semana, aparece un scroll horizontal sutil.  
   * *Mitigación:* Se diseñó la clase `custom-scrollbar` de 6px semitransparente con esquinas redondeadas. La comunidad estudiantil prefiere un desplazamiento horizontal suave a columnas ilegibles de 110px de ancho con texto completamente aplastado.

---

## 🔗 Referencias Cruzadas
* [[Agenda-Universitaria]] — Mapa de contenidos general del proyecto.
* [[ADR_005_Atomic_Design_Tokens_y_Diseno_Visual]] — Definición de la paleta cromática Cove y tokens de diseño.
* [[Atomic_Design_Tokens_y_Densidad_UI]] — Principios de jerarquía atómica y combate del "vapor de espacio en blanco".
* [[Diseno_Responsivo_Densidad_UI_y_Modo_Landscape]] — Nota técnica detallada sobre media queries de altura, densidad y ergonomía visual.
* [[Diseno_UX_UI_Identidad_Universitaria]] — Directrices de experiencia de usuario en entornos académicos de alta intensidad.
