---
title: "ADR 015: Servidor MCP de solo lectura en la versión de escritorio"
date_created: 2026-11-29
date_modified: 2026-11-29
type: permanente
status: prototipo
tags: [programacion, adr, arquitectura, electron, mcp, ia, ipc, seguridad, offline-first]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 015: Servidor MCP de solo lectura en la versión de escritorio

## Estado
Prototipo (2026-11-29). Solo Windows (Electron), desactivado por defecto, cinco herramientas de lectura.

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

### 4. Herramientas del prototipo (solo lectura)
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
- **Solo lectura y lista cerrada:** la ventana solo ejecuta las cinco herramientas conocidas y valida sus argumentos. No hay nada para escribir ni borrar.
- **Límites:** cuerpo de hasta 64 KB, respuesta en 15 s como máximo y apuntes recortados a 20 000 caracteres.

## Consecuencias

**A favor**
- El estudiante consulta su agenda en lenguaje natural sin que la app dependa de internet ni guarde claves.
- Reutiliza el patrón ya probado en Sala Local (el proceso principal reenvía, la lógica vive en TypeScript) y los repositorios existentes.
- No añade dependencias ni peso al paquete.

**En contra / límites**
- Solo en Windows. En Android y en la web no es práctico mantener un servidor de fondo.
- La app tiene que estar abierta (aunque sea oculta en la bandeja) para responder.
- Si se reinstala la app en otra carpeta, hay que volver a copiar la configuración en Claude Desktop.
- Lo que lee el asistente sale del equipo hacia el proveedor de IA que haya elegido el estudiante.

## Siguientes pasos (si el prototipo convence)
- Herramientas de escritura con confirmación en la app (por ejemplo «crear tarea»): el puente pediría permiso y la ventana mostraría un aviso para aprobarla.
- Recursos MCP (por ejemplo el horario semanal como documento) además de herramientas.

## Relacionado
- [[ADR_013_Sala_de_Intercambio_Local]] (mismo patrón de puente fino y motor en TypeScript)
- [[ADR_009_Transferencia_Local_por_QR_entre_Telefono_y_PC]]
- [[Arquitectura_Desktop_Electron_IPC_y_Manejo_de_Archivos]]
- [[Patron_Repositorio_IndexedDB]]
