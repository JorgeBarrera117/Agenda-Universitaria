package com.agenda.universitaria;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Binder;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class ScheduleDayWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new ScheduleDayListRemoteViewsFactory(this.getApplicationContext(), intent);
    }
}

class ScheduleDayListRemoteViewsFactory implements RemoteViewsService.RemoteViewsFactory {
    private final Context context;
    private final Intent intent;
    private final List<JSONObject> itemList = new ArrayList<>();

    public ScheduleDayListRemoteViewsFactory(Context context, Intent intent) {
        this.context = context;
        this.intent = intent;
    }

    @Override
    public void onCreate() {
        loadData();
    }

    @Override
    public void onDataSetChanged() {
        final long identityToken = Binder.clearCallingIdentity();
        try {
            loadData();
        } finally {
            Binder.restoreCallingIdentity(identityToken);
        }
    }

    private void loadData() {
        itemList.clear();
        SharedPreferences prefs = context.getSharedPreferences(ScheduleDayWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);

        int appWidgetId = intent.getIntExtra(android.appwidget.AppWidgetManager.EXTRA_APPWIDGET_ID, -1);
        int selectedDay = intent.getIntExtra(ScheduleDayWidgetProvider.EXTRA_DAY, -1);
        if (selectedDay < 1 || selectedDay > 7) {
            int today = ScheduleDayWidgetProvider.getTodayDayOfWeek();
            if (appWidgetId != -1) {
                selectedDay = prefs.getInt(ScheduleDayWidgetProvider.KEY_SELECTED_DAY + "_" + appWidgetId, prefs.getInt(ScheduleDayWidgetProvider.KEY_SELECTED_DAY, today));
            } else {
                selectedDay = prefs.getInt(ScheduleDayWidgetProvider.KEY_SELECTED_DAY, today);
            }
        }

        itemList.addAll(loadItems(context, selectedDay));
    }

    /** Clases del día (1 = lunes … 7 = domingo) que mandó la app. */
    static List<JSONObject> loadItems(Context context, int day) {
        List<JSONObject> items = new ArrayList<>();
        String rawJson = context.getSharedPreferences(ScheduleDayWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE).getString("widget_data", null);
        if (rawJson == null || rawJson.isEmpty()) return items;
        try {
            JSONObject scheduleByDay = new JSONObject(rawJson).optJSONObject("scheduleByDay");
            JSONArray array = scheduleByDay == null ? null : scheduleByDay.optJSONArray(String.valueOf(day));
            if (array != null) {
                for (int i = 0; i < array.length(); i++) {
                    JSONObject obj = array.optJSONObject(i);
                    if (obj != null) items.add(obj);
                }
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        return items;
    }

    /** Una clase (también la usa el widget directamente en Android 12+, ver WidgetCollection). */
    static RemoteViews row(Context context, JSONObject item, WidgetThemeHelper.ThemeColors theme) {
        // En el widget por día la insignia «HOY» sobra (el título ya dice el día): solo la hora
        RemoteViews views = WidgetRowBinder.build(context, item, theme, theme.schedule,
                item.optString("title", "Clase"),
                item.optString("timeOrDate", ""),
                item.optString("details", ""),
                "",
                false,
                WidgetRowBinder.DETAIL_PLACE);
        WidgetRowBinder.setClick(views, WidgetOpenTarget.SCHEDULE, item.optString("id", ""));
        return views;
    }

    @Override
    public void onDestroy() {
        itemList.clear();
    }

    @Override
    public int getCount() {
        return itemList.size();
    }

    @Override
    public RemoteViews getViewAt(int position) {
        if (position < 0 || position >= itemList.size()) {
            return null;
        }

        return row(context, itemList.get(position), WidgetThemeHelper.getThemeColors(context));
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
        return true;
    }
}
