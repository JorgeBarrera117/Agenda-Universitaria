# Conectar Agenda Universitaria con un asistente de IA (MCP)

Solo en la app de **Windows**. Permite que un asistente compatible con MCP (Antigravity, Claude Desktop u otro)
lea tu horario, agenda, materias, docentes, apuntes (con sus imágenes y audios), sesiones de estudio y
ajustes, y, si tú lo permites, que los cambie. Decisiones técnicas:
[ADR 015](decisions/adr/ADR_015_Servidor_MCP_de_Solo_Lectura_en_Escritorio.md) y
[ADR 018](decisions/adr/ADR_018_MCP_por_Streamable_HTTP_y_Herramientas_Completas.md).

## Activarlo

En **Ajustes → General → Integración MCP (IA)**, activa **«Activar servidor MCP»**. Verás
«Activo en http://127.0.0.1:3456/mcp». Puedes cambiar el puerto (1024–65535) y ver, copiar o regenerar el token.

### Copiar la configuración de tu cliente

En **«Copiar configuración para…»** elige tu cliente y pulsa **Copiar**. Cada uno usa su propio formato:

| Cliente | Clave de la dirección | Dónde se pega |
|---|---|---|
| Antigravity, Windsurf | `serverUrl` | su `mcp_config.json` |
| Cursor | `url` | `~/.cursor/mcp.json` |
| Claude Code | `type: "http"` + `url` | `.mcp.json` del proyecto |
| VS Code (Copilot) | raíz `servers`, `type: "http"` + `url` | `.vscode/mcp.json` |
| Gemini CLI | `httpUrl` | `~/.gemini/settings.json` |
| Otro | `url` (la más común) | según tu cliente |

Si el archivo ya tiene `"mcpServers"` (o `"servers"`), añade solo la entrada `"agenda-universitaria"`. Ejemplo para Antigravity:

```json
{
  "mcpServers": {
    "agenda-universitaria": {
      "serverUrl": "http://127.0.0.1:3456/mcp",
      "headers": {
        "Authorization": "Bearer <TOKEN>",
        "Accept": "application/json, text/event-stream"
      },
      "timeoutSeconds": 180
    }
  }
}
```

`timeoutSeconds` da tiempo a que apruebes un cambio (la pregunta espera hasta 2,5 minutos).
Si regeneras el token o cambias el puerto, vuelve a copiar la configuración.

### Claude Desktop (stdio)

Elige **Claude Desktop** en el selector y pulsa **Copiar**. En Claude: **Configuración → Desarrollador → Editar configuración**,
pega la entrada `"agenda-universitaria"` dentro de `"mcpServers"`, guarda y **reinicia Claude Desktop**. No
hace falta instalar Node.js: el propio `Agenda Universitaria.exe` ejecuta el puente (`ELECTRON_RUN_AS_NODE=1`).

## Qué puede leer

| Herramienta | Ejemplo de pregunta |
|---|---|
| `estado_app` | «¿Qué versión tengo y qué apartado está abierto?» |
| `listar_materias`, `listar_profesores` | «¿Qué materias llevo y con qué docentes?» |
| `obtener_horario`, `clases_del_dia` | «¿Qué clases tengo mañana y en qué aula?» |
| `listar_eventos`, `agenda_pendiente` | «¿Qué tengo vencido y qué entrego esta semana?» |
| `listar_apuntes`, `leer_apunte` | «Resúmeme mis apuntes de árboles binarios» |
| `exportar_media_apunte` | «Mira las fotos de ese apunte y escucha el audio» |
| `listar_sesiones_estudio`, `leer_ajustes` | «¿Cuánto estudié este mes?» |
| `listar_archivos`, `exportar_archivo` | «Lee el PDF del sílabo de Cálculo» |
| `listar_dias_libres` | «¿Qué feriados hay este mes?» |
| `exportar_respaldo` | «Haz una copia de seguridad en mi carpeta de Documentos» |

**Imágenes y audios:** `leer_apunte` no los manda dentro del texto (gastarían el contexto del modelo). Pone
marcadores `[imagen 1]`, `[audio 2: Explicación]` donde van y una lista con sus datos. `exportar_media_apunte`
los guarda en orden en `%TEMP%\agenda-universitaria-mcp\<id del apunte>\` y le da al asistente las rutas.

## Permitir modificaciones (opcional)

Activa **«Permitir modificaciones (escritura)»** (viene apagado). Sin él, todo lo que cambia responde
«Modo solo lectura». Con él, el asistente puede:

| Herramienta | Ejemplo de petición |
|---|---|
| `crear_materia`, `actualizar_materia` | «Crea la materia Física I con 4 créditos» |
| `crear_bloque_horario`, `eliminar_bloque_horario` | «Agrega Física el sábado de 9 a 11 en el Lab 3» |
| `crear_evento`, `actualizar_evento`, `marcar_tarea_hecha`, `eliminar_evento` | «Pasa el informe al viernes a las 10», «Ya rendí el parcial» |
| `crear_apunte`, `actualizar_apunte`, `eliminar_apunte` | «Pasa este resumen a un apunte de Estructuras» |
| `registrar_sesion_estudio` | «Anota 45 minutos de estudio de Física» |
| `actualizar_ajustes` | «Pon el tema oscuro y el texto grande» |
| `navegar_apartado`, `abrir_apunte` | «Muéstrame la agenda», «Abre el apunte de derivadas» |
| `agregar_imagen_apunte`, `agregar_audio_apunte` | «Pon C:\\…\\diapositiva3.png en el apunte de árboles» |
| `copiar_media_apunte` | «Haz un resumen con las fotos de las diapositivas de esos tres apuntes» |
| `agregar_archivo_biblioteca`, `eliminar_archivo` | «Guarda este PDF en los archivos de Física» |
| `crear_profesor`, `actualizar_profesor`, `eliminar_profesor` | «Agrega a la Dra. Pérez como docente de Cálculo» |
| `archivar_materia`, `eliminar_materia` | «Archiva las materias del semestre pasado» |
| `crear_dia_libre`, `eliminar_dia_libre`, `eliminar_sesion_estudio` | «Marca el 8 de diciembre como feriado» |

**Permisos por área:** debajo de «Aplicar sin preguntar», abre **«Permisos por área»** para apagar grupos enteros: Apuntes y media, Archivos de Biblioteca, Horario, Agenda y Estudio, Materias y Docentes, y Ajustes y navegación. Vienen encendidos y solo se cambian en Ajustes.

**Archivos de esta computadora:** el asistente da la ruta absoluta (`filePath`). Se admiten imágenes .jpg, .jpeg, .png y .webp (hasta 10 MB), audios .webm, .ogg, .mp3, .wav y .m4a (hasta 25 MB) y archivos .pdf, .docx, .pptx, .xlsx, .txt, .md o imagen (hasta 25 MB). La agenda los lee y los guarda; al asistente no le devuelve su contenido.

**Aprobación:**
- De fábrica, cada cambio te pregunta: **«El asistente quiere hacer un cambio»**, con el antes y el después. Pulsa **Aprobar** o **Rechazar**; si no respondes en 2 minutos, se rechaza.
- Con **«Aplicar sin preguntar»**, los cambios se guardan directo.
- **Borrar siempre pregunta**, y el botón dice **Eliminar**.
- Después de cada cambio, un aviso ofrece **Deshacer** durante unos segundos. Un apunte borrado vuelve con sus imágenes y audios.

Al editar un apunte, el asistente debe dejar los marcadores `[imagen N]` y `[audio N]` donde quiere que sigan.
Los que falten se quitan del texto, y la pregunta de aprobación te lo avisa. Mientras tengas un apunte abierto
en el editor, el asistente no puede editarlo ni borrarlo.

## Ten en cuenta

- **La agenda debe estar abierta** (aunque sea oculta en la bandeja). Si está cerrada, el asistente no conecta.
- **Privacidad:** lo que el asistente lee de tu agenda lo envía a su servicio de IA para responderte.
- **Bloqueo:** con la agenda bloqueada (PIN o huella), no responde hasta que la desbloquees.
- **Seguridad:**
  - La conexión solo existe dentro de tu computadora (`127.0.0.1`) y exige el token.
  - Las páginas web no pueden usarla: se comprueban `Host` y `Origin`.
  - Si crees que el token se filtró, **regenéralo**.
- Los permisos de la conexión solo se cambian en Ajustes: ninguna herramienta puede tocarlos.

## Problemas frecuentes

- **«El puerto 3456 está ocupado…»:** elige otro puerto en Ajustes y vuelve a copiar la configuración.
- **401 / «Token inválido»:** copia otra vez la configuración (el token cambió al regenerarlo).
- **El cliente corta mientras apruebas:** sube `timeoutSeconds` a 180 o más.
- **«Modo solo lectura…»:** activa «Permitir modificaciones» en Ajustes.
- **«Hay un apunte o un formulario abierto…»:** ciérralo en la agenda y vuelve a pedirlo.
- **Probar las herramientas nuevas** (con la agenda abierta):

  ```powershell
  node scripts/mcp-probar.mjs --token <TOKEN> --imagen C:\ruta\foto.png --archivo C:\ruta\documento.pdf
  ```

- **Prueba rápida desde la terminal** (PowerShell, con tu token):

  ```powershell
  curl.exe -s http://127.0.0.1:3456/mcp -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}'
  ```
