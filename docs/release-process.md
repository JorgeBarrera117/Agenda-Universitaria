# Cómo publicar una versión

Procedimiento completo para publicar Android + Windows en GitHub Releases y avisar a las apps
instaladas. Es el mismo que se usó en la 1.7.11.11. **Publicar es público e irreversible para quien
actualice:** sigue el orden y no te saltes las comprobaciones.

> **Desde el 21 dic 2026** esta guía publica solo **web y Windows** (`1.7.11.N`). Android es la app nativa
> (`2.0.N`), que se compila en su repositorio: ver el [§3](#3-compilar-android-app-nativa). `android/app/build.gradle` de aquí
> se queda en 1.7.11.33.

> Requisitos: entorno de [SETUP.md](../SETUP.md), `gh` (GitHub CLI) con sesión iniciada y la **llave
> de firma de Android** restaurada en `%USERPROFILE%\.android\debug.keystore` (ver SETUP §5).

---

## 0. Esquema de versiones

- Versión de 4 números: `1.7.11.N` (ver [VERSIONING.md](../VERSIONING.md)).
- `versionCode` de Android (nativa): el anterior **+ 1**, nunca se repite (2.0.3 → 200003, 2.0.4 → 200004).
- **Versiones de prueba privadas:** quinto número (`1.7.11.11.1`), `versionCode` siguiente, Release en
  **borrador** y **sin tocar `public/version.json`** (ver §7).

## 1. Novedades (changelog)

Añade la entrada **arriba** de `CHANGELOG` en `src/shared/constants/changelog.ts`:

```ts
{
  version: '1.7.11.12',
  date: '2026-12-01',
  title: 'Tema de la versión en pocas palabras',
  changes: [
    { kind: 'nuevo', text: 'Qué puede hacer ahora el estudiante.' },
    { kind: 'mejora', text: '…' },
    { kind: 'correccion', text: '…' },
  ],
},
```

Textos en español, pensados para estudiantes (qué cambia para ellos, no detalles técnicos). Esta
entrada es la fuente de: la sección Novedades y el aviso «Lo nuevo» de la app, las notas de la Release
y los `highlights` de `version.json`.

Añade también la misma entrada arriba de [CHANGELOG.md](../CHANGELOG.md) (formato `## [versión] - fecha`, con **Nuevo / Mejora / Corrección**).

## 2. Subir la versión (3 archivos)

| Archivo | Qué cambiar |
|---|---|
| `package.json` | `"version"`, `build.nsis.artifactName` (`…Setup-v1.7.11.12.${ext}`), `build.portable.artifactName` (`…Portable-v1.7.11.12.${ext}`) y `build.buildVersion` |
| `src/shared/constants/appInfo.ts` | `version: '1.7.11.12'` |
| `src/shared/constants/changelog.ts` | La entrada del paso 1 |

> Los `artifactName` van escritos a mano porque electron-builder deforma las versiones de 4 números.

Comprueba y guarda:

```powershell
npx tsc -b --noEmit
npx oxlint            # 0 avisos; no añadas ninguno
git add package.json src/shared/constants/appInfo.ts src/shared/constants/changelog.ts
git commit -m "chore(release): bump version to 1.7.11.12"
git push origin main
```

## 3. Compilar Android (app nativa)

En `E:\proyectos\Agenda-Universitaria-Nativa`, con `versionCode`, `versionName` y `Changelog.kt` ya subidos.
**Sin** `-PagendaEnParalelo`: con esa opción sale la copia de pruebas, que tiene otro identificador.

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-24"
.\gradlew.bat --gradle-user-home "E:\DevCache\gradle" :composeApp:testReleaseUnitTest :composeApp:assembleRelease
Copy-Item composeApp\build\outputs\apk\release\composeApp-release.apk Agenda-Universitaria-v2.0.4.apk
```

**Copia el APK solo si Gradle terminó con «BUILD SUCCESSFUL».** Una vez, un build fallido dejó el APK
de la versión anterior y casi se publicó con el nombre nuevo.

Verifica antes de publicar (las herramientas están en `%LOCALAPPDATA%\Android\Sdk\build-tools\<versión>\`):

```powershell
aapt2 dump badging Agenda-Universitaria-v2.0.4.apk | Select-Object -First 1   # com.agenda.universitaria, versionCode y versionName nuevos
apksigner verify --print-certs Agenda-Universitaria-v2.0.4.apk               # SHA-256 1f386dcf…fdda69
```

- El SHA-256 del certificado **debe** ser `1f386dcffa5ac39e6ee1638e14bb75b6cb1414ab7dcffc2660456afe93fdda69`. Si es otro, no publiques: las apps instaladas no podrían actualizarse.
- Pruébalo como **actualización** en un emulador: instala encima la versión pública anterior y comprueba que conserva los datos.
- Se publica con `--latest=false` (la «más reciente» del repositorio es la de Windows). Cómo anunciarla está en el §6.

## 4. Compilar Windows

```powershell
npm run build
$salida = "$env:TEMP\agenda-release-v1.7.11.12"
npx electron-builder --win --config.directories.output=$salida
Copy-Item $salida\Agenda-Universitaria-Setup-v1.7.11.12.exe, $salida\Agenda-Universitaria-Portable-v1.7.11.12.exe .
```

- Usa una carpeta de salida propia y **fuera del proyecto** (dentro daba `EPERM`): si la app de escritorio está abierta desde `release/win-unpacked`, electron-builder falla con `EBUSY`. No cierres la app de nadie para compilar.
- Opcional: comprobar que `win-unpacked/resources/app.asar`, en esa carpeta, lleva el `appInfo-*.js` nuevo. Con `@electron/asar`, extrae **siempre en una carpeta temporal**, nunca en la raíz del repositorio (puede sobrescribir `index.html`).

## 5. Publicar la Release

```powershell
Get-FileHash Agenda-Universitaria-Setup-v1.7.11.12.exe, Agenda-Universitaria-Portable-v1.7.11.12.exe -Algorithm SHA256
$sha = git rev-parse HEAD   # el SHA completo: gh rechaza el corto
gh release create v1.7.11.12 Agenda-Universitaria-Setup-v1.7.11.12.exe Agenda-Universitaria-Portable-v1.7.11.12.exe --target $sha --title "v1.7.11.12 — <tema>" --notes-file notas.md --latest
```

Plantilla de `notas.md`: las secciones del changelog (Nuevo / Mejora / Corrección) y al final:

```markdown
## Descargas (SHA-256)
- Windows (instalador): `Agenda-Universitaria-Setup-v1.7.11.12.exe` — `<sha>`
- Windows (portable): `Agenda-Universitaria-Portable-v1.7.11.12.exe` — `<sha>`

Las apps instaladas se actualizan solas desde Ajustes → Acerca de la agenda → Buscar actualizaciones.
```

**Verifica la publicación:** descarga los archivos desde
`https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/download/v1.7.11.12/<archivo>`
(en una carpeta temporal) y comprueba que sus SHA-256 coinciden con los locales. Comprueba también que
`gh api repos/JorgeBarrera117/Agenda-Universitaria/releases/latest --jq .tag_name` devuelve la nueva.

## 6. Avisar a las apps: `public/version.json` (siempre al final)

```json
{
  "latestVersion": "1.7.11.12",
  "releaseDate": "2026-12-01",
  "apkUrl": "https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/latest",
  "apkDownloadUrl": "https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/download/v1.7.11.33/Agenda-Universitaria-v1.7.11.33.apk",
  "apkSha256": "<no cambia: es el del APK puente 1.7.11.33>",
  "desktopDownloadUrl": "https://github.com/JorgeBarrera117/Agenda-Universitaria/releases/download/v1.7.11.12/Agenda-Universitaria-Setup-v1.7.11.12.exe",
  "desktopSha256": "<sha del instalador Setup>",
  "webUrl": "https://jorgebarrera117.github.io/Agenda-Universitaria/",
  "highlights": ["2 o 3 frases cortas sacadas del changelog"]
}
```

```powershell
git add public/version.json
git commit -m "chore(release): announce v1.7.11.12 in version.json"
git push origin main
```

**¿Por qué al final?** Las apps leen este archivo desde `main`. Si se publica antes que la Release,
anuncian una descarga que todavía no existe. Si una versión no trae instalador de Windows nuevo, deja
los campos `desktop*` apuntando al último instalador publicado solo si sigue siendo el más reciente;
si no, quítalos.

**Apartado `android` (ADR 050; activo desde la nativa 2.0.0, 21 dic 2026).** Si `version.json` trae un
apartado `android` completo (`latestVersion`, `apkDownloadUrl`, `apkSha256` y, opcionalmente, `releaseDate`,
`apkUrl` y `highlights`), la app de Android lo usa en lugar de los campos generales; Windows y la web lo ignoran.

Desde la 2.0.0, Android es la nativa y se publica desde su repositorio (`E:\proyectos\Agenda-Universitaria-Nativa`):
- En las publicaciones de Windows y la web, **no toques el apartado `android`** ni subas un APK de Capacitor.
- Una nativa nueva se publica como Release con `--latest=false` y se verifica su SHA-256. Solo entonces se
  actualizan a la vez el apartado `android` (para quien aún tenga la PWA) y `public/nativa/version.json`, el
  canal de la propia nativa (`applicationId`, `latestVersion`, `versionCode`, `apkDownloadUrl`, `apkSha256`,
  `highlights`).
- `npm run test:actualizaciones` comprueba que los dos apunten al mismo APK.

## 7. Versiones de prueba privadas

Para probar en tus dispositivos sin avisar a nadie:

- Versión `1.7.11.12.1`, `versionCode` siguiente.
- `gh release create v1.7.11.12.1 … --draft` (sin `--latest`). Los borradores solo los ven los colaboradores.
- **No se toca `public/version.json`.**
- Cuando la prueba termine, se puede borrar el borrador.

## 8. Limpieza local

Solo se guarda en disco la última versión (`*.apk`, `*.exe` en la raíz y `release/v<versión>`); las
anteriores siguen en GitHub Releases. Borra las viejas solo cuando la nueva esté publicada y verificada.

---

## Problemas conocidos al compilar

| Síntoma | Causa y solución |
|---|---|
| `Gradle build daemon disappeared unexpectedly` | Poca RAM libre. Cierra servidores de desarrollo propios y usa `--no-daemon`. No cierres programas de otros. |
| electron-builder: `EBUSY` | La app corre desde `release/win-unpacked`. Usa `--config.directories.output=release/v<versión>`. |
| electron-builder: `EPERM` al renombrar `win-unpacked.tmp` | Otro programa retiene la carpeta. Genera en una carpeta temporal (`--config.directories.output=<temporal>`) y copia los `.exe` a `release/v<versión>`. |
| electron-builder: `WebAssembly.Memory(): could not allocate memory` | Poca memoria: `cd android; .\gradlew.bat --stop` antes de compilar Windows. |
| `gh release create`: `target_commitish is invalid` | Usa el SHA completo (`git rev-parse HEAD`), no el corto. |
| Un teléfono dice «Se produjo un error durante el análisis del paquete» (app «Desconocido») | El instalador no pudo copiar el APK: casi siempre falta espacio. Que libere unos 500 MB y reintente, o que descargue el APK desde la Release en el navegador y lo abra desde «Mis archivos». Desde la 1.7.11.17 la app revisa el espacio antes (ADR 008). |
| La app instalada no ofrece la actualización | ¿Se subió `version.json` a `main`? ¿`latestVersion` es mayor? ¿Los SHA-256 coinciden con los archivos publicados? |
| «signing with signtool.exe» en el registro | Es solo un mensaje: sin certificado, los `.exe` no se firman (no hay llave de Windows). |
