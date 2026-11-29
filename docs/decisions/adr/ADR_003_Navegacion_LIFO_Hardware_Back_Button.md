---
title: "ADR 003: Gestión de Navegación por Hardware mediante Pila LIFO Centralizada"
date_created: 2026-10-16
date_modified: 2026-10-16
type: decision
status: completado
tags:
  - adr
  - arquitectura
  - ux
  - android
  - capacitor
  - navegacion
  - mobile
project: "Agenda Universitaria"
madurez: 🌱 consolidada
---

# ⚖️ ADR 003: Gestión de Navegación por Hardware mediante Pila LIFO Centralizada

## 📌 Contexto
En los dispositivos móviles Android, los estudiantes utilizan de forma intuitiva el botón físico o el gesto lateral de retroceso del sistema operativo ("Hardware Back Button"). En una Single Page Application (SPA) enriquecida que incluye modales de creación de clases, formularios de asignaturas, paneles de configuración, editores de texto enriquecido y visores de imágenes a pantalla completa con zoom interactivo, el comportamiento nativo por defecto del WebView o de Capacitor consiste en retroceder en el historial de navegación (`window.history.back()`) o cerrar directamente el proceso de la aplicación (`exitApp()`).

Este comportamiento causaba graves problemas de usabilidad:
1. Al estar viendo una fotografía adjunta de un apunte con zoom, presionar "Atrás" provocaba la salida accidental de la aplicación en vez de cerrar el visor.
2. Al estar redactando un apunte o configurando un horario en un modal, presionar "Atrás" descartaba el trabajo no guardado y cerraba la app.
3. Al navegar entre pestañas secundarias (Materias, Profesores, Apuntes), presionar "Atrás" no devolvía al usuario al Horario principal, sino que lo expulsaba al launcher de Android.

```mermaid
flowchart TD
    Start([Usuario presiona botón Atrás en Android]) --> CheckPlatform{¿Es plataforma nativa?}
    CheckPlatform -->|Sí| CapEvent[CapApp.addListener 'backButton']
    CheckPlatform -->|No| WebEvent[window.addEventListener 'popstate']
    
    CapEvent --> Manager[backButtonManager.handleBackPress]
    WebEvent --> Manager
    
    Manager --> StackCheck{¿Existen handlers registrados en la pila?}
    
    StackCheck -->|Sí: Ordenados por Prioridad LIFO| PopHandler[Ejecutar handler de mayor prioridad]
    
    subgraph NivelesDePrioridad ["Jerarquía de Prioridades (BACK_PRIORITY)"]
        P1["1. OVERLAY (100): Cerrar Zoom de Imagen"]
        P2["2. MODAL (80): Cerrar Formulario / Diálogo"]
        P3["3. SETTINGS (60): Cerrar Ajustes de App"]
        P4["4. SUBVIEW (40): Salir de Editor de Notas"]
        P5["5. TAB (20): Volver a Pestaña Horario"]
    end
    
    PopHandler --> HandledCheck{¿Handler retornó handled = true?}
    HandledCheck -->|Sí| Finish([Acción consumida. App permanece abierta])
    HandledCheck -->|No| NextHandler[Delegar al siguiente handler de menor prioridad]
    NextHandler --> HandledCheck
    
    StackCheck -->|No: Nivel ROOT| RootCheck{¿Tiempo transcurrido desde el último toque < 2s?}
    RootCheck -->|No: Primer toque| ShowToast["Registrar timestamp y mostrar Toast:<br/>'Presiona de nuevo para salir'"]
    RootCheck -->|Sí: Segundo toque consecutivo| Exit["Confirmar salida:<br/>CapApp.exitApp()"]
```

---

## 🔄 Opciones Consideradas

### 1. Opción A: Enrutamiento Web Tradicional (`window.history` / Hash Routing / React Router)
* **Descripción:** Asociar cada cambio de pantalla, apertura de modal, estado de editor y visualización de imagen a una ruta de URL o hash (ej. `#/notes?view=reader&image=4`), delegando el control del botón atrás al navegador mediante el evento `popstate`.
* **Ventajas:**
  * Sigue el patrón convencional de la web y aprovecha el motor de historial del navegador.
* **Desventajas:**
  * Contamina masivamente el historial del navegador con docenas de microestados transitorios (apertura de diálogos de confirmación, zoom sobre imágenes, selección de pestañas).
  * En una app móvil, el usuario experimenta "bucles de retroceso": tras pulsar atrás varias veces, la pantalla puede oscilar de forma errática entre modales anteriores.
  * No resuelve la necesidad de presentar un escudo de confirmación (Doble Tap para salir) en la pantalla raíz sin hacks complejos sobre la pila de URLs.
  * Mayor sobrecarga en el bundle al incorporar librerías externas pesadas de enrutamiento.

### 2. Opción B: Pila LIFO Centralizada con Prioridades (`backButtonManager`) y Hook `useBackButton`
* **Descripción:** Diseñar un servicio singleton centralizado (`BackButtonManager`) que mantiene una pila LIFO (Last-In, First-Out) ordenada por niveles numéricos de prioridad (`BACK_PRIORITY`). Cada componente registra su acción de cierre cuando se monta o se abre, y la desregistra automáticamente al desmontarse a través de un hook de React (`useBackButton`). Al presionar atrás, se ejecuta estrictamente el handler con mayor precedencia; si la pila se agota (nivel base ROOT), se activa un temporizador de 2 segundos que requiere un segundo toque explícito para salir.
* **Ventajas:**
  * **Comportamiento 100% Predecible:** La jerarquía de capas se respeta estrictamente: si hay una foto con zoom sobre un editor dentro de una vista de notas, el primer toque cierra el zoom, el segundo cierra el editor, el tercero vuelve a la lista y el cuarto a la pestaña raíz de horario.
  * **Escudo contra Salidas Accidentales:** Implementación nativa de la heurística clásica de Android "Presiona de nuevo para salir", garantizando que el usuario nunca cierre la app por un desliz táctil involuntario.
  * **Cero Impacto en URLs:** Mantiene el estado interno de la app limpio, reactivo y desacoplado del hash de la URL.
* **Desventajas:**
  * Requiere disciplina de arquitectura: cualquier nuevo modal, visor u overlay que se cree debe registrar adecuadamente su manejador mediante `useBackButton`.

---

## ✅ Decisión
Se eligió la **Opción B (Pila LIFO Centralizada con Prioridades y Escudo de Doble Tap)** porque proporciona una experiencia indistinguible de una aplicación nativa pura de Android, protegiendo integralmente los datos del estudiante mientras edita horarios o redacta apuntes.

El sistema se basa en tres componentes arquitectónicos esenciales:
1. **Contrato de Prioridades (`BACK_PRIORITY`):**
   ```typescript
   export const BACK_PRIORITY = {
     OVERLAY: 100,  // Zoom de imágenes a pantalla completa
     MODAL: 80,     // Formularios de materias, profesores, clases
     SETTINGS: 60,  // Pantalla secundaria de Ajustes
     SUBVIEW: 40,   // Subvistas (Editor / Lector de Notas)
     TAB: 20,       // Pestañas secundarias (Materias, Profesores -> Horario)
     ROOT: 0,       // Nivel base de la aplicación
   } as const;
   ```
2. **Hook de Integración Reactiva (`useBackButton`):** Facilita la suscripción automática ligada al ciclo de vida del componente React, limpiando la memoria al cerrarse.
3. **Escudo de Salida en Nivel ROOT:** En el nivel 0, si no existen capas activas, el primer toque almacena la marca de tiempo `lastBackPressTime` y dispara un Toast en pantalla. Si el usuario vuelve a presionar el botón en un intervalo inferior a 2000 milisegundos, invoca formalmente `CapApp.exitApp()`.

---

## ⚠️ Consecuencias

### Positivas
* **Experiencia de Usuario Fluida y Profesional:** El botón atrás responde de manera idéntica a las aplicaciones móviles más refinadas de Android.
* **Eliminación Total de Pérdida de Datos:** Nunca más se cierra la aplicación de golpe mientras el usuario está escribiendo un apunte o rellenando un horario.
* **Desacoplamiento Estricto:** Cada componente controla su propio ciclo de cierre sin interferir con las rutas ni con los estados de otros módulos.
* **Soporte Híbrido:** Funciona con el evento nativo de Capacitor en Android y provee compatibilidad con el evento `popstate` en navegadores web de escritorio.

### Negativas (Trade-offs)
* **Disciplina de Desarrollo Requerida:** Todo modal, diálogo emergente o visor interactivo que se desarrolle en futuras iteraciones debe integrar el hook `useBackButton` con su prioridad respectiva para no romper la cadena LIFO.
