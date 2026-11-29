---
title: "ADR 001: Selección de Stack Tecnológico y Arquitectura Offline-First"
date_created: 2026-10-14
date_modified: 2026-10-14
type: permanente
status: completado
tags: [adr, arquitectura, pwa, react, indexeddb]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ⚖️ ADR 001: Selección de Stack Tecnológico y Arquitectura Offline-First

## 📌 Contexto
Para la creación de la Agenda Universitaria PWA, se requiere una solución que permita a los estudiantes gestionar horarios, profesores y apuntes en cualquier lugar (incluso en aulas sin conexión a internet). Se debe definir el stack de frontend, el mecanismo de almacenamiento local y la estrategia de empaquetado PWA, garantizando alto rendimiento, código mantenible y buenas prácticas de ingeniería de software.

## 🔄 Opciones Consideradas
1. **Opción A: React + Vite + Dexie.js (IndexedDB) + vite-plugin-pwa (Workbox) + Tailwind CSS**
   - SPA moderna y ligera con TypeScript.
   - IndexedDB permite almacenamiento estructurado de hasta cientos de MB (ideal para apuntes largos).
   - `vite-plugin-pwa` automatiza el registro de Service Workers y generación de manifest.
2. **Opción B: Next.js (App Router) + SQLite en WASM o LocalStorage**
   - Mayor sobrecarga de servidor/SSR innecesaria para una herramienta local-first de uso personal offline.
   - `localStorage` tiene un límite de 5MB y bloquea el hilo principal en lecturas/escrituras síncronas.
3. **Opción C: Vanilla JS + Service Worker manual**
   - Control total de bajo nivel pero alta fricción para reactividad de estado y componentes complejos (editor de apuntes, vista de calendario).

## ✅ Decisión
Elegimos la **Opción A (React + Vite + TypeScript + Dexie.js + vite-plugin-pwa + Tailwind CSS)** porque:
1. Ofrece persistencia asíncrona no bloqueante mediante **IndexedDB** con tipado estricto y consultas reactivas a través de Dexie.
2. **Vite + Workbox** provee la mejor experiencia de desarrollo y una generación optimizada de PWA con soporte completo de instalación y caché offline.
3. El enfoque modular por características (**Feature-First**) y el **Patrón Repositorio** desacoplan la lógica de persistencia de la interfaz de usuario.

## ⚠️ Consecuencias
* **Positivas:**
  - Funcionamiento 100% offline garantizado tras la primera carga.
  - Gran capacidad de almacenamiento para apuntes extensos.
  - Velocidad instantánea de renderizado (0ms de latencia de red).
  - Fácil escalabilidad hacia sincronización con la nube en el futuro si se requiere.
* **Negativas (Trade-offs):**
  - Los datos residen en el navegador del dispositivo actual (requiere ofrecer función de exportar/importar copia de seguridad en JSON).
  - IndexedDB puede ser eliminado por el navegador si el dispositivo se queda críticamente sin espacio de disco (se soluciona solicitando `navigator.storage.persist()`).
