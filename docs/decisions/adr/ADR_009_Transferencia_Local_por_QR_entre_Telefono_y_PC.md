---
title: "ADR 009: Pasar datos entre el teléfono y la PC por wifi con un código QR"
date_created: 2026-11-15
date_modified: 2026-11-17
type: permanente
status: completado
tags: [programacion, adr, arquitectura, electron, android, capacitor, seguridad, cifrado, red-local, qr]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 009: Pasar datos entre el teléfono y la PC por wifi con un código QR

## Estado
Aprobado e implementado (después de v1.7.10.80). Funciona entre la app de Android y la app de Windows.

---

## Contexto

[[Agenda-Universitaria]] guarda todo en el dispositivo (IndexedDB, ver [[ADR_006_Estrategia_Multicanal_de_Respaldo_Local_First]]).
Para llevar los datos del teléfono a la PC había que exportar un `.json` y moverlo por WhatsApp,
Drive o cable. Se propuso hacerlo con un código QR, estando los dos dispositivos en la misma red.

Restricciones que condicionan el diseño:

- **Un QR no puede llevar los datos.** Caben unos 2-3 KB, y un respaldo con fotos y audios pesa MB.
- **Una página web no puede recibir conexiones.** Los navegadores no dejan abrir un servidor, y una
  página `https://` bloquea las peticiones a `http://192.168.x.x` por ser contenido mixto.
- La app es **offline-first**: no puede depender de un servidor en internet ni de Google Play Services.
- La red de la universidad es compartida: cualquiera en el mismo wifi podría ver el tráfico.

## Decisión

**El QR lleva una "invitación"; los datos van directamente por la red local, cifrados de extremo a extremo.**

1. **La PC (Electron) es el servidor.**
   - `electron/transferServer.cjs` abre un servidor HTTP temporal (módulo `http` de Node) en un
     puerto aleatorio.
   - Vive solo mientras está abierta la pantalla, 5 minutos como máximo, y atiende **una sola**
     transferencia.
   - Exige un token de un solo uso, que compara en tiempo constante. Tras 20 tokens incorrectos se cierra.
2. **El QR** (`agenda-transfer://v1?d=up|down&h=IPs&p=puerto&t=token&k=clave`) indica:
   - hacia dónde van los datos;
   - las IPv4 privadas de la PC, con wifi o ethernet primero y adaptadores virtuales al final;
   - el puerto y el token;
   - la **clave AES-256**.
3. **Cifrado en la interfaz, no en el proceso principal** (`transferCrypto.ts`): gzip, luego
   AES-256-GCM con *additional data* que liga el paquete a su dirección. El proceso principal de
   Electron solo reenvía texto cifrado, y la clave nunca viaja por la red.
4. **El teléfono (Android) es el cliente.**
   - Lee el QR con la cámara (`getUserMedia` + **jsQR**, en el propio teléfono y sin internet).
   - Se conecta con **CapacitorHttp**, el HTTP nativo de Android. Así evita el bloqueo de contenido
     mixto y el CORS de la WebView.
   - Solo acepta IPs de redes privadas.
   - Prueba todas las direcciones a la vez y se queda con la primera que responde.
5. **Confirmación antes de reemplazar.**
   - Restaurar borra y vuelve a cargar los datos (`restoreFromRawJson`). El dispositivo que recibe
     muestra qué llega ("3 materias · 5 clases…") y pide confirmar.
   - En la dirección teléfono → PC, el teléfono también confirma antes de enviar.

Nuevas librerías, ambas sin dependencias, sin red y cargadas solo al abrir la pantalla:
- `uqr`, que dibuja el QR como SVG;
- `jsqr`, que lo lee de los fotogramas de la cámara.

Cambios en Android:
- permiso `CAMERA`, con `uses-feature required=false` para no excluir dispositivos sin cámara;
- `network_security_config.xml` con `cleartextTrafficPermitted`. Android no permite habilitar http
  por rangos de IP, y la confidencialidad la da el cifrado de extremo a extremo.

## Alternativas descartadas

- **Meter los datos en QR animados:** lento y frágil con varios MB.
- **Servidor en internet o nube:** rompe offline-first y la privacidad local.
- **WebRTC entre navegadores:** necesita intercambiar la señalización en las dos direcciones, es
  decir, dos QR y cámara en la PC, que casi ninguna tiene.
- **Lector de Google (ML Kit / Code Scanner):** depende de Google Play Services y de descargar módulos.
- **HTTPS con certificado propio:** complejidad sin ganancia real frente a AES-GCM con la clave en el QR.

## Consecuencias

- ✅ Pasar los datos de un dispositivo a otro tarda segundos: unos 30 MB en ~2,5 s en pruebas locales.
- ✅ Alguien en la misma red no puede leer ni alterar los datos: GCM detecta cualquier cambio.
- ⚠️ La primera vez, Windows pregunta si permite la app en la red. Hay que aceptar en **redes privadas**.
- ⚠️ Las redes con "aislamiento de clientes" (algunas universitarias y de hoteles) impiden que los
  dispositivos se vean. En ese caso queda el respaldo por archivo.
- ⚠️ La versión web (navegador) no participa: no puede abrir un servidor ni, por la CSP, conectarse
  por http. Posible ampliación futura: que el teléfono sirva una página para descargar el respaldo.
- ⚠️ Reemplaza los datos, no los combina. Combinar exigiría resolver conflictos de edición.

## Pruebas realizadas
- Servidor en Node: token incorrecto (403), uso único, bloqueo tras 20 intentos, `stop()` y tope de tamaño.
- Navegador: ida y vuelta del cifrado; se rechazan otra clave, otra dirección y datos alterados.
  También el ciclo QR → jsQR → invitación y el rechazo de IPs públicas.
- App de Windows real (Electron, perfil aparte) manejada por CDP, con un "teléfono" simulado en Node
  que cifra con la implementación de Node. Así se comprobó que el formato es compatible en los dos
  sentidos y que cancelar cierra el servidor.
- Pendiente: probarlo con un teléfono real (cámara y CapacitorHttp).

## Archivos
- `electron/transferServer.cjs`, `electron/main.cjs` (IPC `transfer-start/stop`, evento `transfer-event`),
  `electron/preload.cjs`, `src/electron.d.ts`.
- `src/features/transfer/` → `services/` (protocolo, cifrado, cliente del teléfono, servicio de la
  PC) y `components/` (`DeviceTransferCard`, `PcTransferModal`, `PhoneTransferModal`, `QrScanner`,
  `QrCodeSvg`).
- `android/app/src/main/AndroidManifest.xml`, `res/xml/network_security_config.xml`.

Relacionado: [[Arquitectura_Desktop_Electron_IPC_y_Manejo_de_Archivos]], [[ADR_004_Seguridad_Anti_XSS_y_CSP]].

## Ampliación (2026-11-17): teléfono ↔ teléfono y sección Archivos

- **El teléfono también puede ser anfitrión:**
  - `LocalTransferServer.java` es un servidor HTTP mínimo en Java puro (ServerSocket), con el mismo protocolo que `transferServer.cjs`: hello/upload/download, token de un solo uso, 5 min y bloqueo tras 20 intentos.
  - El plugin `WidgetBridge` lo expone con `startTransferServer` / `stopTransferServer` y el evento `transferEvent`.
  - Así cualquier dispositivo escanea el QR de cualquier otro: PC ↔ teléfono y teléfono ↔ teléfono.
- **Sin wifi:** funciona con el **punto de acceso** de uno de los teléfonos. Se aceptan las IP privadas de wlan/ap y se descartan las interfaces de datos móviles (rmnet, ccmni…), cuyas 10.x son de la operadora.
- **Token en hexadecimal:** `java.util.Base64` no existe en Android 7 (minSdk 24).
- **Lado web:**
  - `hostTransferService` elige el backend (Electron o Android);
  - `HostTransferModal` (antes PcTransferModal) adapta sus textos según el anfitrión sea PC o teléfono;
  - `TransferLauncher` ofrece en Android: escanear, enviar a otro teléfono o recibir de otro teléfono.
- **Sección Archivos:**
  - `documentStorage.ts` es su repositorio: metadatos en localStorage y blobs en `AgendaDocsCacheDB`.
  - La transferencia la incluye (`generateBackupData({ includeDocuments: true })`).
  - Al restaurar, los archivos solo se reemplazan si el paquete los trae, así que las copias en archivo no los borran.
- **Pruebas:**
  - servidor Java compilado con `--release 8` y probado en la PC desde Node (403, hello, subida de 5 MB, descarga, uso único, bloqueo);
  - regresión de la PC con Electron real y un PDF de 40 KB idéntico byte a byte;
  - **pendiente: dos teléfonos reales.**
