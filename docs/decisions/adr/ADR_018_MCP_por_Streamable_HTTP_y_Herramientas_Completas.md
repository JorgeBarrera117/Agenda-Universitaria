---
title: "ADR 018: MCP por Streamable HTTP y herramientas para toda la app"
date_created: 2026-11-30
date_modified: 2026-12-01
type: permanente
status: implementado
tags: [programacion, adr, arquitectura, electron, mcp, ia, ipc, seguridad, streamable-http, human-in-the-loop]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 018: MCP por Streamable HTTP y herramientas para toda la app

## Estado
Implementado en `main` (saldrá en la 1.7.11.14). Amplía el [[ADR_015_Servidor_MCP_de_Solo_Lectura_en_Escritorio]].
Probado con la app de escritorio en modo desarrollo y un perfil temporal: protocolo por `curl`, las 26
herramientas, aprobación, rechazo, «Aplicar sin preguntar», borrar con «Deshacer», solo lectura, cambio de
puerto y de token, y el puente stdio de Claude Desktop. Falta probarlo con Antigravity real.

---

## Contexto

El autor quiere que agentes como **Antigravity** (además de Claude Desktop) lean y cambien **todos** los
apartados: Horario, Agenda, Materias, Biblioteca (con imágenes y audios), Estudio y Ajustes.

- Antigravity se conecta a servidores remotos por **URL** (`serverUrl` + `headers` en su `mcp_config.json`) con el transporte **Streamable HTTP**. El ADR 015 solo ofrecía stdio (el puente que lanza Claude Desktop).
- El pedido original proponía el SDK `@modelcontextprotocol/sdk` y `zod` en el proceso principal. **No se puede:** el paquete no lleva `node_modules` (AGENTS.md).
- Las imágenes van dentro del HTML del apunte como DataURL y los audios en IndexedDB: devolverlos en base64 llenaría el contexto del modelo.
- Más poder (borrar, ajustes) exige más cuidado: un agente puede equivocarse o seguir instrucciones escondidas en un texto que leyó.

## Decisión

### 1. Streamable HTTP escrito a mano, sin sesiones
`electron/mcpServer.cjs` atiende `POST http://127.0.0.1:<puerto>/mcp`:
- Cada mensaje JSON-RPC (o lote) se responde en `application/json`. El estándar lo permite aunque el cliente acepte también `text/event-stream`.
- Las notificaciones y respuestas del cliente reciben `202` sin cuerpo.
- `GET` y `DELETE` responden `405`: no hay flujo SSE ni sesiones.
- **Sin estado entre peticiones** (no se emite `Mcp-Session-Id`): nada que se acumule ni que limpiar.
- Se valida `MCP-Protocol-Version` si viene, y `Accept` debe admitir JSON.

La lista de herramientas y las respuestas de `initialize` viven en **`electron/mcpProtocol.cjs`**, compartido con el puente stdio (`mcpBridge.cjs`), que sigue funcionando para Claude Desktop. `/mcp/v1/call` queda para ese puente.

### 2. Puerto y token fijos, elegidos en Ajustes
- **Puerto:** 3456 por defecto, configurable entre 1024 y 65535. Si está ocupado, Ajustes lo dice.
- **Token Bearer:** `crypto.randomBytes(32).toString('hex')`, guardado en `desktop-permissions.json`. Antes cambiaba en cada apertura; ahora se conserva para que la configuración del cliente siga sirviendo, y se puede **regenerar**.
- **Seguridad sin cambios:** solo `127.0.0.1`, comparación en tiempo constante (`401` sin token), `Host` y `Origin` locales (contra DNS rebinding), sin `OPTIONS`. El cuerpo admite hasta 1 MB, porque los apuntes van en HTML.

### 3. Tres tipos de herramienta y dos permisos
Cada herramienta tiene un tipo (`kind` en `mcpProtocol.cjs`):

| Tipo | Ejemplos | Qué exige |
|---|---|---|
| `read` | `estado_app`, `listar_*`, `leer_apunte`, `exportar_media_apunte`, `leer_ajustes` | Solo tener el servidor activo |
| `ui` | `navegar_apartado` | «Permitir modificaciones» |
| `write` | `crear_*`, `actualizar_*`, `marcar_tarea_hecha`, `registrar_sesion_estudio`, `actualizar_ajustes` | «Permitir modificaciones» y aprobación, salvo «Aplicar sin preguntar» |
| `delete` | `eliminar_bloque_horario`, `eliminar_evento`, `eliminar_apunte` | «Permitir modificaciones» y **siempre** aprobación |

- Sin «Permitir modificaciones», el **proceso principal** rechaza la llamada («Modo solo lectura…») antes de que llegue a la ventana, y la ventana lo vuelve a exigir.
- El proceso principal manda `approval: 'ask' | 'auto' | 'none'`. La ventana pregunta igual si la propuesta es `destructive`.
- Todo cambio, preguntado o no, deja un aviso con **Deshacer**. Lo borrado se restaura con su mismo id (métodos `restore` nuevos en los repositorios de agenda, horario y apuntes).

### 4. Imágenes y audios sin saturar el contexto
- `leer_apunte` devuelve el texto con **marcadores** `[imagen N]` y `[audio N: nombre]` donde van, más el arreglo `media` con los datos de cada uno, en orden: primero los del texto, después las notas de voz sueltas y las fotos adjuntas. **Nunca base64.**
- `exportar_media_apunte`: la ventana manda los DataURL al proceso principal, que los escribe en `%TEMP%\agenda-universitaria-mcp\<noteId>\` (vaciada antes, nombres `01-imagen-….png`, `02-audio-….webm`) y devuelve solo las **rutas absolutas**.
- `actualizar_apunte`: el HTML nuevo puede llevar los marcadores. Se cambian por las imágenes y audios originales (un marcador solo en su párrafo reemplaza al párrafo; dentro de un texto, el medio va después del bloque). La aprobación avisa qué se quitaría del texto.
- Los apuntes no se editan ni se borran con un apunte o formulario abierto: el editor podría volver a guardar encima.

### 5. Validación sin zod
La validación sigue en la ventana, con los validadores estrictos de `mcpArgs.ts`: tipos, longitudes, fechas y horas, materia por nombre o código, claves desconocidas rechazadas. Los ajustes usan la **misma lista blanca** que la copia completa (`settingsBackup.ts`, ADR 017). Los permisos MCP viven en el proceso principal, así que ninguna herramienta puede tocarlos. Las fechas de los apuntes se devuelven en hora local.

### 6. Navegación y estado
`App.tsx` registra en `features/mcp/state/mcpUiBridge.ts` cómo cambiar de apartado y cuál se ve. `navegar_apartado` no cierra un apunte o formulario abierto: avisa al asistente.

### 7. Ajustes → General → «Integración MCP (IA)»
- Activar servidor.
- Estado: «Activo en http://127.0.0.1:3456/mcp» o «Detenido», con el motivo si falla.
- Puerto.
- Token oculto, con ver, copiar y regenerar (pide confirmar).
- «Permitir modificaciones» y «Aplicar sin preguntar».
- **Copiar configuración para Antigravity:** `mcpServers` con `serverUrl`, `headers` (`Authorization`, `Accept`) y `timeoutSeconds: 180`, porque una aprobación puede tardar hasta 150 s.
- Copiar para Claude Desktop.

### 8. Fase 4: media, Archivos, docentes, días libres y permisos por área
**18 herramientas más (44 en total)**, sin cambiar las 26 anteriores ni sus reglas:
- **Imágenes, audios y archivos de esta computadora** (`agregar_imagen_apunte`, `agregar_audio_apunte`, `agregar_archivo_biblioteca`):
  - El **proceso principal** valida `filePath`: ruta absoluta, archivo real, extensión admitida y tamaño (imágenes hasta 10 MB; audios y archivos, 25 MB). En las imágenes comprueba además la firma de los primeros bytes.
  - Lo lee y a la ventana solo le pasa el contenido, **nunca la ruta**.
  - La imagen pasa por el mismo `compressImage` del editor (WebP o JPEG, hasta 1600 px). El audio se guarda como nota de voz y se incrusta en el texto.
  - Sin librerías de imagen en el proceso principal: el paquete no lleva `node_modules`.
- **`copiar_media_apunte`:** copia imágenes y audios de un apunte a otro y devuelve los marcadores nuevos.
- **Biblioteca → Archivos:**
  - `listar_archivos` y `exportar_archivo`: copia en `%TEMP%\agenda-universitaria-mcp\archivos` y devuelve la ruta.
  - Agregar y `eliminar_archivo`. `documentStorage.ts` gana `addDocument`, `removeDocument` y `restoreDocument`.
  - La lista de Archivos ahora escucha `DOCUMENTS_CHANGED_EVENT`, así que se refresca sola.
- **Docentes, materias y días libres:**
  - Docentes: crear, editar y borrar (`restore` devuelve también su vínculo con clases y materias).
  - Materias: `archivar_materia` y `eliminar_materia`. Antes de borrar se toma una instantánea completa (`snapshotSubject`: clases, apuntes, fotos, audios, eventos y docentes), así que «Deshacer» la devuelve entera.
  - Días libres (eventos `holiday`): listar, crear y borrar. `eliminar_sesion_estudio`.
- **`abrir_apunte`:** abre el editor con la misma petición `resume` que reabre el último apunte.
- **`exportar_respaldo`:** copia completa o de solo datos en un archivo **nuevo**, que nunca sobrescribe. Va en `Documentos\Agenda Universitaria\Respaldos` o en una carpeta existente que indique el asistente, con un nombre que la limpieza de la copia automática no toca. Importar no se ofrece.
- **Permisos por área:**
  - Cada herramienta que cambia algo tiene un `area` en `mcpProtocol.cjs`: apuntes, archivos, horario, materias o ajustes.
  - Se guardan en `mcpAreas` (`desktop-permissions.json`) y están **encendidos de fábrica**. Solo se cambian en Ajustes (`mcp-set-area`).
  - El proceso principal los revisa antes que la ventana. Si un área está apagada, el asistente recibe qué permiso activar.
  - `estado_app` devuelve `permisos` y `archivos`.
- **«Copiar configuración para…»:** un selector arma el bloque de cada cliente. Lo verificado en la documentación de Antigravity: usa `serverUrl`. Lo demás sale de lo que se conoce de cada cliente y queda por confirmar con cada uno:
  - Windsurf: `serverUrl`, igual que Antigravity.
  - Cursor y «Otro»: `url`.
  - Claude Code: `type: "http"` y `url`.
  - VS Code: raíz `servers`, `type: "http"` y `url`.
  - Gemini CLI: `httpUrl` (su `url` es para SSE).
  - Claude Desktop: el puente stdio.
- **Corrección de paso:** la copia automática de Windows rechazaba la copia completa, porque el nombre `agenda_universitaria_copia_completa_….json` no encajaba en el patrón de `save-backup-file`. Ahora acepta los dos nombres.

## Consecuencias

**A favor**
- Antigravity y cualquier cliente con Streamable HTTP se conectan con una URL; Claude Desktop sigue igual.
- Un solo catálogo para los dos transportes; sin dependencias nuevas.
- El modelo ve imágenes y audios cuando los necesita, sin gastar contexto.
- El estudiante decide cuánto control da: solo lectura, cambios con aprobación o sin preguntar (borrar siempre pregunta), y todo se puede deshacer.

**En contra / límites**
- El token ya no cambia solo: si se filtra, sirve hasta que se regenere (solo en `127.0.0.1`).
- Sin SSE no hay avisos de progreso por HTTP mientras se espera una aprobación; el cliente debe tolerar hasta 150 s (`timeoutSeconds`).
- «Deshacer» dura lo que el aviso; después, el cambio se corrige a mano.
- Crear una materia y deshacerla borra también lo que se le haya añadido mientras tanto.
- Leer archivos locales: el asistente solo puede traer tipos y tamaños admitidos, y el contenido queda en la agenda (no se le devuelve). Cada cambio sigue pasando por los permisos y la aprobación.

## Relacionado
- [[ADR_015_Servidor_MCP_de_Solo_Lectura_en_Escritorio]]
- [[ADR_017_Permisos_al_Primer_Inicio_y_Copia_de_Seguridad_Completa]] (lista blanca de ajustes)
- [[ADR_016_Editor_de_Escritorio_Tipo_Word_y_Botones_Flotantes]] (marcadores de imágenes y notas de voz)
