package com.agenda.universitaria;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

/**
 * Pinta una fila de widget_list_item.xml con el trato de las tarjetas de la app (ADR 039). La
 * comparten los widgets de Horario y apuntes, Horario por día y Agenda: aguada de fondo, ícono de la
 * materia en su cuadro redondeado, hora en la tinta del apartado, insignia en chip teñido con el
 * color de la materia (en el color del apartado si es de hoy o urgente) y el detalle con su ícono.
 */
final class WidgetRowBinder {

    private WidgetRowBinder() {}

    /** Ícono del detalle: ninguno (0), reloj o lugar. */
    static final int DETAIL_NONE = 0;
    static final int DETAIL_TIME = R.drawable.ic_widget_clock;
    static final int DETAIL_PLACE = R.drawable.ic_widget_map_pin;

    static RemoteViews build(Context context, JSONObject item, WidgetThemeHelper.ThemeColors theme, int area,
                             String title, String timeOrDate, String details, String badge, boolean inkBadge, int detailIcon) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_list_item);

        views.setInt(R.id.widget_item_bg_view, "setColorFilter", theme.wash);

        views.setTextViewText(R.id.widget_item_title, title);
        views.setTextColor(R.id.widget_item_title, theme.onSurface);

        views.setTextViewText(R.id.widget_item_time_or_date, timeOrDate);
        views.setTextColor(R.id.widget_item_time_or_date, theme.inkOf(area));
        views.setViewVisibility(R.id.widget_item_time_or_date, timeOrDate == null || timeOrDate.isEmpty() ? View.GONE : View.VISIBLE);

        views.setTextViewText(R.id.widget_item_details, details);
        views.setTextColor(R.id.widget_item_details, theme.onSurfaceVariant);
        if (detailIcon == DETAIL_NONE || details == null || details.isEmpty()) {
            views.setViewVisibility(R.id.widget_item_detail_icon, View.GONE);
        } else {
            views.setViewVisibility(R.id.widget_item_detail_icon, View.VISIBLE);
            views.setImageViewResource(R.id.widget_item_detail_icon, detailIcon);
            views.setInt(R.id.widget_item_detail_icon, "setColorFilter", theme.onSurfaceVariant);
        }

        if (badge == null || badge.isEmpty()) {
            views.setViewVisibility(R.id.widget_item_badge_frame, View.GONE);
        } else {
            views.setViewVisibility(R.id.widget_item_badge_frame, View.VISIBLE);
            views.setTextViewText(R.id.widget_item_badge, badge);
            int[] chip = inkBadge ? new int[] { area, theme.headerInk } : theme.chipOf(subjectColor(item, area));
            views.setInt(R.id.widget_item_badge_bg, "setColorFilter", chip[0]);
            views.setTextColor(R.id.widget_item_badge, chip[1]);
        }

        SubjectIconHelper.bind(context, views, item, area);
        return views;
    }

    private static int subjectColor(JSONObject item, int fallback) {
        try {
            return android.graphics.Color.parseColor(item.optString("color", ""));
        } catch (Exception e) {
            return fallback;
        }
    }

    /** Fila con los campos que manda la app tal cual (title, timeOrDate, details, badge, isToday). */
    static RemoteViews buildFromItem(Context context, JSONObject item, WidgetThemeHelper.ThemeColors theme, int area, String fallbackTitle) {
        return build(
                context,
                item,
                theme,
                area,
                item.optString("title", fallbackTitle),
                item.optString("timeOrDate", ""),
                item.optString("details", ""),
                item.optString("badge", ""),
                item.optBoolean("isToday", false),
                DETAIL_NONE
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
