# Configurar el entorno de desarrollo

Guía para dejar una computadora nueva lista para desarrollar, probar y publicar **Agenda Universitaria**.
El proyecto se desarrolla en **Windows** (la app de escritorio y los scripts de Android usan `gradlew.bat`
y PowerShell); la versión web funciona en cualquier sistema.

> Si es tu primer día en el proyecto, lee antes [docs/HANDOFF.md](docs/HANDOFF.md).

---

## 1. Requisitos

| Herramienta | Versión usada (nov 2026) | Para qué |
|---|---|---|
| Node.js | 24.x (la CI usa 22) | Vite, TypeScript, Electron, electron-builder |
| Git | ≥ 2.40 | Control de versiones |
| GitHub CLI (`gh`) | reciente, con `gh auth login` | Publicar Releases |
| JDK | 24 (`C:\Program Files\Java\jdk-24`) | Compilar Android con Gradle |
| Android Studio / SDK | SDK 36, build-tools 37.0.0 | Compilar y verificar el APK (`aapt2`, `apksigner`) |

Variable `JAVA_HOME` (PowerShell):

```powershell
[System.Environment]::SetEnvironmentVariable('JAVA_HOME', 'C:\Program Files\Java\jdk-24', 'User')
```

---

## 2. Clonar e instalar

```powershell
git clone https://github.com/JorgeBarrera117/Agenda-Universitaria.git
cd Agenda-Universitaria
npm ci
```

`npm ci` instala exactamente lo que fija `package-lock.json`. No actualices dependencias sin motivo:
Tiptap, MathLive, Capacitor y Electron tienen versiones probadas juntas.

---

## 3. Desarrollo

| Objetivo | Comando | Notas |
|---|---|---|
| Web | `npm run dev` | `http://localhost:5173`, recarga en caliente |
| Escritorio (Windows) | `npm run electron:dev` | Vite + Electron con DevTools |
| Android | `npm run build`, `npx cap sync android`, `npx cap open android` | Ejecutar desde Android Studio en un teléfono o emulador |

**Probar la app de escritorio sin tocar tus datos reales** (los datos de la app instalada están en
`%APPDATA%\agenda-universitaria` y la versión de desarrollo usa la misma carpeta):

```powershell
$env:NODE_ENV = "development"
.\node_modules\electron\dist\electron.exe electron\main.cjs --user-data-dir="$env:TEMP\agenda-perfil-prueba"
```

---

## 4. Comprobar antes de guardar cambios

```powershell
npx tsc -b --noEmit   # tipos (sin any)
npm run lint          # oxlint: línea base actual de 16 avisos; no añadas nuevos
npm run build         # tsc + vite build (lo mismo que hace la CI)
```

---

## 5. Llave de firma de Android (imprescindible para publicar)

Los APK publicados en GitHub se firman con la **llave de depuración** de la computadora del autor:

- Alias `androiddebugkey`, contraseña estándar `android`.
- Huella SHA-256 `1F:38:6D:CF:FA:5A:C3:9E:6E:E1:63:8E:14:BB:75:B6:CB:14:14:AB:7D:CF:FC:26:60:45:6A:FE:93:FD:DA:69`.

Android solo instala una actualización firmada con **la misma llave**. Si compilas en otra computadora
con su propia llave de depuración, ese APK **no se podrá instalar encima** de la app de los estudiantes.

En una computadora nueva:
1. Pide al autor el archivo `debug.keystore` (se guarda fuera del repositorio; **nunca** se sube a GitHub).
2. Cierra Android Studio y detén Gradle (`cd android; .\gradlew.bat --stop`).
3. Cópialo a `%USERPROFILE%\.android\debug.keystore`, reemplazando el que exista.
4. Tras compilar, verifica la firma (ver [docs/release-process.md §3](docs/release-process.md)).

La llave de **Google Play** todavía no existe; cuando se cree, irá en `android/keystore.properties` +
un `.jks` (ambos ignorados por Git). Ver [docs/play-store/guia-publicacion.md](docs/play-store/guia-publicacion.md).

**Windows** no tiene llave: los `.exe` no están firmados y la integridad de las actualizaciones se
asegura con el SHA-256 de `public/version.json`.

---

## 6. Compilar paquetes

| Paquete | Comando | Salida |
|---|---|---|
| Web (PWA) | `npm run build` | `dist/` (la publica `deploy-pages.yml` al hacer push a `main`) |
| APK de GitHub | `npm run android:github` | `android/app/build/outputs/apk/github/debug/app-github-debug.apk` |
| AAB de Google Play | `npm run android:play` | Requiere `android/keystore.properties` |
| Windows (instalador + portable) | `npx electron-builder --win --config.directories.output=release/v<versión>` | `release/v<versión>/` |
| Windows sin instalador (prueba) | `npm run electron:pack` | `release/win-unpacked/` |

Para publicar, sigue **siempre** [docs/release-process.md](docs/release-process.md).

---

## 7. Problemas frecuentes

| Problema | Solución |
|---|---|
| `JAVA_HOME is not set` | Define `JAVA_HOME` (§1) o antepón `$env:JAVA_HOME = "C:\Program Files\Java\jdk-24"`. |
| `Gradle build daemon disappeared unexpectedly` | Falta RAM: cierra servidores de desarrollo y usa `.\gradlew.bat assembleGithubDebug --no-daemon`. |
| electron-builder falla con `EBUSY` | La app corre desde `release/win-unpacked`: compila en otra carpeta (`--config.directories.output`). |
| Vite: `504 Outdated Optimize Dep` | Una dependencia cargada bajo demanda no está en `optimizeDeps.include` de `vite.config.ts`: añádela y reinicia `npm run dev`. |
| La recarga en caliente se queda a medias tras un error de sintaxis | Recarga la página por completo. |
| `Rendered fewer hooks than expected` | Hay un `return` antes de algún hook: declara todos los hooks al principio del componente. |
| La vista Hoja no pagina en una pestaña de fondo | El navegador pausa `requestAnimationFrame` en pestañas ocultas; prueba con la pestaña visible. |
