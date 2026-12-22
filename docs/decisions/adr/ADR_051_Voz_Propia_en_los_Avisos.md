---
title: "ADR 051: Voz propia en los avisos de la agenda (nativa)"
date_created: 2026-12-21
date_modified: 2026-12-22
type: permanente
status: aceptado
tags: [programacion, adr, avisos, notificaciones, audio, android, nativa]
project: "Agenda Universitaria"
madurez: semilla
---

# ADR 051: Voz propia en los avisos de la agenda (nativa)

## Estado
**Aceptado (2026-12-21)**. Publicado en la nativa 2.0.1. En la web y Windows desde el 2026-12-22 (rama `borrador/clima-voz-actualizaciones-pwa`, sin publicar): ver «En la web y en Windows».

## Contexto
- El dueño propuso que, al crear o editar una actividad, el estudiante pueda grabar un sonido con su voz para su aviso. Por ejemplo, en un cumpleaños: «¡Oyeee, es el cumpleaños de…!». Lo pidió «de forma orgánica».
- Desde Android 8, el sonido de una notificación lo decide su **canal**, no cada notificación. La app ya tiene un canal por tono y sección (ADR 026, A12) y uno silencioso. Crear un canal por grabación llenaría los ajustes del teléfono de canales y obligaría a darle al sistema acceso a los archivos de la app.

## Decisión

### 1. Datos
- Tabla nueva `agenda_sounds` (`AgendaSound`: id, nombre, tipo, duración, fecha y el audio en la base) y columna opcional `sound` en `agenda_events`, con el id de la grabación. Es la versión 8 de la base, con migración automática: solo añade.
- Una grabación sirve para varios eventos («Elegir una grabación»). Al borrarla, los eventos que la usaban vuelven al tono de siempre (`deleteSound` limpia `sound` en la misma transacción).
- Viaja en la copia (`data.agendaSounds`, el audio en data URL, como las notas de voz) y en el paso por QR. La web y Windows leen y escriben la misma clave. Al compartir un evento con otra persona (`addShared`) no viaja: la voz es de quien lo grabó.

### 2. Grabar
- Con `MediaRecorder` de Android: AAC en MP4 (`audio/mp4`), mono, como mucho **10 segundos**; la pantalla corta sola. Usa el permiso de micrófono que ya existía (su texto ahora menciona los avisos).
- En el formulario, una tarjeta «Sonido del aviso»: «Grabar mi voz» o «Elegir una grabación», escuchar y quitar. Al **crear un cumpleaños** sugiere grabar un saludo, que suena cada año. Sin emojis en los textos (pedido del dueño).

### 3. Sonar
- El aviso lleva el id de la grabación en su alarma. Al llegar, si el teléfono puede sonar (modo normal y sin «No molestar»), la notificación va por el **canal silencioso** (vibra y aparece arriba) y la app reproduce la grabación con `USAGE_NOTIFICATION_EVENT`, bajando un momento la música (`AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK`). El receptor espera a que termine (como mucho 12 s).
- En silencio, vibración o «No molestar», o si la grabación ya no existe, el aviso llega como siempre, con su canal y sin voz.
- La notificación trae el botón **«Escuchar»**, que la vuelve a reproducir con el volumen multimedia.

## En la web y en Windows (2026-12-22)
- **Datos:** tabla `agendaSounds` (`id, createdAt`, Dexie v11, solo añade) y campo opcional `sound` en `AgendaEvent`. Misma sección `agendaSounds` de la copia, validada en `backupSchema.ts`: solo audio de formatos conocidos, hasta 2 MB. Si la copia no la trae, las grabaciones actuales no se tocan.
- **Grabar:** el grabador de las notas de voz (`useVoiceRecorder`), también con 10 segundos como máximo.
- **Sonar en Windows:** el aviso sale en silencio y lleva solo el **id** de la grabación (`ElectronReminder.sound`, validado en `main.cjs`). La interfaz busca el audio y lo reproduce (`agendaSoundPlayer`), igual que ya hacía con los tonos. Si la grabación no está o no se puede oír, suena el tono de siempre. Funciona con la ventana cerrada a la bandeja, no con la agenda cerrada del todo.
- **En el navegador no suena:** la web no programa avisos (no hay forma fiable sin un servidor). Se puede grabar, escuchar y llevar en la copia, y la tarjeta del formulario lo dice.

## Alternativas descartadas
- **Un canal por grabación:** canales sueltos en los ajustes del teléfono, y el sonido del canal no se puede cambiar después.
- **Notas de voz de los apuntes (`note_audios`) con un `noteId` especial:** mezclaría dos cosas y podría romper las reglas de las notas de voz y la copia de la web.

## Consecuencias
- **Positivas:** se graba donde se crea el evento; no añade canales; respeta el modo silencio y «No molestar»; las grabaciones están en las copias.
- **A vigilar:** la voz suena mientras el proceso vive. Si Android lo cierra antes de terminar, el aviso queda sin sonido. Usa el volumen de notificaciones, no el del timbre. Probado solo en el emulador.
