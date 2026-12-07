---
title: "ADR 033: Pasar datos por QR en la versión nativa"
date_created: 2026-12-07
date_modified: 2026-12-07
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, transferencia, qr, cifrado, red-local]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 033: Pasar datos por QR en la versión nativa

## Estado
**Aceptado** como paso C5 del plan de migración (`docs/plan-migracion.md` de la nativa). Afecta al
proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (versión 0.5.39-borrador). La app que se publica
no cambia.

## Contexto
- La app actual pasa todos los datos de un dispositivo a otro por la red local con un código QR
  (ADR 009):
  - quien muestra el QR abre un servidor HTTP temporal;
  - quien lo escanea se conecta;
  - lo que viaja va cifrado de extremo a extremo.
- Lo hacen tres anfitriones con el mismo protocolo v1: la app de Windows (`transferServer.cjs`), la de
  Android (`LocalTransferServer.java`) y quien escanea (`phoneTransferClient.ts`).
- La web escanea con jsQR sobre la cámara de la vista web y dibuja el QR con uqr. En la nativa no hay
  vista web en esa pantalla, y la app no depende de Google Play Services.
- La nativa ya escribe copias en el formato de la web como flujo (`BackupWriter.kt`) y sabe
  importarlas (`importBackupFrom`).

## Decisión
1. **El mismo protocolo v1, sin cambios.** Así la nativa se entiende con la app actual del teléfono y
   con la de Windows, en los dos sentidos:
   - invitación `agenda-transfer://v1?d=up|down&h=…&p=…&t=…&k=…`, con las mismas validaciones
     (`TransferProtocol.kt`, común): IPv4 privadas, como mucho 4, puerto 1024–65535, token y clave
     base64url;
   - rutas `/agenda-transfer/v1/hello|upload|download` y la cabecera `X-Agenda-Token`;
   - el cifrado: gzip, luego AES-256-GCM con IV de 12 bytes y AAD `agenda-transfer-v1:to-pc` o
     `…:to-phone`; se envía base64(IV ‖ cifrado+etiqueta).
2. **Lo que viaja es la copia de la web en «solo datos» más los archivos** (como
   `generateBackupData({ includeDocuments: true, scope: 'data' })`): sin perfil ni personalización.
   `writeBackup` gana un parámetro para incluir los archivos sin los ajustes.
3. **Por archivos en la caché, no en memoria.**
   - Al enviar, la copia se escribe como flujo: `writeBackup` → gzip → AES-GCM → base64 → un archivo
     en `cache/transfer/`. El servidor lo sirve y el cliente lo sube leyéndolo por partes.
   - Al recibir, el cuerpo va directo a un archivo y se descifra a otro.
   - Límite: el descifrado AES-GCM de Android guarda todo el cifrado en memoria hasta comprobar la
     etiqueta. Es el mismo límite que la web, que tiene todo el texto en memoria.
4. **El servidor, `LocalTransferServer.java` en Kotlin** (`transfer/TransferServer.kt`), con sus mismas
   reglas:
   - un solo uso y 5 minutos como máximo;
   - token de 36 hexadecimales comparado en tiempo constante;
   - se cierra tras 20 intentos con token malo;
   - 300 MB como máximo;
   - solo direcciones de wifi y punto de acceso (no las de datos móviles).
   El cliente usa `HttpURLConnection`: prueba las direcciones del QR a la vez y se queda con la
   primera que responde.
5. **El QR con ZXing «core» y la cámara con CameraX.**
   - ZXing core (`com.google.zxing:core`) es Java puro, Apache 2.0 y funciona sin internet. Dibuja el
     QR (una matriz que se pinta con Compose) y lo lee de los fotogramas de la cámara.
   - CameraX (`androidx.camera`) da la vista previa y el análisis de fotogramas en un `AndroidView`.
   - Las dos piezas son `expect`/`actual` (`QrCodeImage`, `QrScannerView`) como la isla del editor.
6. **La pantalla, como la web.**
   - En Ajustes → Datos y copias, la tarjeta «Pasar datos con otro dispositivo» con «Escanear un
     código», «Enviar a otro teléfono» y «Recibir de otro teléfono» (`TransferTile`).
   - Mismos pasos y textos que `HostTransferModal` y `PhoneTransferModal`: preparando, el QR con su
     cuenta atrás, conectado, resumen de lo recibido («N materias · N clases en el horario…»),
     confirmar antes de reemplazar, listo o error con «Generar otro código» / «Volver a escanear».
   - Restaurar usa la misma importación que una copia de archivo.
7. **Permisos:**
   - `INTERNET`, que la nativa no tenía;
   - `CAMERA`, con `uses-feature required=false`; se pide al abrir el lector;
   - `network_security_config` que permite http sin cifrar, como la app actual. Android no deja
     limitarlo por rangos de IP, y lo que viaja va cifrado de extremo a extremo.

## Consecuencias
- Un teléfono con la nativa puede recibir los datos de la PC o de la app actual, y enviarlos a
  cualquiera de ellas.
- El APK crece:
  - ZXing core: unos 550 KB;
  - CameraX: alrededor de 1 MB.
- El cifrado, el servidor y el cliente están en `androidMain`. Para Windows (etapa 4) se moverán a un
  conjunto JVM compartido: solo usan `javax.crypto`, `java.util.zip` y `java.net`.
- Se borra `cache/transfer/` al terminar o cancelar, y al abrir la pantalla otra vez.

## Alternativas descartadas
- **ML Kit (Google).** Lee bien los QR, pero la versión sin Play Services es un modelo cerrado de unos
  2,4 MB, y la otra exige Play Services.
- **jsQR en una vista web**, como la app actual. Suma una vista web solo para la cámara, y la nativa
  ya no la usa en esa pantalla.
- **Escribir un lector de QR propio.** Es mucho código delicado (corrección de errores Reed-Solomon,
  perspectiva) que ZXing ya resuelve y está probado.
- **Un protocolo nuevo** (otro cifrado o un formato binario). Rompería la compatibilidad con la app
  actual y con la PC, que es lo que da valor a este paso.
