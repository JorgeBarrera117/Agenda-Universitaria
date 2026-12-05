package com.agenda.universitaria;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

/**
 * Pinta una fila de widget_list_item.xml con el estilo Papel y tinta (ADR 021, decisión 59). La
 * comparten los widgets de Horario y apuntes, Horario por día y Agenda, así las tres listas se ven
 * iguales: aguada de tinta como fondo, título en el color del texto, hora en tinta e insignia en
 * píldora (tinta si es de hoy o urgente; aguada si no).
 */
final class WidgetRowBinder {

    private WidgetRowBinder() {}

    static RemoteViews build(Context context, JSONObject item, WidgetThemeHelper.ThemeColors theme,
                             String title, String timeOrDate, String details, String badge, boolean inkBadge) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_list_item);

        views.setInt(R.id.widget_item_bg_view, "setColorFilter", theme.wash);

        views.setTextViewText(R.id.widget_item_title, title);
        views.setTextColor(R.id.widget_item_title, theme.onSurface);

        views.setTextViewText(R.id.widget_item_time_or_date, timeOrDate);
        views.setTextColor(R.id.widget_item_time_or_date, theme.primary);
        views.setViewVisibility(R.id.widget_item_time_or_date, timeOrDate == null || timeOrDate.isEmpty() ? View.GONE : View.VISIBLE);

        views.setTextViewText(R.id.widget_item_details, details);
        views.setTextColor(R.id.widget_item_details, theme.onSurfaceVariant);

        if (badge == null || badge.isEmpty()) {
            views.setViewVisibility(R.id.widget_item_badge_frame, View.GONE);
        } else {
            views.setViewVisibility(R.id.widget_item_badge_frame, View.VISIBLE);
            views.setTextViewText(R.id.widget_item_badge, badge);
            views.setInt(R.id.widget_item_badge_bg, "setColorFilter", inkBadge ? theme.primary : theme.washStrong);
            views.setTextColor(R.id.widget_item_badge, inkBadge ? theme.onPrimary : theme.onSurfaceVariant);
        }

        SubjectIconHelper.bind(context, views, item, theme.primary);
        return views;
    }

    /** Fila con los campos que manda la app tal cual (title, timeOrDate, details, badge, isToday). */
    static RemoteViews buildFromItem(Context context, JSONObject item, WidgetThemeHelper.ThemeColors theme, String fallbackTitle) {
        return build(
                context,
                item,
                theme,
                item.optString("title", fallbackTitle),
                item.optString("timeOrDate", ""),
                item.optString("details", ""),
                item.optString("badge", ""),
                item.optBoolean("isToday", false)
        );
    }

    /** Al tocar la fila: abre la app en la sección (type) y con el elemento (id) indicados. */
    static void setClick(RemoteViews views, String type, String id) {
        Intent fillInIntent = new Intent();
        fillInIntent.putExtra(WidgetOpenTarget.EXTRA_TYPE, type);
        if (id != null && !id.isEmpty()) fillInIntent.putExtra(WidgetOpenTarget.EXTRA_ID, id);
        views.setOnClickFillInIntent(R.id.widget_item_container, fillInIntent);
    }
}
