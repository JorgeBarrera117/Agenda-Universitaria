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

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.List;
import java.util.Date;
import java.util.Locale;

public class AgendaWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_SWITCH_TAB = "com.agenda.universitaria.ACTION_SWITCH_TAB";
    public static final String ACTION_OPEN_APP = "com.agenda.universitaria.ACTION_OPEN_APP";
    public static final String ACTION_ITEM_CLICK = "com.agenda.universitaria.ACTION_ITEM_CLICK";
    public static final String EXTRA_TAB = "extra_tab";
    public static final String PREFS_NAME = "agenda_widget_prefs";
    public static final String KEY_SELECTED_TAB = "pref_selected_tab";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        super.onUpdate(context, appWidgetManager, appWidgetIds);
    }

    public static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String selectedTab = prefs.getString(KEY_SELECTED_TAB + "_" + appWidgetId, prefs.getString(KEY_SELECTED_TAB, "schedule"));

        WidgetThemeHelper.ThemeColors theme = WidgetThemeHelper.getThemeColors(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_agenda_layout);

        // Papel y tinta (ADR 021, decisión 59): papel del tema; lo elegido en tinta y lo demás en aguada
        views.setInt(R.id.widget_bg_image, "setColorFilter", theme.paper);

        // Título de la app y fecha
        views.setTextColor(R.id.widget_title_text, theme.onSurface);

        SimpleDateFormat sdf = new SimpleDateFormat("EEEE, d MMM", new Locale("es", "ES"));
        String todayDate = sdf.format(new Date());
        if (todayDate.length() > 0) {
            todayDate = todayDate.substring(0, 1).toUpperCase(new Locale("es", "ES")) + todayDate.substring(1);
        }
        views.setTextViewText(R.id.widget_date_subtitle, todayDate);
        views.setTextColor(R.id.widget_date_subtitle, theme.onSurfaceVariant);

        // Configurar pestañas visuales con iconos vectoriales de la app adaptadas al tema
        boolean isSchedule = "schedule".equals(selectedTab);
        // Cabecera profunda en el color de la pestaña (Horario o Apuntes), con tinta clara (ADR 039)
        int area = isSchedule ? theme.schedule : theme.notes;
        views.setInt(R.id.widget_header_bg, "setColorFilter", area);
        views.setImageViewResource(R.id.widget_header_icon, isSchedule ? R.drawable.ic_widget_clock : R.drawable.ic_widget_notes);
        views.setInt(R.id.widget_header_icon, "setColorFilter", theme.headerInk);
        views.setTextColor(R.id.widget_title_text, theme.headerInk);
        views.setTextColor(R.id.widget_date_subtitle, theme.headerInkMuted);
        if (isSchedule) {
            views.setInt(R.id.widget_bg_tab_schedule, "setColorFilter", area);
            views.setTextColor(R.id.widget_text_tab_schedule, theme.headerInk);
            views.setInt(R.id.widget_icon_tab_schedule, "setColorFilter", theme.headerInk);

            views.setInt(R.id.widget_bg_tab_notes, "setColorFilter", theme.wash);
            views.setTextColor(R.id.widget_text_tab_notes, theme.onSurfaceVariant);
            views.setInt(R.id.widget_icon_tab_notes, "setColorFilter", theme.onSurfaceVariant);

            views.setTextViewText(R.id.widget_empty_view, context.getString(R.string.widget_empty_schedule));
        } else {
            views.setInt(R.id.widget_bg_tab_schedule, "setColorFilter", theme.wash);
            views.setTextColor(R.id.widget_text_tab_schedule, theme.onSurfaceVariant);
            views.setInt(R.id.widget_icon_tab_schedule, "setColorFilter", theme.onSurfaceVariant);

            views.setInt(R.id.widget_bg_tab_notes, "setColorFilter", area);
            views.setTextColor(R.id.widget_text_tab_notes, theme.headerInk);
            views.setInt(R.id.widget_icon_tab_notes, "setColorFilter", theme.headerInk);

            views.setTextViewText(R.id.widget_empty_view, context.getString(R.string.widget_empty_notes));
        }

        views.setTextColor(R.id.widget_empty_view, theme.onSurfaceVariant);

        // PendingIntent para conmutar a la pestaña Horario (estable e inmutable)
        Intent scheduleTabIntent = new Intent(context, AgendaWidgetProvider.class);
        scheduleTabIntent.setAction(ACTION_SWITCH_TAB);
        scheduleTabIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        scheduleTabIntent.putExtra(EXTRA_TAB, "schedule");
        scheduleTabIntent.setData(Uri.parse("tab://" + appWidgetId + "/schedule"));
        PendingIntent schedulePending = PendingIntent.getBroadcast(
                context,
                appWidgetId * 10 + 1,
                scheduleTabIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_btn_tab_schedule, schedulePending);

        // PendingIntent para conmutar a la pestaña Apuntes (estable e inmutable)
        Intent notesTabIntent = new Intent(context, AgendaWidgetProvider.class);
        notesTabIntent.setAction(ACTION_SWITCH_TAB);
        notesTabIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        notesTabIntent.putExtra(EXTRA_TAB, "notes");
        notesTabIntent.setData(Uri.parse("tab://" + appWidgetId + "/notes"));
        PendingIntent notesPending = PendingIntent.getBroadcast(
                context,
                appWidgetId * 10 + 2,
                notesTabIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_btn_tab_notes, notesPending);

        // PendingIntent para abrir la App desde la cabecera o botón superior
        views.setInt(R.id.widget_btn_open_app_bg, "setColorFilter", theme.headerInk);
        views.setInt(R.id.widget_icon_open_app, "setColorFilter", area);

        // Abre la app en la pestaña que se ve en el widget
        PendingIntent openAppPending = WidgetOpenTarget.section(
                context,
                isSchedule ? WidgetOpenTarget.SCHEDULE : WidgetOpenTarget.NOTES,
                WidgetOpenTarget.requestCode(0, appWidgetId, 3)
        );
        views.setOnClickPendingIntent(R.id.widget_header_clickable, openAppPending);
        views.setOnClickPendingIntent(R.id.widget_btn_open_app, openAppPending);

        // Adaptador con URI dinámica por pestaña para recarga inmediata y fluida
        Intent serviceIntent = new Intent(context, AgendaWidgetService.class);
        serviceIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        serviceIntent.putExtra(EXTRA_TAB, selectedTab);
        serviceIntent.setData(Uri.parse("content://agenda_widget/widget_" + appWidgetId + "/tab_" + selectedTab));
        List<RemoteViews> rows = null;
        if (WidgetCollection.isInline()) {
            rows = new ArrayList<>();
            for (JSONObject item : AgendaListRemoteViewsFactory.loadItems(context, selectedTab)) {
                rows.add(AgendaListRemoteViewsFactory.row(context, item, theme, selectedTab));
            }
        }
        WidgetCollection.bind(views, R.id.widget_list_view, serviceIntent, rows);
        views.setEmptyView(R.id.widget_list_view, R.id.widget_empty_view);

        // Tocar una fila abre la app en esa clase o ese apunte (directo a la actividad)
        views.setPendingIntentTemplate(R.id.widget_list_view,
                WidgetOpenTarget.listTemplate(context, WidgetOpenTarget.requestCode(0, appWidgetId, 4)));

        appWidgetManager.updateAppWidget(appWidgetId, views);
        WidgetCollection.notifyChanged(appWidgetManager, appWidgetId, R.id.widget_list_view);
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        ComponentName thisWidget = new ComponentName(context, AgendaWidgetProvider.class);
        int[] appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);
        if (appWidgetIds != null && appWidgetIds.length > 0) {
            for (int appWidgetId : appWidgetIds) {
                updateAppWidget(context, appWidgetManager, appWidgetId);
            }
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);

        String action = intent.getAction();
        if (ACTION_SWITCH_TAB.equals(action)) {
            int appWidgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
            String newTab = intent.getStringExtra(EXTRA_TAB);

            if (newTab != null) {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                SharedPreferences.Editor editor = prefs.edit();
                if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                    editor.putString(KEY_SELECTED_TAB + "_" + appWidgetId, newTab);
                }
                editor.putString(KEY_SELECTED_TAB, newTab);
                editor.apply();

                AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
                if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                    updateAppWidget(context, appWidgetManager, appWidgetId);
                } else {
                    updateAllWidgets(context);
                }
            }
        } else if (ACTION_ITEM_CLICK.equals(action)) {
            String itemType = intent.getStringExtra("item_type");
            String itemId = intent.getStringExtra("item_id");

            // Solo para filas dibujadas por una versión anterior (hasta que el widget se redibuje)
            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            if (itemType != null) openIntent.putExtra(WidgetOpenTarget.EXTRA_TYPE, itemType);
            if (itemId != null) openIntent.putExtra(WidgetOpenTarget.EXTRA_ID, itemId);
            context.startActivity(openIntent);
        }
    }
}
