# Visión arquitectónica

Capas y principios del sistema. Para el detalle de archivos, tablas y canales, ver el
[mapa del proyecto](project-map.md); para el porqué de cada decisión, las [ADR](../decisions/README.md).

## 1. Filosofía

**Offline-first / local-first:** el dispositivo del estudiante es el dueño y custodio de sus datos. No
hay servidor, cuentas ni telemetría. Internet solo se usa para buscar actualizaciones (lectura de
`public/version.json` en GitHub). Lo que se comparte con otros (Sala Local, QR) viaja por la red local
y va cifrado.

```mermaid
graph TD
    subgraph UI["Presentación (React 19 + Tailwind v4 + Material Design 3)"]
        Nav["Navbar, BottomNav, PageHeader"]
        Views["Horario · Agenda · Materias · Biblioteca (apuntes y archivos) · Estudio · Ajustes"]
        Shared["Componentes comunes: Modal, FormSheet, M3Select, ContextualToast, ErrorBoundary"]
    end

    subgraph Domain["Estado y dominio (hooks por feature)"]
        Hooks["useSchedule · useAgenda · useSubjects · useProfessors · useNotes · useStudyStats · useLocalRoom · useAppSettings"]
        Services["Servicios: notificaciones, widgets, respaldos, exportar/imprimir, protocolos de Sala Local y QR, MCP"]
    end

    subgraph Data["Persistencia (Patrón Repositorio)"]
        Repos["Repositorios por feature"]
        Dexie[("AgendaUniversitariaDB (Dexie 4)")]
        Docs[("AgendaDocsCacheDB (binarios de documentos)")]
    end

    subgraph Bridges["Puentes de plataforma"]
        Android["Android: WidgetBridge, LocalRoom, StudyTimer, LocalNotifications"]
        Electron["Windows: window.electronAPI → main.cjs (recordatorios, respaldos, actualizaciones, Sala Local, QR, MCP)"]
        PWA["Web: Service Worker (Workbox)"]
    end

    UI --> Domain
    Domain --> Data
    Domain --> Bridges
    Repos --> Dexie
    Repos --> Docs
```

## 2. Capas

1. **Presentación:** React 19 con TypeScript estricto y los tokens de Material Design 3 (`var(--color-md-…)`), con paletas Material You generadas.
   - Las pestañas principales se mantienen montadas («keep-alive»): las ocultas usan `content-visibility: hidden`, así se conservan el scroll y el estado al cambiar de pestaña.
   - Formularios y editores van envueltos en `ErrorBoundary`.
2. **Dominio:** cada feature expone hooks reactivos (`useLiveQuery` de Dexie) y servicios sin UI. Ejemplos de servicios: avisos de clases y de agenda, widgets, motor de la Sala Local, exportación de apuntes y herramientas MCP.
3. **Persistencia:** solo los repositorios hablan con Dexie.
   - Las migraciones son aditivas (`version(n+1)`).
   - Los binarios de documentos van en una base aparte para no frenar las consultas.
4. **Puentes de plataforma:** el mismo código web llama a capacidades nativas por contratos tipados.
   - **Android:** `registerPlugin` de Capacitor (plugins Java propios).
   - **Windows:** `window.electronAPI` (`contextBridge` + IPC, tipos en `src/electron.d.ts`).
   - **Web:** cada función degrada con elegancia cuando el puente no existe.

## 3. Seguridad

- **HTML de los apuntes:** se sanea con DOMPurify y hay una CSP estricta en `index.html` (ADR 004).
- **Electron:**
  - `contextIsolation` activado y `nodeIntegration` desactivado;
  - IPC con validación de argumentos;
  - enlaces externos solo por protocolos permitidos;
  - documentos solo con extensiones permitidas.
- **Servidores locales** (QR, Sala Local, MCP): token o PIN, comparaciones en tiempo constante y límites de tamaño. El de MCP escucha solo en `127.0.0.1`.
- **Actualizaciones:** solo desde URLs de los Releases del repositorio y verificadas con SHA-256 antes de instalar.
- **Bloqueo de la app** con PIN o huella (`features/security`); el servidor MCP lo respeta.
