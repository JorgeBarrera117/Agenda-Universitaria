---
title: "ADR 013: Sala de Intercambio Local (anfitrión en estrella, SSE y motor en TypeScript)"
date_created: 2026-11-23
date_modified: 2026-11-29
type: permanente
status: completado
tags: [programacion, adr, arquitectura, electron, android, capacitor, red-local, sse, cifrado, tiempo-real]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 013: Sala de Intercambio Local

## Estado
Completado en tres versiones de prueba privadas (borradores en GitHub, Android y Windows):
- Fase 1, **1.7.11.4.1**: sala por wifi o punto de acceso, QR o PIN, cinco tipos de elemento y moderación.
- Fase 2, **1.7.11.4.2**: chats privados 1 a 1 y archivos pesados por bloques con progreso.
- Fase 3, **1.7.11.4.3**: salas cercanas por Bluetooth y Wi-Fi Direct (Google Nearby Connections), solo entre teléfonos Android.

---

## Contexto

[[ADR_009_Transferencia_Local_por_QR_entre_Telefono_y_PC]] resolvió pasar **todos** los datos a otro
dispositivo propio. En clase, en cambio, se necesita compartir **elementos sueltos** (un horario, una
materia, un contacto, un apunte, un archivo) con **varios compañeros a la vez** (15 a 25), sin internet.

Restricciones:
- **Offline-first:** sin servidor en internet; la sala solo existe en la red local, ya sea wifi o el punto de acceso de un teléfono.
- **La interfaz no puede abrir http:// de la red local.** En Android la app corre en `https://localhost` (contenido mixto), y en Windows la CSP solo permite `connect-src 'self' https:`.
- **Tiempo real sin sondeos:** la sala de espera, los mensajes y las expulsiones deben llegar al instante.
- **Una sola lógica:** las reglas de la sala no deben duplicarse en Java y en Node.

## Decisión

### 1. Topología en estrella con un anfitrión
Un dispositivo abre la sala y los demás se conectan a él. El estado vive **solo en la memoria del
anfitrión**: la sala es efímera y desaparece al cerrarla. Lo que cada uno guarda pasa a su propia base local (Dexie).

### 2. El servidor nativo es un puente fino; el motor vive en TypeScript
- `LocalRoomServer.java` (Android, Java puro con ServerSocket) y `electron/roomServer.cjs` (Node `http`) **no entienden la sala**:
  - `POST /room/v1/rpc` → entregan el cuerpo a la interfaz (evento) y esperan `respond(id, status, body)`.
  - `GET /room/v1/events` → abren una conexión **Server-Sent Events**. La interfaz empuja con `push(streamId, data)`, y un comentario `: ping` cada 15 s mantiene la conexión viva y detecta a quien se fue.
- `roomHostEngine.ts` concentra todas las reglas:
  - PIN y sala de espera;
  - bloquear la entrada, solo lectura y permitir texto;
  - expulsar y bloquear el dispositivo durante la sesión;
  - límite de intentos con PIN equivocado;
  - el almacén de elementos.
- **¿Por qué SSE y no WebSockets?** El flujo en tiempo real va en una sola dirección (anfitrión → invitados). Las acciones de los invitados son peticiones sueltas. SSE es HTTP normal: se implementa en ~40 líneas en Java puro, sin librerías ni el *handshake* de WebSocket, y se reconecta de forma sencilla.

### 3. Clientes nativos para el invitado
- **Android:** `LocalRoomPlugin` hace HTTP con `HttpURLConnection` y lee el SSE línea a línea en un hilo propio. Los eventos llegan a JS con `notifyListeners`.
- **Windows:** el proceso principal hace HTTP y SSE con `http` de Node y los reenvía por IPC (`room-client-*`).
- Los dos solo aceptan **IPv4 privadas** y rutas `/room/v1/`, así no sirven de proxy hacia internet.
- **Desarrollo:** un transporte con `BroadcastChannel` permite probar la sala entre pestañas con `npm run dev`. La PWA publicada no puede abrir salas ni unirse a ellas.

### 4. Cifrado con el PIN
- La clave de la sala es `PBKDF2(PIN, sal de la sala, 120 000 vueltas, SHA-256)` → AES-256-GCM, con gzip antes de cifrar.
- La solicitud de entrada va cifrada: **un PIN equivocado no se puede descifrar**, así que el PIN nunca viaja en claro.
- Mensajes, eventos SSE y elementos van cifrados; los servidores nativos solo ven texto cifrado.
- El QR (`agenda-room://v1?h=IPs&p=puerto&pin=…&n=nombre`) solo evita escribir la dirección y el PIN.

### 5. Ficha en el hilo, contenido bajo demanda
- El anfitrión guarda el contenido de cada elemento; al hilo solo va su **ficha** (tipo, título, tamaño).
- El contenido se pide con `fetch` al tocar «Guardar en mi agenda». El hilo se mantiene liviano aunque circulen archivos de 10 MB.

### 6. Guardar sin duplicados reutilizando lo que ya existía
- Horario, materia, contacto y apunte viajan con los **mismos formatos** de compartir (.agschedule, .agclass, .agcontact, .agnote).
- Al guardarlos pasan por sus validadores (`parseSharedFileContent`) y por los **modales de importación** existentes, que ya ofrecen Combinar, Actualizar o Guardar como nuevo.
- Archivos de la Biblioteca: se propone la materia de origen por nombre y se detecta el mismo archivo (nombre y tamaño) en la materia elegida.

## Alternativas descartadas
- **WebRTC entre navegadores:** necesita señalización de ida y vuelta (un QR en cada sentido) y no escala bien a 25 personas en malla.
- **WebSockets:** más código nativo (handshake, marcos, máscaras) sin ganancia, porque el tiempo real va en una sola dirección.
- **Sondeo periódico:** gasta batería y red, y la sala de espera y las expulsiones llegarían con retraso.
- **Lógica de la sala en Java y en Node:** dos implementaciones que se desincronizan; el motor TS es uno solo.
- **Nearby Connections ya en la Fase 1:** solo funciona entre Android y depende de Google Play Services. Queda para la Fase 3.

## Consecuencias
- ✅ Una sola implementación de las reglas, probada igual en Android, Windows y entre pestañas.
- ✅ La sala de espera, los mensajes, las reglas, las expulsiones y el cierre llegan al instante por SSE.
- ✅ No se necesitan permisos nuevos de Android.
- ⚠️ Un PIN de 4 a 6 cifras se puede adivinar por fuerza bruta si alguien graba el tráfico. Es aceptable para compartir apuntes, no para secretos. El anfitrión limita los intentos en vivo (5 fallos → 1 minuto bloqueado).
- ⚠️ Las redes con aislamiento de clientes impiden la sala; queda el punto de acceso de un teléfono.
- ⚠️ Si el anfitrión cierra la app, la sala termina para todos (es efímera por diseño).
- ⚠️ Fase 1: elementos de hasta 10 MB. Los archivos pesados con progreso llegan en la Fase 2.

## Pruebas realizadas (Fase 1)
- Entre pestañas (transporte de desarrollo):
  - PIN equivocado, sala de espera y aprobación;
  - texto, compartir una materia y guardarla con detección de duplicado (Fusionar, sin clases nuevas);
  - archivo de la Biblioteca con materia sugerida y «Ya lo tengo»;
  - solo lectura y texto desactivado, aplicados también por el anfitrión;
  - expulsión, bloqueo al reintentar y cerrar para todos.
- Node con `electron/roomServer.cjs` sobre la IP real de la red (HTTP + SSE): 13 comprobaciones, incluida la descarga íntegra de 3 MB en ~50 ms.
- Emulador Android: ver la nota de la versión 1.7.11.4.1.

## Archivos
- `src/features/localRoom/`:
  - `types/room.ts`;
  - `services/` → `roomProtocol`, `roomCrypto`, `roomHostEngine`, `roomGuestClient`, `roomTransports`, `roomStore`, `roomItems`;
  - `hooks/useLocalRoom.ts`;
  - `components/` → `LocalRoomButton`, `LocalRoomScreen`, `RoomLobby`, `RoomSidebar`, `RoomThread`, `RoomAttachSheet`, `RoomDocumentSaveModal`.
- `src/shared/plugins/localRoom.ts`, `src/shared/hooks/useIncomingSharedFile.ts` (`parseSharedFileContent`).
- `android/.../room/LocalRoomServer.java`, `android/.../room/LocalRoomPlugin.java` (registrado en `MainActivity`).
- `electron/roomServer.cjs`, `electron/main.cjs` (IPC `room-host-*` y `room-client-*`), `electron/preload.cjs`, `src/electron.d.ts`.

Relacionado: [[ADR_009_Transferencia_Local_por_QR_entre_Telefono_y_PC]], [[Server_Sent_Events_y_Topologia_en_Estrella]], [[Arquitectura_Desktop_Electron_IPC_y_Manejo_de_Archivos]], [[Patron_Repositorio_IndexedDB]].

## Ampliación (2026-11-23): Fase 2, versión de prueba 1.7.11.4.2

### Chat privado 1 a 1
- Cada mensaje puede llevar un destinatario (`to`). El motor del anfitrión solo lo empuja por SSE al **autor y al destinatario**. Además, el estado inicial de cada participante filtra los privados ajenos (`visibleTo`): el resto de la sala nunca los recibe.
- Los elementos privados quedan guardados con su autor y su destinatario; `fetchChunk` solo los entrega a esas dos personas.
- Nueva regla del anfitrión: **Chats privados** (activados por defecto). El anfitrión siempre puede escribir en privado.
- Interfaz: `PrivateChat.tsx` reutiliza `RoomThread` en modo privado. Se abre tocando a un participante, o el avatar o nombre de alguien en el hilo. Los no leídos se cuentan por compañero (`privateUnread`) y se marcan sobre su avatar, en el botón Participantes y en el botón Sala Local de la barra superior.
- ⚠️ Límite conocido: en una topología en estrella el contenido pasa por el **proceso** del anfitrión, cifrado con la clave de la sala. Su app no lo muestra ni lo deja abrir, pero no es cifrado extremo a extremo entre los dos. Si hiciera falta, se podría agregar ECDH por par de participantes.

### Archivos pesados por bloques (sin tope de 10 MB)
- **Protocolo v2:**
  - subida: `uploadStart` → `uploadChunk` (bloques de 512 KB) → `uploadFinish`, más `uploadCancel`;
  - descarga: `fetchChunk`.
  - Cada bloque va en una petición cifrada con la clave del PIN, igual que todo lo demás.
  - Viajan 3 bloques a la vez.
- **Todos los elementos** usan este camino, también los JSON (por ejemplo, un apunte con muchas fotos). En el cliente el contenido es un `Blob` que se lee por partes, así que un PDF de cientos de MB nunca se convierte entero a texto en memoria.
- **Topes:**
  - 300 MB por elemento;
  - 1 GB de elementos en la memoria del anfitrión, descartando los más antiguos;
  - 3 subidas simultáneas por participante;
  - las subidas que pasan 2 minutos sin bloques nuevos se descartan.
- **Servidores nativos:** ya no hay tope por archivo. El tope por **petición** bajó de 40 MB a 4 MB, solo como freno a peticiones anómalas, porque un bloque cifrado ocupa ~0,9 MB.
- **Progreso:** el store (`transfers`) mide los bytes de cada bloque y calcula la velocidad promedio. Repinta cada 150 ms como máximo. `RoomTransferBar` muestra el porcentaje, el peso transferido, la velocidad y el botón para cancelar (con `AbortController`). Una descarga que falla ofrece «Reintentar».
- **Compatibilidad:** `ROOM_PROTOCOL_VERSION = 2`. Un anfitrión v2 responde 426 a clientes viejos, y un cliente v2 que encuentra un anfitrión v1 avisa «Actualicen los dos dispositivos a la misma versión».

### Pulidos
- Los 8 colores del avatar van en una cuadrícula de 8 columnas: una sola fila también en el teléfono.
- **Nombre en la sala:** se usa el nombre de Mi perfil, salvo que el estudiante haya escrito otro a mano en la sala (bandera `custom`). Los perfiles viejos guardados como «Estudiante» ya no lo tapan.

### Pruebas (Fase 2)
- Node con `electron/roomServer.cjs` sobre la IP real de la red, 26 comprobaciones:
  - los privados solo llegan al destinatario, y un tercero (el anfitrión u otra invitada) no los ve;
  - el anfitrión no puede abrir un elemento privado ajeno;
  - 40 MB subidos a ~11,7 MB/s y descargados a ~12,6 MB/s, con el mismo SHA-256;
  - cancelar una subida no publica nada;
  - con la regla desactivada se rechazan los privados.
- Entre pestañas (transporte de desarrollo):
  - chat privado desde la lista de participantes;
  - la insignia «1 sin leer» se limpia al abrirlo;
  - descarga privada de 30 MB con barra de progreso;
  - subida de 80 MB con progreso;
  - cancelar desde la X.

## Cierre (2026-11-23): Fase 3, versión de prueba 1.7.11.4.3

### Salas cercanas sin wifi (Google Nearby Connections)
- **Dependencia:** `com.google.android.gms:play-services-nearby:19.3.0`. Necesita los servicios de Google Play: si faltan (por ejemplo, en teléfonos Huawei recientes), `nearbyStatus().available` es false y la interfaz lo explica y oculta la opción. El APK creció solo ~0,5 MB.
- **`NearbyRoomTransport.java`:**
  - estrategia `P2P_STAR` y `SERVICE_ID = com.agenda.universitaria.localroom.v2`;
  - el anfitrión se anuncia con «nombre de la sala␟anfitrión»; los invitados lo descubren y se conectan;
  - las conexiones se aceptan sin código de verificación: el PIN cifrado lo valida el motor, igual que por wifi;
  - mensajes de hasta 32 KB con `Payload.fromBytes`; los mayores (un bloque cifrado, ~0,7–0,9 MB) con `Payload.fromStream`, leído en un hilo aparte.
  - Se descartó `Payload.fromFile` porque en Android 9 o anterior deja copias en la carpeta pública de descargas y obliga a borrar archivos. El progreso ya se mide por bloques en la interfaz.
- **`nearbyLink.ts`** (TS puro, probado en Node): Nearby no es HTTP. Las tramas `req/res` imitan `POST /room/v1/rpc` y las tramas `open/data/end/close` imitan la conexión SSE. Así se reutilizan **sin cambios** el motor del anfitrión, el PIN, el cifrado, los chats privados y los bloques con progreso. Tras un corte de radio, la siguiente petición reconecta sola.
- **Anfitrión combinado** (`combineHostTransports`):
  - la sala se abre por wifi **y** por cercanía a la vez, con prefijos `l:` y `n:` en los ids;
  - sin wifi abre solo por cercanía, sin QR ni dirección;
  - si no funciona ninguno de los dos, avisa;
  - un invitado por Bluetooth y otro por wifi están en la misma sala y se escriben en privado.

### Permisos (lección aprendida)
- **Anunciar una sala:** `BLUETOOTH_SCAN/ADVERTISE/CONNECT` en Android 12 o superior y `NEARBY_WIFI_DEVICES` (`neverForLocation`) en Android 13 o superior. No pide ubicación.
- **Buscar salas:** Google Nearby **exige la ubicación precisa en todas las versiones**. En Android 17 devolvió primero `8034 MISSING_PERMISSION_ACCESS_COARSE_LOCATION` y, con la aproximada concedida, `8036 MISSING_PERMISSION_ACCESS_FINE_LOCATION`. Por eso `ACCESS_FINE_LOCATION` quedó sin `maxSdkVersion` (el plan proponía 32) y solo se pide al **buscar**.
- La explicación previa (`NearbyPermissionDialog`) dice qué se usa, para qué, que la app no lee la ubicación y que hay que elegir «Precisa». Si el permiso se negó, indica la ruta en Ajustes.

### Batería
- La búsqueda se apaga al elegir una sala, al salir de la recepción y sola a los 2 minutos.
- En segundo plano (`handleOnPause`) se deja de anunciar y de buscar; al volver (`handleOnResume`) se vuelve a anunciar si la sala sigue abierta. Las conexiones abiertas se mantienen para no tirar la sala por revisar otra app.
- Al cerrar la sala o la app (`handleOnDestroy`): `stopAllEndpoints`.

### Pruebas (Fase 3)
- **Node**, con el canal de cercanía simulado (entrega asíncrona y desordenada, tope de tamaño) y la red local real (18/18):
  - PIN equivocado por cercanía;
  - invitado por Bluetooth y por wifi en la misma sala, con mensajes y privados cruzados;
  - 20 MB privados por cercanía (103 tramas, la mayor de 686 KB) descargados íntegros por wifi;
  - reconexión tras un corte;
  - expulsión, cierre y sala solo por cercanía sin wifi.
- **Regresión** de la Fase 2 por wifi: 26/26.
- **Emulador Android 17** con Google Play:
  - estado y permisos, con el aviso del sistema de «dispositivos cercanos» y la ubicación precisa;
  - búsqueda activa («Buscando salas…»);
  - sala combinada anunciada por BLE, Bluetooth y wifi según el registro de Nearby;
  - pausa y reanudación del anuncio, y apagado al cerrar.
- **App de Windows:** no muestra nada de cercanía y la sala por wifi sigue funcionando (privado y 10 MB).
- **Pendiente:** la conexión real entre **dos teléfonos físicos**. Un emulador no tiene radio Bluetooth para conectarse con otro dispositivo.

## Refinamiento (2026-11-23): versión de prueba 1.7.11.4.4

### Recepción compacta
- Desaparece la tarjeta grande «Cómo te verán». En su lugar hay una **barra de identidad** en una fila: foto real de Mi perfil (o iniciales con color), nombre y **Editar**, que abre un modal para cambiar el alias o el color del borde solo en la sala.
- **Pestañas** `Unirse a sala` (por defecto) | `Crear sala`:
  - Unirse: salas cercanas compactas (Android), «Escanear código QR», y dirección + PIN en una sola fila.
  - Crear: nombre, PIN, sala de espera, cercanía y «Abrir sala».
- La copia completa pasa a una fila discreta al pie.
- **Sin scroll** medido: 782/782 px a 390×844 en la web, 810/810 en el emulador Android con salas cercanas, y también la pestaña Crear. En la PC queda en dos columnas: identidad y compañeros a la izquierda, pestañas a la derecha.

### Foto real (`roomAvatar.ts`)
- Recorte cuadrado centrado de **96×96 px en JPEG**, bajando la calidad hasta quedar por debajo de 25 KB (la prueba pesó unos 1,9 KB). Se cachea por foto de origen.
- **Viaja cifrada en el join** (`JoinRequest.avatar`). El anfitrión solo acepta `data:image/jpeg|png|webp;base64`: nunca SVG ni URLs externas.
- **Se reparte una sola vez:** en el `snapshot.avatars` inicial y, cuando entra alguien, en el evento `avatars`. Los eventos `members`, que se emiten en cada conexión o desconexión, no llevan fotos: así no viajan 25 fotos cada vez que alguien se reconecta. Quien espera en la sala de espera solo es visible para el anfitrión.

### Identidad firmada (decisión de seguridad)
- **Problema:** «Admitir compañeros guardados sin espera» convierte el identificador del compañero en una llave. Si fuera el `deviceId` interno, quien lo copiara, o simplemente lo escribiera, entraría como ese amigo.
- **Solución:**
  - cada dispositivo tiene un par **ECDSA P-256** (JWK en el almacenamiento local, `roomCrypto.loadRoomIdentity`);
  - firma `agenda-room-join|<sal de la sala>|<deviceId>` al entrar;
  - el anfitrión verifica la firma y publica la **huella** de la clave pública (`peerId` = SHA-256(x.y), 22 caracteres).
- Sin la clave privada no hay huella. La prueba de suplantación, con la clave pública de otra persona y una firma propia, quedó en la sala de espera y sin huella.
- `roomContacts.deviceId` guarda esa **huella verificada**, no el identificador interno: estable y difícil de falsificar.
- Protocolo **v3** (`SERVICE_ID` de Nearby v3): las versiones de prueba anteriores reciben el aviso de actualizar.

### Compañeros guardados (Dexie)
- **Tabla** `roomContacts` (Dexie versión 7, solo agrega la tabla): `deviceId` (la huella), `name`, `avatarThumb`, `color` y `lastSeen`. Tiene repositorio (`roomContactRepository`) y hook (`useRoomContacts`, con `useLiveQuery`), como el resto de la app.
- **Botón** «Guardar compañero» → «Guardado» (ícono de visto, sin emojis) en Participantes y en la cabecera del chat privado; tocarlo de nuevo lo quita. Etiqueta **Compañero** junto al nombre en la lista y en el hilo.
- Al coincidir en una sala se actualizan el nombre, la foto y «visto por última vez» (`touch`).
- **Recepción:** fila horizontal de compañeros guardados y «Administrar» para quitarlos.
  - **Punto verde:** el anfitrión anuncia por Nearby el inicio de su huella (10 caracteres); si coincide con un compañero guardado, aparece «cerca» y tocarlo elige su sala.
  - La búsqueda arranca sola **solo** si ya hay compañeros guardados y el permiso ya estaba concedido: nunca pregunta por su cuenta.
  - ~~Por wifi no hay detección~~ → resuelto el 2026-11-29 con «Salas en esta red» (ver la sección final).
- **Regla del anfitrión** «Admitir compañeros guardados sin espera» (activada por defecto). Usa en vivo la lista del anfitrión (`liveQuery`): si guarda a alguien durante la sala, vale de inmediato.
- No entra en los respaldos: son huellas de otros dispositivos y no aportan al pasar los datos a otro equipo propio.

### Pruebas
- **Node** (12/12):
  - compañero de confianza entra sin espera y un desconocido espera;
  - las huellas son visibles y se verifican;
  - fotos en el estado inicial y por evento al aprobar; quien espera no expone su foto a los invitados;
  - la suplantación falla;
  - una foto SVG se rechaza;
  - con la regla apagada, el compañero también espera.
- **Regresiones:** wifi Fase 2 26/26, cercanía 18/18.
- **Entre pestañas (interfaz real):**
  - foto real en Participantes;
  - «Guardar compañero» → Guardado, con etiqueta y aviso;
  - reingreso directo del compañero;
  - guardar desde la cabecera del chat privado;
  - fila de compañeros en la recepción;
  - dos columnas en PC.
- **Emulador Android 17:** migración de Dexie a la versión 70 de IndexedDB con `roomContacts` y los datos intactos; recepción compacta sin scroll.
- **App de Windows real:** migración, dos columnas y sala con invitado.

## Segundo plano (2026-11-23): versión de prueba 1.7.11.4.5

### Decisión
**Nadie sale de la sala por minimizar, cambiar de app o bloquear la pantalla.** Solo se sale con «Salir de la sala» o cuando el anfitrión la cierra. Para lograrlo hacen falta tres piezas:

1. **`LocalRoomForegroundService.java`**:
   - es un servicio en primer plano de tipo **`connectedDevice`**, que activa la app mientras hay sala, sea anfitrión o invitado. Ese tipo exige un permiso previo, y `CHANGE_WIFI_STATE`, que ya estaba declarado, lo cumple;
   - mantiene un *wake lock* parcial y un `WifiLock` de baja latencia, porque con la pantalla apagada Android duerme el wifi;
   - muestra la notificación fija con la sala, los conectados y «Salir de la sala» o «Cerrar sala»; el botón le avisa a la interfaz, que sale o cierra como corresponde;
   - usa `START_NOT_STICKY`: si Android mata la app, la sala ya no existe, porque vive en su memoria. Quitar la app de recientes la apaga (`onTaskRemoved`).
2. **El JavaScript del WebView vivo con la pantalla apagada (lección clave):**
   - Con la sala conectada, el anfitrión seguía viendo al teléfono en línea y el lado nativo recibía los eventos SSE. Pero el JavaScript no los procesaba hasta volver a la app: en la prueba, 70 s de retraso.
   - **El sistema no era la causa:** el proceso del WebView estaba en el grupo `foreground`, con estado de servicio en primer plano y sin congelar. Tampoco Capacitor, que tiene `KeepRunning` activado y no llama a `pauseTimers`.
   - **Causa:** Chromium deja de ejecutar el JavaScript cuando la ventana del WebView pasa a «no visible», y eso ocurre al apagar la pantalla.
   - **Solución** (la misma técnica que usan los plugins de segundo plano de Cordova): con sala activa, 1 s después de `onPause`, `onStop` o `ACTION_SCREEN_OFF`, se llama `webView.dispatchWindowVisibilityChanged(View.VISIBLE)`. El WebView no dibuja nada, pero sigue ejecutando el motor. Además, `setRendererPriorityPolicy(RENDERER_PRIORITY_IMPORTANT, false)` mantiene la prioridad del proceso del WebView.
   - **Resultado:** tras 90 s de pantalla apagada, un mensaje se procesa en el mismo segundo y muestra su aviso.
3. **Avisos nativos solo fuera de la app.** Lo decide el lado nativo, que sabe si la actividad está en pausa:
   - **Android:**
     - canal «Mensajes de la Sala Local» de importancia alta, con un aviso por conversación;
     - **grupo propio con resumen**: sin él, Android agrupa solo y su resumen abre la app sin la sala;
     - el resumen abre el chat si todos los avisos pendientes son del mismo compañero, y la sala si no;
     - al volver a la app se borran.
   - **Windows:** el proceso principal (`room-notify`) avisa solo si la ventana está minimizada, oculta o sin foco, y respeta el permiso de notificaciones de la app. Al hacer clic muestra la ventana y envía `room-open` con el chat.

### Cierre explícito
- El anfitrión cierra, ya sea desde la pantalla o desde «Cerrar sala» en la notificación. Se emite `end: closed`, se apaga el servicio y se liberan el servidor y las conexiones.
- Los invitados ven en pantalla «**La sala se ha cerrado** · El anfitrión finalizó la sesión» y, si están fuera de la app, la misma notificación del sistema. También se avisa si te retiraron, si no te aceptaron o si se perdió la conexión.
- Nearby: en segundo plano solo se deja de **buscar**; el anuncio de una sala abierta y sus conexiones siguen.

### Pruebas (emulador Android 17 y Windows)
- **Teléfono invitado, con anfitrión en Node:**
  - servicio en primer plano activo (tipo `0x10`), con la notificación fija «2 conectados · Anfitrión: Profe Ana»;
  - con HOME, avisos de la sala, del chat privado y del archivo;
  - **90 s con la pantalla apagada**: mensaje procesado al instante con su aviso;
  - tocar el aviso privado abre el chat;
  - cierre del anfitrión con la app en segundo plano: notificación «La sala se ha cerrado / El anfitrión finalizó la sesión», servicio detenido y el mismo aviso en pantalla.
- **Teléfono anfitrión, con invitado en Node:**
  - notificación fija «Eres el anfitrión · 2 conectados» con «Cerrar sala»;
  - avisos agrupados;
  - **«Cerrar sala» desde la notificación** cierra para todos (el invitado recibió `closed`) y detiene el servicio.
- **Windows real**, con un perfil aparte:
  - con la ventana a la vista no notifica;
  - minimizada, mostró «PC invitada · Chat privado» y «PC invitada · Sala…», comprobado en el historial de Windows y luego borrado;
  - el cierre llegó al invitado como «El anfitrión finalizó la sesión.».
- **Pendiente en teléfonos reales:** las capas de ahorro de batería de los fabricantes (HyperOS, One UI, EMUI) pueden ser más agresivas que Android estándar. Si cortan la sala, se configura «Batería → Sin restricciones», como se indica en las notas de la versión.

## Salas en esta red y volver a entrar (2026-11-29)

### Problema
En Android, si se cierra la app (o el sistema la mata), el invitado sale de la sala: la sala vive en
la memoria del proceso. Para volver había que pedir otra vez la dirección y el PIN en voz alta,
interrumpiendo la clase. Además, por wifi no había forma de ver qué salas estaban abiertas.

### Decisión
**1. Anuncio por UDP de difusión (descubrimiento por wifi).**
- El anfitrión envía cada 2 s un datagrama al puerto **47811**, a la difusión general (`255.255.255.255`) y a la de cada red IPv4 privada del equipo.
  - Android: `LanBeacon.java`.
  - Windows: `electron/roomBeacon.cjs`, solo con `dgram`, sin librerías.
- Los invitados con la recepción abierta lo escuchan y arman **«Salas en esta red»** (`roomLan.ts`, `LanRoomsCard.tsx`).
- El anuncio es JSON público, como el de Nearby: aplicación, versión del protocolo, nombre de la sala, anfitrión, puerto, si está bloqueada, inicio de la huella del anfitrión (para reconocer compañeros) y una **etiqueta de la sesión**.
  - La etiqueta es SHA-256 de «agenda-room-tag|sal», recortada a 12 caracteres: identifica la sesión sin revelar la sal.
- **Nunca lleva el PIN.** Entrar sigue exigiendo la solicitud cifrada con él.
- Validación al recibir: tamaño ≤ 1 KB, IPv4 privada, campos con forma y longitud fijas, misma versión del protocolo. Las salas que dejan de anunciarse desaparecen a los 7 s.
- Una sala que llega por varias redes (por ejemplo wifi y una interfaz virtual) se junta por su etiqueta y guarda todas sus direcciones. Al entrar se prueban en orden, como con el QR.
- **¿Por qué no mDNS/NSD?** Android tiene NsdManager, pero en Windows haría falta una librería de mDNS, y el paquete de Electron no lleva `node_modules`. Una difusión UDP propia son ~100 líneas en cada plataforma, con el mismo formato y sin dependencias.
- Android: recibir difusiones exige un `MulticastLock` en muchos teléfonos.
  - Se toma solo mientras se escucha (recepción abierta) y se suelta en segundo plano.
  - El permiso `CHANGE_WIFI_MULTICAST_STATE` es normal: no le pregunta nada al estudiante.
- El anfitrión decide con **«Visible en esta red»** al crear la sala (activado por defecto). El anuncio se actualiza al bloquear la entrada y se apaga al cerrar la sala.

**2. Recordar la sala para volver** (`roomRejoin.ts`).
- Al entrar por wifi se guarda la invitación (direcciones, puerto, PIN) junto con la etiqueta de la sesión, en `localStorage` de este dispositivo.
- Se olvida si la sala **se cierra**, si te **retiran** o si **no te aceptan**. Se conserva si **saliste** por tu cuenta o **se cortó** la conexión, que es lo que permite pedir volver.
- Seguridad: el PIN de una sala solo sirve para esa sesión (la sal cambia en cada sala) y la sala es efímera. Aun así se guarda como máximo **12 h**, hasta **5 salas**, y nunca sale del dispositivo.

**3. Volver a entrar sin interrumpir.**
- En «Salas en esta red», la sala recordada aparece primero con **«Estuviste aquí · Volver a entrar»**. Se envía la misma solicitud cifrada de siempre, sin preguntar el PIN.
- **Si el anfitrión aún te tiene en la lista** (la app se cerró sin «Salir»): entras directo, porque el motor ya conservaba el lugar del mismo dispositivo.
- **Si saliste:** la solicitud va a la **sala de espera** (si está activa) y el anfitrión decide. Esto es el «pedir permiso» por la app.
  - El motor recuerda los dispositivos que salieron (`formerDevices`) y marca su solicitud con **«Ya estuvo en la sala»** (`RoomMember.returning`).
  - Esa marca solo la ve el anfitrión, en su lista con pendientes.
- Si el PIN ya no vale o el anfitrión bloqueó el dispositivo, la sala recordada se borra.

### Pruebas
- **Módulo UDP de Windows sobre la red real:** 12 anuncios en 5 s desde dos interfaces, todas IPv4 privadas; la actualización llega; `8.8.8.8` se rechaza.
- **Interfaz real entre pestañas** (con el simulador de anuncio de desarrollo):
  - la sala aparece en «Salas en esta red»;
  - primera entrada con PIN → sala de espera → aceptar;
  - **app cerrada a la fuerza** (recarga sin salir) → «Estuviste aquí · Volver a entrar» → entra directo sin PIN ni espera;
  - **salir y pedir volver** → sala de espera, y el anfitrión ve «Ya estuvo en la sala»;
  - el anfitrión **cierra** → la invitación se olvida y la sala desaparece de la lista.
- **App de escritorio real** (perfil temporal):
  - como invitado vio una sala anunciada desde Node;
  - como anfitrión, Node recibió sus anuncios por la IP del wifi;
  - al bloquear la entrada el anuncio pasó a `l=1`;
  - al cerrar la sala, cero anuncios.
- **Android:** el Java compila (`compileGithubDebugJavaWithJavac`).
- **Pendiente:** probar entre dos teléfonos reales y entre teléfono y PC en una red real.
  - Algunas redes de universidades aíslan a los clientes y bloquean la difusión. Ahí queda el QR, o el punto de acceso de un teléfono, donde la difusión sí funciona.
