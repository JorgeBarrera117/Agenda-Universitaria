package com.agenda.universitaria;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.SystemClock;
import android.text.format.DateFormat;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Date;
import java.util.Locale;

/**
 * Widget de Pomodoro (ADR 021, decisión 61). No tiene temporizador propio: muestra el estado del
 * modo estudio que la app guarda para la notificación en curso (StudyTimerNotifier) y sus botones
 * envían las mismas acciones que los de la notificación a StudyTimerReceiver, así funciona con la
 * app cerrada y la app se pone al día al volver (eventos). StudyTimerNotifier.render() lo redibuja
 * en cada cambio; la cuenta regresiva la lleva el sistema (Chronometer), sin despertar nada.
 */
public class StudyTimerWidgetProvider extends AppWidgetProvider {

    /** Bloque de requestCode de este widget (ver WidgetOpenTarget.requestCode). */
    private static final int KIND = 3;

    private static final int[] DOT_IDS = new int[]{
            R.id.widget_study_dot_1, R.id.widget_study_dot_2, R.id.widget_study_dot_3, R.id.widget_study_dot_4,
            R.id.widget_study_dot_5, R.id.widget_study_dot_6, R.id.widget_study_dot_7, R.id.widget_study_dot_8
    };

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        super.onUpdate(context, appWidgetManager, appWidgetIds);
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        int[] ids = appWidgetManager.getAppWidgetIds(new ComponentName(context, StudyTimerWidgetProvider.class));
        if (ids == null) return;
        for (int appWidgetId : ids) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        WidgetThemeHelper.ThemeColors theme = WidgetThemeHelper.getThemeColors(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_study_layout);

        views.setInt(R.id.widget_study_bg_image, "setColorFilter", theme.paper);
        views.setInt(R.id.widget_study_btn_open_app_bg, "setColorFilter", theme.wash);
        views.setInt(R.id.widget_study_icon_open_app, "setColorFilter", theme.onSurface);
        views.setTextColor(R.id.widget_study_time_static, theme.onSurface);
        views.setTextColor(R.id.widget_study_chrono, theme.onSurface);
        views.setTextColor(R.id.widget_study_detail, theme.onSurfaceVariant);

        PendingIntent openStudy = WidgetOpenTarget.section(context, WidgetOpenTarget.STUDY, WidgetOpenTarget.requestCode(KIND, appWidgetId, 1));
        views.setOnClickPendingIntent(R.id.widget_study_btn_open_app, openStudy);
        views.setOnClickPendingIntent(R.id.widget_study_time_area, openStudy);
        views.setOnClickPendingIntent(R.id.widget_study_phase_pill, openStudy);

        // Botón principal y secundarios: tinta y aguada
        views.setInt(R.id.widget_study_btn_main_bg, "setColorFilter", theme.study);
        views.setInt(R.id.widget_study_btn_main_icon, "setColorFilter", theme.headerInk);
        views.setTextColor(R.id.widget_study_btn_main_text, theme.headerInk);
        views.setInt(R.id.widget_study_btn_skip_bg, "setColorFilter", theme.wash);
        views.setInt(R.id.widget_study_btn_skip_icon, "setColorFilter", theme.onSurface);
        views.setInt(R.id.widget_study_btn_stop_bg, "setColorFilter", theme.wash);
        views.setInt(R.id.widget_study_btn_stop_icon, "setColorFilter", theme.onSurface);

        JSONObject s = StudyTimerNotifier.loadState(context);
        if (s == null) {
            bindNoData(context, views, theme, openStudy);
        } else {
            bindState(context, views, theme, s);
        }
        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    /** La app aún no mandó el estado (recién instalada o nunca abierta): Empezar abre Estudio. */
    private static void bindNoData(Context context, RemoteViews views, WidgetThemeHelper.ThemeColors theme, PendingIntent openStudy) {
        bindPhasePill(views, theme, "Modo estudio", R.drawable.ic_study_stopwatch, false, false);
        showStaticTime(views, "25:00");
        views.setTextViewText(R.id.widget_study_detail, "Abre Estudio una vez para empezar");
        bindDots(views, theme, 4, 0, false);
        views.setImageViewResource(R.id.widget_study_btn_main_icon, R.drawable.ic_notif_action_play);
        views.setTextViewText(R.id.widget_study_btn_main_text, context.getString(R.string.widget_study_play));
        views.setOnClickPendingIntent(R.id.widget_study_btn_main, openStudy);
        views.setViewVisibility(R.id.widget_study_btn_skip, View.GONE);
        views.setViewVisibility(R.id.widget_study_btn_stop, View.GONE);
    }

    /** Mismo cálculo de fase y textos que la notificación (StudyTimerNotifier.render). */
    private static void bindState(Context context, RemoteViews views, WidgetThemeHelper.ThemeColors theme, JSONObject s) {
        long now = System.currentTimeMillis();
        boolean started = s.optBoolean("started");
        boolean running = s.optBoolean("running");
        boolean isBreak = "break".equals(s.optString("phase"));
        long endsAt = s.optLong("endsAt");
        long remaining = running ? Math.max(0, endsAt - now) : s.optLong("remainingMs");
        long phaseTotal = s.optLong("phaseTotalMs", isBreak ? s.optLong("shortBreakMs") : s.optLong("focusMs"));
        boolean untouched = !running && remaining >= phaseTotal;
        int every = Math.max(1, Math.min(DOT_IDS.length, s.optInt("longEvery", 4)));
        int focusCount = s.optInt("focusCount");
        boolean waiting = untouched && !isBreak && focusCount > 0;
        boolean isLongBreak = isBreak && focusCount > 0 && focusCount % every == 0;
        String subject = s.optString("subject", "");

        // Fase
        String phase;
        if (!started) phase = "Listo para estudiar";
        else if (isBreak) phase = running || untouched ? (isLongBreak ? "Descanso largo" : "Descanso corto") : "En pausa";
        else if (waiting) phase = "A estudiar";
        else phase = running || untouched ? "Concentración" : "En pausa";
        bindPhasePill(views, theme, phase, isBreak ? R.drawable.ic_study_coffee : R.drawable.ic_study_stopwatch, running, isBreak);

        // Tiempo: corriendo, cuenta regresiva del sistema; detenido, texto fijo
        if (running) {
            long base = SystemClock.elapsedRealtime() + remaining;
            views.setChronometer(R.id.widget_study_chrono, base, null, true);
            views.setChronometerCountDown(R.id.widget_study_chrono, true);
            views.setViewVisibility(R.id.widget_study_chrono, View.VISIBLE);
            views.setViewVisibility(R.id.widget_study_time_static, View.GONE);
        } else {
            views.setChronometer(R.id.widget_study_chrono, SystemClock.elapsedRealtime(), null, false);
            showStaticTime(views, clock(remaining));
        }

        // Detalle: sesión del ciclo y materia (o a qué hora se vuelve a estudiar)
        int sessionNumber = isBreak ? ((focusCount - 1) % every) + 1 : (focusCount % every) + 1;
        String session = "Sesión " + Math.max(1, sessionNumber) + " de " + every + (subject.isEmpty() ? "" : " · " + subject);
        String detail;
        if (!started) detail = subject.isEmpty() ? "Toca Empezar cuando quieras" : subject;
        else if (isBreak && running) detail = "Vuelves a las " + DateFormat.getTimeFormat(context).format(new Date(endsAt));
        else if (isBreak) detail = isLongBreak ? "Te ganaste un descanso largo" : "Toca Empezar para descansar";
        else detail = session;
        views.setTextViewText(R.id.widget_study_detail, detail);

        // Puntos: sesiones hechas del ciclo en tinta
        int done = !started ? 0 : isBreak ? ((focusCount - 1) % every) + 1 : focusCount % every;
        bindDots(views, theme, every, done, started);

        // Botón principal: Pausar o Empezar/Reanudar
        if (running) {
            views.setImageViewResource(R.id.widget_study_btn_main_icon, R.drawable.ic_notif_action_pause);
            views.setTextViewText(R.id.widget_study_btn_main_text, context.getString(R.string.widget_study_pause));
            views.setOnClickPendingIntent(R.id.widget_study_btn_main, StudyTimerNotifier.actionIntent(context, StudyTimerNotifier.ACTION_PAUSE, 21));
        } else {
            views.setImageViewResource(R.id.widget_study_btn_main_icon, R.drawable.ic_notif_action_play);
            views.setTextViewText(R.id.widget_study_btn_main_text,
                    context.getString(started && !untouched ? R.string.widget_study_resume : R.string.widget_study_play));
            views.setOnClickPendingIntent(R.id.widget_study_btn_main, StudyTimerNotifier.actionIntent(context, StudyTimerNotifier.ACTION_START, 22));
        }

        // Saltar y Detener solo con una sesión empezada
        int secondary = started ? View.VISIBLE : View.GONE;
        views.setViewVisibility(R.id.widget_study_btn_skip, secondary);
        views.setViewVisibility(R.id.widget_study_btn_stop, secondary);
        views.setOnClickPendingIntent(R.id.widget_study_btn_skip, StudyTimerNotifier.actionIntent(context, StudyTimerNotifier.ACTION_SKIP, 23));
        views.setOnClickPendingIntent(R.id.widget_study_btn_stop, StudyTimerNotifier.actionIntent(context, StudyTimerNotifier.ACTION_STOP, 24));
    }

    /**
     * Píldora de fase: concentración en marcha en tinta; descanso en marcha en el contenedor
     * secundario del tema (otro tono, sin color fijo); detenido, en aguada.
     */
    private static void bindPhasePill(RemoteViews views, WidgetThemeHelper.ThemeColors theme, String text, int icon, boolean running, boolean isBreak) {
        int bg = !running ? theme.wash : isBreak ? theme.secondaryContainer : theme.study;
        int fg = !running ? theme.onSurface : isBreak ? theme.onSecondaryContainer : theme.headerInk;
        views.setInt(R.id.widget_study_phase_bg, "setColorFilter", bg);
        views.setInt(R.id.widget_study_phase_icon, "setColorFilter", fg);
        views.setImageViewResource(R.id.widget_study_phase_icon, icon);
        views.setTextViewText(R.id.widget_study_phase_text, text);
        views.setTextColor(R.id.widget_study_phase_text, fg);
    }

    private static void showStaticTime(RemoteViews views, String text) {
        views.setTextViewText(R.id.widget_study_time_static, text);
        views.setViewVisibility(R.id.widget_study_time_static, View.VISIBLE);
        views.setViewVisibility(R.id.widget_study_chrono, View.GONE);
    }

    private static void bindDots(RemoteViews views, WidgetThemeHelper.ThemeColors theme, int every, int done, boolean started) {
        for (int i = 0; i < DOT_IDS.length; i++) {
            if (i >= every) {
                views.setViewVisibility(DOT_IDS[i], View.GONE);
                continue;
            }
            views.setViewVisibility(DOT_IDS[i], View.VISIBLE);
            views.setInt(DOT_IDS[i], "setColorFilter", started && i < done ? theme.inkOf(theme.study) : theme.washStrong);
        }
    }

    private static String clock(long ms) {
        long total = (ms + 999) / 1000;
        long hours = total / 3600;
        long minutes = (total % 3600) / 60;
        long seconds = total % 60;
        return hours > 0
                ? String.format(Locale.ROOT, "%d:%02d:%02d", hours, minutes, seconds)
                : String.format(Locale.ROOT, "%02d:%02d", minutes, seconds);
    }
}
