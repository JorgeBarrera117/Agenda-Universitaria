---
title: "ADR 006: Estrategia Multicanal de Respaldo Local-First y Descargas en Android"
date_created: 2026-10-16
date_modified: 2026-10-16
type: permanente
status: completado
tags: [programacion, adr, arquitectura, android, backup]
project: "Agenda Universitaria"
madurez: 🌱 semilla
---

# ADR 006: Estrategia Multicanal de Respaldo Local-First y Descargas en Android

## Estado
Aprobado e Implementado (v1.5.8)

## Contexto
En una aplicación bajo la arquitectura **Local-First / Offline-First** como [[Agenda-Universitaria]], la totalidad de la información académica (materias, profesores, bloques horarios semanales, notas enriquecidas y fotografías capturadas) no reside en un servidor remoto ni en una nube centralizada; se almacena 100% de manera soberana y local en el almacenamiento del dispositivo del estudiante a través de [[Patron_Repositorio_IndexedDB|IndexedDB]] gestionado por Dexie.js.

Esta premisa de privacidad y soberanía de datos introdujo desafíos críticos al compilar la aplicación para el ecosistema móvil con Capacitor:

1. **Fallo Silencioso de Descargas en WebView:**  
   El enfoque web convencional de descarga mediante la inyección en el DOM de un enlace temporal `<a href="blob:..." download="backup.json">` falla de forma silenciosa en el WebView nativo de Android. El componente `android.webkit.WebView` no captura eventos de descarga sobre esquemas `blob:` ni desencadena flujos de guardado hacia el sistema de archivos a menos que se configure e implemente un `DownloadListener` nativo con permisos explícitos.
2. **Fragilidad ante Actualizaciones de APK y Pérdida de Datos:**  
   Los estudiantes expresaban una legítima desconfianza al instalar actualizaciones de la aplicación vía APK, temiendo que un fallo en el proceso de empaquetado o migración de versión borrara la base de datos `IndexedDB` local y destruyera sus horarios de clase meticulosamente configurados. Si el único mecanismo de respaldo fallaba, el usuario quedaba completamente atrapado sin posibilidad de exportar sus datos.
3. **Fragmentación Extrema del Ecosistema Android (ROMs y Fabricantes):**  
   Diferentes capas de personalización del sistema operativo (Samsung One UI, Xiaomi MIUI/HyperOS, Motorola My UX) y versiones de Android (desde Android 9 Pie hasta Android 15) exhiben discrepancias notorias al interactuar con el *Storage Access Framework (SAF)* (`ACTION_CREATE_DOCUMENT`). Cuando una aplicación intenta exportar un archivo especificando un tipo MIME estricto como `application/json`, ciertos proveedores de documentos (`DocumentsProvider`) de fabricantes rechazan la llamada, cierran el intent intempestivamente o generan archivos de tamaño cero.
4. **Almacenamiento Híbrido de Texto y Binarios (Blobs):**  
   Las notas académicas pueden incluir imágenes fotográficas capturadas en pizarras de clase, almacenadas como `Blob` en la tabla `noteImages` ([[Almacenamiento_Binario_IndexedDB_Blobs]]). Un exportador plano no puede serializar instancias `Blob` directamente con `JSON.stringify()`, requiriendo un proceso robusto de conversión bidireccional a Data URLs Base64.

---

## Opciones Consideradas

### 1. Opción A: Solo descarga web simulada con `<a download>`
* **Descripción:** Mantener la lógica estándar de navegadores web generando un Object URL (`URL.createObjectURL(blob)`) y disparando un clic sintético.
* **Desventajas:**
  * En Android WebView empaquetado, este método es completamente inviable sin un listener nativo; no genera ningún diálogo en pantalla ni escribe en disco, fallando de forma silenciosa y dejando al estudiante sin respaldo alguno.

### 2. Opción B: Solo Storage Access Framework (SAF - `ACTION_CREATE_DOCUMENT`)
* **Descripción:** Utilizar únicamente el selector nativo del sistema de archivos de Android para permitir al usuario elegir carpeta y nombre de archivo.
* **Desventajas:**
  * En diversas ROMs de fabricantes asiáticos o versiones previas a Android 10, el selector SAF falla si el tipo MIME `application/json` no está registrado de forma amigable. Si el usuario cancela o el selector crashea por inconsistencias del vendor, no existe alternativa para extraer los datos.

### 3. Opción C: Solo Hoja de Compartir (`ACTION_SEND`)
* **Descripción:** Generar el archivo temporalmente y abrir directamente el diálogo nativo de compartición de Android para enviarlo por aplicaciones de terceros.
* **Desventajas:**
  * Requiere de manera obligatoria que el estudiante disponga de otra aplicación receptora instalada y configurada (Google Drive, WhatsApp, Telegram, Gmail). Si el teléfono se encuentra en modo avión estricto o no hay conectividad para enviar el archivo, la exportación se vuelve engorrosa.

### 4. Opción D: Arquitectura de Respaldo Multicanal Resiliente (Elegida)
* **Descripción:** Implementar una estrategia con cuatro canales de exportación independientes, desacoplados y redundantes, complementados por dos canales de restauración (archivo y texto pegado), más la directiva de preservación de datos en el manifiesto nativo:
  1. **Canal 1 (Escritura Directa a Descargas):** Escritura automatizada mediante la API moderna `MediaStore.Downloads` (Android 10+) y compatibilidad con `Environment.DIRECTORY_DOWNLOADS` (Android 9 o inferior), sin requerir permisos invasivos de almacenamiento en tiempo de ejecución.
  2. **Canal 2 (Compartición Nativa via FileProvider):** Invocación de `Intent.ACTION_SEND` a través de un `FileProvider` seguro (`${applicationId}.fileprovider`), facilitando el envío directo a WhatsApp, Drive o correo.
  3. **Canal 3 (Selector de Archivos SAF):** Diálogo interactivo `Intent.ACTION_CREATE_DOCUMENT` con categoría `CATEGORY_OPENABLE` y comodín de tipo MIME `*/*` para máxima tolerancia en todas las ROMs.
  4. **Canal 4 (Copiado de Texto Crudo JSON al Portapapeles):** Mecanismo de contingencia total: copia el texto íntegro al portapapeles y ofrece un modal de restauración directa por pegado, permitiendo respaldar pegando en Google Keep o chats personales.
  5. **Directiva de Preservación en Manifiesto:** Adición de `android:hasFragileUserData="true"` en `AndroidManifest.xml` para evitar que el sistema borre la base de datos de la app en desinstalaciones o actualizaciones del APK.

---

## Decisión

Se adopta formalmente la **Opción D: Arquitectura de Respaldo Multicanal Resiliente**.

Esta decisión garantiza que bajo cualquier circunstancia o limitación del dispositivo (sin conexión a internet, sin aplicaciones de mensajería, con bloqueos de permisos de almacenamiento o con ROMs modificadas), el estudiante universitario cuenta con al menos un mecanismo infalible para salvaguardar y restaurar su información académica.

### Diagrama de Flujo y Arquitectura Multicanal

```mermaid
flowchart TD
    subgraph DataStore ["Capa de Datos Local (IndexedDB)"]
        DB[(Dexie.js / IndexedDB)]
        T1["subjects, professors"]
        T2["scheduleSlots, notes"]
        T3["noteImages (Blobs)"]
        DB --> T1
        DB --> T2
        DB --> T3
    end

    subgraph Serializer ["Serialización & Conversión"]
        T3 -->|FileReader / readAsDataURL| B64["DataURL Base64"]
        T1 & T2 & B64 --> JSONEngine["generateBackupData()<br/>Version: 2 Schema"]
        JSONEngine --> Payload["JSON String Payload"]
    end

    subgraph ExportChannels ["4 Canales de Exportación (Salida)"]
        Payload --> C1["1. MediaStore.Downloads<br/>(Escritura Directa)"]
        Payload --> C2["2. FileProvider + ACTION_SEND<br/>(Compartir WhatsApp / Drive)"]
        Payload --> C3["3. SAF ACTION_CREATE_DOCUMENT<br/>(Guardar Como...)"]
        Payload --> C4["4. Clipboard API<br/>(Copiar Texto JSON)"]
    end

    subgraph NativeBridge ["Puente Nativo (WidgetBridgePlugin.java)"]
        C1 --> NB1["saveToDownloads()"]
        C2 --> NB2["shareJsonFile()"]
        C3 --> NB3["exportJsonFile() + saveFileResult()"]
        
        NB1 -->|Android Q+ MediaStore| Disk1["Carpeta /Download/"]
        NB2 -->|Intent.createChooser| Apps["Apps Externas (Drive/WhatsApp)"]
        NB3 -->|ContentResolver OutputStream| Disk2["Ruta Elegida por Usuario"]
    end

    subgraph ImportChannels ["2 Canales de Restauración (Entrada)"]
        In1["Archivo .json<br/>(<input type='file'>)"] --> Imp1["importDatabaseBackup()"]
        In2["Texto Pegado<br/>(Modal BackupSection)"] --> Imp2["restoreFromRawJson()"]
        
        Imp1 & Imp2 --> Validator{"Validación Esquema<br/>y Versión"}
        Validator -->|JSON Inválido| Err["Notificación de Error / Toast"]
        Validator -->|Válido| Deser["dataUrlToBlob()<br/>Reconstrucción Binaria"]
        Deser --> RestoreDB["Sobrescritura Atómica en Dexie"]
        RestoreDB --> DB
    end

    subgraph SystemShield ["Protección del Sistema Operativo"]
        Manifest["AndroidManifest.xml"] -->|android:hasFragileUserData='true'| AndroidOS["Preservación de Datos en Actualización APK"]
    end
```

---

## Implementación Técnica Detallada

### 1. Serialización y Conversión de Blobs a Base64 (`src/shared/utils/backup.ts`)
Dado que `IndexedDB` almacena las fotografías de apuntes como instancias directas de `Blob`, la función `generateBackupData()` ejecuta una serialización asíncrona mediante `FileReader`:

```typescript
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
```

En el proceso de restauración, `dataUrlToBlob()` decodifica la representación Base64 extrayendo el encabezado MIME e inflando un `Uint8Array`, permitiendo persistir de nuevo instancias nativas de `Blob` dentro de la tabla `noteImages`.

### 2. Puente Nativo Android (`WidgetBridgePlugin.java`)
El plugin nativo de Capacitor concentra los tres métodos de bajo nivel para interactuar con las APIs del sistema:

* **`saveToDownloads(call)`:**
  * En **Android 10+ (API 29+)**, emplea `MediaStore.Downloads.EXTERNAL_CONTENT_URI` con `ContentValues` (`DISPLAY_NAME`, `MIME_TYPE: application/json`, `RELATIVE_PATH: Environment.DIRECTORY_DOWNLOADS`). Escribe directamente al flujo de salida obtenido mediante `context.getContentResolver().openOutputStream(fileUri)` sin requerir permisos de almacenamiento en tiempo de ejecución.
  * En **Android 9 o inferior**, utiliza `Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)` garantizando retrocompatibilidad.
* **`shareJsonFile(call)`:**
  * Genera el archivo en el directorio privado de caché (`context.getCacheDir()`).
  * Resuelve la URI segura mediante `FileProvider.getUriForFile(...)` con la autoridad `com.agenda.universitaria.fileprovider`.
  * Emite un `Intent.ACTION_SEND` con `FLAG_GRANT_READ_URI_PERMISSION` envuelto en `Intent.createChooser()`.
* **`exportJsonFile(call)` y `@ActivityCallback saveFileResult`:**
  * Guarda temporalmente el contenido en disco de caché para evitar cuellos de botella de memoria en el puente JNI.
  * Lanza `Intent.ACTION_CREATE_DOCUMENT` con categoría `Intent.CATEGORY_OPENABLE` y tipo genérico `*/*`, evitando los bloqueos de extensiones observados en launchers y exploradores de ciertos fabricantes.
  * Tras la confirmación del usuario, transfiere el archivo por streaming con un buffer de 8 KB hacia la URI de destino proporcionada por el sistema.

### 3. Componente de Usuario Desacoplado (`BackupSection.tsx`)
La interfaz de usuario en `src/features/settings/components/BackupSection.tsx` presenta de forma limpia y accesible:
* Botón de descarga directa con un solo toque (Carpeta Descargas).
* Botón de compartir nativo (icono de compartir con soporte para redes y almacenamiento en nube).
* Selector manual "Guardar Como...".
* Botón de contingencia "Copiar Código JSON" con retroalimentación háptica y visual.
* Diálogo modal para "Pegar Código JSON" con validación de sintaxis en tiempo real.
* Indicador visual del espacio consumido en IndexedDB (`storageEstimate`) calculado mediante `navigator.storage.estimate()`.

### 4. Configuración del Manifiesto Nativo (`AndroidManifest.xml`)
Para brindar tranquilidad absoluta al estudiante durante la instalación de nuevas versiones compiladas:
```xml
<application
    android:allowBackup="true"
    android:hasFragileUserData="true"
    android:icon="@mipmap/ic_launcher"
    ...>
    
    <provider
        android:name="androidx.core.content.FileProvider"
        android:authorities="${applicationId}.fileprovider"
        android:exported="false"
        android:grantUriPermissions="true">
        <meta-data
            android:name="android.support.FILE_PROVIDER_PATHS"
            android:resource="@xml/file_paths" />
    </provider>
</application>
```
La propiedad `android:hasFragileUserData="true"` instruye a Android para que, al desinstalar o actualizar la aplicación, pregunte explícitamente al usuario si desea conservar los datos locales de la app.

---

## Consecuencias

### Positivas
* **Resiliencia Extrema y 0% Pérdida de Datos:** El usuario nunca queda bloqueado. Si el selector SAF falla, puede escribir a Descargas; si Descargas falla, puede compartir; si el sistema bloquea archivos, puede copiar el texto crudo.
* **Cero Permisos Invasivos:** En versiones modernas de Android (10 a 15), la aplicación no solicita permisos agresivos como `MANAGE_EXTERNAL_STORAGE` o `WRITE_EXTERNAL_STORAGE`, preservando la privacidad del usuario y reduciendo advertencias del sistema.
* **Independencia del Sistema de Archivos:** La alternativa de copiado/pegado de texto JSON permite respaldar la agenda pegándola en notas personales (Google Keep, Notion, blocs de notas) o en mensajes guardados de aplicaciones de mensajería instantánea.
* **Actualizaciones Transparentes e In-Place:** La directiva `hasFragileUserData` sumada a la arquitectura de IndexedDB permite actualizar el APK preservando íntegramente las materias y horarios ya ingresados.
* **Compatibilidad Multiplataforma:** En entorno navegador de escritorio (PWA Web), los métodos degradan de forma natural hacia la API `showSaveFilePicker()` o la descarga estándar con enlaces de descarga controlados.

### Negativas / Compromisos asumidos (Trade-offs)
* **Mayor Superficie de Código Nativo:** Requiere mantener métodos especializados en Java dentro de `WidgetBridgePlugin.java` y gestionar el ciclo de vida de `ActivityResult` en Android.
* **Sobrecarga de Serialización Base64:** Las imágenes adjuntas a los apuntes incrementan el tamaño del JSON resultante en un ~33% debido a la codificación Base64 en Data URLs, requiriendo un manejo cuidadoso de streams en disco para no saturar la memoria RAM en dispositivos de gama baja.

---

## 🔗 Referencias Cruzadas
* [[Agenda-Universitaria]] — Mapa de contenidos general del proyecto.
* [[Arquitectura_PWA_Offline_First]] — Documento rector de la arquitectura sin conexión.
* [[Patron_Repositorio_IndexedDB]] — Capa de persistencia local en el frontend.
* [[Almacenamiento_Binario_IndexedDB_Blobs]] — Tratamiento y almacenamiento de imágenes en notas.
* [[Android_AppWidgets_RemoteViews_y_PWA_Bridge]] — Integración del puente nativo de Capacitor con Android.
* [[ADR_002_Widget_Nativo_Android_RemoteViews]] — Registro de decisión arquitectónica del widget nativo.
