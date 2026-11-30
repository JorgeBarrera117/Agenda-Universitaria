---
title: "ADR 017: Permisos al primer inicio y copia de seguridad completa"
date_created: 2026-11-30
date_modified: 2026-11-30
type: permanente
status: implementado
tags: [programacion, adr, arquitectura, android, capacitor, permisos, respaldo, privacidad, ux]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 017: Permisos al primer inicio y copia de seguridad completa

## Estado
Implementado en `main` (saldrá en la 1.7.11.13). Probado en la vista previa web (primer inicio en un
sitio limpio, Ajustes → Permisos con permisos simulados, exportar y restaurar una copia completa). El
código nativo de Android compila; falta probarlo en un teléfono real y en la app de escritorio.

---

## Contexto

1. **Permisos dispersos.** La agenda usa notificaciones, micrófono (notas de voz), cámara (fotos y QR),
   dispositivos cercanos (Sala Local sin wifi) e «instalar apps» (actualizaciones del APK de GitHub).
   Cada uno se pedía solo al usar su función, y en Windows la app pedía el de notificaciones sola al
   arrancar. El estudiante no tenía un lugar donde ver qué estaba activado ni volver a activarlo.
2. **Copias incompletas.** El respaldo JSON guardaba materias, horario, apuntes, fotos, audios y agenda,
   pero no el perfil (nombre, carrera, foto), los colores, el papel tapiz ni los Archivos de las
   materias. Al cambiar de teléfono había que personalizar todo otra vez. Además, al restaurar se
   perdían el formato APA y la configuración de página de cada apunte.

## Decisión

### 1. Un solo servicio de permisos
`features/settings/services/appPermissions.ts` reúne los permisos (`APP_PERMISSIONS`, con
«Recomendado» u «Opcional») y sabe consultarlos y pedirlos en cada plataforma:

| Permiso | Android | Web | Windows (Electron) |
|---|---|---|---|
| Notificaciones | `LocalNotifications` | `Notification` | `Notification` → diálogo propio de `main.cjs` («denied» se trata como «se puede pedir») |
| Micrófono y cámara | `WidgetBridge.checkPermissions/requestPermissions` (alias nuevos) | Permissions API + `getUserMedia` (se abre y se cierra) | concedidos por la app |
| Dispositivos cercanos | `LocalRoom.nearbyStatus` / `requestNearbyPermissions('guest')` | — | — |
| Instalar actualizaciones | `canInstallPackages` / `openInstallPermissionSettings` (solo canal `github`) | — | — |

Estados: `granted`, `prompt`, `denied` (Android ya no pregunta → «Abrir ajustes», nuevo
`WidgetBridge.openAppSettings`), `blocked` (el navegador lo bloqueó → candado de la barra), `missing`
(el equipo no tiene la pieza) y `unsupported` (no se muestra).

**Por qué alias en `WidgetBridgePlugin`:** con `@Permission(alias = …)` Capacitor da gratis
`checkPermissions()` y `requestPermissions()` a la web, sin escribir código de permisos a mano. La
grabación y la cámara siguen pidiéndolos también al usarse (`BridgeWebChromeClient`).

### 2. Ventana del primer inicio y Ajustes → Permisos
- `PermissionsIntroModal` aparece en la **primera instalación** (marca `agenda_permissions_intro_v1`).
  Las instalaciones anteriores se reconocen por claves que solo existen si la agenda ya se usó y no la
  ven. Si en el equipo no hay nada que pedir, no se muestra. Va después del bloqueo con PIN y antes de
  «Lo nuevo», la actualización y el recordatorio de copia.
- «Activar los recomendados» pide uno tras otro (cada uno con su diálogo del sistema).
- La misma lista (`PermissionsList`) vive en Ajustes → Sistema → **Permisos**, con el número de
  pendientes en la fila. El estado se vuelve a leer al regresar a la app (`visibilitychange`), porque
  el estudiante pudo cambiarlo en los ajustes del sistema.
- Windows deja de pedir el permiso de notificaciones solo al arrancar.

### 3. Copia de seguridad completa
- Ajuste nuevo `backupScope` (`'full'` de fábrica, o `'data'`), elegido en Ajustes → Datos y copias.
  Vale también para la copia automática semanal.
- La copia completa suma a `data`: `settings` (lista blanca de ajustes: perfil y foto, tema, paleta y
  paleta propia, papel tapiz, tarjetas, tamaño de texto, avisos y tonos), `wallpaperImage` (la foto del
  papel tapiz) y `documents` (los Archivos de las materias). El archivo se llama
  `agenda_universitaria_copia_completa_<fecha>.json` y lleva `scope: "full"`.
- **No viajan** el Modo Ultra Fluidez (depende de la memoria de cada equipo) ni el bloqueo con PIN o huella.
- **Al restaurar** (`settingsBackup.ts`), cada valor se valida contra su tipo y sus valores posibles;
  lo inválido se ignora y se conserva lo actual. La paleta propia exige sus 19 colores; sin ella, o sin
  la foto del papel tapiz, se vuelve a lo de fábrica. Se aplica al momento (`writeStoredSettings` avisa
  a toda la app con `agenda_settings_updated`).
- La transferencia entre dispositivos queda como estaba (datos y Archivos, sin el perfil): `scope: 'data'`.
- Corrección: los apuntes restaurados conservan `docFormat` (APA) y `pageSetup`.

## Consecuencias

**Positivas**
- El estudiante ve en un solo lugar qué puede usar la agenda y lo activa con un toque.
- Cambiar de teléfono o de PC deja la agenda igual que antes, con su foto y sus colores.
- Los respaldos de otra persona no pueden romper la interfaz: lo raro se descarta.

**Negativas / riesgos**
- La copia completa pesa más (fotos y Archivos en base64). Por eso se puede elegir «Solo datos».
- Los respaldos nuevos con perfil no los entienden las versiones anteriores (ignoran `settings`; los
  datos sí se restauran).
- Hace falta un APK nuevo: los alias de permisos y `openAppSettings` son código nativo.

## Siguientes pasos
- Probar en un teléfono real: los diálogos de Android 13+ (notificaciones, cercanos), «Abrir ajustes»
  tras negar dos veces y el regreso desde la pantalla de «Instalar apps».
- Probar en la app de Windows el diálogo de notificaciones desde la ventana de permisos.

## Relacionado
- [[ADR_013_Sala_de_Intercambio_Local]] (dispositivos cercanos)
- [[ADR_008_Distribucion_Dual_GitHub_y_Google_Play]] (instalar actualizaciones solo en `github`)
- [[ADR_003_Navegacion_LIFO_Hardware_Back_Button]] (las ventanas usan `Modal`, que ya registra el botón Atrás)
