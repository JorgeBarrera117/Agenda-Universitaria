package com.agenda.universitaria;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

/**
 * Abrir la app desde un widget en una sección concreta (Horario, Apuntes, Agenda o Estudio) y,
 * si se tocó una fila, con ese elemento. El intent va directo a MainActivity (no a un receptor que
 * después abre la actividad: Android 10+ bloquea abrir actividades desde segundo plano). Lo
 * entrega a la app WidgetBridgePlugin con el evento «widgetOpen».
 *
 * Sin URI de datos (Capacitor lo leería como enlace): cada PendingIntent se distingue por su
 * requestCode, único por widget y botón (ver requestCode()).
 */
final class WidgetOpenTarget {
    static final String EXTRA_TYPE = "widget_target_type";
    static final String EXTRA_ID = "widget_target_id";

    static final String SCHEDULE = "schedule";
    static final String NOTES = "notes";
    static final String AGENDA = "agenda";
    static final String STUDY = "study";

    private WidgetOpenTarget() {}

    private static Intent baseIntent(Context context) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return intent;
    }

    /** Abre la app en esa sección (botón de abrir y cabecera de cada widget). */
    static PendingIntent section(Context context, String type, int requestCode) {
        Intent intent = baseIntent(context);
        intent.putExtra(EXTRA_TYPE, type);
        return PendingIntent.getActivity(context, requestCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /**
     * Plantilla para las filas de una lista: cada fila completa la sección y el elemento con
     * setOnClickFillInIntent (por eso es mutable).
     */
    static PendingIntent listTemplate(Context context, int requestCode) {
        Intent intent = baseIntent(context);
        return PendingIntent.getActivity(context, requestCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
    }

    /**
     * requestCode único: cada tipo de widget tiene su bloque (0 Horario y apuntes, 1 Horario por día,
     * 2 Agenda, 3 Pomodoro) y cada botón su número dentro del widget.
     */
    static int requestCode(int widgetKind, int appWidgetId, int slot) {
        return 50_000_000 + widgetKind * 10_000_000 + (appWidgetId % 100_000) * 50 + slot;
    }

    static boolean isKnownType(String type) {
        return SCHEDULE.equals(type) || NOTES.equals(type) || AGENDA.equals(type) || STUDY.equals(type);
    }
}
