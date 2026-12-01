---
title: "ADR 015: Servidor MCP en la versión de escritorio (lectura y cambios con aprobación)"
date_created: 2026-11-29
date_modified: 2026-11-29
type: permanente
status: prototipo
tags: [programacion, adr, arquitectura, electron, mcp, ia, ipc, seguridad, offline-first, human-in-the-loop]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 015: Servidor MCP en la versión de escritorio

## Estado
Prototipo (2026-11-29). Solo Windows (Electron), desactivado por defecto.
- **Fase 1, lectura** (versión de prueba privada 1.7.11.11.1): cinco herramientas. El autor la probó con sus datos reales: protocolo, lectura y el puente dentro de `app.asar`, todo correcto.
- **Fase 2, cambios con aprobación** (§6, versión de prueba privada 1.7.11.11.2): cuatro herramientas para crear y editar, detrás de un segundo permiso y con la aprobación del estudiante para cada cambio. Sin borrado. El autor la probó con Claude Desktop y la versión instalada: funciona.

---

## Contexto

El estudiante quiere preguntarle a un asistente de IA (Claude Desktop u otro compatible) cosas como
«¿qué clases tengo mañana?», «¿qué tengo vencido?» o «resúmeme mis apuntes de Estructuras de Datos»,
y que la respuesta salga de **su** agenda.

**MCP (Model Context Protocol)** es el estándar abierto para eso: el asistente (cliente) lanza o se
conecta a un *servidor MCP* que le ofrece **herramientas** (funciones con nombre, descripción y un
esquema JSON de sus argumentos). El modelo decide cuándo llamarlas y recibe su resultado como texto.

Restricciones del proyecto:
- **Offline-first:** sin servidores en internet ni claves de API dentro de la app.
- **Los datos viven en IndexedDB, dentro de la ventana** (proceso de renderizado). El proceso principal de Electron no puede leerlos directamente.
- **El paquete no lleva `node_modules`** (`"!node_modules/**/*"` en electron-builder): el código de Electron no puede cargar librerías npm en tiempo de ejecución.
- **Patrón Repositorio:** nada nuevo debe leer Dexie a bajo nivel.
- **Privacidad:** lo que lee el asistente sale del equipo hacia su servicio de IA. Debe ser una decisión explícita del estudiante.

Se descartó la opción contraria (un **cliente** MCP con chat de IA dentro de la app): exige internet,
una API de pago y una clave que no puede ir en la app sin quedar expuesta.

## Decisión

### 1. Tres piezas, cada una con una sola responsabilidad

```
Claude Desktop ──stdio (JSON-RPC)──▶ mcpBridge.cjs ──HTTP 127.0.0.1 + token──▶ proceso principal ──IPC──▶ ventana (repositorios → IndexedDB)
```

1. **`electron/mcpBridge.cjs` (el puente MCP).** Claude Desktop lo lanza como proceso hijo y le habla por stdin/stdout (transporte *stdio* de MCP). Conoce el protocolo y la lista de herramientas, pero no tiene datos: cada llamada la reenvía a la app.
2. **`electron/mcpServer.cjs` (el punto de acceso local).** Lo abre el proceso principal cuando el estudiante activa la opción. Es un servidor HTTP mínimo que recibe `{ tool, args }` y lo pasa a la ventana.
3. **`src/features/mcp/` (las herramientas).** En la ventana, `mcpTools.ts` responde cada herramienta usando los **repositorios** de siempre (`scheduleRepository`, `agendaRepository`, `noteRepository`, `subjectRepository`, `professorRepository`).

**¿Por qué no un solo proceso?** Claude Desktop necesita *lanzar* su servidor MCP (stdio), pero la app ya está abierta y es de instancia única: no puede haber una segunda que lea la base. El puente es el proceso que se lanza; la app abierta es la que tiene los datos.

### 2. El puente corre con el propio ejecutable de la app
La configuración de Claude Desktop usa como comando `Agenda Universitaria.exe` con la variable `ELECTRON_RUN_AS_NODE=1`: Electron se comporta como Node y ejecuta `mcpBridge.cjs` (dentro de `app.asar`). Así **no hace falta instalar Node.js**. La app genera el bloque de configuración exacto en Ajustes → General → «Copiar configuración para Claude Desktop».

### 3. MCP implementado a mano, sin el SDK
El SDK oficial (`@modelcontextprotocol/sdk`) habría que empaquetarlo con un bundler, porque el paquete no lleva `node_modules`. Para un servidor de **solo herramientas** el protocolo es pequeño:
- `initialize`: versión del protocolo, capacidades `{ tools: {} }`, nombre y versión del servidor.
- `notifications/initialized`: aviso, sin respuesta.
- `ping`: respuesta vacía.
- `tools/list`: las herramientas con su `inputSchema` (JSON Schema).
- `tools/call`: el resultado como `content: [{ type: 'text', text }]`, con `isError: true` si falla.

Son mensajes JSON-RPC 2.0, uno por línea, en stdout. **stdout es solo para el protocolo**: los registros van a stderr. Se aceptan las versiones `2025-06-18`, `2025-03-26` y `2024-11-05` (se responde con la que pida el cliente si es una de ellas).

### 4. Herramientas de lectura (fase 1)
| Herramienta | Qué devuelve |
|---|---|
| `listar_materias` | Materias en curso con código, créditos, aula y docente. |
| `clases_del_dia` | Clases de un día (`hoy`, `mañana` o `AAAA-MM-DD`), con hora, aula o enlace y docente; avisa si es día libre. |
| `agenda_pendiente` | Tareas vencidas y lo que viene en los próximos N días (tareas, exámenes y recordatorios). |
| `buscar_apuntes` | Apuntes que contienen un texto (título, contenido o etiqueta), con un extracto. |
| `leer_apunte` | El contenido completo de un apunte, en texto plano. |

Las fechas se calculan en la hora local del equipo, igual que en la app.

### 5. Seguridad del punto de acceso local
- **Desactivado por defecto.** Se activa en Ajustes, con un aviso de que el asistente podrá leer horario, agenda y apuntes, y de que lo que lea lo envía a su servicio de IA.
- **Solo `127.0.0.1`.** No escucha en la red local.
- **Token aleatorio** (32 bytes) en `Authorization: Bearer`, comparado en tiempo constante. Se renueva cada vez que se abre el punto de acceso.
- **El token y el puerto** se guardan en `mcp-endpoint.json`, dentro de la carpeta de datos de la app (privada del usuario de Windows). El archivo se borra al desactivar la opción o cerrar la app.
- **Contra *DNS rebinding*:** se exige la cabecera `Host` `127.0.0.1:<puerto>` o `localhost:<puerto>`. Además, una página web no puede enviar `Authorization` a otro origen sin *preflight* CORS, y el servidor no responde `OPTIONS`.
- **Lista cerrada:** la ventana solo ejecuta las herramientas conocidas y valida sus argumentos. Las de lectura no cambian nada; las de escritura (§6) necesitan un segundo permiso y la aprobación del estudiante, y ninguna borra.
- **Límites:** cuerpo de hasta 64 KB, respuesta en 15 s como máximo y apuntes recortados a 20 000 caracteres.

### 6. Fase 2: cambios con aprobación del estudiante (*human-in-the-loop*)

Dejar que una IA cambie datos que solo existen en el dispositivo exige que **ningún cambio se guarde
sin una decisión explícita del estudiante**. Un modelo puede equivocarse, malinterpretar una fecha o
recibir instrucciones inyectadas en un texto que leyó.

**Herramientas (sin borrado):**

| Herramienta | Qué hace | Anotación MCP |
|---|---|---|
| `crear_evento` | Tarea, examen o recordatorio con fecha, hora, materia, lugar (exámenes), notas y aviso | `destructiveHint: false` |
| `editar_evento` | Cambia título, fecha, hora, materia, lugar o notas (por id; `""` quita un campo) | `destructiveHint: true`, `idempotentHint: true` |
| `marcar_tarea_hecha` | Hecha o de nuevo pendiente | `idempotentHint: true` |
| `crear_apunte` | Título, materia, etiquetas y contenido en Markdown sencillo | `destructiveHint: false` |

**Tres barreras:**
1. **Permiso aparte:** «Permitir que el asistente haga cambios» (Ajustes → General), apagado por defecto e independiente del de lectura. El **proceso principal** rechaza la escritura sin ese permiso antes de que llegue a la ventana; la ventana lo vuelve a exigir (`allowWrite`).
2. **Validación estricta** (`features/mcp/services/mcpArgs.ts`): tipos, longitudes, fechas y horas válidas, y la materia resuelta por nombre o código. Se rechazan los campos desconocidos y los errores nombran las opciones válidas, para que el asistente se corrija solo.
3. **Aprobación en la ventana:** cada petición se convierte en una **propuesta** (`mcpWriteTools.ts`) que no guarda nada.
   - `McpApprovalHost` la muestra con «antes → después» al editar, **Aprobar / Rechazar** y una cuenta atrás.
   - Solo «Aprobar» llama a `apply()`, que guarda con los **repositorios**. Cerrar el diálogo o dejar pasar 120 s equivale a rechazar.

**Después de aprobar:** un aviso con **Deshacer**. `apply()` devuelve su inversa:
- crear → borrar lo recién creado;
- editar → restaurar los valores anteriores;
- marcar → el estado contrario.

**Tiempos y cancelación:**
- Las herramientas de escritura esperan hasta 150 s en el proceso principal (las de lectura, 15 s).
- Mientras el estudiante decide, el puente envía `notifications/progress` cada 10 s si el cliente dio un `progressToken`, para que el cliente no corte la llamada.
- Si el cliente cancela (`notifications/cancelled`), el puente cierra la conexión. El servidor local lo detecta (`AbortSignal`) y el proceso principal retira la pregunta de la ventana (`mcp-cancel`). Como pide MCP, no se responde a una petición cancelada.

**Avisos:** si la ventana no está a la vista, el proceso principal muestra una notificación de Windows
(«El asistente de IA quiere hacer un cambio») y hace parpadear el icono, sin robar el foco. Si está en
la bandeja y no hay permiso de notificaciones, muestra la ventana.

**Contenido de apuntes:** el Markdown se convierte a HTML con un conversor propio mínimo (títulos,
viñetas, listas numeradas, negrita, cursiva y párrafos), con el texto escapado, y después pasa por
`sanitizeNoteHtml` (DOMPurify), igual que cualquier apunte que llega de fuera (ADR 004).

**Pruebas** (app de desarrollo con perfil temporal y un arnés que habla con el puente y pulsa los
botones por CDP):
- permiso apagado y validación de materia y campos;
- crear → Aprobar → Deshacer;
- editar → Rechazar sin cambios, y editar → Aprobar;
- marcar como hecha;
- cancelación del cliente (diálogo cerrado y sin respuesta);
- apunte con `<script>` neutralizado.

## Consecuencias

**A favor**
- El estudiante consulta su agenda en lenguaje natural sin que la app dependa de internet ni guarde claves.
- Puede pedirle al asistente que anote tareas, cambie fechas o pase un resumen a un apunte, sin perder el control: cada cambio lo decide él, y se puede deshacer.
- Reutiliza el patrón ya probado en Sala Local (el proceso principal reenvía, la lógica vive en TypeScript) y los repositorios existentes.
- No añade dependencias ni peso al paquete.

**En contra / límites**
- Solo en Windows. En Android y en la web no es práctico mantener un servidor de fondo.
- La app tiene que estar abierta (aunque sea oculta en la bandeja) para responder.
- Si se reinstala la app en otra carpeta, hay que volver a copiar la configuración en Claude Desktop.
- Lo que lee el asistente sale del equipo hacia el proveedor de IA que haya elegido el estudiante.
- Cada cambio exige pasar por la ventana de la agenda: es más lento que un guardado directo, a propósito.
- «Deshacer» solo está disponible unos segundos (el aviso); después, el cambio se corrige a mano en la app.

## Siguientes pasos
- Si convence: clases del horario y materias (tienen más reglas: cruces de horario y docentes vinculados) y, con cuidado, borrar con doble confirmación.
- Recursos MCP (por ejemplo el horario semanal como documento) además de herramientas.

## Relacionado
- [[ADR_018_MCP_por_Streamable_HTTP_y_Herramientas_Completas]] (fase 3: Streamable HTTP para Antigravity, herramientas para toda la app, borrar con aprobación)
- [[ADR_013_Sala_de_Intercambio_Local]] (mismo patrón de puente fino y motor en TypeScript)
- [[ADR_009_Transferencia_Local_por_QR_entre_Telefono_y_PC]]
- [[Arquitectura_Desktop_Electron_IPC_y_Manejo_de_Archivos]]
- [[Patron_Repositorio_IndexedDB]]
