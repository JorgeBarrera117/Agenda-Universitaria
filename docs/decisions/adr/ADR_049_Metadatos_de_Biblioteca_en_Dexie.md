---
title: "ADR 049: Metadatos de Biblioteca en Dexie (v10)"
date_created: 2026-12-19
date_modified: 2026-12-19
type: permanente
status: propuesto
tags: [programacion, adr, dexie, biblioteca, archivos, offline-first]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 049: Metadatos de Biblioteca en Dexie (v10)

## Estado
**Propuesto (2026-12-19)**, en la rama `borrador/pwa-fases-4-7` (PWA, Android y Windows). Sin publicar.

## Contexto
- Los documentos vinculados de cada materia (**Biblioteca → Archivos**) guardaban sus binarios (`Blob`) en la base IndexedDB aparte `AgendaDocsCacheDB`, pero sus metadatos (`id`, `subjectId`, `name`, `fileExtension`, `mimeType`, `sizeBytes`, `createdAt`, `isExternalLink`, `externalUrl`) vivían como un JSON único en `localStorage['agenda_subject_documents_metadata_v1']`.
- Guardar metadatos de dominio en `localStorage` rompía la cadena `componente → hook → repositorio → Dexie`, obligaba a parsear el JSON completo en cada lectura, impedía usar `useLiveQuery` para reactividad entre vistas y pestañas, y exigía eventos manuales (`agenda_documents_updated`) para mantener sincronizados los contadores de `Navbar` / `BottomNav`.

## Decisión

### 1. Tabla `subjectDocuments` en Dexie **versión 10**
- Se añade únicamente una nueva versión aditiva al final de `src/shared/db/AppDatabase.ts` (sin tocar las versiones 1 a 9):
  ```ts
  this.version(10).stores({
    subjectDocuments: 'id, subjectId, createdAt',
  });
  ```
- Los binarios (`Blob`) **se mantienen** en `AgendaDocsCacheDB` para no arriesgar migraciones pesadas de archivos de decenas o cientos de MB ni inflar la base principal.

### 2. Patrón Repositorio y migración idempotente sin pérdida
- Se crea `src/features/subjects/repositories/documentRepository.ts`, que centraliza todo acceso a metadatos (`getAll`, `getBySubject`, `getById`, `count`, `put`, `updateSubject`, `delete`, `replaceAll`).
- `ensureDocumentsMigrated()` corre una sola vez por sesión (promesa singleton memoizada):
  - Si no existe la bandera `agenda_subject_documents_migrated_v10_b` y hay registros válidos en `localStorage['agenda_subject_documents_metadata_v1']`, los copia de forma segura a `db.subjectDocuments` con `bulkPut` (sin sobrescribir registros más nuevos ni borrar los binarios).
  - **Corrección (2026-12-19):** la primera versión escribía dentro de `useLiveQuery`, donde Dexie solo deja leer; el error se ignoraba y aun así se marcaba como hecho, así que la Biblioteca salía vacía. Ahora las consultas solo *piden* el traslado (`schedule`, fuera de la consulta), la marca se guarda solo si el guardado termina bien y cambió de nombre para que se repita en quien ya abrió esa versión. La lógica está en `src/features/subjects/utils/legacyDocuments.ts`, con `npm run test:biblioteca`.
  - La clave antigua queda sin nuevas escrituras, solo como respaldo de migración para equipos que actualicen desde versiones anteriores.

### 3. Compatibilidad 100% con el respaldo `version: 2`
- `exportDocuments()` y `replaceAllDocuments()` en `documentStorage.ts` conservan exactamente la misma estructura JSON `data.documents` (incluyendo `dataUrl` para archivos locales y `externalUrl` para enlaces).
- La validación pura vive en `validateDocumentsPayload` (`src/shared/utils/backupSchema.ts`) y está cubierta por `npm run test:backup`.

## Consecuencias
- **Positivas:** reactividad automática con `useLiveQuery` en `useSubjectDocuments` y `useTabCounts`, consultas indexadas por `subjectId` y `createdAt`, cumplimiento estricto de Clean Architecture y eliminación de escrituras síncronas de metadatos en `localStorage`.
- **Neutrales / a vigilar:** las lecturas fuera de hooks (`roomItems.ts`, `mcpTools.ts`, `mcpExtraTools.ts`) pasan a ser `async`, y la migración inicial conserva la clave heredada para evitar cualquier riesgo en actualizaciones interrumpidas.
