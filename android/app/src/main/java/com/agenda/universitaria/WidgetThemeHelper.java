package com.agenda.universitaria;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;

import androidx.core.graphics.ColorUtils;

import org.json.JSONObject;

public class WidgetThemeHelper {

    public static class ThemeColors {
        public boolean isDark = true;
        public int primary = 0xFF2563EB;
        public int onPrimary = 0xFFFFFFFF;
        public int primaryContainer = 0xFF3B82F6;
        public int onPrimaryContainer = 0xFFFFFFFF;
        public int secondaryContainer = 0xFF1E293B;
        public int onSecondaryContainer = 0xFFCBD5E1;
        public int surface = 0xFF0F172A;
        public int cardBg = 0xFF1E293B;
        public int surfaceContainer = 0xFF1E293B;
        public int surfaceContainerHigh = 0xFF334155;
        public int onSurface = 0xFFFFFFFF;
        public int onSurfaceVariant = 0xFF94A3B8;
        public int outline = 0xFF334155;

        /* Papel y tinta (ADR 021, decisión 59): derivados del tema, igual que el estilo «Suave» */
        /** Papel del widget: la tarjeta suave de la app (en claro, el color de tarjeta aclarado). */
        public int paper = 0xFF1E293B;
        /** Aguada: un velo de tinta sobre el papel para filas y botones no elegidos. */
        public int wash = 0xFF273449;
        /** Aguada un poco más marcada (insignias de días que no son hoy). */
        public int washStrong = 0xFF334155;

        /* Cabeceras profundas (ADR 039): el color de cada apartado según el perfil de colores */
        public int schedule = 0xFF7D2E46;
        public int agenda = 0xFF2F5E48;
        public int notes = 0xFF8A4A2B;
        public int study = 0xFF553C6B;
        /** Tinta clara de las cabeceras profundas y su versión tenue. */
        public final int headerInk = 0xFFF6F2EA;
        public final int headerInkMuted = 0xCCF6F2EA;

        /** El color de un apartado como tinta sobre el papel (más claro en oscuro). */
        public int inkOf(int area) {
            return isDark ? blend(0xFFFFFFFF, area, 0.3f) : area;
        }

        /** Chip teñido con el color de la materia: {fondo, texto} (como las tarjetas de la Agenda). */
        public int[] chipOf(int base) {
            float[] hsl = new float[3];
            ColorUtils.colorToHSL(base, hsl);
            float h = hsl[0], s = hsl[1];
            if (isDark) {
                return new int[] { ColorUtils.HSLToColor(new float[] { h, Math.min(s, 0.45f), 0.24f }), ColorUtils.HSLToColor(new float[] { h, Math.min(s, 0.6f), 0.86f }) };
            }
            return new int[] { ColorUtils.HSLToColor(new float[] { h, Math.min(s, 0.6f), 0.92f }), ColorUtils.HSLToColor(new float[] { h, Math.min(s, 0.7f), 0.27f }) };
        }
    }

    public static ThemeColors getThemeColors(Context context) {
        ThemeColors colors = new ThemeColors();
        try {
            SharedPreferences prefs = context.getSharedPreferences(AgendaWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            String rawJson = prefs.getString("widget_data", null);
            if (rawJson != null && !rawJson.isEmpty()) {
                JSONObject root = new JSONObject(rawJson);
                JSONObject themeObj = root.optJSONObject("theme");
                if (themeObj != null) {
                    colors.isDark = themeObj.optBoolean("isDark", true);
                    colors.primary = parseColorSafe(themeObj.optString("primary"), colors.primary);
                    colors.onPrimary = parseColorSafe(themeObj.optString("onPrimary"), colors.onPrimary);
                    colors.primaryContainer = parseColorSafe(themeObj.optString("primaryContainer"), colors.primaryContainer);
                    colors.onPrimaryContainer = parseColorSafe(themeObj.optString("onPrimaryContainer"), colors.onPrimaryContainer);
                    colors.secondaryContainer = parseColorSafe(themeObj.optString("secondaryContainer"), colors.secondaryContainer);
                    colors.onSecondaryContainer = parseColorSafe(themeObj.optString("onSecondaryContainer"), colors.onSecondaryContainer);
                    colors.surface = parseColorSafe(themeObj.optString("surface"), colors.surface);
                    colors.cardBg = parseColorSafe(themeObj.optString("cardBg"), colors.cardBg);
                    colors.surfaceContainer = parseColorSafe(themeObj.optString("surfaceContainer"), colors.surfaceContainer);
                    colors.surfaceContainerHigh = parseColorSafe(themeObj.optString("surfaceContainerHigh"), colors.surfaceContainerHigh);
                    colors.onSurface = parseColorSafe(themeObj.optString("onSurface"), colors.onSurface);
                    colors.onSurfaceVariant = parseColorSafe(themeObj.optString("onSurfaceVariant"), colors.onSurfaceVariant);
                    colors.outline = parseColorSafe(themeObj.optString("outline"), colors.outline);
                    colors.schedule = parseColorSafe(themeObj.optString("areaSchedule"), colors.schedule);
                    colors.agenda = parseColorSafe(themeObj.optString("areaAgenda"), colors.agenda);
                    colors.notes = parseColorSafe(themeObj.optString("areaNotes"), colors.notes);
                    colors.study = parseColorSafe(themeObj.optString("areaStudy"), colors.study);
                }
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        derivePaper(colors);
        return colors;
    }

    /**
     * Papel y aguadas: en claro, el papel es la tarjeta mezclada con blanco (30 % de color, como
     * `--folder-fill` del estilo Suave); en oscuro, la tarjeta tal cual. Las aguadas son el texto
     * del tema sobre ese papel con poca opacidad, así siguen a cualquier paleta.
     */
    private static void derivePaper(ThemeColors colors) {
        colors.paper = colors.isDark ? colors.cardBg : blend(colors.cardBg, 0xFFFFFFFF, 0.30f);
        colors.wash = blend(colors.onSurface, colors.paper, colors.isDark ? 0.08f : 0.055f);
        colors.washStrong = blend(colors.onSurface, colors.paper, colors.isDark ? 0.14f : 0.10f);
        // En oscuro, las cabeceras un poco más claras para separarse del papel (areaDeepFill)
        if (colors.isDark) {
            colors.schedule = blend(0xFFFFFFFF, colors.schedule, 0.06f);
            colors.agenda = blend(0xFFFFFFFF, colors.agenda, 0.06f);
            colors.notes = blend(0xFFFFFFFF, colors.notes, 0.06f);
            colors.study = blend(0xFFFFFFFF, colors.study, 0.06f);
        }
    }

    /** Mezcla `top` sobre `bottom` con la proporción `amount` (0 = solo bottom, 1 = solo top). */
    static int blend(int top, int bottom, float amount) {
        float a = Math.max(0f, Math.min(1f, amount));
        int r = Math.round(Color.red(top) * a + Color.red(bottom) * (1 - a));
        int g = Math.round(Color.green(top) * a + Color.green(bottom) * (1 - a));
        int b = Math.round(Color.blue(top) * a + Color.blue(bottom) * (1 - a));
        return Color.rgb(r, g, b);
    }

    private static int parseColorSafe(String hex, int fallback) {
        if (hex == null || hex.trim().isEmpty()) return fallback;
        try {
            return Color.parseColor(hex.trim());
        } catch (Exception e) {
            return fallback;
        }
    }
}
