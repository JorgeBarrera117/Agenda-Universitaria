package com.agenda.universitaria;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.os.Binder;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/** Lista del widget de Agenda (ver AgendaEventsWidgetProvider). */
public class AgendaEventsWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new AgendaEventsRemoteViewsFactory(getApplicationContext(), intent);
    }

    /** Los eventos que mandó la app («agenda» en widget_data), o null si aún no hay datos. */
    static JSONArray readItems(Context context) {
        String raw = context.getSharedPreferences(AgendaWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE).getString("widget_data", null);
        if (raw == null || raw.isEmpty()) return null;
        try {
            return new JSONObject(raw).optJSONArray("agenda");
        } catch (Exception e) {
            return null;
        }
    }

    /** Días de hoy a la fecha "YYYY-MM-DD" (negativo = pasada); Integer.MIN_VALUE si no se entiende. */
    static int daysFromToday(String dateKey) {
        Calendar target = parseDateKey(dateKey);
        if (target == null) return Integer.MIN_VALUE;
        Calendar today = Calendar.getInstance();
        today.set(Calendar.HOUR_OF_DAY, 0);
        today.set(Calendar.MINUTE, 0);
        today.set(Calendar.SECOND, 0);
        today.set(Calendar.MILLISECOND, 0);
        // Redondeo: un cambio de horario de verano deja días de 23 o 25 horas
        return (int) Math.round((target.getTimeInMillis() - today.getTimeInMillis()) / 86_400_000.0);
    }

    static Calendar parseDateKey(String dateKey) {
        if (dateKey == null || !dateKey.matches("\\d{4}-\\d{2}-\\d{2}")) return null;
        try {
            Calendar cal = Calendar.getInstance();
            cal.clear();
            cal.set(Integer.parseInt(dateKey.substring(0, 4)), Integer.parseInt(dateKey.substring(5, 7)) - 1, Integer.parseInt(dateKey.substring(8, 10)));
            return cal;
        } catch (Exception e) {
            return null;
        }
    }
}

class AgendaEventsRemoteViewsFactory implements RemoteViewsService.RemoteViewsFactory {
    private static final Locale ES = new Locale("es", "ES");

    private final Context context;
    private final Intent intent;
    private final List<JSONObject> items = new ArrayList<>();

    AgendaEventsRemoteViewsFactory(Context context, Intent intent) {
        this.context = context;
        this.intent = intent;
    }

    @Override
    public void onCreate() {
        load();
    }

    @Override
    public void onDataSetChanged() {
        final long token = Binder.clearCallingIdentity();
        try {
            load();
        } finally {
            Binder.restoreCallingIdentity(token);
        }
    }

    private void load() {
        items.clear();
        int appWidgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        String filter = intent.getStringExtra(AgendaEventsWidgetProvider.EXTRA_FILTER);
        if (filter == null) filter = AgendaEventsWidgetProvider.readFilter(context, appWidgetId);

        items.addAll(loadItems(context, filter));
    }

    /** Eventos del filtro, sin lo que ya pasó desde la última sincronización (salvo tareas sin hacer). */
    static List<JSONObject> loadItems(Context context, String filter) {
        List<JSONObject> result = new ArrayList<>();
        JSONArray array = AgendaEventsWidgetService.readItems(context);
        if (array == null) return result;
        for (int i = 0; i < array.length(); i++) {
            JSONObject item = array.optJSONObject(i);
            if (item == null) continue;
            String type = item.optString("type", "");
            if (!AgendaEventsWidgetProvider.FILTER_ALL.equals(filter) && !filter.equals(type)) continue;
            int days = AgendaEventsWidgetService.daysFromToday(item.optString("date", ""));
            if (days == Integer.MIN_VALUE) continue;
            if (days < 0 && !"task".equals(type)) {
                int endDays = AgendaEventsWidgetService.daysFromToday(item.optString("endDate", ""));
                if (!"holiday".equals(type) || endDays == Integer.MIN_VALUE || endDays < 0) continue;
            }
            result.add(item);
        }
        return result;
    }

    @Override
    public void onDestroy() {
        items.clear();
    }

    @Override
    public int getCount() {
        return items.size();
    }

    @Override
    public RemoteViews getViewAt(int position) {
        if (position < 0 || position >= items.size()) return null;
        return row(context, items.get(position), WidgetThemeHelper.getThemeColors(context));
    }

    /** Un evento (también lo usa el widget directamente en Android 12+, ver WidgetCollection). */
    static RemoteViews row(Context context, JSONObject item, WidgetThemeHelper.ThemeColors theme) {

        String type = item.optString("type", "");
        int days = AgendaEventsWidgetService.daysFromToday(item.optString("date", ""));
        boolean overdue = "task".equals(type) && days < 0;
        boolean ongoingHoliday = "holiday".equals(type) && days < 0;

        String when = ongoingHoliday ? "Hoy" : relativeDay(days, item.optString("date", ""));
        String badge = overdue ? "ATRASADA" : typeLabel(type);
        // Tinta para lo urgente: lo atrasado, lo de hoy y los exámenes de los próximos 2 días
        boolean urgent = overdue || days == 0 || ongoingHoliday || ("exam".equals(type) && days <= 2);

        String time = item.optString("time", "");
        String details = item.optString("details", "");
        String line = time.isEmpty() ? details : details.isEmpty() ? time : time + " • " + details;
        if (line.isEmpty()) line = "Sin hora";

        RemoteViews views = WidgetRowBinder.build(context, item, theme, theme.agenda, item.optString("title", "Evento"), when, line, badge, urgent,
                time.isEmpty() ? WidgetRowBinder.DETAIL_NONE : WidgetRowBinder.DETAIL_TIME);
        WidgetRowBinder.setClick(views, WidgetOpenTarget.AGENDA, item.optString("id", ""));
        return views;
    }

    private static String typeLabel(String type) {
        switch (type) {
            case "task": return "TAREA";
            case "exam": return "EXAMEN";
            case "reminder": return "RECORDATORIO";
            case "holiday": return "DÍA LIBRE";
            default: return "";
        }
    }

    /** «Hoy», «Mañana», «Ayer», «Hace 3 días» o «jue 11 dic». */
    private static String relativeDay(int days, String dateKey) {
        if (days == 0) return "Hoy";
        if (days == 1) return "Mañana";
        if (days == -1) return "Ayer";
        if (days < 0) return "Hace " + (-days) + " días";
        java.util.Calendar cal = AgendaEventsWidgetService.parseDateKey(dateKey);
        if (cal == null) return "";
        String pattern = days < 7 ? "EEEE" : "EEE d MMM";
        String text = new SimpleDateFormat(pattern, ES).format(cal.getTime()).replace(".", "");
        return text.isEmpty() ? text : text.substring(0, 1).toUpperCase(ES) + text.substring(1);
    }

    @Override
    public RemoteViews getLoadingView() {
        return null;
    }

    @Override
    public int getViewTypeCount() {
        return 1;
    }

    @Override
    public long getItemId(int position) {
        return position;
    }

    @Override
    public boolean hasStableIds() {
        return false;
    }
}
