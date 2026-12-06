---
title: "ADR 005: Estandarización de Tokens de Diseño y Componentes Atómicos (Atomic Design)"
date_created: 2026-10-16
date_modified: 2026-10-16
type: decision
status: completado
tags:
  - adr
  - arquitectura
  - diseno
  - atomic-design
  - tailwind
  - ui-ux
  - frontend
project: "Agenda Universitaria"
madurez: 🌱 consolidada
---

> [!NOTE]
> **Limpieza del 2026-12-05:** `src/shared/theme/quarks.ts` y `SettingsModal.tsx` se borraron porque
> ningún archivo los usaba. Los colores salen hoy de las paletas de `src/shared/utils/theme.ts` (variables
> `--color-md-…`, ADR 021) y los ajustes viven en `SettingsView.tsx`. Este ADR se conserva como registro histórico.

# ⚖️ ADR 005: Estandarización de Tokens de Diseño y Componentes Atómicos (Atomic Design)

## 📌 Contexto
Durante el crecimiento de la Agenda Universitaria hasta la versión 1.5.x, la interfaz de usuario se expandió para abarcar múltiples módulos: Horario interactivo, Directorio de Profesores, Catálogo de Materias, Gestor y Lector de Apuntes con Tiptap, Modales de Configuración y Widgets Nativos.

Esta evolución rápida provocó la acumulación de "deuda técnica visual":
1. **Inconsistencia en Controles:** Diferentes botones presentaban radios de curvatura dispares (`rounded-md`, `rounded-xl`, `rounded-3xl`), sombras inconsistentes y distintos paddings.
2. **Duplicación de Lógica Táctil:** El feedback de microinteracciones táctiles para pantallas móviles (`active:scale-95`, transiciones de elevación) se reimplementaba manualmente con clases CSS dispersas en decenas de componentes.
3. **Falta de Coherencia en la Identidad Universitaria:** No existía una definición formalizada para la paleta cromática "Campus Cove" (`coveBlue`, `coveSky`, `coveNavy`, `coveGold`), provocando desalineaciones entre el modo claro y el modo oscuro.
4. **Regresiones Visuales:** Modificar un botón de acción en un módulo alteraba accidentalmente su comportamiento en otro contexto.

```mermaid
flowchart TD
    subgraph QuarksLayer ["1. Nivel Subatómico (Quarks - quarks.ts)"]
        QCol["Paleta Cromática Cove<br/>coveBlue, coveSky, coveNavy, coveGold"]
        QRad["Escala de Radios<br/>badge (12px), control (16px), card (24px), full (9999px)"]
        QSha["Escala de Elevación<br/>shadow-2xs, shadow-sm, shadow-md, shadow-lg"]
        QTra["Microinteracciones Táctiles<br/>active:scale-95, active:scale-[0.99]"]
    end

    subgraph AtomsLayer ["2. Nivel Atómico (src/shared/components/atoms/)"]
        A_Btn["Button.tsx<br/>Variantes: primary, secondary, outline, danger, action-*<br/>Tamaños: xs, sm, md, lg, icon-sm, icon-md"]
        A_Crd["Card.tsx<br/>Paddings: compact, normal, relaxed<br/>Tinte cromático sutil dinámico"]
        A_Bdg["Badge.tsx<br/>Variantes semánticas con contraste optimizado"]
    end

    subgraph MoleculesLayer ["3. Nivel Molecular (Componentes Específicos)"]
        M1["ProfessorAvatar.tsx"]
        M2["SubjectIcon.tsx"]
        M3["DraggableFAB.tsx"]
        M4["ImageZoomModal.tsx"]
    end

    subgraph OrganismsLayer ["4. Organismos y Vistas Completas"]
        O1["ScheduleView.tsx"]
        O2["NotesView.tsx"]
        O3["ProfessorsView.tsx"]
        O4["SubjectsView.tsx"]
        O5["SettingsModal.tsx"]
    end

    QCol --> A_Btn
    QCol --> A_Crd
    QCol --> A_Bdg
    QRad --> A_Btn
    QRad --> A_Crd
    QRad --> A_Bdg
    QSha --> A_Btn
    QSha --> A_Crd
    QTra --> A_Btn
    QTra --> A_Crd

    A_Btn --> M1
    A_Btn --> M3
    A_Crd --> M1
    A_Bdg --> M2

    M1 --> O1
    M1 --> O3
    M2 --> O1
    M2 --> O2
    M2 --> O4
    M3 --> O1
    M3 --> O2
    A_Btn --> O5
    A_Crd --> O5
```

---

## 🔄 Opciones Consideradas

### 1. Opción A: Continuar con Clases de Utilidad Tailwind CSS Dispersas en Cada Vista
* **Descripción:** Mantener la escritura directa de clases Tailwind en cada elemento JSX (`<button className="...">`) sin ninguna capa intermedia de abstracción.
* **Ventajas:**
  * Máxima libertad inmediata sin escribir wrappers ni crear carpetas de componentes.
* **Desventajas:**
  * Multiplicación incontrolada de deuda técnica visual.
  * Una modificación de diseño (ej. alterar el radio general de botones de acción) requiere buscar y reemplazar manualmente en más de 30 archivos fuente.
  * Riesgo continuo de romper los contrastes visuales en el modo oscuro.

### 2. Opción B: Integrar un Framework de Componentes Externo (Material UI, Ant Design, Chakra UI)
* **Descripción:** Reemplazar los componentes propios por una biblioteca de componentes preempaquetada del ecosistema React.
* **Ventajas:**
  * Componentes ampliamente probados por la comunidad con accesibilidad preconfigurada.
* **Desventajas:**
  * Aumento masivo del peso del bundle JavaScript (+300 KB a +1 MB), ralentizando los tiempos de inicio de la PWA en dispositivos de gama media y baja.
  * Gran dificultad para personalizar la identidad gráfica universitaria única ("Campus Cove") y adaptarla al minimalismo de alto impacto deseado.
  * Incompatibilidad y conflictos de estilos con Tailwind CSS v4.

### 3. Opción C: Estandarización Basada en Atomic Design Propio (Quarks de Diseño + Átomos Específicos)
* **Descripción:** Implementar una variante pragmática de la metodología Atomic Design de Brad Frost:
  1. *Quarks (`quarks.ts`):* Constantes y tokens universales inmutables que encapsulan la paleta cromática de marca, escalas semánticas, radios de borde (`badge: rounded-xl`, `control: rounded-2xl`, `card: rounded-3xl`, `full: rounded-full`), sombras y microinteracciones táctiles.
  2. *Átomos (`src/shared/components/atoms/`):* Componentes elementales de React fuertemente tipados (`Button`, `Card`, `Badge`) construidos sobre los Quarks y compatibles con Tailwind CSS v4.
  3. *Botones Circulares de Acción con Gradiente:* Estandarización de botones `rounded-full` (`icon-sm: w-8 h-8`, `icon-md: w-10 h-10` / `w-11 h-11`) con gradientes enriquecidos (`action-blue`, `action-emerald`, `action-indigo`, `action-rose`) para acciones directas e intuitivas.
* **Ventajas:**
  * **Cero Sobrecarga de Bundle:** No añade librerías externas pesadas; compila directamente a utilidades ligeras y optimizadas de Tailwind.
  * **Consistencia Visual Absoluta:** Un cambio en `Button.tsx` o `quarks.ts` propaga instantáneamente la identidad a toda la aplicación.
  * **Densidad Óptima para Pantallas Móviles:** Paddings y escalas calibrados específicamente para interfaces compactas de teléfonos inteligentes.
  * **Excelente Ergonomía de Desarrollo:** Autocompletado estricto en TypeScript para variantes (`variant="primary"`, `variant="action-blue"`, `size="icon-md"`).
* **Desventajas:**
  * Exige refactorizar sistemáticamente las vistas legadas para migrar etiquetas HTML nativas hacia los átomos estandarizados.

---

## ✅ Decisión
Se eligió la **Opción C (Estandarización Basada en Atomic Design Propio con Quarks y Átomos)**.

La implementación concreta comprende:
1. **Archivo Central de Tokens (`src/shared/theme/quarks.ts`):** Centraliza la paleta Cove (`coveBlue: #006BBB`, `coveSky: #30A0E0`, `coveNavy: #081d33`, `coveGold: #FFC872`), escalas semánticas (success, warning, danger, info) y microinteracciones táctiles con `active:scale-95`.
2. **Átomo `Button.tsx`:** Soporta 10 variantes semánticas (`primary`, `secondary`, `outline`, `ghost`, `danger`, `success`, `action-blue`, `action-emerald`, `action-indigo`, `action-rose`) y 6 tamaños, incluyendo los botones de acción rápida circulares `icon-sm` e `icon-md` (`rounded-full p-0 shrink-0`).
3. **Átomo `Card.tsx`:** Ofrece 4 niveles de padding (`none`, `compact`, `normal`, `relaxed`), elevación interactiva con `active:scale-[0.99]` y capacidad de inyectar un tinte cromático sutil (`accentColor`) en gradiente suave basado en el color asignado a la materia universitaria.
4. **Átomo `Badge.tsx`:** Formato compacto de micro-pill (`rounded-xl`) con colores semánticos de alto contraste tanto para modo claro como para modo oscuro.

---

## ⚠️ Consecuencias

### Positivas
* **Experiencia de Usuario Pulida y Coherente:** Sensación táctil nativa y armónica en todas las interacciones de la aplicación.
* **Velocidad de Desarrollo Acelerada:** Componer nuevas pantallas o formularios toma una fracción del tiempo al ensamblar átomos predefinidos.
* **Eliminación de Regresiones Visuales:** Los estados de hover, active, focus, disabled y dark mode están centralizados y probados unitariamente en los átomos.
* **Preservación del Rendimiento PWA:** Tamaño mínimo de JavaScript transferido y carga ultrarrápida (0ms de bloqueo de red).

### Negativas (Trade-offs)
* **Curva de Adopción Interna:** Los desarrolladores y agentes deben abstenerse de estilar botones ad-hoc con etiquetas `<button>` nativas, recurriendo siempre al componente `Button` del sistema atómico.
