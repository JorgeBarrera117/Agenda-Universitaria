package com.agenda.universitaria;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

public class ScheduleDayWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_SELECT_DAY = "com.agenda.universitaria.ACTION_SELECT_DAY";
    public static final String ACTION_SELECT_TODAY = "com.agenda.universitaria.ACTION_SELECT_TODAY";
    public static final String ACTION_DAY_ITEM_CLICK = "com.agenda.universitaria.ACTION_DAY_ITEM_CLICK";
    public static final String EXTRA_DAY = "extra_day";
    public static final String PREFS_NAME = AgendaWidgetProvider.PREFS_NAME;
    public static final String KEY_SELECTED_DAY = "pref_selected_day";
    public static final String KEY_LAST_ACTIVE_DATE = "schedule_day_last_date";

    private static final int[] DAY_BUTTON_IDS = new int[]{
            R.id.widget_btn_day_1, // Lunes
            R.id.widget_btn_day_2, // Martes
            R.id.widget_btn_day_3, // Miércoles
            R.id.widget_btn_day_4, // Jueves
            R.id.widget_btn_day_5, // Viernes
            R.id.widget_btn_day_6, // Sábado
            R.id.widget_btn_day_7  // Domingo
    };

    private static final int[] DAY_BUTTON_BG_IDS = new int[]{
            R.id.widget_btn_day_1_bg,
            R.id.widget_btn_day_2_bg,
            R.id.widget_btn_day_3_bg,
            R.id.widget_btn_day_4_bg,
            R.id.widget_btn_day_5_bg,
            R.id.widget_btn_day_6_bg,
            R.id.widget_btn_day_7_bg
    };

    private static final int[] DAY_BUTTON_TEXT_IDS = new int[]{
            R.id.widget_btn_day_1_text,
            R.id.widget_btn_day_2_text,
            R.id.widget_btn_day_3_text,
            R.id.widget_btn_day_4_text,
            R.id.widget_btn_day_5_text,
            R.id.widget_btn_day_6_text,
            R.id.widget_btn_day_7_text
    };

    private static final int[] DAY_BUTTON_DOT_IDS = new int[]{
            R.id.widget_btn_day_1_dot,
            R.id.widget_btn_day_2_dot,
            R.id.widget_btn_day_3_dot,
            R.id.widget_btn_day_4_dot,
            R.id.widget_btn_day_5_dot,
            R.id.widget_btn_day_6_dot,
            R.id.widget_btn_day_7_dot
    };

    private static final String[] DAY_NAMES_ES = new String[]{
            "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
    };

    public static int getTodayDayOfWeek() {
        Calendar cal = Calendar.getInstance();
        int day = cal.get(Calendar.DAY_OF_WEEK);
        // Calendar.SUNDAY = 1, MONDAY = 2, ..., SATURDAY = 7
        // Convertir a: 1 = Lunes ... 7 = Domingo
        if (day == Calendar.SUNDAY) return 7;
        return day - 1;
    }

    /**
     * Días que muestra el widget (índices 1 = lunes … 7 = domingo): los que envía la app según
     * Ajustes → Días visibles, más los días con clases. Sin ese dato (versión anterior), los 7.
     */
    static boolean[] readVisibleDays(Context context) {
        boolean[] visible = new boolean[8];
        boolean any = false;
        String raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getString("widget_data", null);
        if (raw != null) {
            try {
                JSONArray days = new JSONObject(raw).optJSONArray("visibleDays");
                if (days != null) {
                    for (int i = 0; i < days.length(); i++) {
                        int day = days.optInt(i, 0);
                        if (day >= 1 && day <= 7) {
                            visible[day] = true;
                            any = true;
                        }
                    }
                }
            } catch (Exception ignored) {
                // Datos ilegibles: se muestran todos los días
            }
        }
        if (!any) {
            for (int day = 1; day <= 7; day++) visible[day] = true;
        }
        return visible;
    }

    /** Si el día no se muestra (p. ej. domingo con «Lun - Sáb»), el siguiente que sí. */
    static int resolveVisibleDay(int day, boolean[] visible) {
        for (int offset = 0; offset < 7; offset++) {
            int candidate = ((day - 1 + offset) % 7) + 1;
            if (visible[candidate]) return candidate;
        }
        return day;
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        super.onUpdate(context, appWidgetManager, appWidgetIds);
    }

    public static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        int today = getTodayDayOfWeek();

        // Detección de paso de fecha: Auto-fijar a HOY si ha cambiado el día del calendario
        Calendar cal = Calendar.getInstance();
        String todayDateStr = cal.get(Calendar.YEAR) + "-" + cal.get(Calendar.DAY_OF_YEAR);
        String lastDate = prefs.getString(KEY_LAST_ACTIVE_DATE + "_" + appWidgetId, null);

        int selectedDay;
        if (lastDate == null || !lastDate.equals(todayDateStr)) {
            // Es un nuevo día en el calendario: auto-fijar al día de HOY
            selectedDay = today;
            prefs.edit()
                    .putString(KEY_LAST_ACTIVE_DATE + "_" + appWidgetId, todayDateStr)
                    .putInt(KEY_SELECTED_DAY + "_" + appWidgetId, today)
                    .apply();
        } else {
            // Mismo día: respetar la navegación manual del usuario durante la jornada
            selectedDay = prefs.getInt(KEY_SELECTED_DAY + "_" + appWidgetId, prefs.getInt(KEY_SELECTED_DAY, today));
            if (selectedDay < 1 || selectedDay > 7) {
                selectedDay = today;
            }
        }

        // Solo los días de la semana que usa el estudiante; si el elegido no está, el siguiente
        boolean[] visibleDays = readVisibleDays(context);
        selectedDay = resolveVisibleDay(selectedDay, visibleDays);

        WidgetThemeHelper.ThemeColors theme = WidgetThemeHelper.getThemeColors(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_schedule_day_layout);

        // Papel y tinta (ADR 021, decisión 59): papel del tema; el día elegido en tinta
        views.setInt(R.id.widget_day_bg_image, "setColorFilter", theme.paper);

        // Título: el día elegido; debajo, «Hoy» o a cuántos días está
        String dayName = DAY_NAMES_ES[selectedDay - 1];
        views.setTextViewText(R.id.widget_day_title, dayName);
        // Cabecera profunda en el color de Horario, con tinta clara (ADR 039)
        views.setInt(R.id.widget_day_header_bg, "setColorFilter", theme.schedule);
        views.setInt(R.id.widget_day_header_icon, "setColorFilter", theme.headerInk);
        views.setTextColor(R.id.widget_day_title, theme.headerInk);

        int ahead = ((selectedDay - today) + 7) % 7;
        String subtitle = ahead == 0 ? "Hoy · tu horario" : ahead == 1 ? "Mañana" : "En " + ahead + " días";
        views.setTextViewText(R.id.widget_day_subtitle, subtitle);
        views.setTextColor(R.id.widget_day_subtitle, theme.headerInkMuted);

        // Configuración de los 7 botones de día (Lun a Dom) con píldoras dinámicas y puntito dorado en HOY
        for (int i = 0; i < 7; i++) {
            int dayNum = i + 1;
            int btnFrameId = DAY_BUTTON_IDS[i];
            int btnBgId = DAY_BUTTON_BG_IDS[i];
            int btnTextId = DAY_BUTTON_TEXT_IDS[i];
            int btnDotId = DAY_BUTTON_DOT_IDS[i];
            boolean isSelected = (dayNum == selectedDay);
            boolean isToday = (dayNum == today);

            // Día fuera del rango y sin clases: su botón no se muestra (los demás ocupan el espacio)
            if (!visibleDays[dayNum]) {
                views.setViewVisibility(btnFrameId, View.GONE);
                continue;
            }
            views.setViewVisibility(btnFrameId, View.VISIBLE);

            // Estilo de la píldora según esté seleccionada o inactiva
            if (isSelected) {
                views.setInt(btnBgId, "setColorFilter", theme.schedule);
                views.setTextColor(btnTextId, theme.headerInk);
            } else {
                views.setInt(btnBgId, "setColorFilter", theme.wash);
                views.setTextColor(btnTextId, theme.onSurfaceVariant);
            }

            // Punto sobre el día de hoy
            if (isToday) {
                views.setViewVisibility(btnDotId, View.VISIBLE);
                // Punto de hoy en el color de Horario (o en tinta clara si hoy es el elegido)
                views.setInt(btnDotId, "setColorFilter", isSelected ? theme.headerInk : theme.inkOf(theme.schedule));
            } else {
                views.setViewVisibility(btnDotId, View.GONE);
            }

            Intent dayIntent = new Intent(context, ScheduleDayWidgetProvider.class);
            dayIntent.setAction(ACTION_SELECT_DAY);
            dayIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
            dayIntent.putExtra(EXTRA_DAY, dayNum);
            dayIntent.setData(Uri.parse("day://" + appWidgetId + "/" + dayNum));
            PendingIntent dayPending = PendingIntent.getBroadcast(
                    context,
                    appWidgetId * 100 + dayNum,
                    dayIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(btnFrameId, dayPending);
        }

        // Botón «Hoy»: píldora crema sobre la cabecera (como los botones de la app); sobra si ya se ve hoy
        views.setInt(R.id.widget_day_btn_today_bg, "setColorFilter", theme.headerInk);
        views.setTextColor(R.id.widget_day_btn_today_text, theme.schedule);
        views.setViewVisibility(R.id.widget_day_btn_today, selectedDay == today ? View.GONE : View.VISIBLE);

        Intent todayIntent = new Intent(context, ScheduleDayWidgetProvider.class);
        todayIntent.setAction(ACTION_SELECT_TODAY);
        todayIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        todayIntent.setData(Uri.parse("today://" + appWidgetId));
        PendingIntent todayPending = PendingIntent.getBroadcast(
                context,
                appWidgetId * 100 + 8,
                todayIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_day_btn_today, todayPending);

        // Botón para abrir la app desde cabecera o botón lateral
        views.setInt(R.id.widget_day_btn_open_app_bg, "setColorFilter", theme.headerInk);
        views.setInt(R.id.widget_day_icon_open_app, "setColorFilter", theme.schedule);

        PendingIntent openAppPending = WidgetOpenTarget.section(
                context, WidgetOpenTarget.SCHEDULE, WidgetOpenTarget.requestCode(1, appWidgetId, 9));
        views.setOnClickPendingIntent(R.id.widget_day_header_clickable, openAppPending);
        views.setOnClickPendingIntent(R.id.widget_day_btn_open_app, openAppPending);

        // Texto de vista vacía adaptado al tema
        views.setTextColor(R.id.widget_day_empty_view, theme.onSurfaceVariant);

        // Adaptador con URI dinámica por día para navegación 100% fluida e instantánea
        Intent serviceIntent = new Intent(context, ScheduleDayWidgetService.class);
        serviceIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        serviceIntent.putExtra(EXTRA_DAY, selectedDay);
        serviceIntent.setData(Uri.parse("content://schedule_day_widget/widget_" + appWidgetId + "/day_" + selectedDay));
        List<RemoteViews> rows = null;
        if (WidgetCollection.isInline()) {
            rows = new ArrayList<>();
            for (JSONObject item : ScheduleDayListRemoteViewsFactory.loadItems(context, selectedDay)) {
                rows.add(ScheduleDayListRemoteViewsFactory.row(context, item, theme));
            }
        }
        WidgetCollection.bind(views, R.id.widget_day_list_view, serviceIntent, rows);
        views.setEmptyView(R.id.widget_day_list_view, R.id.widget_day_empty_view);

        // Tocar una clase abre el Horario (directo a la actividad)
        views.setPendingIntentTemplate(R.id.widget_day_list_view,
                WidgetOpenTarget.listTemplate(context, WidgetOpenTarget.requestCode(1, appWidgetId, 10)));

        appWidgetManager.updateAppWidget(appWidgetId, views);
        WidgetCollection.notifyChanged(appWidgetManager, appWidgetId, R.id.widget_day_list_view);
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        ComponentName thisWidget = new ComponentName(context, ScheduleDayWidgetProvider.class);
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
        if (action == null) return;

        Calendar cal = Calendar.getInstance();
        String todayDateStr = cal.get(Calendar.YEAR) + "-" + cal.get(Calendar.DAY_OF_YEAR);

        if (ACTION_SELECT_DAY.equals(action)) {
            int appWidgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
            int selectedDay = intent.getIntExtra(EXTRA_DAY, -1);
            if (selectedDay >= 1 && selectedDay <= 7) {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                SharedPreferences.Editor editor = prefs.edit();
                if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                    editor.putString(KEY_LAST_ACTIVE_DATE + "_" + appWidgetId, todayDateStr);
                    editor.putInt(KEY_SELECTED_DAY + "_" + appWidgetId, selectedDay);
                }
                editor.putString(KEY_LAST_ACTIVE_DATE, todayDateStr);
                editor.putInt(KEY_SELECTED_DAY, selectedDay);
                editor.apply();

                AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
                if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                    updateAppWidget(context, appWidgetManager, appWidgetId);
                } else {
                    updateAllWidgets(context);
                }
            }
        } else if (ACTION_SELECT_TODAY.equals(action)) {
            int appWidgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
            int today = getTodayDayOfWeek();
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            SharedPreferences.Editor editor = prefs.edit();
            if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                editor.putString(KEY_LAST_ACTIVE_DATE + "_" + appWidgetId, todayDateStr);
                editor.putInt(KEY_SELECTED_DAY + "_" + appWidgetId, today);
            }
            editor.putString(KEY_LAST_ACTIVE_DATE, todayDateStr);
            editor.putInt(KEY_SELECTED_DAY, today);
            editor.apply();

            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                updateAppWidget(context, appWidgetManager, appWidgetId);
            } else {
                updateAllWidgets(context);
            }
        } else if (ACTION_DAY_ITEM_CLICK.equals(action)) {
            String itemId = intent.getStringExtra("item_id");
            // Solo para filas dibujadas por una versión anterior (hasta que el widget se redibuje)
            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            openIntent.putExtra(WidgetOpenTarget.EXTRA_TYPE, WidgetOpenTarget.SCHEDULE);
            if (itemId != null) openIntent.putExtra(WidgetOpenTarget.EXTRA_ID, itemId);
            context.startActivity(openIntent);
        } else if (Intent.ACTION_DATE_CHANGED.equals(action) ||
                   Intent.ACTION_TIME_CHANGED.equals(action) ||
                   Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            // El reloj del sistema o la fecha cambiaron a un nuevo día: auto-sincronizar widgets a HOY
            updateAllWidgets(context);
        }
    }
}
