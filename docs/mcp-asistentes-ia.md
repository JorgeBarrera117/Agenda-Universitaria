# Conectar Agenda Universitaria con un asistente de IA (MCP)

Solo en la app de **Windows**. Permite que un asistente compatible con MCP (por ejemplo Claude Desktop)
consulte tu horario, tu agenda y tus apuntes y, si tú lo permites, que cree o edite eventos y apuntes,
siempre con **tu aprobación para cada cambio**. Nunca borra nada. Decisión técnica:
[ADR 015](decisions/adr/ADR_015_Servidor_MCP_de_Solo_Lectura_en_Escritorio.md).

## Activarlo

1. En Agenda Universitaria: **Ajustes → General → Asistentes de IA**, activa «Conectar con asistentes de IA (MCP)».
2. Pulsa **Copiar configuración para Claude Desktop**. Se copia un bloque como este, con las rutas de tu instalación:

   ```json
   {
     "mcpServers": {
       "agenda-universitaria": {
         "command": "C:\\Users\\<tú>\\AppData\\Local\\Programs\\Agenda Universitaria\\Agenda Universitaria.exe",
         "args": ["…\\resources\\app.asar\\electron\\mcpBridge.cjs", "--endpoint", "…\\agenda-universitaria\\mcp-endpoint.json"],
         "env": { "ELECTRON_RUN_AS_NODE": "1" }
       }
     }
   }
   ```

3. En Claude Desktop: **Configuración → Desarrollador → Editar configuración** (abre `claude_desktop_config.json`).
   - Si el archivo está vacío o solo tiene `{}`, reemplázalo por el bloque copiado.
   - Si ya tiene `"mcpServers"`, añade solo la entrada `"agenda-universitaria"` dentro de ella.
4. Guarda y **reinicia Claude Desktop**. Debería aparecer «agenda-universitaria» entre las herramientas.

No hace falta instalar Node.js: el propio `Agenda Universitaria.exe` ejecuta el puente gracias a `ELECTRON_RUN_AS_NODE=1`.

## Qué puede consultar

| Herramienta | Ejemplo de pregunta |
|---|---|
| `listar_materias` | «¿Qué materias llevo este semestre y con qué docentes?» |
| `clases_del_dia` | «¿Qué clases tengo mañana y en qué aula?» |
| `agenda_pendiente` | «¿Qué tengo vencido y qué entrego esta semana?» |
| `buscar_apuntes` | «Busca mis apuntes sobre árboles binarios» |
| `leer_apunte` | «Resúmeme ese apunte en cinco puntos» |

## Permitir cambios (opcional)

En **Ajustes → General → Asistentes de IA**, activa además **«Permitir que el asistente haga cambios»**
(viene apagado). Entonces el asistente también puede:

| Herramienta | Ejemplo de petición |
|---|---|
| `crear_evento` | «Anota el parcial de Cálculo el jueves a las 8 en el aula 204» |
| `editar_evento` | «Pasa el informe de Estructuras al viernes a las 10» |
| `marcar_tarea_hecha` | «Marca como hecho el informe de laboratorio» |
| `crear_apunte` | «Pasa este resumen a un apunte de Estructuras de Datos con la etiqueta repaso» |

**Cómo funciona la aprobación:**
1. El asistente pide el cambio y la agenda muestra **«El asistente quiere hacer un cambio»**, con qué se va a hacer. Si es una edición, ves el valor de antes y el de después.
2. Pulsa **Aprobar** para guardarlo o **Rechazar** para descartarlo. Si cierras el diálogo o no respondes en 2 minutos, se rechaza.
3. Después de aprobar, un aviso ofrece **Deshacer** durante unos segundos.

Si la ventana está minimizada o en la bandeja, Windows muestra un aviso para que abras la agenda y decidas.

## Ten en cuenta

- **La agenda debe estar abierta** (aunque sea oculta en la bandeja, junto al reloj). Si está cerrada, el asistente lo dirá.
- **Privacidad:** lo que el asistente lee de tu agenda lo envía a su servicio de IA para responderte.
- **Bloqueo:** si la agenda está bloqueada con PIN o huella, no responde hasta que la desbloquees.
- **Seguridad:** la conexión solo existe dentro de tu computadora (`127.0.0.1`), con un token que cambia cada vez que se abre la agenda. Al desactivar la opción, se cierra y se borra.
- **Nada se guarda sin ti:** aunque el asistente se equivoque o un texto que leyó intente engañarlo, ningún cambio se guarda sin que pulses «Aprobar».
- Si reinstalas la app en otra carpeta, vuelve a copiar la configuración.

## Problemas frecuentes

- **«Agenda Universitaria no está abierta…»:** ábrela (o revisa que la opción siga activada en Ajustes).
- **Claude no muestra las herramientas:** revisa que el JSON sea válido (comas y llaves) y reinicia Claude Desktop.
- **«No respondió a tiempo»:** la ventana puede estar cargando; vuelve a preguntar en unos segundos.
- **«Los cambios… están desactivados»:** activa «Permitir que el asistente haga cambios» en Ajustes.
- **«El estudiante no respondió a tiempo»:** la pregunta de aprobación estuvo abierta 2 minutos sin respuesta; vuelve a pedir el cambio.
