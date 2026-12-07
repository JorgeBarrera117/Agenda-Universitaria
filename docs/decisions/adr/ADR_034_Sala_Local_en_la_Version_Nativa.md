---
title: "ADR 034: Sala Local en la versión nativa"
date_created: 2026-12-07
date_modified: 2026-12-07
type: permanente
status: aceptado
tags: [programacion, adr, android, kotlin, compose, multiplatform, sala-local, cifrado, red-local, sse, udp]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 034: Sala Local en la versión nativa

## Estado
**Aceptado** como paso C6 del plan de migración (`docs/plan-migracion.md` de la nativa). Afecta al
proyecto `E:\proyectos\Agenda-Universitaria-Nativa\` (desde la versión 0.5.40-borrador). La app que se
publica no cambia.

## Contexto
- La Sala de Intercambio Local de la app actual (ADR 013) junta a varios estudiantes en la misma red
  wifi, o en el punto de acceso de un teléfono, para chatear y compartir horario, materias, contactos,
  apuntes y archivos.
- Es una estrella con un anfitrión:
  - el estado de la sala vive en la memoria del anfitrión;
  - los servidores nativos (`LocalRoomServer.java`, `electron/roomServer.cjs`) solo hacen de puente:
    `POST /room/v1/rpc` y los eventos por SSE en `GET /room/v1/events`;
  - toda la lógica (PIN, sala de espera, reglas, retirar, bloques de archivos) vive en TypeScript, en
    `roomHostEngine.ts`, y el invitado en `roomGuestClient.ts`.
- El protocolo va por la **versión 3**:
  - la clave sale del PIN con PBKDF2-SHA-256 (120 000 vueltas) y la sal de la sala;
  - cada mensaje es JSON, luego gzip, luego AES-256-GCM con AAD `agenda-room-v1`, y se envía como
    base64(IV ‖ cifrado);
  - cada dispositivo firma su entrada con una clave ECDSA P-256 propia, y el anfitrión publica la
    huella (los «compañeros guardados» se basan en ella);
  - las salas se anuncian por UDP de difusión en el puerto 47811 («Salas en esta red»).
- La nativa no tiene vista web en esa pantalla: el motor de TypeScript no se puede reutilizar tal cual.
  Además, la nativa evita Google Play Services, y la cercanía por Bluetooth de la app actual depende de
  Nearby Connections, que es parte de Play Services.

## Decisión
1. **El mismo protocolo v3, sin cambios.** La nativa entra a salas de la app actual (Android o
   Windows) y las abre para ellas:
   - las mismas rutas, códigos de error, eventos (`waiting`, `snapshot`, `message`, `members`,
     `rules`, `avatars`, `end`) y llamadas (`post`, `uploadStart`… `fetchChunk`, `leave`);
   - la misma invitación `agenda-room://v1?h=…&p=…&pin=…&n=…` y la entrada a mano `IP:puerto` + PIN;
   - el mismo anuncio UDP: JSON `{a, v, t, n, h, p, l, k}` cada 2 s, nunca con el PIN.
2. **El motor se porta a Kotlin, en el mismo proceso.**
   - Como la lógica y el servidor viven juntos, no hace falta el puente de peticiones pendientes: el
     servidor HTTP (`RoomServer.kt`, adaptado de `LocalRoomServer.java`) llama directamente al motor
     (`RoomHostEngine.kt`).
   - El invitado (`RoomGuestClient.kt`) usa `HttpURLConnection` y un hilo que lee el SSE, con los
     mismos reintentos: hasta 5 s entre intentos, la sala se da por perdida tras 60 s sin conexión o
     tres cierres sin datos.
   - Lo que depende de la plataforma (red, cifrado, almacén de claves) va en `androidMain`. En común
     quedan los modelos, que se serializan con los mismos nombres de campo que el JSON de la web, la
     invitación, los textos de error, la interfaz `LocalRoom` con el estado como `StateFlow`, y toda
     la pantalla. Windows (fase D) podrá compartir el código JVM.
3. **Cifrado con `javax.crypto` y el almacén de claves de Android.**
   - PBKDF2 se hace con `PBKDF2WithHmacSHA256`, y AES-GCM con `AES/GCM/NoPadding` y la AAD
     `agenda-room-v1`.
   - La clave del dispositivo es un par EC P-256 en **AndroidKeyStore** (no sale del teléfono). La
     huella es igual a la de la web: SHA-256 de `x.y` (coordenadas en base64url), recortado a 22
     caracteres.
   - **Trampa:** WebCrypto firma ECDSA en formato P1363 (r ‖ s, 64 bytes) y Java en DER. Se convierte
     en los dos sentidos al firmar y al verificar.
4. **Sin cercanía por Bluetooth por ahora.**
   - Nearby Connections exige Play Services. Sin wifi, la sala se abre en el punto de acceso de un
     teléfono, donde la difusión UDP y el QR funcionan igual.
   - Si más adelante hace falta, se evaluará Wi-Fi Aware o Wi-Fi Direct con las API propias de Android.
5. **En tres pasos, como dice el plan.**
   - **C6a. Entrar y abrir salas:**
     - la recepción (identidad, «Salas en esta red», escanear el QR, dirección y PIN);
     - abrir una sala (nombre, PIN de 4 o 6 cifras, sala de espera, visible en la red);
     - invitar con el QR, el PIN y la dirección;
     - la sala de espera y los participantes, con aceptar, rechazar y retirar;
     - los controles del anfitrión, y salir o cerrar;
     - «Volver a entrar» a una sala recordada, como máximo 12 h y 5 salas, sin preguntar el PIN.
   - **C6b. El chat:** el hilo, los chats privados, los compañeros guardados (una tabla nueva en Room),
     el servicio en primer plano y los avisos.
   - **C6c. Compartir elementos por bloques** de 512 KB, que se guardan con los importadores que ya
     existen (`.agschedule`, `.agclass`, `.agcontact`, `.agnote` y archivos).
6. **La sala no se guarda.** Como en la web, si Android mata la app la sala termina. Solo se guarda
   en el teléfono el color de la sala, el identificador del dispositivo, su clave y las salas
   recordadas para volver.
   - **Cambio en 0.5.43 (a pedido del dueño):** quitar la app de recientes ya no cierra la sala. El
     servicio en primer plano sigue y llegan los avisos; se sale con «Salir» en el aviso. Para que MIUI
     no lo detenga, Ajustes › Permisos ofrece «Funcionar en segundo plano» (excluir de la optimización
     de batería).
7. **Cómo viajan los elementos (C6c).**
   - Mismo protocolo que la web: `uploadStart` → `uploadChunk` (base64) → `uploadFinish`, y
     `fetchChunk` para descargar; 512 KB por bloque, 3 a la vez; hasta 300 MB por elemento y 1 GB en
     el anfitrión; una subida sin actividad 120 s se descarta.
   - El contenido se lee y escribe por partes (`RoomBlob` sobre `RandomAccessFile`): un PDF grande
     nunca está entero en memoria. El anfitrión guarda lo subido en la caché (`sala/anfitrion`) y la
     vacía al cerrar.
   - Al guardar, el horario, la materia, el contacto y el apunte pasan por las ventanas de importar de
     siempre (validan el formato y detectan duplicados) y deben coincidir con el tipo anunciado. Los
     archivos se guardan en la materia que se elija (propone la de origen) y avisan si ya está el
     mismo nombre y peso.
   - Las subidas y descargas corren en el alcance de la sala, no en el de la pantalla: siguen si se
     sale del hilo. La barra de avance permite cancelar; lo descargado a medias se borra.

## Consecuencias
- ✅ La nativa y la app actual comparten salas en la misma clase, en cualquier sentido.
- ✅ No suma dependencias: `javax.crypto`, sockets y `HttpURLConnection` vienen con Android.
- ⚠️ Hay dos motores de la sala, el de TypeScript y el de Kotlin. Un cambio de protocolo se hace en los
  dos y sube la versión, como ya pasa con los servidores Java y Node.
- ⚠️ Sin Bluetooth, en un aula sin wifi alguien tiene que activar el punto de acceso.
- ⚠️ Algunas redes de universidades aíslan a los clientes: ahí no hay difusión ni conexión directa,
  igual que en la app actual.

## Pruebas (C6a, 0.5.40-borrador)
Hechas en el Xiaomi del dueño por wifi real, contra el motor de la app actual corriendo en Node en la
PC (`roomServer.cjs` y `roomBeacon.cjs` reales con el motor web empaquetado):
- **La PC de anfitriona y el teléfono de invitado:** el teléfono ve la sala en «Salas en esta red»; un
  PIN equivocado da «El PIN no es correcto.»; espera en la sala de espera y la PC verifica su firma;
  la foto miniatura llega (5 KB); mensajes en los dos sentidos con tildes y emojis; «Solo lectura» y
  «Chats privados» se reflejan; salir, «Volver a entrar» (la PC lo ve como «vuelve»), retirar («El
  anfitrión te retiró») y la sala ya no deja volver; cerrar.
- **El teléfono de anfitrión y la PC de invitada:** el anuncio nativo lo entiende `parseLanBeacon`; el
  QR del teléfono se lee bien; la PC espera, el teléfono la acepta y verifica la firma de WebCrypto;
  mensajes en los dos sentidos; «Bloquear la entrada» cambia el anuncio a `l=1` y la PC recibe «El
  anfitrión cerró la entrada a la sala.»; al cerrar, la PC recibe el fin y el anuncio deja de salir.
- Falta: el emulador, la app de Windows empaquetada y dos teléfonos con la nativa.

## Pruebas (C6b, 0.5.41-borrador)
Mismo montaje. Los compañeros guardados viven en la tabla `room_contacts` (Room v4, migración que
solo crea la tabla; la migración se probó sobre los datos reales del teléfono):
- **Chat privado:** la PC escribe en privado, el teléfono muestra «1 mensaje privado» en el botón de
  participantes y «1 sin leer» en la persona; responde y solo la PC lo recibe (`to` con su id).
- **Compañeros:** guardar a la PC; al volver a entrar con la sala de espera activa entra directo, y con
  «Admitir compañeros guardados sin espera» apagado vuelve a esperar. En la recepción, el anfitrión
  guardado aparece primero con su punto verde y su sala dice «· Compañero».
- **Segundo plano:** notificación fija del servicio connectedDevice; con la app detrás llegan un aviso
  del hilo, uno del chat privado y el resumen del grupo; abrir el aviso privado lleva a ese chat con
  «1 mensaje nuevo en la sala · Volver». Si el anfitrión cierra con la app detrás, llega «La sala se
  ha cerrado» y el servicio se detiene.

## Pruebas (C6c, 0.5.43-borrador)
Mismo montaje, comparando la huella SHA-256 de lo enviado y lo recibido:
- **La PC de anfitriona:** un archivo de 1,5 MB llega al teléfono con la materia de origen propuesta y
  la misma huella; el teléfono comparte un contacto y la PC lo recibe como `single_professor`; la PC lo
  devuelve y el teléfono abre la ventana de importar, que avisa del duplicado (se canceló); el teléfono
  sube un archivo de 1,5 MB a la PC con la misma huella. Un archivo de 80 MB muestra el avance y
  «Cancelar» lo detiene y borra lo descargado.
- **El teléfono de anfitrión:** la PC sube 5 MB y el teléfono lo guarda con la misma huella; la PC
  descarga 1,5 MB del teléfono en 0,7 s con la misma huella; al cerrar la sala se borra la caché.
- **Teclado:** en el hilo y en los chats privados el teclado encoge la lista (la barra superior queda
  fija) y la mantiene en el último mensaje.
- ⚠️ Pendiente: subir de la PC al teléfono anfitrión va a ~0,4 MB/s en esta red. Se midió que el
  teléfono procesa cada bloque en ~0,12 s; el tiempo se va en recibirlo por la red. Ampliar el búfer
  de recepción no cambió nada.
- Se borraron del teléfono los dos archivos de prueba.

## Relacionado
- [[ADR 013 - Sala de Intercambio Local]] (el protocolo y sus fases).
- [[ADR 033 - Pasar datos por QR en la versión nativa]] (el QR y el lector de cámara que se reutilizan).
