package com.agenda.universitaria;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Widget de Agenda (ADR 021, decisión 60): las próximas tareas pendientes (también las atrasadas),
 * exámenes, recordatorios y días libres, con filtros Todo / Tareas / Exámenes. Los datos los manda
 * la app en «agenda» (widgetSyncService.ts); las etiquetas relativas («Hoy», «Mañana», «Atrasada»)
 * se calculan aquí al dibujar, así siguen bien aunque la app no se abra en días.
 */
public class AgendaEventsWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_FILTER = "com.agenda.universitaria.ACTION_EVENTS_FILTER";
    public static final String EXTRA_FILTER = "extra_events_filter";
    static final String KEY_FILTER = "pref_events_filter";

    static final String FILTER_ALL = "all";
    static final String FILTER_TASKS = "task";
    static final String FILTER_EXAMS = "exam";

    /** Bloque de requestCode de este widget (ver WidgetOpenTarget.requestCode). */
    private static final int KIND = 2;

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        super.onUpdate(context, appWidgetManager, appWidgetIds);
    }

    static String readFilter(Context context, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(AgendaWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        String filter = prefs.getString(KEY_FILTER + "_" + appWidgetId, FILTER_ALL);
        return FILTER_TASKS.equals(filter) || FILTER_EXAMS.equals(filter) ? filter : FILTER_ALL;
    }

    public static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        String filter = readFilter(context, appWidgetId);
        WidgetThemeHelper.ThemeColors theme = WidgetThemeHelper.getThemeColors(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_events_layout);

        views.setInt(R.id.widget_events_bg_image, "setColorFilter", theme.paper);
        // Cabecera profunda en el color de Agenda, con tinta clara (ADR 039)
        views.setInt(R.id.widget_events_header_bg, "setColorFilter", theme.agenda);
        views.setInt(R.id.widget_events_header_icon, "setColorFilter", theme.headerInk);
        views.setTextColor(R.id.widget_events_title, theme.headerInk);
        views.setTextViewText(R.id.widget_events_subtitle, weekSummary(context));
        views.setTextColor(R.id.widget_events_subtitle, theme.headerInkMuted);

        bindFilter(context, views, theme, appWidgetId, FILTER_ALL, filter,
                R.id.widget_events_filter_all, R.id.widget_events_filter_all_bg, R.id.widget_events_filter_all_text, 1);
        bindFilter(context, views, theme, appWidgetId, FILTER_TASKS, filter,
                R.id.widget_events_filter_tasks, R.id.widget_events_filter_tasks_bg, R.id.widget_events_filter_tasks_text, 2);
        bindFilter(context, views, theme, appWidgetId, FILTER_EXAMS, filter,
                R.id.widget_events_filter_exams, R.id.widget_events_filter_exams_bg, R.id.widget_events_filter_exams_text, 3);

        views.setInt(R.id.widget_events_btn_open_app_bg, "setColorFilter", theme.headerInk);
        views.setInt(R.id.widget_events_icon_open_app, "setColorFilter", theme.agenda);
        PendingIntent openAgenda = WidgetOpenTarget.section(context, WidgetOpenTarget.AGENDA, WidgetOpenTarget.requestCode(KIND, appWidgetId, 4));
        views.setOnClickPendingIntent(R.id.widget_events_header_clickable, openAgenda);
        views.setOnClickPendingIntent(R.id.widget_events_btn_open_app, openAgenda);

        int emptyText = FILTER_TASKS.equals(filter) ? R.string.widget_events_empty_tasks
                : FILTER_EXAMS.equals(filter) ? R.string.widget_events_empty_exams
                : R.string.widget_events_empty_all;
        views.setTextViewText(R.id.widget_events_empty_view, context.getString(emptyText));
        views.setTextColor(R.id.widget_events_empty_view, theme.onSurfaceVariant);

        // URI por widget y filtro: así Android crea una lista nueva al cambiar de filtro
        Intent serviceIntent = new Intent(context, AgendaEventsWidgetService.class);
        serviceIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        serviceIntent.putExtra(EXTRA_FILTER, filter);
        serviceIntent.setData(Uri.parse("content://agenda_events_widget/widget_" + appWidgetId + "/filter_" + filter));
        List<RemoteViews> rows = null;
        if (WidgetCollection.isInline()) {
            rows = new ArrayList<>();
            for (JSONObject item : AgendaEventsRemoteViewsFactory.loadItems(context, filter)) {
                rows.add(AgendaEventsRemoteViewsFactory.row(context, item, theme));
            }
        }
        WidgetCollection.bind(views, R.id.widget_events_list_view, serviceIntent, rows);
        views.setEmptyView(R.id.widget_events_list_view, R.id.widget_events_empty_view);

        views.setPendingIntentTemplate(R.id.widget_events_list_view,
                WidgetOpenTarget.listTemplate(context, WidgetOpenTarget.requestCode(KIND, appWidgetId, 5)));

        appWidgetManager.updateAppWidget(appWidgetId, views);
        WidgetCollection.notifyChanged(appWidgetManager, appWidgetId, R.id.widget_events_list_view);
    }

    /** Píldora de filtro: la elegida en tinta, las demás en aguada. */
    private static void bindFilter(Context context, RemoteViews views, WidgetThemeHelper.ThemeColors theme, int appWidgetId,
                                   String value, String selected, int frameId, int bgId, int textId, int slot) {
        boolean isSelected = value.equals(selected);
        views.setInt(bgId, "setColorFilter", isSelected ? theme.agenda : theme.wash);
        views.setTextColor(textId, isSelected ? theme.headerInk : theme.onSurfaceVariant);

        Intent intent = new Intent(context, AgendaEventsWidgetProvider.class);
        intent.setAction(ACTION_FILTER);
        intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        intent.putExtra(EXTRA_FILTER, value);
        PendingIntent pending = PendingIntent.getBroadcast(context, WidgetOpenTarget.requestCode(KIND, appWidgetId, slot), intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(frameId, pending);
    }

    /** «Esta semana: 2 tareas · 1 examen» (lo atrasado cuenta como tarea pendiente). */
    static String weekSummary(Context context) {
        JSONArray items = AgendaEventsWidgetService.readItems(context);
        if (items == null) return context.getString(R.string.widget_events_subtitle_default);
        int tasks = 0;
        int exams = 0;
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            int days = AgendaEventsWidgetService.daysFromToday(item.optString("date", ""));
            if (days == Integer.MIN_VALUE || days > 6) continue;
            String type = item.optString("type", "");
            if ("task".equals(type)) {
                tasks++;
            } else if ("exam".equals(type)) {
                exams++;
            }
        }
        if (tasks == 0 && exams == 0) return "Nada pendiente esta semana";
        StringBuilder text = new StringBuilder();
        if (tasks > 0) text.append(tasks).append(tasks == 1 ? " tarea" : " tareas");
        if (exams > 0) {
            if (text.length() > 0) text.append(" · ");
            text.append(exams).append(exams == 1 ? " examen" : " exámenes");
        }
        // Corto, para que quepa junto al botón; lo atrasado ya lo marca su insignia
        return "Esta semana: " + text;
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        int[] ids = appWidgetManager.getAppWidgetIds(new ComponentName(context, AgendaEventsWidgetProvider.class));
        if (ids == null) return;
        for (int appWidgetId : ids) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (action == null) return;

        if (ACTION_FILTER.equals(action)) {
            int appWidgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
            String filter = intent.getStringExtra(EXTRA_FILTER);
            if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID || filter == null) return;
            context.getSharedPreferences(AgendaWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
                    .edit().putString(KEY_FILTER + "_" + appWidgetId, filter).apply();
            updateAppWidget(context, AppWidgetManager.getInstance(context), appWidgetId);
        } else if (Intent.ACTION_DATE_CHANGED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            // Nuevo día: «Mañana» pasa a «Hoy» y lo de hoy sin hacer, a «Atrasada»
            updateAllWidgets(context);
        }
    }

    @Override
    public void onDeleted(Context context, int[] appWidgetIds) {
        SharedPreferences.Editor editor = context.getSharedPreferences(AgendaWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE).edit();
        for (int appWidgetId : appWidgetIds) {
            editor.remove(KEY_FILTER + "_" + appWidgetId);
        }
        editor.apply();
        super.onDeleted(context, appWidgetIds);
    }
}
