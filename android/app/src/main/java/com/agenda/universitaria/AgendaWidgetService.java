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

public class AgendaWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new AgendaListRemoteViewsFactory(this.getApplicationContext(), intent);
    }
}

class AgendaListRemoteViewsFactory implements RemoteViewsService.RemoteViewsFactory {
    private final Context context;
    private final Intent intent;
    private String currentTab = "schedule";
    private final List<JSONObject> itemList = new ArrayList<>();

    public AgendaListRemoteViewsFactory(Context context, Intent intent) {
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
        SharedPreferences prefs = context.getSharedPreferences(AgendaWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);

        int appWidgetId = intent.getIntExtra(android.appwidget.AppWidgetManager.EXTRA_APPWIDGET_ID, -1);
        currentTab = intent.getStringExtra(AgendaWidgetProvider.EXTRA_TAB);
        if (currentTab == null || currentTab.isEmpty()) {
            if (appWidgetId != -1) {
                currentTab = prefs.getString(AgendaWidgetProvider.KEY_SELECTED_TAB + "_" + appWidgetId, prefs.getString(AgendaWidgetProvider.KEY_SELECTED_TAB, "schedule"));
            } else {
                currentTab = prefs.getString(AgendaWidgetProvider.KEY_SELECTED_TAB, "schedule");
            }
        }

        itemList.addAll(loadItems(context, currentTab));
    }

    /** Filas de la pestaña («schedule» o «notes») que mandó la app. */
    static List<JSONObject> loadItems(Context context, String tab) {
        List<JSONObject> items = new ArrayList<>();
        String rawJson = context.getSharedPreferences(AgendaWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE).getString("widget_data", null);
        if (rawJson == null || rawJson.isEmpty()) return items;
        try {
            JSONArray array = new JSONObject(rawJson).optJSONArray(tab);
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

    /** Una fila (también la usa el widget directamente en Android 12+, ver WidgetCollection). */
    static RemoteViews row(Context context, JSONObject item, WidgetThemeHelper.ThemeColors theme, String tab) {
        RemoteViews views = WidgetRowBinder.buildFromItem(context, item, theme, "notes".equals(tab) ? theme.notes : theme.schedule, "Elemento");
        WidgetRowBinder.setClick(views, "notes".equals(tab) ? WidgetOpenTarget.NOTES : WidgetOpenTarget.SCHEDULE, item.optString("id", ""));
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

        return row(context, itemList.get(position), WidgetThemeHelper.getThemeColors(context), currentTab);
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
