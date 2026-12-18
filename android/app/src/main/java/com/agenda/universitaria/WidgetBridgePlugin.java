package com.agenda.universitaria;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.provider.OpenableColumns;
import android.view.inputmethod.InputMethodInfo;
import android.view.inputmethod.InputMethodManager;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.fragment.app.FragmentActivity;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/*
 * Permisos de cámara y micrófono: con estos alias, Capacitor da a la web checkPermissions() y
 * requestPermissions() (la ventana «Permisos de la agenda» y Ajustes → Permisos). La grabación y la
 * cámara siguen pidiéndolos también al usarse (BridgeWebChromeClient).
 */
@CapacitorPlugin(
    name = "WidgetBridge",
    permissions = {
        @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }),
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
    }
)
public class WidgetBridgePlugin extends Plugin {

    private static final String TEMP_BACKUP_FILE = "export_backup_temp.json";

    @PluginMethod
    public void updateWidgetData(PluginCall call) {
        String dataJson = call.getString("dataJson");

        if (dataJson != null) {
            Context context = getContext();
            SharedPreferences prefs = context.getSharedPreferences(AgendaWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString("widget_data", dataJson).apply();

            // Actualizar los widgets colocados en la pantalla de inicio (el de Pomodoro usa los
            // colores del tema, que también llegan aquí)
            AgendaWidgetProvider.updateAllWidgets(context);
            ScheduleDayWidgetProvider.updateAllWidgets(context);
            AgendaEventsWidgetProvider.updateAllWidgets(context);
            StudyTimerWidgetProvider.updateAllWidgets(context);

            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } else {
            call.reject("dataJson no puede ser nulo");
        }
    }

    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String content = call.getString("content");
        String fileName = call.getString("fileName", "agenda_universitaria_backup.json");

        if (content == null) {
            call.reject("El contenido no puede estar vacío");
            return;
        }

        try {
            Context context = getContext();
            Uri fileUri = null;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                values.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);

                fileUri = context.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (fileUri != null) {
                    try (OutputStream out = context.getContentResolver().openOutputStream(fileUri)) {
                        if (out != null) {
                            out.write(content.getBytes(StandardCharsets.UTF_8));
                            out.flush();
                        }
                    }

                    // Liberar IS_PENDING para publicar el archivo completo al sistema
                    values.clear();
                    values.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    context.getContentResolver().update(fileUri, values, null, null);
                }
            } else {
                File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!downloadsDir.exists()) {
                    downloadsDir.mkdirs();
                }
                File targetFile = new File(downloadsDir, fileName);
                try (FileOutputStream fos = new FileOutputStream(targetFile)) {
                    fos.write(content.getBytes(StandardCharsets.UTF_8));
                    fos.flush();
                }
                fileUri = Uri.fromFile(targetFile);
            }

            if (fileUri != null) {
                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("fileName", fileName);
                call.resolve(ret);
            } else {
                call.reject("No se pudo crear el archivo en Descargas");
            }
        } catch (Exception e) {
            call.reject("Error al guardar en Descargas: " + e.getMessage());
        }
    }

    @PluginMethod
    public void shareJsonFile(PluginCall call) {
        String content = call.getString("content");
        String fileName = call.getString("fileName", "agenda_universitaria_backup.json");

        if (content == null) {
            call.reject("El contenido no puede estar vacío");
            return;
        }

        // El nombre llega desde JavaScript: solo se usa su último segmento para que "../" no
        // escriba fuera de la caché, y se fuerza la extensión .json (WhatsApp muestra el tipo por ella)
        String safeName = new File(fileName).getName().replaceAll("[^A-Za-z0-9._-]", "_");
        if (safeName.isEmpty() || safeName.startsWith(".")) {
            safeName = "agenda_universitaria_backup.json";
        }
        if (!safeName.toLowerCase().endsWith(".json")) {
            safeName = safeName + ".json";
        }

        try {
            Context context = getContext();
            File cacheDir = context.getCacheDir();
            File shareFile = new File(cacheDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(shareFile)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
                fos.flush();
            }

            shareCacheFile(
                context,
                shareFile,
                "application/json",
                "Copia de Seguridad - Agenda Universitaria",
                "Guardar o compartir copia de seguridad"
            );

            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Error al compartir archivo: " + e.getMessage());
        }
    }

    @PluginMethod
    public void copyImageToClipboard(PluginCall call) {
        String base64Data = call.getString("base64Data");
        if (base64Data == null || base64Data.trim().isEmpty()) {
            call.reject("No hay datos de imagen para copiar.");
            return;
        }

        try {
            String mimeType = call.getString("mimeType");
            if (base64Data.startsWith("data:")) {
                int commaIndex = base64Data.indexOf(",");
                if (commaIndex != -1) {
                    String header = base64Data.substring(5, commaIndex);
                    if (header.contains(";")) {
                        mimeType = header.substring(0, header.indexOf(";"));
                    }
                    base64Data = base64Data.substring(commaIndex + 1);
                }
            }
            // Solo formatos de imagen que WhatsApp y los teclados aceptan; cualquier otro valor
            // recibido desde JS (p. ej. "text/html") se trata como PNG
            if (!"image/jpeg".equals(mimeType) && !"image/png".equals(mimeType)) {
                mimeType = "image/png";
            }

            byte[] imageBytes = android.util.Base64.decode(base64Data, android.util.Base64.DEFAULT);

            Context context = getContext();
            File clipDir = new File(context.getCacheDir(), "shared_clip");
            if (!clipDir.exists()) {
                clipDir.mkdirs();
            }

            // Nombre único por copia: el historial del portapapeles (p. ej. el de GBoard) guarda los
            // URI anteriores; si siempre se sobrescribiera el mismo archivo, todas esas entradas
            // mostrarían la última foto. Se conservan solo las 5 copias más recientes.
            String extension = "image/jpeg".equals(mimeType) ? ".jpg" : ".png";
            pruneOldestFiles(clipDir, 5);
            File clipFile = new File(clipDir, "clipboard_image_" + System.currentTimeMillis() + extension);
            try (FileOutputStream fos = new FileOutputStream(clipFile)) {
                fos.write(imageBytes);
                fos.flush();
            }

            Uri contentUri = FileProvider.getUriForFile(
                context,
                context.getPackageName() + ".fileprovider",
                clipFile
            );

            // ClipData explícito con mimeType y comodín image/* para compatibilidad con teclados (GBoard)
            // y aplicaciones de mensajería (WhatsApp, Telegram)
            ClipDescription description = new ClipDescription(
                "Image",
                new String[]{ mimeType, "image/*", ClipDescription.MIMETYPE_TEXT_URILIST }
            );
            ClipData.Item item = new ClipData.Item(contentUri);
            ClipData clipData = new ClipData(description, item);

            // Pre-conceder permisos explícitos de lectura a apps de envío (WhatsApp, Telegram) y teclados (GBoard)
            try {
                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                sendIntent.setType(mimeType);
                List<ResolveInfo> targets = context.getPackageManager()
                    .queryIntentActivities(sendIntent, PackageManager.MATCH_DEFAULT_ONLY);
                for (ResolveInfo target : targets) {
                    context.grantUriPermission(
                        target.activityInfo.packageName,
                        contentUri,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION
                    );
                }
            } catch (Exception ignored) {
            }

            try {
                InputMethodManager imm = (InputMethodManager) context.getSystemService(Context.INPUT_METHOD_SERVICE);
                if (imm != null) {
                    List<InputMethodInfo> imis = imm.getEnabledInputMethodList();
                    for (InputMethodInfo imi : imis) {
                        context.grantUriPermission(
                            imi.getPackageName(),
                            contentUri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                        );
                    }
                }
            } catch (Exception ignored) {
            }

            final String finalMimeType = mimeType;
            getActivity().runOnUiThread(() -> {
                try {
                    // Feedback háptico nativo del sistema
                    try {
                        getActivity().getWindow().getDecorView().performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
                    } catch (Exception ignored) {
                    }

                    ClipboardManager clipboard = (ClipboardManager) context.getSystemService(Context.CLIPBOARD_SERVICE);
                    if (clipboard != null) {
                        clipboard.setPrimaryClip(clipData);

                        JSObject ret = new JSObject();
                        ret.put("success", true);
                        ret.put("mimeType", finalMimeType);
                        call.resolve(ret);
                    } else {
                        call.reject("No se pudo obtener el servicio de portapapeles del sistema.");
                    }
                } catch (Exception ex) {
                    call.reject("Error al asignar al portapapeles: " + ex.getMessage());
                }
            });

        } catch (Exception e) {
            call.reject("Error al procesar la imagen para el portapapeles: " + e.getMessage());
        }
    }

    /** Tamaño máximo que se lee del portapapeles (una foto de cámara rara vez supera los 15 MB). */
    private static final int MAX_CLIPBOARD_IMAGE_BYTES = 20 * 1024 * 1024;

    /**
     * Devuelve la imagen que hay en el portapapeles de Android (copiada en esta app, WhatsApp,
     * Chrome…) como data URL. El WebView no siempre la entrega en el evento "paste", así que el
     * botón "Pegar imagen" del editor la pide aquí. El portapapeles se consulta en el hilo de UI
     * (Android 10+ solo lo permite a la app en primer plano) y el archivo se lee en otro hilo.
     */
    @PluginMethod
    public void readImageFromClipboard(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                Context context = getContext();
                ClipboardManager clipboard = (ClipboardManager) context.getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData clip = clipboard != null ? clipboard.getPrimaryClip() : null;
                if (clip == null || clip.getItemCount() == 0) {
                    resolveNoClipboardImage(call);
                    return;
                }

                Uri imageUri = null;
                String imageMime = null;
                for (int i = 0; i < clip.getItemCount() && imageUri == null; i++) {
                    Uri uri = clip.getItemAt(i).getUri();
                    if (uri == null) continue;
                    String type = context.getContentResolver().getType(uri);
                    if (type == null && clip.getDescription() != null) {
                        for (int m = 0; m < clip.getDescription().getMimeTypeCount(); m++) {
                            String candidate = clip.getDescription().getMimeType(m);
                            if (candidate != null && candidate.startsWith("image/") && !candidate.equals("image/*")) {
                                type = candidate;
                                break;
                            }
                        }
                    }
                    if (type != null && type.startsWith("image/")) {
                        imageUri = uri;
                        imageMime = type.equals("image/*") ? "image/png" : type;
                    }
                }
                if (imageUri == null) {
                    resolveNoClipboardImage(call);
                    return;
                }

                final Uri finalUri = imageUri;
                final String finalMime = imageMime;
                new Thread(() -> {
                    try (InputStream in = context.getContentResolver().openInputStream(finalUri)) {
                        if (in == null) {
                            call.reject("No se pudo abrir la imagen del portapapeles.");
                            return;
                        }
                        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                        byte[] buffer = new byte[16 * 1024];
                        int read;
                        int total = 0;
                        while ((read = in.read(buffer)) != -1) {
                            total += read;
                            if (total > MAX_CLIPBOARD_IMAGE_BYTES) {
                                call.reject("La imagen del portapapeles es demasiado grande.");
                                return;
                            }
                            out.write(buffer, 0, read);
                        }
                        String base64 = android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP);
                        JSObject ret = new JSObject();
                        ret.put("hasImage", true);
                        ret.put("mimeType", finalMime);
                        ret.put("dataUrl", "data:" + finalMime + ";base64," + base64);
                        call.resolve(ret);
                    } catch (SecurityException se) {
                        call.reject("Android no dio permiso para leer la imagen copiada.");
                    } catch (Exception ex) {
                        call.reject("Error al leer la imagen del portapapeles: " + ex.getMessage());
                    }
                }).start();
            } catch (Exception e) {
                call.reject("Error al consultar el portapapeles: " + e.getMessage());
            }
        });
    }

    private static void resolveNoClipboardImage(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("hasImage", false);
        call.resolve(ret);
    }

    /**
     * Comparte un archivo de la caché por la hoja de compartir de Android.
     * 1. El permiso temporal de lectura viaja con el ClipData: createChooser solo copia al selector el
     *    ClipData y los flags que el intent destino ya tenga; si el URI fuera solo en EXTRA_STREAM, la
     *    app elegida (WhatsApp, Gmail…) no podría abrirlo y enviaría 0 kB.
     * 2. Respaldo para lanzadores que no propagan el ClipData: permiso explícito a cada app capaz de
     *    recibir el archivo (se consulta sendIntent, no el chooser; en Android 11+ la lista depende de
     *    <queries> en AndroidManifest.xml).
     */
    private static void shareCacheFile(Context context, File file, String mimeType, String subject, String chooserTitle) {
        Uri fileUri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);

        Intent sendIntent = new Intent(Intent.ACTION_SEND);
        sendIntent.setType(mimeType);
        sendIntent.putExtra(Intent.EXTRA_STREAM, fileUri);
        sendIntent.putExtra(Intent.EXTRA_SUBJECT, subject);
        sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        sendIntent.setClipData(ClipData.newUri(context.getContentResolver(), file.getName(), fileUri));

        Intent chooser = Intent.createChooser(sendIntent, chooserTitle);
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

        List<ResolveInfo> targets = context.getPackageManager()
            .queryIntentActivities(sendIntent, PackageManager.MATCH_DEFAULT_ONLY);
        for (ResolveInfo target : targets) {
            context.grantUriPermission(target.activityInfo.packageName, fileUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        }

        context.startActivity(chooser);
    }

    /**
     * Deja en la carpeta como mucho (keep - 1) archivos, borrando los más antiguos, para que tras
     * escribir el nuevo queden "keep". Se conservan varios porque la app destino (WhatsApp, Gmail…)
     * puede seguir leyendo uno anterior mientras el usuario comparte otro.
     */
    private static void pruneOldestFiles(File dir, int keep) {
        File[] previous = dir.listFiles();
        if (previous == null || previous.length < keep) {
            return;
        }
        java.util.Arrays.sort(previous, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
        for (int i = 0; i <= previous.length - keep; i++) {
            //noinspection ResultOfMethodCallIgnored
            previous[i].delete();
        }
    }

    /**
     * Nombre visible seguro para un archivo que llega desde JS: solo el último segmento (nada de
     * "../"), sin caracteres prohibidos ni de control, sin punto inicial y con un máximo de 120
     * caracteres conservando la extensión. Mantiene tildes y espacios: es el nombre que verá el
     * destinatario en WhatsApp o Gmail.
     */
    private static String safeDisplayFileName(String fileName) {
        String name = new File(fileName == null ? "" : fileName).getName()
            .replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_")
            .trim();
        while (name.startsWith(".")) {
            name = name.substring(1);
        }
        if (name.isEmpty()) {
            name = "archivo";
        }
        if (name.length() > 120) {
            int dot = name.lastIndexOf('.');
            String ext = dot > 0 && name.length() - dot <= 10 ? name.substring(dot) : "";
            name = name.substring(0, 120 - ext.length()) + ext;
        }
        return name;
    }

    /**
     * Comparte un archivo (PDF, DOCX, PPTX, XLSX, imágenes, ZIP…) con su contenido real por la hoja
     * de compartir de Android. Llega en base64 desde el frontend (los documentos viven como Blob en
     * IndexedDB), se escribe en cache/shared_docs y se comparte con FileProvider, ClipData y permisos
     * explícitos (ver shareCacheFile), para que WhatsApp o Gmail no reciban un archivo de 0 kB.
     */
    @PluginMethod
    public void shareFile(PluginCall call) {
        String base64Data = call.getString("base64Data");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("El archivo no tiene contenido.");
            return;
        }
        // Se admite tanto base64 plano como un data URL completo
        if (base64Data.startsWith("data:")) {
            int comma = base64Data.indexOf(',');
            base64Data = comma >= 0 ? base64Data.substring(comma + 1) : "";
        }

        String safeName = safeDisplayFileName(call.getString("fileName", "archivo"));

        byte[] bytes;
        try {
            bytes = android.util.Base64.decode(base64Data, android.util.Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("El contenido del archivo no es válido.");
            return;
        }
        if (bytes.length == 0) {
            call.reject("El archivo está vacío.");
            return;
        }

        try {
            Context context = getContext();
            File dir = new File(context.getCacheDir(), "shared_docs");
            if (!dir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                dir.mkdirs();
            }
            pruneOldestFiles(dir, 10);

            File shareFile = new File(dir, safeName);
            try (FileOutputStream fos = new FileOutputStream(shareFile)) {
                fos.write(bytes);
                fos.flush();
            }

            // Sin tipo fiable desde JS (vacío o con formato raro) se deduce de la extensión
            String providedMime = call.getString("mimeType");
            if (providedMime != null && !providedMime.toLowerCase().matches("^[a-z0-9.+-]+/[a-z0-9.+-]+$")) {
                providedMime = null;
            }
            String resolvedMimeType = resolveMimeType(safeName, providedMime);
            shareCacheFile(context, shareFile, resolvedMimeType, safeName, "Compartir archivo con");

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("mimeType", resolvedMimeType);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Error al compartir el archivo: " + e.getMessage());
        }
    }

    private static final int MAX_SHARE_TEXT_LENGTH = 20000;

    /**
     * Comparte texto (un enlace, los datos de un docente…) por la hoja de compartir de Android.
     * Hace falta porque el WebView de Android no implementa navigator.share (Web Share API).
     */
    @PluginMethod
    public void shareText(PluginCall call) {
        String text = call.getString("text");
        if (text == null || text.trim().isEmpty()) {
            call.reject("No hay nada que compartir.");
            return;
        }
        if (text.length() > MAX_SHARE_TEXT_LENGTH) {
            text = text.substring(0, MAX_SHARE_TEXT_LENGTH);
        }
        String title = call.getString("title", "");
        try {
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType("text/plain");
            sendIntent.putExtra(Intent.EXTRA_TEXT, text);
            if (title != null && !title.trim().isEmpty()) {
                sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
            }
            Intent chooser = Intent.createChooser(sendIntent, "Compartir con");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);

            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Error al compartir: " + e.getMessage());
        }
    }

    // ---------------------------------------------------------------------------------------
    // Actualización desde la app. La lógica vive en AppUpdater, que cambia según el canal:
    // src/github (descarga el APK de GitHub Releases) o src/play (Google Play actualiza la app).
    // ---------------------------------------------------------------------------------------

    /** Canal de distribución: "github" (APK) o "play" (Google Play). */
    @PluginMethod
    public void getDistribution(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("channel", AppUpdater.CHANNEL);
        call.resolve(ret);
    }

    /** ¿La app puede abrir el instalador? En Android 8+ requiere "Instalar apps desconocidas". */
    @PluginMethod
    public void canInstallPackages(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("allowed", AppUpdater.canInstallPackages(getContext()));
        call.resolve(ret);
    }

    /** Abre los ajustes del sistema para permitir que esta app instale actualizaciones. */
    @PluginMethod
    public void openInstallPermissionSettings(PluginCall call) {
        try {
            AppUpdater.openInstallPermissionSettings(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudieron abrir los ajustes de instalación: " + e.getMessage());
        }
    }

    /** Abre la ficha de la app en los ajustes del sistema (para activar un permiso que se negó). */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudieron abrir los ajustes de la app: " + e.getMessage());
        }
    }

    /** Descarga y verifica la actualización. Emite "updateDownloadProgress" con { downloaded, total, percent }. */
    @PluginMethod
    public void downloadUpdate(PluginCall call) {
        AppUpdater.download(getContext(), call, (downloaded, total, percent) -> {
            JSObject progress = new JSObject();
            progress.put("downloaded", downloaded);
            progress.put("total", total);
            progress.put("percent", percent);
            notifyListeners("updateDownloadProgress", progress);
        });
    }

    /** Abre el instalador de Android con el APK ya descargado y verificado. */
    @PluginMethod
    public void installDownloadedUpdate(PluginCall call) {
        AppUpdater.install(getContext(), call);
    }

    // ---------------------------------------------------------------------------------------
    // Pasar datos de teléfono a teléfono: este teléfono hace de servidor temporal (como la PC)
    // y muestra el QR. Ver LocalTransferServer.java y src/features/transfer.
    // ---------------------------------------------------------------------------------------

    private LocalTransferServer transferServer;

    /** Nombre que verá el otro dispositivo: el que el usuario puso al teléfono, o la marca y el modelo. */
    private String transferDeviceName() {
        try {
            String name = Settings.Global.getString(getContext().getContentResolver(), "device_name");
            if (name != null && !name.trim().isEmpty()) return name.trim();
        } catch (Exception ignored) {
            // Algunos fabricantes no lo exponen
        }
        String brand = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.substring(0, 1).toUpperCase(Locale.ROOT) + Build.MANUFACTURER.substring(1);
        return (brand + " " + Build.MODEL).trim();
    }

    private synchronized void stopTransferServerInternal() {
        if (transferServer != null) {
            transferServer.stop();
            transferServer = null;
        }
    }

    @PluginMethod
    public void startTransferServer(PluginCall call) {
        String mode = "send".equals(call.getString("mode")) ? "send" : "receive";
        String payload = call.getString("payload");
        stopTransferServerInternal();
        try {
            final LocalTransferServer[] holder = new LocalTransferServer[1];
            LocalTransferServer server = new LocalTransferServer(
                mode,
                payload == null ? null : payload.getBytes(StandardCharsets.UTF_8),
                transferDeviceName(),
                (type, data) -> {
                    JSObject event = new JSObject();
                    event.put("type", type);
                    if (data != null) event.put("payload", data);
                    notifyListeners("transferEvent", event);
                    if (!"connected".equals(type)) {
                        synchronized (WidgetBridgePlugin.this) {
                            if (transferServer == holder[0]) transferServer = null;
                        }
                    }
                }
            );
            holder[0] = server;
            LocalTransferServer.Info info = server.start();
            synchronized (this) {
                transferServer = server;
            }
            JSObject result = new JSObject();
            result.put("port", info.port);
            result.put("hosts", new JSArray(info.hosts));
            result.put("token", info.token);
            result.put("pcName", transferDeviceName());
            result.put("expiresAt", info.expiresAt);
            call.resolve(result);
        } catch (IllegalArgumentException e) {
            call.reject(e.getMessage());
        } catch (Exception e) {
            if ("NO_LAN".equals(e.getMessage())) {
                call.reject("Este teléfono no está conectado a una red wifi ni tiene el punto de acceso activado.", "NO_LAN");
            } else {
                call.reject("No se pudo preparar la transferencia: " + e.getMessage());
            }
        }
    }

    @PluginMethod
    public void stopTransferServer(PluginCall call) {
        stopTransferServerInternal();
        call.resolve();
    }

    // ---------------------------------------------------------------------------------------
    // Intercambio rápido por bloques cifrados (agenda-share://v1, ADR 046). Ver QuickShareServer.java.
    // ---------------------------------------------------------------------------------------

    private QuickShareServer quickShareServer;
    private final java.util.concurrent.ConcurrentHashMap<String, java.util.concurrent.CompletableFuture<String>> pendingQuickShareChunks =
        new java.util.concurrent.ConcurrentHashMap<>();
    private final java.util.concurrent.atomic.AtomicInteger quickShareSeq = new java.util.concurrent.atomic.AtomicInteger(0);

    private synchronized void stopQuickShareServerInternal() {
        for (java.util.concurrent.CompletableFuture<String> waiter : pendingQuickShareChunks.values()) {
            waiter.completeExceptionally(new IllegalStateException("session-closed"));
        }
        pendingQuickShareChunks.clear();
        if (quickShareServer != null) {
            quickShareServer.stop();
            quickShareServer = null;
        }
    }

    @PluginMethod
    public void startQuickShareServer(PluginCall call) {
        JSObject meta = call.getObject("meta");
        if (meta == null) {
            call.reject("Metadatos de envío no válidos.");
            return;
        }
        int chunks = meta.getInteger("chunks", 0);
        if (chunks < 1 || chunks > 2000) {
            call.reject("Cantidad de bloques no válida.");
            return;
        }
        stopQuickShareServerInternal();
        try {
            JSObject hello = new JSObject(meta.toString());
            hello.put("app", "agenda-universitaria");
            hello.put("v", 1);
            hello.put("deviceName", transferDeviceName());

            final QuickShareServer[] holder = new QuickShareServer[1];
            QuickShareServer server = new QuickShareServer(
                hello.toString(),
                chunks,
                (index) -> {
                    String requestId = "qs-" + quickShareSeq.incrementAndGet();
                    java.util.concurrent.CompletableFuture<String> future = new java.util.concurrent.CompletableFuture<>();
                    pendingQuickShareChunks.put(requestId, future);
                    JSObject req = new JSObject();
                    req.put("requestId", requestId);
                    req.put("index", index);
                    notifyListeners("quickShareChunkRequest", req);
                    return future;
                },
                (type, index, totalChunks) -> {
                    JSObject event = new JSObject();
                    event.put("type", type);
                    if (index >= 0) {
                        event.put("index", index);
                        event.put("chunks", totalChunks);
                    }
                    notifyListeners("quickShareEvent", event);
                    if (!"connected".equals(type) && !"progress".equals(type)) {
                        synchronized (WidgetBridgePlugin.this) {
                            if (quickShareServer == holder[0]) stopQuickShareServerInternal();
                        }
                    }
                }
            );
            holder[0] = server;
            QuickShareServer.Info info = server.start();
            synchronized (this) {
                quickShareServer = server;
            }
            JSObject result = new JSObject();
            result.put("port", info.port);
            result.put("hosts", new JSArray(info.hosts));
            result.put("token", info.token);
            result.put("deviceName", transferDeviceName());
            result.put("expiresAt", info.expiresAt);
            call.resolve(result);
        } catch (Exception e) {
            if ("NO_LAN".equals(e.getMessage())) {
                call.reject("Este teléfono no está conectado a una red wifi ni tiene el punto de acceso activado.", "NO_LAN");
            } else {
                call.reject("No se pudo iniciar el intercambio rápido: " + e.getMessage());
            }
        }
    }

    @PluginMethod
    public void respondQuickShareChunk(PluginCall call) {
        String requestId = call.getString("requestId", "");
        String data = call.getString("data");
        String error = call.getString("error");
        java.util.concurrent.CompletableFuture<String> future = pendingQuickShareChunks.remove(requestId);
        if (future != null) {
            if (data != null && !data.isEmpty()) future.complete(data);
            else future.completeExceptionally(new IllegalStateException(error == null ? "chunk-error" : error));
        }
        call.resolve();
    }

    @PluginMethod
    public void stopQuickShareServer(PluginCall call) {
        stopQuickShareServerInternal();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        stopTransferServerInternal();
        stopQuickShareServerInternal();
        super.handleOnDestroy();
    }

    // ---------------------------------------------------------------------------------------
    // Bloqueo de la agenda: huella, rostro o el bloqueo de pantalla del teléfono (BiometricPrompt)
    // ---------------------------------------------------------------------------------------

    /** Huella/rostro o, como respaldo, el PIN/patrón del teléfono. */
    private static final int LOCK_AUTHENTICATORS =
        BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL;

    @PluginMethod
    public void getBiometricStatus(PluginCall call) {
        int status = BiometricManager.from(getContext()).canAuthenticate(LOCK_AUTHENTICATORS);
        JSObject ret = new JSObject();
        ret.put("available", status == BiometricManager.BIOMETRIC_SUCCESS);
        call.resolve(ret);
    }

    @PluginMethod
    public void authenticateBiometric(PluginCall call) {
        String title = call.getString("title", "Desbloquear la agenda");
        String subtitle = call.getString("subtitle", "");
        if (!(getActivity() instanceof FragmentActivity)) {
            call.reject("No se puede mostrar el desbloqueo en esta pantalla.");
            return;
        }
        FragmentActivity activity = (FragmentActivity) getActivity();
        activity.runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(
                activity,
                ContextCompat.getMainExecutor(activity),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        JSObject ret = new JSObject();
                        ret.put("success", true);
                        call.resolve(ret);
                    }

                    @Override
                    public void onAuthenticationError(int errorCode, CharSequence errString) {
                        // Cancelado o error: la app sigue pidiendo el PIN
                        JSObject ret = new JSObject();
                        ret.put("success", false);
                        ret.put("error", errString.toString());
                        call.resolve(ret);
                    }
                }
            );
            BiometricPrompt.PromptInfo.Builder info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setAllowedAuthenticators(LOCK_AUTHENTICATORS);
            if (subtitle != null && !subtitle.isEmpty()) info.setSubtitle(subtitle);
            try {
                prompt.authenticate(info.build());
            } catch (Exception e) {
                call.reject("No se pudo mostrar el desbloqueo: " + e.getMessage());
            }
        });
    }

    private static final String AGNOTE_DEFAULT_MIME = "application/vnd.agenda-universitaria.note+json";
    private static final int MAX_INCOMING_FILE_BYTES = 40 * 1024 * 1024;

    /**
     * URI que Android entregó al abrir la app desde otra (p. ej. un .agnote tocado en WhatsApp).
     * readContentUri solo lee estos: si aceptara cualquier URI, un fallo de XSS podría usarlo para
     * leer archivos a los que la app tiene acceso.
     */
    private static final Set<String> ALLOWED_INCOMING_URIS = Collections.synchronizedSet(new HashSet<>());

    /** Registra el URI del intent VIEW/SEND que abrió la app (único que readContentUri leerá). */
    public static void registerIncomingUri(Uri uri) {
        if (uri != null) {
            ALLOWED_INCOMING_URIS.add(uri.toString());
        }
    }

    private static final String EXTRA_INCOMING_HANDLED = "agenda_incoming_handled";

    /** App abierta en frío desde un archivo: el intent de lanzamiento trae el URI. */
    @Override
    public void load() {
        super.load();
        // El APK de una actualización ya instalada solo ocupa espacio
        try {
            AppUpdater.cleanUpOldDownload(getContext());
        } catch (Exception ignored) {
            // No impide abrir la app
        }
        handleIncomingIntent(getActivity().getIntent());
        deliverWidgetOpen(getActivity().getIntent());
    }

    /** App ya abierta (launchMode singleTask): el archivo llega como intent nuevo. */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        handleIncomingIntent(intent);
        deliverWidgetOpen(intent);
    }

    /**
     * Se tocó un widget: entrega a la app la sección (y el elemento, si se tocó una fila) con el
     * evento «widgetOpen». Se retiene hasta que JS escucha (arranque en frío) y se usa una sola vez.
     */
    private void deliverWidgetOpen(Intent intent) {
        if (intent == null) return;
        String type = intent.getStringExtra(WidgetOpenTarget.EXTRA_TYPE);
        if (type == null) return;
        String id = intent.getStringExtra(WidgetOpenTarget.EXTRA_ID);
        intent.removeExtra(WidgetOpenTarget.EXTRA_TYPE);
        intent.removeExtra(WidgetOpenTarget.EXTRA_ID);
        if (!WidgetOpenTarget.isKnownType(type)) return;
        JSObject data = new JSObject();
        data.put("type", type);
        if (id != null && !id.isEmpty() && id.length() <= 200) data.put("id", id);
        notifyListeners("widgetOpen", data, true);
    }

    /**
     * Entrega al frontend el archivo con el que se abrió la app (p. ej. un .agnote tocado en
     * WhatsApp) con el evento "incomingFile". Se retiene hasta que JS añade el listener, porque en
     * un arranque en frío el intent llega antes de que React esté montado.
     */
    @SuppressWarnings("deprecation")
    private void handleIncomingIntent(Intent intent) {
        if (intent == null || intent.getBooleanExtra(EXTRA_INCOMING_HANDLED, false)) {
            return;
        }
        Uri uri = null;
        if (Intent.ACTION_VIEW.equals(intent.getAction())) {
            uri = intent.getData();
        } else if (Intent.ACTION_SEND.equals(intent.getAction())) {
            uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        }
        if (uri == null) {
            return;
        }
        intent.putExtra(EXTRA_INCOMING_HANDLED, true);
        registerIncomingUri(uri);

        JSObject data = new JSObject();
        data.put("uri", uri.toString());
        data.put("mimeType", intent.getType());
        notifyListeners("incomingFile", data, true);
    }

    /** Comparte un apunte empaquetado (.agnote) por WhatsApp, Telegram, Drive, etc. */
    @PluginMethod
    public void shareAgnoteFile(PluginCall call) {
        String content = call.getString("content");
        if (content == null || content.isEmpty()) {
            call.reject("El apunte a compartir está vacío.");
            return;
        }

        String mimeType = call.getString("mimeType", AGNOTE_DEFAULT_MIME);
        if (mimeType == null || !mimeType.matches("^application/[a-z0-9.+-]+$")) {
            mimeType = AGNOTE_DEFAULT_MIME;
        }

        // Solo el último segmento del nombre (nada de "../") y siempre con extensión .agnote
        String safeName = new File(call.getString("fileName", "apunte.agnote")).getName()
            .replaceAll("[^A-Za-z0-9._-]", "_");
        if (safeName.isEmpty() || safeName.startsWith(".")) {
            safeName = "apunte.agnote";
        }
        if (!safeName.toLowerCase().endsWith(".agnote")) {
            safeName = safeName + ".agnote";
        }

        try {
            Context context = getContext();
            File dir = new File(context.getCacheDir(), "shared_notes");
            if (!dir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                dir.mkdirs();
            }
            // Se conservan los 5 más recientes: la app destino puede estar leyendo uno anterior
            pruneOldestFiles(dir, 5);

            File shareFile = new File(dir, safeName);
            try (FileOutputStream fos = new FileOutputStream(shareFile)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
                fos.flush();
            }

            shareCacheFile(context, shareFile, mimeType, "Apunte - Agenda Universitaria", "Compartir apunte");

            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Error al compartir el apunte: " + e.getMessage());
        }
    }

    /**
     * Lee como texto UTF-8 un archivo recibido en el intent que abrió la app. Se lee en un hilo
     * aparte y con tope de tamaño; devuelve también el nombre visible del archivo si lo hay.
     */
    @PluginMethod
    public void readContentUri(PluginCall call) {
        String uriString = call.getString("uri");
        if (uriString == null || !ALLOWED_INCOMING_URIS.contains(uriString)) {
            call.reject("Solo se pueden leer archivos recibidos al abrir la app.");
            return;
        }
        Uri uri = Uri.parse(uriString);
        String scheme = uri.getScheme();
        if (!"content".equals(scheme) && !"file".equals(scheme)) {
            call.reject("Tipo de enlace de archivo no admitido.");
            return;
        }

        Context context = getContext();
        new Thread(() -> {
            try (InputStream in = context.getContentResolver().openInputStream(uri)) {
                if (in == null) {
                    call.reject("No se pudo abrir el archivo recibido.");
                    return;
                }
                java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                byte[] buffer = new byte[16 * 1024];
                int read;
                int total = 0;
                while ((read = in.read(buffer)) != -1) {
                    total += read;
                    if (total > MAX_INCOMING_FILE_BYTES) {
                        call.reject("El archivo recibido es demasiado grande.");
                        return;
                    }
                    out.write(buffer, 0, read);
                }

                String displayName = uri.getLastPathSegment();
                if ("content".equals(scheme)) {
                    try (Cursor cursor = context.getContentResolver()
                        .query(uri, new String[]{ OpenableColumns.DISPLAY_NAME }, null, null, null)) {
                        if (cursor != null && cursor.moveToFirst() && !cursor.isNull(0)) {
                            displayName = cursor.getString(0);
                        }
                    } catch (Exception ignored) {
                        // Algunos proveedores no exponen el nombre: se usa el último segmento del URI
                    }
                }

                JSObject ret = new JSObject();
                ret.put("content", new String(out.toByteArray(), StandardCharsets.UTF_8));
                ret.put("displayName", displayName);
                call.resolve(ret);
            } catch (SecurityException se) {
                call.reject("Android no dio permiso para leer el archivo recibido.");
            } catch (Exception e) {
                call.reject("Error al leer el archivo recibido: " + e.getMessage());
            }
        }).start();
    }

    /**
     * Abre un enlace en el navegador del sistema (descarga de actualizaciones). Solo https: el
     * frontend ya filtra los dominios de confianza, y aquí se rechaza cualquier otro esquema
     * (intent:, file:, javascript:…) por si llegara uno.
     */
    /**
     * Abre la pantalla "Crear contacto" de la app de contactos que elija el estudiante, con el
     * nombre, teléfono, correo y notas ya escritos. No pide permisos: el estudiante revisa y guarda.
     */
    @PluginMethod
    public void addContact(PluginCall call) {
        String name = call.getString("name", "");
        if (name == null || name.trim().isEmpty()) {
            call.reject("El contacto no tiene nombre.");
            return;
        }
        Intent intent = new Intent(ContactsContract.Intents.Insert.ACTION);
        intent.setType(ContactsContract.RawContacts.CONTENT_TYPE);
        intent.putExtra(ContactsContract.Intents.Insert.NAME, name.trim());
        String phone = call.getString("phone");
        if (phone != null && !phone.trim().isEmpty()) {
            intent.putExtra(ContactsContract.Intents.Insert.PHONE, phone.trim());
            intent.putExtra(ContactsContract.Intents.Insert.PHONE_TYPE, ContactsContract.CommonDataKinds.Phone.TYPE_WORK);
        }
        String email = call.getString("email");
        if (email != null && !email.trim().isEmpty()) {
            intent.putExtra(ContactsContract.Intents.Insert.EMAIL, email.trim());
            intent.putExtra(ContactsContract.Intents.Insert.EMAIL_TYPE, ContactsContract.CommonDataKinds.Email.TYPE_WORK);
        }
        String notes = call.getString("notes");
        if (notes != null && !notes.trim().isEmpty()) {
            intent.putExtra(ContactsContract.Intents.Insert.NOTES, notes.trim());
        }
        intent.putExtra(ContactsContract.Intents.Insert.JOB_TITLE, "Docente");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("No hay una app de contactos para guardar el número.");
        }
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String url = call.getString("url");
        Uri uri = url == null ? null : Uri.parse(url);
        if (uri == null || !"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
            call.reject("Solo se pueden abrir enlaces https.");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("No hay ningún navegador para abrir el enlace: " + e.getMessage());
        }
    }

    /**
     * WebView fuera de pantalla que se está imprimiendo. Se guarda en un campo para que el recolector
     * no lo libere antes de que el servicio de impresión termine de leerlo.
     */
    private WebView printWebView;

    /**
     * Imprime un documento HTML (un apunte) con PrintManager: el sistema muestra sus impresoras y
     * «Guardar como PDF». El WebView de la app no implementa window.print(), por eso va por aquí.
     * El HTML llega armado y saneado desde la app; se carga sin JavaScript.
     */
    @PluginMethod
    public void printHtml(PluginCall call) {
        String html = call.getString("html");
        String jobName = call.getString("jobName", "Apunte");
        if (html == null || html.isEmpty()) {
            call.reject("No hay nada que imprimir.");
            return;
        }
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("La app no está en primer plano.");
            return;
        }
        final String finalJobName = (jobName == null || jobName.trim().isEmpty()) ? "Apunte" : jobName.trim();
        activity.runOnUiThread(() -> {
            try {
                WebView webView = new WebView(activity);
                webView.getSettings().setJavaScriptEnabled(false);
                webView.setWebViewClient(new WebViewClient() {
                    private boolean started = false;

                    @Override
                    public void onPageFinished(WebView view, String url) {
                        if (started) return;
                        started = true;
                        PrintManager printManager = (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
                        if (printManager == null) {
                            printWebView = null;
                            call.reject("Este teléfono no tiene servicio de impresión.");
                            return;
                        }
                        PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(finalJobName);
                        PrintAttributes attributes = new PrintAttributes.Builder()
                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                            .build();
                        printManager.print(finalJobName, adapter, attributes);
                        JSObject ret = new JSObject();
                        ret.put("success", true);
                        call.resolve(ret);
                    }
                });
                printWebView = webView;
                webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
            } catch (Exception e) {
                printWebView = null;
                call.reject("No se pudo preparar la impresión: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void exportJsonFile(PluginCall call) {
        String content = call.getString("content");
        String fileName = call.getString("fileName", "agenda_universitaria_backup.json");

        if (content == null) {
            call.reject("El contenido no puede estar vacío");
            return;
        }

        try {
            // Guardar temporalmente en cache para evitar desbordes de memoria en llamadas asíncronas
            File tempFile = new File(getContext().getCacheDir(), TEMP_BACKUP_FILE);
            try (FileOutputStream fos = new FileOutputStream(tempFile)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
                fos.flush();
            }

            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_TITLE, fileName);

            startActivityForResult(call, intent, "saveFileResult");
        } catch (Exception e) {
            call.reject("Error al preparar exportación: " + e.getMessage());
        }
    }

    @ActivityCallback
    private void saveFileResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            Uri targetUri = result.getData().getData();
            if (targetUri != null) {
                File tempFile = new File(getContext().getCacheDir(), TEMP_BACKUP_FILE);
                try (InputStream in = new FileInputStream(tempFile);
                     OutputStream out = getContext().getContentResolver().openOutputStream(targetUri)) {
                    if (out != null) {
                        byte[] buffer = new byte[8192];
                        int bytesRead;
                        while ((bytesRead = in.read(buffer)) != -1) {
                            out.write(buffer, 0, bytesRead);
                        }
                        out.flush();

                        tempFile.delete();

                        JSObject ret = new JSObject();
                        ret.put("success", true);
                        ret.put("canceled", false);
                        call.resolve(ret);
                        return;
                    }
                } catch (Exception e) {
                    call.reject("Error al escribir el archivo: " + e.getMessage());
                    return;
                }
            }
        }

        // Si el usuario canceló la selección de archivo
        File tempFile = new File(getContext().getCacheDir(), TEMP_BACKUP_FILE);
        if (tempFile.exists()) {
            tempFile.delete();
        }

        JSObject ret = new JSObject();
        ret.put("success", false);
        ret.put("canceled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void pickAndReadJsonFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        String[] mimeTypes = {"application/json", "text/plain", "application/octet-stream"};
        intent.putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes);

        startActivityForResult(call, intent, "openFileResult");
    }

    @ActivityCallback
    private void openFileResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            Uri fileUri = result.getData().getData();
            if (fileUri != null) {
                try {
                    try {
                        getContext().getContentResolver().takePersistableUriPermission(
                            fileUri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                        );
                    } catch (Exception ignored) {
                    }

                    try (InputStream in = getContext().getContentResolver().openInputStream(fileUri);
                         BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                        if (in == null) {
                            call.reject("No se pudo abrir el archivo seleccionado.");
                            return;
                        }

                        StringBuilder sb = new StringBuilder();
                        char[] buffer = new char[8192];
                        int bytesRead;
                        while ((bytesRead = reader.read(buffer)) != -1) {
                            sb.append(buffer, 0, bytesRead);
                        }

                        String content = sb.toString().trim();
                        if (content.isEmpty()) {
                            call.reject("El archivo seleccionado está vacío (0 bytes). Verifica que elegiste la copia de seguridad correcta.");
                            return;
                        }

                        JSObject ret = new JSObject();
                        ret.put("success", true);
                        ret.put("content", content);
                        ret.put("canceled", false);
                        call.resolve(ret);
                        return;
                    }
                } catch (Exception e) {
                    call.reject("Error al leer el archivo seleccionado: " + e.getMessage());
                    return;
                }
            }
        }

        // Si el usuario canceló la selección de archivo
        JSObject ret = new JSObject();
        ret.put("success", false);
        ret.put("canceled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void openDocument(PluginCall call) {
        String base64Data = call.getString("base64Data");
        String fileName = call.getString("fileName", "document");
        String mimeType = call.getString("mimeType");

        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("El archivo no tiene contenido.");
            return;
        }

        try {
            Context context = getContext();
            File docsDir = new File(context.getCacheDir(), "shared_docs");
            if (!docsDir.exists()) {
                docsDir.mkdirs();
            }

            // Sanitizar nombre de archivo para evitar caracteres no válidos en el sistema de archivos
            String safeFileName = fileName.replaceAll("[\\\\/:*?\"<>|]", "_");
            File targetFile = new File(docsDir, safeFileName);

            byte[] fileBytes = android.util.Base64.decode(base64Data, android.util.Base64.DEFAULT);
            try (FileOutputStream fos = new FileOutputStream(targetFile)) {
                fos.write(fileBytes);
                fos.flush();
            }

            String resolvedMimeType = resolveMimeType(safeFileName, mimeType);

            Uri fileUri = FileProvider.getUriForFile(
                context,
                context.getPackageName() + ".fileprovider",
                targetFile
            );

            Intent viewIntent = new Intent(Intent.ACTION_VIEW);
            viewIntent.setDataAndType(fileUri, resolvedMimeType);
            viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            viewIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            Intent chooser = Intent.createChooser(viewIntent, "Abrir documento con");
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            // Conceder explícitamente permisos de lectura de URI a las aplicaciones receptoras
            List<ResolveInfo> resInfoList = context.getPackageManager().queryIntentActivities(viewIntent, PackageManager.MATCH_DEFAULT_ONLY);
            for (ResolveInfo resolveInfo : resInfoList) {
                String packageName = resolveInfo.activityInfo.packageName;
                context.grantUriPermission(packageName, fileUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }

            context.startActivity(chooser);

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("mimeType", resolvedMimeType);
            call.resolve(ret);
        } catch (android.content.ActivityNotFoundException anfe) {
            // Si la aplicación específica no está instalada, intentar abrir con selector genérico
            try {
                Context context = getContext();
                String safeFileName = fileName.replaceAll("[\\\\/:*?\"<>|]", "_");
                File targetFile = new File(new File(context.getCacheDir(), "shared_docs"), safeFileName);
                Uri fileUri = FileProvider.getUriForFile(
                    context,
                    context.getPackageName() + ".fileprovider",
                    targetFile
                );
                Intent genericIntent = new Intent(Intent.ACTION_VIEW);
                genericIntent.setDataAndType(fileUri, "*/*");
                genericIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                genericIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

                Intent chooser = Intent.createChooser(genericIntent, "Abrir documento con");
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(chooser);

                JSObject ret = new JSObject();
                ret.put("success", true);
                ret.put("mimeType", "*/*");
                call.resolve(ret);
            } catch (Exception e2) {
                call.reject("No se encontró ninguna aplicación para abrir este archivo: " + e2.getMessage());
            }
        } catch (Exception e) {
            call.reject("Error al abrir el documento: " + e.getMessage());
        }
    }

    private String resolveMimeType(String fileName, String providedMime) {
        if (providedMime != null && !providedMime.isEmpty() && !providedMime.equals("application/octet-stream") && !providedMime.equals("*/*")) {
            return providedMime;
        }

        String ext = "";
        int dotIndex = fileName.lastIndexOf('.');
        if (dotIndex >= 0 && dotIndex < fileName.length() - 1) {
            ext = fileName.substring(dotIndex + 1).toLowerCase();
        }

        switch (ext) {
            case "pdf":
                return "application/pdf";
            case "ppt":
                return "application/vnd.ms-powerpoint";
            case "pptx":
                return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
            case "doc":
                return "application/msword";
            case "docx":
                return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case "xls":
                return "application/vnd.ms-excel";
            case "xlsx":
                return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case "txt":
                return "text/plain";
            case "csv":
                return "text/csv";
            case "png":
                return "image/png";
            case "jpg":
            case "jpeg":
                return "image/jpeg";
            case "mp4":
                return "video/mp4";
            case "mp3":
                return "audio/mpeg";
            case "zip":
                return "application/zip";
            default:
                String fromMap = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                return (fromMap != null) ? fromMap : "*/*";
        }
    }
}
