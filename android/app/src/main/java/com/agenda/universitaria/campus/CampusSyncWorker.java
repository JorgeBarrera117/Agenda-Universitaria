package com.agenda.universitaria.campus;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.agenda.universitaria.MainActivity;
import com.agenda.universitaria.R;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.TimeZone;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Campus virtual, fase 4 (ADR 019): con la app cerrada, Android ejecuta esta revisión cada cierto
 * tiempo (WorkManager, como mínimo 15 minutos; aquí 30). Descarga el calendario con el enlace que
 * guardó la app, avisa de las actividades que no conocía y las recuerda para no repetir el aviso.
 * No escribe en la agenda: la app importa todo al abrirse.
 *
 * El enlace lleva un token: se guarda solo en estas preferencias (excluidas de la copia de Google)
 * y nunca se escribe en el registro.
 */
public class CampusSyncWorker extends Worker {
    static final String PREFS = "campus_sync";
    static final String WORK_NAME = "campus_sync";
    static final String CHANNEL_ID = "campus_new_activities";
    public static final String EXTRA_UID = "campusUid";
    public static final String ACTION_OPEN = "com.agenda.universitaria.OPEN_CAMPUS";
    private static final int MAX_BYTES = 5 * 1024 * 1024;
    private static final int TIMEOUT_MS = 20000;
    private static final int MAX_KNOWN = 4000;
    private static final int MAX_NOTICES = 3;
    private static final String[] MONTHS = {"ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"};

    public CampusSyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    /** Programa (o quita, sin enlace) la revisión periódica. */
    static void schedule(Context context, boolean enabled) {
        WorkManager manager = WorkManager.getInstance(context);
        if (!enabled) {
            manager.cancelUniqueWork(WORK_NAME);
            return;
        }
        Constraints constraints = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(CampusSyncWorker.class, 30, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build();
        manager.enqueueUniquePeriodicWork(WORK_NAME, ExistingPeriodicWorkPolicy.KEEP, request);
    }

    /** Una revisión ya (para comprobarlo sin esperar). */
    static void runOnce(Context context) {
        WorkManager.getInstance(context).enqueue(new OneTimeWorkRequest.Builder(CampusSyncWorker.class).build());
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String url = prefs.getString("url", null);
        if (url == null || !url.startsWith("https://")) return Result.success();
        String text;
        try {
            text = download(url);
        } catch (Exception e) {
            // Sin internet o el campus no respondió: se intenta en la próxima vuelta
            return Result.success();
        }
        if (text == null) return Result.success();
        List<CampusIcs.Item> items = CampusIcs.parse(text, TimeZone.getDefault());
        if (items == null) return Result.success();

        Set<String> known = readSet(prefs, "known");
        Set<String> ignored = readSet(prefs, "ignored");
        List<CampusIcs.Item> fresh = CampusIcs.newItems(items, known, ignored, todayKey());
        if (prefs.getBoolean("notify", true) && !fresh.isEmpty()) notifyNew(context, prefs, fresh);

        // Se recuerdan todas: lo que ya pasó o es de un curso ignorado tampoco debe avisarse luego
        Set<String> updated = new LinkedHashSet<>(known);
        for (CampusIcs.Item item : items) updated.add(item.uid);
        List<String> list = new ArrayList<>(updated);
        if (list.size() > MAX_KNOWN) list = list.subList(list.size() - MAX_KNOWN, list.size());
        prefs.edit().putString("known", new JSONArray(list).toString()).putLong("lastCheck", System.currentTimeMillis()).apply();
        return Result.success();
    }

    /** El calendario como texto; null si no es un calendario. Sin redirecciones, con límite de tamaño y tiempo. */
    private static String download(String address) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(TIMEOUT_MS);
            connection.setReadTimeout(TIMEOUT_MS);
            connection.setUseCaches(false);
            if (connection.getResponseCode() != 200) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = connection.getInputStream()) {
                byte[] buffer = new byte[8192];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                    if (out.size() > MAX_BYTES) return null;
                }
            }
            String text = new String(out.toByteArray(), StandardCharsets.UTF_8);
            return text.replace("﻿", "").trim().startsWith("BEGIN:VCALENDAR") ? text : null;
        } finally {
            connection.disconnect();
        }
    }

    static Set<String> readSet(SharedPreferences prefs, String key) {
        Set<String> set = new HashSet<>();
        try {
            JSONArray array = new JSONArray(prefs.getString(key, "[]"));
            for (int i = 0; i < array.length(); i++) set.add(array.getString(i));
        } catch (Exception ignored) {
            // Vacío
        }
        return set;
    }

    private static String todayKey() {
        Calendar now = Calendar.getInstance();
        return String.format(java.util.Locale.ROOT, "%04d-%02d-%02d", now.get(Calendar.YEAR), now.get(Calendar.MONTH) + 1, now.get(Calendar.DAY_OF_MONTH));
    }

    private static String when(CampusIcs.Item item) {
        String[] parts = item.dateKey.split("-");
        String date = Integer.parseInt(parts[2]) + " " + MONTHS[Integer.parseInt(parts[1]) - 1];
        return item.time.isEmpty() ? date : date + ", " + item.time;
    }

    private static void notifyNew(Context context, SharedPreferences prefs, List<CampusIcs.Item> fresh) {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Campus: actividades nuevas", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("Tareas, exámenes y lecciones nuevas de tu campus virtual");
            context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        JSONObject names;
        try {
            names = new JSONObject(prefs.getString("names", "{}"));
        } catch (Exception e) {
            names = new JSONObject();
        }
        NotificationManagerCompat manager = NotificationManagerCompat.from(context);
        try {
            if (fresh.size() > MAX_NOTICES) {
                manager.notify(5_900_000, build(context, null, fresh.size() + " actividades nuevas en el campus", "Toca para verlas en tu agenda").build());
                return;
            }
            for (CampusIcs.Item item : fresh) {
                String subject = names.optString(item.course, "");
                String text = (subject.isEmpty() ? "" : subject + " · ") + when(item);
                int id = 5_000_000 + Math.abs(item.uid.hashCode() % 800_000);
                manager.notify(id, build(context, item.uid, item.title, text).build());
            }
        } catch (SecurityException ignored) {
            // Sin permiso de notificaciones: no se avisa
        }
    }

    private static NotificationCompat.Builder build(Context context, String uid, String title, String text) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(ACTION_OPEN);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (uid != null) intent.putExtra(EXTRA_UID, uid);
        int request = uid == null ? 5_900_000 : 5_000_000 + Math.abs(uid.hashCode() % 800_000);
        PendingIntent open = PendingIntent.getActivity(context, request, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_agenda)
            .setContentTitle(uid == null ? title : "Nueva actividad: " + title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setColor(0xFF00639B)
            .setAutoCancel(true)
            .setContentIntent(open);
    }
}
