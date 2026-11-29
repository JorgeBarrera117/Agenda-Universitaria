---
title: "ADR 008: Distribución dual de Android (GitHub y Google Play) con product flavors"
date_created: 2026-11-15
date_modified: 2026-11-15
type: permanente
status: completado
tags: [programacion, adr, arquitectura, android, google-play, gradle, capacitor, distribucion]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 008: Distribución dual de Android (GitHub y Google Play) con product flavors

## Estado
Aprobado e implementado (preparación, v1.7.10.77+). Aún no publicado en Google Play.

---

## Contexto

[[Agenda-Universitaria]] se distribuye en Android como APK desde GitHub Releases y **se actualiza sola**:
descarga el APK nuevo, verifica su SHA-256 y abre el instalador del sistema. Para eso usa el permiso
`REQUEST_INSTALL_PACKAGES`.

Se quiere dejar la app lista para Google Play sin publicarla todavía. Google Play impone reglas que
chocan con el actualizador:

- Una app de Play **no puede actualizarse por fuera de Play** (política *Device and Network Abuse*).
- `REQUEST_INSTALL_PACKAGES` es un permiso restringido: solo para apps cuyo propósito principal es
  instalar paquetes.
- Play exige **AAB** firmado con una **llave de subida propia** (hoy el APK se firma con la llave de
  depuración).

Además, las dos versiones deben evolucionar juntas: el proyecto cambia casi a diario y mantener dos
copias del código no es viable.

## Decisión

Usar **product flavors** de Gradle con una dimensión `distribution`:

| Flavor | Destino | Actualizaciones | Permiso de instalar |
|---|---|---|---|
| `github` (por defecto) | APK en GitHub Releases | Desde la app (como siempre) | Sí |
| `play` | AAB en Google Play | Las hace la tienda | **Quitado** |

- **Todo el código es común** (`src/main` y la web). Solo cambia una clase: `AppUpdater`, con una
  implementación por flavor (`src/github` descarga e instala; `src/play` rechaza con `STORE_MANAGED`).
  Así la versión de Play ni siquiera contiene el código que instala APK.
- `src/play/AndroidManifest.xml` elimina `REQUEST_INSTALL_PACKAGES` con `tools:node="remove"`.
- La web pregunta el canal con `WidgetBridge.getDistribution()`. En `play`, `checkForUpdates()`
  devuelve `status: 'store'` y Ajustes ofrece «Abrir en Google Play».
- **Firma:** `android/keystore.properties` (en `.gitignore`). Si no existe, todo usa la llave de
  depuración como antes y solo `bundlePlayRelease` se niega a compilar.
- **Salvaguardas en Gradle:** falla si se compila Play sin llave de publicación, o si el manifiesto
  final de Play vuelve a pedir `REQUEST_INSTALL_PACKAGES` (por un cambio futuro o un plugin).

## Alternativas descartadas

- **Rama o repositorio aparte para Play:** duplicaría el mantenimiento y las versiones se
  desincronizarían.
- **Un solo APK que decida en tiempo de ejecución:** el permiso y el código del instalador seguirían
  dentro del paquete subido a Play, que es justo lo que revisa Google.
- **Quitar el actualizador para todos:** los usuarios de GitHub perderían las actualizaciones
  automáticas.

## Consecuencias

- La tarea de Gradle para el APK de GitHub pasa a ser `assembleGithubDebug` y el archivo sale en
  `android/app/build/outputs/apk/github/debug/app-github-debug.apk`.
- El paquete para Play: `npm run android:play` → `app/build/outputs/bundle/playRelease/app-play-release.aab`.
- Las firmas son distintas: quien pase de GitHub a Play debe exportar su copia de seguridad,
  desinstalar e importar.
- Documentación operativa en el repositorio: `docs/play-store/guia-publicacion.md` (pasos) y
  `docs/play-store/ficha-tienda.md` (textos y formularios). Política de privacidad en
  `public/privacidad.html`.

## Conceptos relacionados

- Product flavors y source sets de Gradle: cada flavor suma su carpeta `src/<flavor>` a `src/main`.
- Manifest merger: `tools:node="remove"` quita un elemento heredado del manifiesto principal.
- Play App Signing: Google guarda la llave final; la propia queda como llave de subida.
