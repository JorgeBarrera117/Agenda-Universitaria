package com.agenda.universitaria;

import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.os.Build;
import android.widget.RemoteViews;

import java.util.List;

/**
 * Listas de los widgets. En Android 12+ las filas viajan dentro de la misma actualización
 * (RemoteCollectionItems): no hay un servicio que el sistema tenga que enlazar después, así el
 * widget cambia en el acto al tocar un filtro o un día. (En Android 17 las actualizaciones de una
 * lista con servicio quedaban «diferidas» y el widget no cambiaba.) En versiones anteriores se usa
 * el RemoteViewsService de siempre.
 */
final class WidgetCollection {

    private WidgetCollection() {}

    /** ¿Las filas van dentro de la actualización? (Android 12+) */
    static boolean isInline() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S;
    }

    /** Pone las filas (Android 12+) o el servicio (anteriores) como contenido de la lista. */
    @SuppressWarnings("deprecation")
    static void bind(RemoteViews views, int listId, Intent serviceIntent, List<RemoteViews> rows) {
        if (isInline() && rows != null) {
            RemoteViews.RemoteCollectionItems.Builder builder = new RemoteViews.RemoteCollectionItems.Builder()
                    .setHasStableIds(false)
                    .setViewTypeCount(1);
            for (int i = 0; i < rows.size(); i++) {
                builder.addItem(i, rows.get(i));
            }
            views.setRemoteAdapter(listId, builder.build());
        } else {
            views.setRemoteAdapter(listId, serviceIntent);
        }
    }

    /** Con servicio, avisa que cambiaron los datos; con filas dentro, no hace falta. */
    @SuppressWarnings("deprecation")
    static void notifyChanged(AppWidgetManager manager, int appWidgetId, int listId) {
        if (!isInline()) manager.notifyAppWidgetViewDataChanged(appWidgetId, listId);
    }
}
