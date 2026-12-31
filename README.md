<div align="center">
  <img src="public/app-icon-claro.svg" alt="Logo Agenda Universitaria" width="110" height="110" />

  # 🎓 Agenda Universitaria

  ### *"POR Y PARA LOS ESTUDIANTES"*

  **Progressive Web App (PWA) • Aplicación Móvil Android • Versión Nativa de Escritorio para Windows**
  
  *Diseñada con arquitectura **Offline-First / Local-First**, Clean Architecture y Material Design 3 para la gestión integral de la vida académica universitaria sin depender de conexión a internet ni servidores centralizados.*

  <br />

  [![Versión](https://img.shields.io/badge/Versión-v1.7.11.37-00639B?style=for-the-badge&logo=tag&logoColor=white)](VERSIONING.md)
  [![Licencia](https://img.shields.io/badge/Licencia-MIT-emerald?style=for-the-badge&logo=open-source-initiative&logoColor=white)](LICENSE)
  [![Offline First](https://img.shields.io/badge/Arquitectura-Offline--First-violet?style=for-the-badge&logo=pwa&logoColor=white)](docs/architecture/overview.md)
  [![React](https://img.shields.io/badge/React-19.x-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
  [![Capacitor](https://img.shields.io/badge/Capacitor-Android-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)](https://capacitorjs.com/)
  [![Electron](https://img.shields.io/badge/Electron-Windows-47848F?style=for-the-badge&logo=electron&logoColor=white)](https://www.electronjs.org/)
  [![IndexedDB](https://img.shields.io/badge/Persistencia-Dexie.js-orange?style=for-the-badge&logo=databricks&logoColor=white)](https://dexie.org/)

</div>

---

## 📑 Tabla de Contenidos

1. [Visión y Principios del Proyecto](#-visión-y-principios-del-proyecto)
2. [Disponibilidad Multiplataforma](#-disponibilidad-multiplataforma)
3. [Módulos y Características Principales](#-módulos-y-características-principales)
4. [Arquitectura de Software (Anti-Vibecoding)](#-arquitectura-de-software-anti-vibecoding)
5. [Guía Rápida de Instalación y Ejecución](#-guía-rápida-de-instalación-y-ejecución)
6. [Estructura del Proyecto](#-estructura-del-proyecto)
7. [Documentación y Recursos](#-documentación-y-recursos)
8. [Autoría y Créditos](#-autoría-y-créditos)

---

## 🌟 Visión y Principios del Proyecto

En el entorno universitario real, los estudiantes enfrentan frecuentemente redes Wi-Fi saturadas, ausencia de señal en ciertas aulas y la necesidad crítica de consultar su horario, salón o apuntes en segundos. Adicionalmente, muchas soluciones comerciales exigen cuentas obligatorias, rastrean datos personales o cobran suscripciones recurrentes.

**Agenda Universitaria** se rige por tres pilares fundamentales:

1. **Privacidad y Soberanía Local (Offline-First):** Tus apuntes, fotos de pizarra, calificaciones y horarios residen exclusivamente en tu dispositivo (mediante transacciones en IndexedDB con Dexie.js). Cero telemetría invasiva, cero analíticas de terceros.
2. **Disponibilidad Incondicional (0ms Latency):** La aplicación no depende de si el campus tiene luz o internet. Abre al instante gracias a Service Workers (PWA) y empaquetados nativos.
3. **Ingeniería Anti-Vibecoding:** Cada pantalla, componente y decisión de diseño responde a patrones de ingeniería formales (Clean Architecture, Feature-First, Error Boundaries resilientes y diseño ergonómico para una sola mano en móviles).

---

## 📱 Disponibilidad Multiplataforma

La web y Windows comparten el mismo código (este repositorio). Android tiene desde diciembre de 2026 su propia app nativa, con las mismas funciones y copias compatibles:

| Plataforma | Formato de Entrega | Características Nativas | Estado |
| :--- | :--- | :--- | :--- |
| **Navegador Web (PWA)** | Despliegue en **GitHub Pages** | Cacheo con Workbox, instalable como app en Chrome/Safari/Edge, soporte para teclado y ratón. | ✅ Estable (`v1.7.11.37`) |
| **Teléfono Móvil (Android)** | **`.apk`** en [GitHub Releases](https://github.com/JorgeBarrera117/Agenda-Universitaria/releases) | Avisos de clases y agenda, widgets de inicio, respaldos (SAF), Sala Local (wifi y Bluetooth), compartir por QR universal, botón "Atrás" y actualización desde la app. Desde la 2.0.0 es una app nativa (Kotlin y Compose). | ✅ Estable (`v2.0.4`) |
| **Computadora (Windows PC)** | Instalador **`.exe`** (NSIS) y versión portable | Bandeja del sistema y recordatorios, apertura de PDFs/Office con el visor del sistema, compartir por QR cifrado, actualización desde la app y conexión con asistentes de IA (MCP). | ✅ Estable (`v1.7.11.37`) |
| **Google Play** | Variante `play` (AAB) | Preparada, sin el actualizador propio. | ⏳ Sin publicar |

---

## 🎯 Módulos y Características Principales

```
┌──────────────────────────────────────────────────────────────────────────┐
│                          AGENDA UNIVERSITARIA                            │
├────────────┬────────────┬─────────────┬──────────────────────┬───────────┤
│ 📅 HORARIO │ ✅ AGENDA  │ 📚 MATERIAS │ 📝 BIBLIOTECA        │ ⏱ ESTUDIO │
│            │            │ y docentes  │ apuntes y archivos   │           │
└────────────┴────────────┴─────────────┴──────────────────────┴───────────┘
   + Sala Local (compartir en clase) · Pasar datos por QR · Ajustes · Asistentes de IA (MCP)
```

### Agenda (`agenda`) y Campana de avisos (`alerts`)
- Tareas, exámenes, lecciones, foros, cumpleaños, recordatorios y días libres con múltiples avisos, aviso diario, series repetitivas y subtareas.
- Campana de avisos en la barra superior con próximos avisos (7 días) y pendientes (tareas vencidas, cumpleaños de hoy); al tocar cualquiera se abre su ficha.
- Tarjetas unificadas en Próximos en tu agenda, Agenda del día, Avisos y «Pendiente en la agenda» dentro de cada materia.

### Campus virtual (`campus`)
- Integración con Moodle por calendario iCal (enlace o archivo) e inicio de sesión opcional para emparejar cursos y actividades sin duplicar.

### Modo Estudio (`study`)
- Temporizador Pomodoro con estadísticas por materia y controles directos en pantalla; en Android sigue corriendo con una notificación persistente.

### Compartir unificado (`share`), Sala Local (`localRoom`) y Pasar datos (`transfer`)
- **Hoja inferior «Compartir y pasar datos»** en Horario con escáner QR universal (`agenda-share://v1`, `agenda-room://v1` y `agenda-transfer://v1`).
- **Hoja «Compartir [tipo]»** en eventos (`.agevent`), materias (`.agclass`), docentes (`.agcontact` y `.vcf`), apuntes (`.agnote`) y archivos/enlaces: QR directo sin Wi-Fi si es ligero, o red local cifrada por bloques de 512 KiB (AES-256-GCM con AAD) para archivos y apuntes con fotos/audios.
- **Sala de Intercambio Local:** compartir horarios, eventos, materias, contactos, apuntes y archivos con compañeros en clase, sin internet (wifi o Bluetooth, cifrado con PIN).
- **«Importar»** lee tanto archivos como códigos QR en Materias, Docentes, Apuntes y Archivos.

### Buscador general y atajos (`search`, solo PC)
- `Ctrl+K` busca en materias, docentes, agenda, apuntes y archivos. `Alt+1` a `Alt+5` cambian de apartado, `Alt+N` crea y `Esc` vuelve atrás.
- Las fichas se abren en un panel lateral, con la lista a la vista.

### 1. 📅 Horario Académico Inteligente (`schedule`)
- **Detección de Cátedra en Vivo (Hero Card):** Identifica automáticamente si te encuentras en horario de clase en este momento y calcula el tiempo restante para el siguiente bloque lectivo.
- **Vistas Adaptativas Semanal y Diaria:** Selector de 5, 6 o 7 días. La cuadrícula semanal está optimizada para encajar 100% en portátiles con pantallas de **1366x768** o superiores con botones reactivos de desplazamiento horizontal.
- **Modalidades de Cátedra:** Soporta clases presenciales (con aula, pabellón y campus) y clases virtuales (con enlaces directos a Zoom, Microsoft Teams, Meet o Campus Virtual).

### 2. 📚 Plan de Asignaturas & Créditos (`subjects`)
- Catálogo curricular completo con cálculo automático de créditos académicos, bloques de clase semanales y conteo de apuntes asociados.
- Identidad visual cromática personalizable con más de 18 glifos temáticos (código, ingeniería, medicina, leyes, economía, etc.).

### 3. 👥 Directorio Docente & Asesorías (`professors`)
- Directorio de contactos alfabético con búsqueda en tiempo real por nombre, asignatura, cubículo o correo.
- Ficha de asesorías académicas y canales directos para llamadas, correo institucional o mensajería.
- Avatares de alta resolución personalizables.

### 4. 📝 Cuaderno de Apuntes Universitario (`notes`)
- **Editor tipo Word (TipTap):** cinta Inicio/Insertar/Vista/APA/Archivo, vista Hoja A4 con paginación real, normas APA 7, fórmulas matemáticas (KaTeX + MathLive), tablas a la medida, fotos con texto alrededor, diagramas con flechas, buscador de opciones, autoguardado y exportación a Word, Markdown e impresión/PDF.
- **Fotos del Pizarrón Comprimidas:** Captura o sube fotos directo desde la cámara. Las imágenes de 48 MPx se comprimen en GPU a resoluciones web optimizadas para evitar sobrecalentamiento y saturación de memoria.
- **Visor Lightbox Multitáctil:** Zoom interactivo, rotación y previsualización en alta calidad.

### 5. 📁 Centro de Documentos & Enlaces Externos (`documents`)
- Repositorio de diapositivas, sílabos, rúbricas y libros en PDF, DOCX, XLSX y PPTX vinculados a cada asignatura.
- Base de datos secundaria aislada (`AgendaDocsCacheDB`) que almacena los archivos binarios sin ralentizar el horario.
- **Apertura Nativa en el SO:** Al pulsar *"↗ Abrir"* en Windows, el archivo se abre directamente en tu visor favorito (Adobe Acrobat, Word, Foxit Reader); en Android se lanza el selector nativo de apps.

### 6. ⚙️ Ajustes & Estudio de Personalización (`settings`)
- **Motor de Paletas Material You:** 8 combinaciones cromáticas de Google Pixel inyectadas en variables CSS `:root` con conmutación en $\le 1$ ms.
- **Soporte de Temas:** Modo Claro de alto contraste (WCAG $\ge 4.5:1$), Modo Oscuro profundo (`#101418`) y sincronización con el sistema operativo.
- **Copias de Seguridad Atómicas:** Exportación e importación en formato JSON para respaldar toda tu vida universitaria en un archivo portátil.

---

## 🏛️ Arquitectura de Software (Anti-Vibecoding)

El sistema está estructurado bajo **Clean Architecture & Feature-First**:

```mermaid
flowchart TD
    subgraph UI["Capa de Presentación (React 19)"]
        A["Navbar / BottomNav"]
        B["Vistas: Horario, Agenda, Materias, Docentes, Apuntes, Archivos, Estudio, Sala Local, Ajustes"]
        C["ErrorBoundary (Tolerancia a Fallos)"]
    end

    subgraph Domain["Capa de Dominio & Lógica"]
        D["Custom Hooks: useSchedule, useAgenda, useSubjects, useProfessors, useNotes, useStudyStats, useLocalRoom"]
        E["Cálculo de Cátedra Activa & Validadores"]
    end

    subgraph Data["Capa de Datos & Repositorios"]
        F["Patrón Repositorio (ISubjectRepository, etc.)"]
        G["Dexie.js / IndexedDB Principal"]
        H["AgendaDocsCacheDB (Blobs de Archivos)"]
    end

    subgraph OS["Puentes con el Sistema Operativo"]
        I["Electron IPC: contextBridge + shell.openPath"]
        J["Capacitor Android: SAF + AlarmManager"]
        K["Service Workers: Workbox Offline Cache"]
    end

    UI --> Domain
    Domain --> Data
    Domain --> OS
    Data --> G
    Data --> H
```

Para una explicación exhaustiva de las decisiones técnicas y patrones de diseño aplicados, consulta la [Visión Arquitectónica](docs/architecture/overview.md) y los [ADRs (Registros de Decisiones de Arquitectura)](docs/decisions/).

---

## 🚀 Guía Rápida de Instalación y Ejecución

### Prerrequisitos
- **Node.js:** `>= 20.x` (o LTS `22.x`)
- **Git:** `>= 2.40`
- **Java JDK:** `JDK 21` o `JDK 24` *(sólo si deseas compilar para Android)*

### 1. Clonar e Instalar
```bash
git clone https://github.com/JorgeBarrera117/Agenda-Universitaria.git
cd "Agenda-Universitaria"
npm install
```

### 2. Ejecutar en Modo Desarrollo
```bash
# Modo Web PWA (Navegador en http://localhost:5173)
npm run dev

# Modo Escritorio (Windows Electron con Hot-Reload)
npm run electron:dev
```

### 3. Compilar Paquetes de Producción
```bash
# Compilar versión Web para GitHub Pages / Hosting
npm run build

# Compilar instalador y portable para Windows (.exe)
npm run electron:build

# Compilar el APK de GitHub (variante "github")
npm run android:github
```

> [!IMPORTANT]
> Para **publicar** una versión hay que seguir [docs/release-process.md](docs/release-process.md) y usar la llave de firma de Android original (ver [SETUP.md](SETUP.md) §5). Un APK firmado con otra llave no se instala encima de la app de los estudiantes.

> [!TIP]
> ¿Vas a continuar el proyecto en otra computadora (persona o IA)? Empieza por la **[Guía de traspaso](docs/HANDOFF.md)** y luego [SETUP.md](SETUP.md).

---

## 📂 Estructura del Proyecto

```
Agenda-Universitaria/
├── .github/                 # Workflows de CI/CD (GitHub Pages y validación de PRs)
├── android/                 # Proyecto nativo Android (Capacitor Bridge & Java Plugins)
├── docs/                    # Documentación
│   ├── HANDOFF.md           # Guía de traspaso (empieza aquí)
│   ├── release-process.md   # Cómo publicar una versión
│   ├── architecture/        # Visión arquitectónica y mapa del proyecto
│   ├── decisions/           # ADRs (serie completa en decisions/adr/)
│   └── play-store/          # Ficha y guía de Google Play
├── electron/                # Proceso principal de Windows (main, preload, servidores de QR, Sala Local y MCP)
├── public/                  # Íconos vectoriales SVG, logotipos y manifest PWA
├── src/
│   ├── features/            # Módulos organizados por dominio (Feature-First)
│   ├── shared/              # ErrorBoundary, M3Select, base de datos Dexie y hooks globales
│   ├── App.tsx              # Componente raíz con arquitectura Keep-Alive (Tab Retention)
│   └── main.tsx             # Punto de entrada React 19 con ErrorBoundary global
├── CHANGELOG.md             # Historial completo de versiones
├── CONTRIBUTING.md          # Guía de contribución y buenas prácticas
├── AGENTS.md / CLAUDE.md    # Reglas para asistentes de IA
├── LICENSE                  # Licencia de código abierto MIT
├── README.md                # Presentación principal del repositorio
├── SETUP.md                 # Guía de configuración y onboarding en máquinas nuevas
├── VERSIONING.md            # Matriz de versiones multiplataforma
├── package.json             # Manifiesto de dependencias y scripts de construcción
└── vite.config.ts           # Configuración de empaquetado Vite y VitePWA
```

---

## 📚 Documentación y Recursos

* 🧭 **[Guía de traspaso](docs/HANDOFF.md):** reglas que no se pueden romper, trampas conocidas y estado del proyecto.
* 🗺️ **[Mapa del proyecto](docs/architecture/project-map.md):** carpetas, módulos, modelo de datos y puentes nativos.
* 🚀 **[Cómo publicar](docs/release-process.md):** changelog, compilación, firma, GitHub Releases y version.json.
* 🛠️ **[SETUP.md](SETUP.md):** Manual completo de instalación del entorno de desarrollo.
* 🏷️ **[VERSIONING.md](VERSIONING.md):** Política de versiones sincronizada entre Web, Android y Windows.
* 📜 **[CHANGELOG.md](CHANGELOG.md):** historial de versiones (las entradas recientes salen de `src/shared/constants/changelog.ts`).
* 🤖 **[AGENTS.md](AGENTS.md):** reglas para asistentes de IA · **[Asistentes de IA por MCP](docs/mcp-asistentes-ia.md)**.
* 🤝 **[CONTRIBUTING.md](CONTRIBUTING.md):** Convenciones de commits, estilo de código y flujo de ramas.
* 🏛️ **[Visión Arquitectónica](docs/architecture/overview.md):** Diagramas y diseño de capas del sistema.
* 📝 **[ADRs (Decisiones de Arquitectura)](docs/decisions/README.md):** índice de todas las decisiones (stack, widgets, botón Atrás, seguridad, tokens, respaldos, distribución, QR, accesibilidad, agenda, estudio, Sala Local, editor y MCP).

---

## 👨‍💻 Autoría y Créditos

* **Autor:** **Jorge I. Barrera V.**
* **Afiliación:** Estudiante de Ingeniería en Software, Universidad de Guayaquil.
* **Eslogan Institucional:** *"POR Y PARA LOS ESTUDIANTES"*
* **Licencia:** Distribuido bajo la [Licencia MIT](LICENSE).
