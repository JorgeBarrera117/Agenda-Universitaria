# Política de versiones

Una sola versión para las tres plataformas (Web, Android y Windows). Estado actual: **1.7.11.11**
(`versionCode` 171117).

## Esquema

`MAYOR.MENOR.PARCHE.N` — por ejemplo `1.7.11.11`.

| Parte | Cuándo sube |
|---|---|
| MAYOR (`1`) | Cambio de arquitectura o de formato de datos incompatible (no ha ocurrido) |
| MENOR (`7`) | Etapa grande del producto |
| PARCHE (`11`) | Bloque de funciones (p. ej. 1.7.11 = Sala Local, editor ampliado, MCP) |
| N (`11`) | Cada versión publicada dentro del bloque |

**Versiones de prueba privadas:** un quinto número (`1.7.11.11.1`, `.2`…). Se publican como borrador
en GitHub y no se anuncian en `public/version.json`.

La comparación de versiones está en `src/shared/utils/version.ts` (`compareVersions`, número por número y con cualquier cantidad de partes: `1.7.11.11.1` es mayor que `1.7.11.11`).

## `versionCode` de Android

Entero que **solo crece**: cada APK publicado (también los de prueba) usa el anterior **+ 1**. No hay
fórmula: 1.7.11.10 → 171116, 1.7.11.11 → 171117. Android rechaza instalar un `versionCode` menor o igual
al instalado, así que **nunca se reutiliza ni se baja**.

## Dónde se escribe

| Archivo | Campo |
|---|---|
| `src/shared/constants/appInfo.ts` | `version` (la que muestra y compara la app) |
| `android/app/build.gradle` | `versionCode` y `versionName` |
| `package.json` | `version`, `build.buildVersion`, `build.nsis.artifactName`, `build.portable.artifactName` |
| `src/shared/constants/changelog.ts` | Entrada de la versión (Novedades) |
| `public/version.json` | `latestVersion` y enlaces — **solo después** de publicar la Release |

Los `artifactName` se escriben a mano (`Agenda-Universitaria-Setup-v1.7.11.11.${ext}`) porque
electron-builder deforma las versiones de cuatro números.

El procedimiento completo, con comprobaciones, está en [docs/release-process.md](docs/release-process.md).

## Historia

- **1.0 – 1.5:** base offline-first (Dexie), materias, docentes, horario, editor inicial, PWA.
- **1.6:** ergonomía móvil, respaldos en Android (SAF), navegación agrupada.
- **1.7.0 – 1.7.9:** Material Design 3, paletas Material You, documentos, versión de Windows (Electron).
- **1.7.10:** widgets, Google Play preparado (variantes), transferencia por QR, accesibilidad, Agenda, modo estudio.
- **1.7.11:** Sala de Intercambio Local, editor de apuntes tipo Word (A4, APA, fórmulas), auditorías de accesibilidad, servidor MCP (prototipo).

El detalle de cada versión está en la app (Ajustes → Acerca de → Novedades), en
`src/shared/constants/changelog.ts` y en [GitHub Releases](https://github.com/JorgeBarrera117/Agenda-Universitaria/releases).
