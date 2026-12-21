---
title: "ADR 050: Canal propio de Android y paso de la PWA a la app nativa"
date_created: 2026-12-21
date_modified: 2026-12-21
type: permanente
status: aceptado
tags: [programacion, adr, actualizaciones, android, nativa, capacitor, migracion]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 050: Canal propio de Android y paso de la PWA a la app nativa

## Estado
**Aceptado y aplicado (2026-12-21)**:
- la versión puente se publicó como 1.7.11.33;
- la nativa 2.0.0 se publicó como Release `v2.0.0` con `--latest=false`;
- el mismo día se añadieron el apartado `android` de `public/version.json` y `public/nativa/version.json`, el canal propio de la nativa.

Al instalar, Android muestra el aviso de Google Play Protect: hay que elegir «Instalar sin analizar».

## Contexto
- En Android, la app que hoy se publica es la PWA empaquetada con Capacitor (`com.agenda.universitaria`). La reescritura nativa (Kotlin + Compose, disco E) ya puede reemplazarla. Se instala encima con el mismo identificador y la misma llave (`1f386dcf…fdda69`), y al abrirse por primera vez copia los datos de la PWA (paso F1 de la nativa; corregido para la 1.7.11.32 en la nativa 0.5.127).
- Las tres versiones (web, Windows y Android) leen el mismo `public/version.json`, con un solo `latestVersion`. Si se anunciara la nativa ahí, Windows y la web avisarían de una versión que no existe para ellos.
- El dueño decidió (2026-12-21) que todo se publica desde el repositorio público `Agenda-Universitaria`: la web en Pages; Windows, la PWA de Android y la nativa en sus Releases. El código de la nativa sigue privado: solo se sube el APK.

## Decisión

### 1. Apartado opcional `android` en `version.json`
```json
"android": {
  "latestVersion": "2.0.0",
  "releaseDate": "AAAA-MM-DD",
  "apkUrl": "https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/tag/v2.0.0",
  "apkDownloadUrl": "https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/download/v2.0.0/Agenda-Universitaria-Nativa-v2.0.0.apk",
  "apkSha256": "<64 hex>",
  "highlights": ["…"]
}
```
- Solo vale **completo**: versión válida, APK de los Releases del repositorio y su huella SHA-256. Si le falta algo se ignora entero y Android sigue como hasta ahora.
- En Android (canal GitHub), si existe, **reemplaza** a `latestVersion`, `apkDownloadUrl`, `apkSha256`, `releaseDate` y `highlights`, aunque `latestVersion` sea más nueva. Desde ese momento Android sigue su propio camino. Windows y la web no lo leen.
- La lectura está en `src/shared/utils/versionManifest.ts`, sin dependencias de Capacitor, con `npm run test:actualizaciones`. `updateService.ts` la usa y aplica `releaseForAndroid` solo en la plataforma nativa.

### 2. La instalación no cambia
`AppUpdater.java` (sabor `github`) ya exige la huella, el mismo identificador de paquete y un `versionCode` mayor. La nativa cumple las tres condiciones, así que Android la instala como una actualización y conserva los datos para que la nativa los copie.

### 3. Números de versión
- La nativa que reemplace a la PWA se publica como **2.0.0**, con un `versionCode` muy por encima del de la PWA (171152 en la 1.7.11.32), por ejemplo **200000**. Desde ahí la nativa sube su propio código y la PWA de Android no vuelve a publicarse.
- Después del cambio, la nativa se actualiza con su propio aviso, `public/nativa/version.json`, que ya lee.

### 4. Orden de publicación
1. Publicar la versión puente de la PWA (1.7.11.33) en las tres plataformas, sin el apartado `android`.
2. Prueba del dueño con su teléfono real (F3), con copia previa.
3. Subir la nativa 2.0.0 a un Release del repositorio público **sin marcarla como «Latest»** (`gh release create … --latest=false`), verificar su SHA-256 y escribir `public/nativa/version.json`. Así `releases/latest`, el enlace de respaldo de Windows, sigue llevando al instalador de Windows; Android usa `android.apkUrl`.
4. Por último, añadir el apartado `android` a `public/version.json`.

## Consecuencias
- **Positivas:** un solo lugar de publicación; Windows y la web no se enteran del cambio; la migración usa el instalador y las comprobaciones que ya existen; si el apartado viene mal, no pasa nada.
- **A vigilar:** solo las instalaciones que ya tengan la versión puente verán el apartado `android`. Las más viejas seguirán viendo `latestVersion` hasta actualizarse a la puente. Por eso la puente debe publicarse y circular antes de anunciar la 2.0.0. La versión de Google Play (sabor `play`) no consulta GitHub y queda fuera.

## Alternativas descartadas
- **Repositorio aparte para la nativa:** habría que hacer público un segundo repositorio y cambiar a dónde apuntan los dos actualizadores; dos lugares que mantener.
- **Anunciar 2.0.0 en `latestVersion`:** Windows y la web ofrecerían una versión que no es para ellos.
- **Copia manual (exportar e importar):** pierde a quien no la haga y deja atrás el PIN, el papel tapiz y los contactos de la Sala Local.
