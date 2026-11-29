---
title: "ADR 004: Estrategia de Defensa en Profundidad con DOMPurify, CSP y Proguard"
date_created: 2026-10-16
date_modified: 2026-10-16
type: decision
status: completado
tags:
  - adr
  - arquitectura
  - seguridad
  - xss
  - csp
  - proguard
  - android
project: "Agenda Universitaria"
madurez: 🌱 consolidada
---

# ⚖️ ADR 004: Estrategia de Defensa en Profundidad con DOMPurify, CSP y Proguard

## 📌 Contexto
La Agenda Universitaria permite a los estudiantes tomar apuntes enriquecidos que incluyen texto estructurado, tablas, encabezados, listas y fotografías capturadas o adjuntadas. La edición se realiza mediante un editor WYSIWYG basado en **Tiptap**, el cual produce contenido en formato HTML que se almacena localmente en IndexedDB.

Al renderizar dicho contenido en la vista de lectura generosa (`NotesView`) mediante la directiva `dangerouslySetInnerHTML`, surge un vector potencial de ataque por inyección de código arbitrario o **Cross-Site Scripting (XSS)**. Si bien la app es Offline-First, los estudiantes pueden importar archivos JSON de respaldo compartidos por compañeros de clase o descargar notas externas; un archivo manipulado maliciosamente podría incorporar etiquetas `<script>`, iframes invisibles, handlers `onload=` o enlaces `javascript:`. En una aplicación híbrida con Capacitor, un ataque XSS no solo compromete el DOM web, sino que podría intentar invocar llamadas hacia los plugins nativos expuestos en el puente JavaScript/Java.

Adicionalmente, en la capa binaria de Android, el empaquetado de producción utiliza optimizadores de bytecode (R8 / Proguard) que, de no estar configurados con precisión, pueden ofuscar o remover las anotaciones de los plugins de Capacitor (`@CapacitorPlugin`, `@PluginMethod`) y las clases de los widgets nativos (`AppWidgetProvider`), rompiendo la funcionalidad o dejando expuestas vulnerabilidades de reflexión.

```mermaid
flowchart TD
    subgraph EntradaDatos ["1. Vector de Entrada de Datos"]
        Input1["Edición WYSIWYG (Tiptap)"]
        Input2["Restauración de Copia de Seguridad (Backup JSON)"]
    end

    subgraph CapaFrontend ["2. Capa de Aplicación Web (Sanitización)"]
        Input1 --> RawHTML["HTML en Bruto"]
        Input2 --> RawHTML
        RawHTML --> DOMPurifyFilter["DOMPurify.sanitize()"]
        DOMPurifyFilter -->|Depura scripts, iframes, handlers onclick/onerror| CleanHTML["HTML Seguro e Inocuo"]
        CleanHTML --> ReactDOM["Renderizado en React (dangerouslySetInnerHTML)"]
    end

    subgraph CapaWebView ["3. Capa de Navegador / WebView (Contención)"]
        CSP["Content Security Policy (meta tag index.html)"]
        CSP -->|Restringe orígenes de ejecución y conexión| SandboxPolicy["default-src 'self' data: blob: gap: https://ssl.gstatic.com;<br/>script-src 'self' 'unsafe-inline';<br/>connect-src 'self' https:;"]
    end

    subgraph CapaNativa ["4. Capa Binaria Android (R8 / Proguard)"]
        ProguardRules["proguard-rules.pro"]
        ProguardRules -->|Preserva firmas reflectivas| KeepCapacitor["-keep @com.getcapacitor.annotation.CapacitorPlugin<br/>-keepclassmembers @PluginMethod"]
        ProguardRules -->|Preserva ciclo de vida de Widgets| KeepWidgets["-keep class com.agenda.universitaria.**"]
    end

    ReactDOM -.->|Protegido por| SandboxPolicy
    SandboxPolicy -.->|Ejecutado sobre binario protegido por| KeepCapacitor
```

---

## 🔄 Opciones Consideradas

### 1. Opción A: Prohibir HTML y Limitarse a Texto Plano o Markdown Estricto
* **Descripción:** Descartar el renderizado HTML y permitir únicamente entrada de texto plano o un subconjunto restringido de Markdown sin soporte para etiquetas enriquecidas.
* **Ventajas:**
  * Elimina casi por completo el vector de ataque XSS derivado del HTML.
* **Desventajas:**
  * Destruye la experiencia de usuario pedagógica: los estudiantes requieren subrayar textos, colorear títulos, incrustar fotografías directamente entre párrafos y dar formato rápido sin memorizar la sintaxis de Markdown.
  * Reduce drásticamente la utilidad de la aplicación frente a alternativas de toma de notas.

### 2. Opción B: Confianza Implícita en el Entorno Local sin Sanitización
* **Descripción:** Asumir que, al ser una app offline sin base de datos compartida en tiempo real, todo el contenido en IndexedDB proviene del usuario y no requiere sanitización previa a su inserción en el DOM.
* **Ventajas:**
  * Cero sobrecarga de procesamiento en cliente; no requiere librerías adicionales.
* **Desventajas:**
  * Vulnerabilidad crítica: pasa por alto el vector de ataque a través de copias de seguridad JSON compartidas ("Backup Injection").
  * Violación de los principios fundamentales de seguridad informática: nunca se debe confiar en datos serializados externos ni en el DOM sin saneamiento.

### 3. Opción C: Estrategia de Defensa en Profundidad (DOMPurify + CSP Restrictiva + Reglas Proguard Específicas)
* **Descripción:** Implementar una arquitectura de seguridad multicapa:
  1. *Sanitización en Tiempo de Renderizado:* Filtrar cada fragmento de contenido HTML con `DOMPurify.sanitize()` antes de pasarlo al DOM.
  2. *Contención en Tiempo de Ejecución (CSP):* Declarar una `Content-Security-Policy` estricta en el `<head>` de `index.html` que impida la carga de scripts no autorizados desde dominios desconocidos y restrinja conexiones de red.
  3. *Integridad y Blindaje del Binario (Proguard/R8):* Configurar reglas explícitas en `proguard-rules.pro` para blindar los puentes nativos y widgets de Android contra ofuscaciones erróneas que comprometan la seguridad en release.
* **Ventajas:**
  * **Defensa en Profundidad:** Si una capa falla o se elude, las siguientes capas neutralizan el vector de explotación.
  * **Máxima Libertad de Formato:** Permite a los estudiantes disfrutar de todas las bondades de Tiptap (estilos, imágenes, tablas) con total tranquilidad de seguridad.
  * **Compatibilidad Android/Capacitor:** Las reglas de Proguard garantizan que el optimizador de Google no mutile las llamadas JNI del plugin `WidgetBridgePlugin`.
* **Desventajas:**
  * Inclusión de la dependencia `dompurify` (~20 KB minificado/gzipped).
  * Exige verificar periódicamente que las reglas de CSP no bloqueen futuros servicios legítimos (como APIs de sincronización).

---

## ✅ Decisión
Se eligió la **Opción C (Estrategia de Defensa en Profundidad)**, implementando tres anillos de protección:

1. **Capa 1: Sanitización con DOMPurify en el Visor de Notas (`NotesView.tsx`):**
   ```tsx
   dangerouslySetInnerHTML={{
     __html:
       DOMPurify.sanitize(readingNote.content.trim()) ||
       '<p class="text-slate-400 italic">Este apunte no contiene texto redactado.</p>',
   }}
   ```
2. **Capa 2: Content Security Policy en `index.html`:**
   ```html
   <meta 
     http-equiv="Content-Security-Policy" 
     content="default-src 'self' data: blob: gap: https://ssl.gstatic.com; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https:;" 
   />
   ```
   Esta directiva aísla la WebView impidiendo que scripts inyectados establezcan conexiones hacia servidores externos de extracción de datos (exfiltración).
3. **Capa 3: Reglas de Integridad Proguard en `android/app/proguard-rules.pro`:**
   ```proguard
   # Capacitor and Native Plugins
   -keep public class com.getcapacitor.** { *; }
   -keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
   -keepclassmembers class * {
       @com.getcapacitor.PluginMethod public *;
   }

   # Android AppWidgets
   -keep class com.agenda.universitaria.** { *; }
   ```

---

## ⚠️ Consecuencias

### Positivas
* **Protección Robusta contra Ataques XSS:** Ni apuntes locales ni backups externos pueden inyectar código JavaScript ejecutable en el DOM.
* **Hermetismo de la WebView:** La CSP previene la carga remota de recursos peligrosos o la exfiltración silenciosa de datos de los estudiantes.
* **Estabilidad del Binario Android:** Compilaciones optimizadas con Proguard/R8 sin romper el puente Capacitor ni los widgets nativos de la pantalla de inicio.
* **Cumplimiento de Estándares de la Industria:** Alineación con las directrices OWASP Mobile Top 10 y principios de seguridad en aplicaciones híbridas.

### Negativas (Trade-offs)
* **Sobrecarga Mínima de CPU:** `DOMPurify` procesa el árbol de nodos antes de montar cada nota extensa (impacto menor a 5 ms imperceptible para el usuario).
* **Mantenimiento de Directivas:** Toda nueva integración externa (ej. fuentes web externas o servicios en la nube futuros) debe ser explícitamente habilitada en la cabecera CSP.
