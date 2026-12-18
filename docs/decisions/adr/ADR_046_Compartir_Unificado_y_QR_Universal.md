---
title: "ADR 046: Compartir unificado, hoja inferior y QR universal"
date_created: 2026-12-18
date_modified: 2026-12-18
type: permanente
status: completado
tags: [programacion, adr, compartir, qr, transferencia, red-local, ux, protocolo]
project: "Agenda Universitaria"
madurez: 🌿 en crecimiento
---

# ADR 046: Compartir unificado, hoja inferior y QR universal

## Estado
**Implementado (2026-12-18)** — contrato compartido ya implementado en la versión nativa (paso E34, `0.5.118-borrador`, en `E:\proyectos\Agenda-Universitaria-Nativa`) y en la PWA / Android Capacitor / Windows Electron (`v1.7.11.30`).

## Contexto
- Hoy coexisten tres mecanismos de intercambio con flujos separados y poco conectados entre sí:
  1. **Transferencia completa por QR** (`agenda-transfer://v1`, ADR 009 y ADR 033): migra toda la agenda entre dispositivos propios y **reemplaza** los datos del destino.
  2. **Sala Local** (`agenda-room://v1`, ADR 013 y ADR 034): sala grupal efímera por Wi-Fi para conversar y compartir elementos sueltos con compañeros, que se **suman** sin borrar nada.
  3. **Archivos individuales por la hoja del sistema** (`.agschedule`, `.agclass`, `.agcontact`, `.agnote` y archivos de Biblioteca): accesibles desde menús distintos (`Compartir` en Horario o menús `⋮` heterogéneos por tarjeta y ficha).
- Al unificar la experiencia en la nativa y llevarla después con paridad exacta a la PWA surgen dos problemas de diseño que este contrato resuelve antes de escribir código:
  - En Horario, el botón **«Compartir»** debe abrir una **hoja inferior (*bottom sheet*)** más completa (en línea con `FloatingMenuButton` de la PWA), pero separando visualmente lo que **suma un horario o elemento** de lo que **reemplaza toda la agenda entre tus dispositivos**.
  - En las tarjetas y fichas (**evento, materia, docente, apunte, archivo/enlace**), añadir botones de QR visibles directamente sobre cada tarjeta ensuciaría la interfaz y confundiría al estudiante. Debe existir **una única puerta de entrada** («Compartir») que abra una hoja inferior consistente en toda la app, con la opción de **pasar por QR 1-a-1**, **enviar a Sala Local** o **compartir por otra app**.
- Además, el lector QR debe ser **universal** para que quien recibe no tenga que adivinar en qué pantalla escanear, y el protocolo de transferencia puntual debe funcionar tanto **sin Wi-Fi** (datos pequeños incrustados en el QR) como **por red local cifrada por bloques** (apuntes multimedia, horarios grandes y archivos de hasta 300 MB en WebView/Capacitor y Android nativo sin agotar la memoria).

## Decisión

### 1. Dos hojas inferiores unificadas y mapa de íconos (Lucide)

#### A. Hoja inferior principal: «Compartir y pasar datos»
Se abre desde el botón **Compartir** de la cabecera de Horario (y en la PWA móvil también desde `FloatingMenuButton`). Adapta la zona superior al rol del dispositivo (la **PC nunca abre cámara** porque la mayoría de computadoras no tiene buena webcam; siempre muestra un código QR y el teléfono lo escanea):

- **En teléfono (Nativa Android y PWA Android):**
  - **Acción destacada arriba del todo:**
    - `ScanQrCode` — **Escanear un código QR**
      *Recibe un elemento, un horario, entra a una Sala Local o envía/recibe tu copia con la PC.*
  - **Bloque 3 · Entre tus dispositivos (toda tu agenda):** botones directos en 1 toque (sin sub-hoja intermedia):
    - `Send` — **Enviar toda mi agenda (mostrar QR)**
      *Muestra un código QR para pasar tu copia a otro teléfono.*
    - `Download` — **Recibir toda mi agenda (mostrar QR)**
      *Muestra un código QR para traer datos de otro teléfono (avisa antes de reemplazar).*
    - `FolderInput` — **Importar copia de respaldo**
      *Restaura una copia guardada `.json`.*

- **En PC (Windows Electron):**
  - **Sin botón «Escanear un código QR».**
  - **Acción destacada arriba del todo (`Entre esta PC y tu teléfono · mostrar QR`):** dos botones directos en paralelo:
    - `Send` — **Enviar al teléfono** *(Muestra QR con toda tu agenda).*
    - `Download` — **Recibir del teléfono** *(Muestra QR para traer datos; pide confirmar antes de reemplazar).*
  - **Bloque `Copia de respaldo`:** `FolderInput` — **Importar copia de respaldo** (`.json`).

- **Bloque 1 · Este horario** *(agrega sin borrar el resto de tu agenda)*:
  - `QrCode` — **Pasar horario por QR**
    *Muestra un código para que un compañero (o teléfono, desde la PC) agregue tus clases.*
  - `Share2` — **Enviar archivo de horario**
    *WhatsApp, Telegram, Drive o correo · `.agschedule`.*
  - `FileDown` — **Importar horario o elemento**
    *Abre un archivo `.agschedule`, `.agevent`, `.agclass`, `.agcontact` o `.agnote`.*

- **Bloque 2 · Cerca de ti (sin internet)**:
  - `Radio` — **Sala Local**
    *En PC: muestra un QR para enviar o recibir archivos, apuntes y eventos con tu teléfono en el mismo Wi-Fi. En teléfono: chatea y comparte varias cosas a la vez en el mismo Wi-Fi.*

*(Nota para Ajustes → Datos y copias de seguridad: la tarjeta de transferencia conserva sus accesos directos a Enviar, Recibir, Escanear y Sala Local usando el mismo flujo subyacente.)*

#### B. Hoja inferior por elemento: «Compartir [tipo]»
Es el **único punto de entrada** desde cada elemento (`⋮ → Compartir` en las tarjetas y botón `Compartir` en las fichas de detalle). **No se añaden botones de QR sueltos sobre las tarjetas.**

La cabecera identifica el elemento exacto con su ícono de tipo y subtítulo resumen:
- **Evento:** `CalendarClock` (o el ícono propio del tipo de evento en Agenda) · título + fecha/hora.
- **Materia:** `BookOpen` · nombre + número de clases.
- **Docente:** `UserRound` · nombre + materias.
- **Apunte:** `FileText` / `NotebookPen` · título + si incluye fotos o audios.
- **Archivo / Enlace de Biblioteca:** `Paperclip` / `Link` · nombre + tipo/extensión y tamaño.

Debajo de la cabecera se muestran **3 opciones fijas** en orden constante y, cuando aporta valor real, la **acción contextual**:

1. `QrCode` — **Pasar por QR**
   *A alguien a tu lado; se agrega a su agenda sin borrar sus datos.*
2. `Radio` — **Enviar a Sala Local**
   *Envía el borrador al instante si ya estás dentro de una sala; si no, abre Sala Local con el elemento listo para publicar al entrar.*
3. `Share2` — **Compartir por otra app**
   *WhatsApp, Drive, correo… (`.agevent`, `.agclass`, `.agcontact`, `.agnote`, archivo original o enlace).*
4. **Acciones contextuales** *(solo donde corresponde)*:
   - En **Evento**: `MessageSquareText` — **Compartir como texto**.
   - En **Docente**: `Contact` — **Tarjeta de contacto (.vcf)** y `MessageSquareText` — **Compartir como texto**.
   - En **Apunte**: `FileOutput` — **Exportar documento** (*Word / Markdown*).

#### C. Reglas comunes de interfaz
- Todas las hojas inferiores, sub-flujos QR y diálogos de vista previa se registran con cierre por el botón **Atrás** (`PlatformBackHandler` en Nativa, `useBackButton` en PWA).
- Usan exclusivamente tokens de color del tema (`AgendaTheme.colors` / `var(--color-md-...)`), sin bordes neón y conservando el papel tapiz detrás con contraste >= 4.5:1 sobre la superficie opaca del panel.
- Respetan la escala de texto configurada por el estudiante y el modo **Ultra Fluidez** (`LocalPerformanceMode` / `prefers-reduced-motion`).

---

### 2. Escáner QR universal
Un único componente lector de QR clasifica la cadena leída en código puro **antes de iniciar cualquier conexión de red**:

| Prefijo / patrón | Flujo que abre | Comportamiento sobre los datos |
| :--- | :--- | :--- |
| `agenda-share://v1?` | Recepción de elemento compartido (`ADR 046`) | **Aditivo**: muestra vista previa e importa con detección de duplicados. |
| `agenda-room://v1?` | Unirse a Sala Local (`ADR 013` / `ADR 034`) | Abre la sala con la IP, puerto y PIN del QR. |
| `agenda-transfer://v1?` | Transferencia completa (`ADR 009` / `ADR 033`) | **Reemplazo**: muestra resumen y exige confirmación explícita. |
| Cualquier otro texto | — | Muestra *«Ese código QR no pertenece a Agenda Universitaria.»* sin tráfico de red. |

---

### 3. Protocolo `agenda-share://v1`
El emisor selecciona automáticamente entre modo **`inline`** (sin red) y modo **`lan`** (Wi-Fi local cifrado por bloques), manteniéndolo transparente tras una única acción **«Pasar por QR»**.

Valores permitidos para `kind` (`k`):
`schedule`, `agenda_event`, `subject`, `contact`, `note`, `document`, `link`.

#### A. Modo `inline` (sin Wi-Fi ni red)
Para elementos livianos que caben cómodamente en un código QR legible desde cualquier cámara de teléfono:
- **Formato URI:**
  `agenda-share://v1?m=inline&k=<kind>&d=<payload>`
  donde `<payload> = base64url_sin_padding(gzip(utf8(json)))`.
- **Umbral:** el emisor usa `inline` automáticamente para todo `kind` distinto de `document` cuyo parámetro `d.length <= 1400` caracteres. El lector acepta hasta `d.length <= 2048` caracteres para tolerar pequeñas variaciones de compresión entre motores.
- **Seguridad anti zip-bomb:** la descompresión gzip debe implementarse con lectura acotada y **abortar** si la salida descomprimida supera **`131_072` bytes (`128 KiB`)**.
- **Subtítulo UI bajo el QR:** *«Sin Wi-Fi ni internet · Solo apunta la cámara»*.

#### B. Modo `lan` (red local cifrada por bloques)
Obligatorio para `document` (archivos binarios de Biblioteca hasta **300 MB**) y automático para cualquier elemento JSON (horario completo, apuntes con fotos/audios, etc.) que supere los `1400` caracteres comprimidos en `inline`:
- **Formato URI:**
  `agenda-share://v1?m=lan&k=<kind>&h=<ip1,ip2,...>&p=<puerto>&t=<token>&key=<aes256>&n=<titulo_opcional>`
- **Validaciones estrictas de la invitación** (idénticas a ADR 009 / ADR 033):
  - `h`: entre 1 y 4 direcciones **IPv4 privadas** (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`). Nunca direcciones públicas ni datos móviles.
  - `p`: entero en `1024..65535`.
  - `t`: token CSPRNG de un solo uso que cumple `^[A-Za-z0-9_-]{16,64}$` (por defecto 36 hexadecimales), validado en tiempo constante mediante la cabecera HTTP `X-Agenda-Token`.
  - `key`: clave AES-256 de 32 bytes en base64url sin relleno (`^[A-Za-z0-9_-]{43}$`); **solo viaja dentro del QR**, nunca en las cabeceras ni cuerpos HTTP.
  - `n`: título descriptivo opcional para mostrar mientras conecta (máx. 60 caracteres tras saneamiento).
  - **Reglas del servidor efímero:** TTL máximo de **5 minutos**, cierre automático tras **20 peticiones con token inválido** y atención a **un solo destinatario**.
- **Rutas HTTP bajo `/agenda-share/v1`** (todas exigen `X-Agenda-Token: <t>`):
  1. `GET /agenda-share/v1/hello` → `200 OK` (`application/json`):
     ```json
     {
       "app": "agenda-universitaria",
       "v": 1,
       "kind": "document",
       "title": "Guía de Cálculo",
       "subtitle": "Cálculo II · 2.4 MB",
       "fileName": "Guia_Calculo.pdf",
       "mimeType": "application/pdf",
       "subjectName": "Cálculo II",
       "size": 2516582,
       "compressed": false,
       "chunkSize": 524288,
       "chunks": 5,
       "deviceName": "Xiaomi de ..."
     }
     ```
     - Para tipos JSON (`schedule`, `agenda_event`, `subject`, `contact`, `note`, `link`) en modo `lan`, el emisor comprime primero el JSON UTF-8 con gzip (`compressed: true`) antes de dividir en bloques; el campo `size` refleja los bytes de la corriente a transferir.
     - Para `document`, `compressed: false` (los bytes originales del archivo se leen desde disco/almacenamiento por partes sin cargarlo entero en RAM).
  2. `GET /agenda-share/v1/chunk?i=<index>` (`0 <= index < chunks`) → `200 OK` (`text/plain; charset=utf-8`):
     - Cuerpo: `base64(IV_12 || AES-256-GCM(chunkBytes, key, IV_12, AAD))`, donde `IV_12` son 12 bytes aleatorios por bloque y:
       `AAD = UTF-8("agenda-share-v1:<kind>:<index>:<chunks>")`.
     - La inclusión de `kind`, `index` y `chunks` en el AAD impide sustituir, reordenar o truncar bloques sin que falle la etiqueta GCM.
  3. `POST /agenda-share/v1/done` → `200 OK` (`application/json`, `{ "ok": true }`):
     - El receptor confirma la recepción completa e íntegra de todos los bloques; el emisor muestra confirmación *«Enviado»* y apaga el servidor efímero.
- **Justificación de bloques de `524_288` bytes (`512 KiB`):**
  - Evita fallos `OutOfMemory` y el límite de buffer único tanto en `CapacitorHttp` (puente WebView de Android en la PWA) como en `javax.crypto.Cipher` AES-GCM (que retiene la entrada hasta verificar la etiqueta).
  - Permite mostrar progreso real por bloque (`index + 1 / chunks`) y cancelar la transferencia limpiamente en cualquier momento.
  - Garantiza interoperabilidad binaria directa entre **Nativa (Android)**, **PWA (Capacitor Android)** y **PWA Escritorio (Electron Windows)**.
- **Subtítulo UI bajo el QR:** *«Conéctense al mismo Wi-Fi o a la zona Wi-Fi de un teléfono»*.

#### C. Modo `lan` con subida inversa (`d=up`, teléfono → PC)
Permite que la **PC (Windows Electron)** muestre un código QR y **reciba un único elemento** (archivo hasta **300 MB**, apunte, evento, materia, docente, enlace o horario) desde el teléfono (Nativa Android o PWA Android) **sin usar cámara en la PC y sin abrir Sala Local**:
- **Formato URI:**
  `agenda-share://v1?m=lan&d=up&h=<ip1,ip2,...>&p=<puerto>&t=<token>&key=<aes256>[&n=<deviceName>]`
  - No lleva `k` porque el tipo de elemento lo declara el teléfono al iniciar la subida.
  - Aplica las mismas validaciones estrictas de IPv4 privadas, puerto `1024..65535`, token `X-Agenda-Token`, clave AES-256 solo en el QR, TTL 5 min y máx. 20 peticiones inválidas.
- **Rutas HTTP en la PC receptora bajo `/agenda-share/v1`:**
  1. `GET /hello` → `200 { app: "agenda-universitaria", v: 1, mode: "upload", deviceName, maxBytes, chunkSize }`.
  2. `POST /upload-init` (`<= 16 KiB`, JSON de metadatos) → valida tipo, tamaño y número de bloques (`409` si ya se inicializó).
  3. `POST /upload-chunk?i=<index>` (`<= 2 MiB`, `text/plain` Base64) → bloque cifrado con AES-256-GCM y el mismo AAD `agenda-share-v1:<kind>:<index>:<chunks>`. El proceso principal solo aplica *backpressure* hacia el renderer; nunca ve la clave ni el contenido en claro.
  4. `POST /upload-done` → exige haber recibido todos los bloques (`0..chunks-1`), cierra el servidor efímero y abre los mismos modales de vista previa e importación con detección de duplicados.
- **Dos entradas en el teléfono:**
  - *Desde el elemento:* `⋮ → Compartir → Enviar a mi PC (escanear QR)`.
  - *Desde el escáner universal:* `Compartir → Escanear un código QR` abre un selector rápido (*Horario, Agenda, Materias, Docentes, Apuntes, Biblioteca*).

---

### 4. Formatos de archivo `.agevent` y paquete `link`

#### A. Formato independiente `.agevent`
Formaliza para compartir por archivo (WhatsApp, Drive, correo, selector de archivos) el mismo sobre ya introducido en Sala Local (paso E32, `RoomAgendaEvent`):
- **Extensión:** `.agevent`
- **MIME:** `application/vnd.agenda-universitaria.event+json`
- **Nombre de archivo sugerido:** `Evento_<slug>.agevent` (usando `shareFileBaseName` / sanitización común).
- **Tamaño máximo:** `131_072` bytes (`128 KiB`).
- **Sobre JSON:**
  ```json
  {
    "app": "agenda-universitaria",
    "type": "agenda_event",
    "formatVersion": 1,
    "appVersion": "...",
    "exportedAt": "...",
    "payload": {
      "kind": "task | exam | project | reading | meeting | personal | holiday",
      "title": "...",
      "date": "AAAA-MM-DD",
      "endDate": "AAAA-MM-DD",
      "time": "HH:MM",
      "place": "...",
      "notes": "...",
      "subject": "...",
      "checklist": ["..."]
    }
  }
  ```
- Al importar, valida fechas locales `AAAA-MM-DD`, horas `HH:MM`, límites de longitud, sugiere la materia por nombre coincidente, detecta coincidencias ya existentes en Agenda y crea siempre un evento nuevo con IDs y checklist reiniciados (sin marcar como completado ni borrar nada existente).

#### B. Paquete `link` (enlaces de Biblioteca)
- **Sobre JSON:** `type: "agenda_link"`, `formatVersion: 1`, `payload: { name, url, subject? }`.
- **Validación de seguridad:** tanto al empaquetar como al importar, el campo `url` debe ser válido y usar exclusivamente esquema **`http://`** o **`https://`** (rechazar explícitamente `javascript:`, `file:`, `data:`, `content:` u otros esquemas).

---

### 5. Integración con Sala Local, importación y pruebas de paridad
- **Importación 100 % aditiva:** todo elemento recibido por `agenda-share://v1` o `.agevent` pasa por la vista previa e importador de su apartado (`ImportScheduleModal`, `ImportSubject`, `ImportProfessor`, `ImportNote`, `ImportEvent`, `DocumentSave`), que siempre proponen coincidencias de materia y conservan intactos los datos del receptor.
- **Envío directo a Sala Local:** si hay una sesión activa en Sala Local, la opción **Enviar a Sala Local** publica el borrador directamente en la sala; si no hay sala abierta, guarda un borrador pendiente (`pendingShareDraft`) y navega a Sala Local listo para enviarlo al unirse o crear una sala.
- **Pruebas obligatorias de interoperabilidad en ambos repositorios:**
  1. Serialización y análisis de URIs `agenda-share://v1` en modos `inline` y `lan`, más el despacho del escáner universal (`agenda-share://v1`, `agenda-room://v1`, `agenda-transfer://v1` y rechazo de QR ajenos).
  2. Límite anti zip-bomb (`128 KiB`) en `inline`.
  3. Validaciones de seguridad: solo IPv4 privadas, puerto `1024..65535`, token y clave base64url de 43 caracteres, y bloqueo de esquemas no HTTP(S) en `link`.
  4. Cifrado y descifrado por bloques de `512 KiB` con comprobación estricta de AAD (fallo garantizado ante alteración de `kind`, reordenamiento de `index` o cambio de `chunks`).
  5. Ida y vuelta completa del formato `.agevent` y detección de duplicados al importar.

## Consecuencias
- **Positivas:**
  - Elimina la ambigüedad entre «compartir con un compañero» (aditivo) y «mudar toda mi agenda» (reemplazo).
  - Mantiene las tarjetas limpias en toda la app sin perder acceso en 2 toques al QR puntual, Sala Local o aplicaciones externas.
  - Garantiza interoperabilidad binaria directa Nativa ↔ PWA Android ↔ Electron Windows gracias al contrato único `agenda-share://v1` y `.agevent`.
- **De coste / complejidad:**
  - Requiere implementar la ruta `/agenda-share/v1` en el servidor HTTP local tanto de Nativa (Kotlin) como de PWA/Capacitor (Java) y Electron (`cjs`), además de registrar la extensión `.agevent` en los selectores de archivos e intents de Android y Electron.

## Alternativas descartadas
- **Descarga HTTP única cifrada en un solo bloque AES-GCM (como `agenda-transfer://v1`):** descartada para archivos de Biblioteca porque un archivo de 100–300 MB en un único bloque base64 obliga a mantener cientos de MB en memoria del puente WebView (`CapacitorHttp`) y de `Cipher` GCM, sin progreso real por partes.
- **Colocar un botón de QR visible en cada tarjeta de Agenda, Materias, Docentes, Apuntes y Biblioteca:** descartada por generar ruido visual y romper la jerarquía visual estandarizada de las tarjetas.
- **Reutilizar el prefijo `agenda-transfer://v1` para elementos sueltos:** descartada para mantener separados semántica y estructuralmente los flujos de reemplazo total (`agenda-transfer://v1`) de los flujos aditivos (`agenda-share://v1`).
- **Levantar una Sala Local oculta para cada envío 1-a-1 por QR:** descartada porque añade ceremonia innecesaria (PIN, anfitrión, SSE, reglas de sala) y obligaría a estar en la misma red Wi-Fi incluso para pasar un evento o contacto de pocos bytes.
