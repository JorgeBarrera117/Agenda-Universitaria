package com.agenda.universitaria;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.view.View;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Color de las franjas de la barra de estado (arriba, la hora y la batería) y de la barra de
 * navegación (abajo). Desde Android 15 el sistema ignora setStatusBarColor: esas franjas muestran el
 * fondo de la ventana, que era gris. La web manda el color de su barra de arriba y de lo que toca el
 * borde de abajo; aquí se pinta el fondo de la ventana con esos dos colores (la mitad de arriba con
 * uno y la de abajo con el otro: el WebView tapa el centro) y se eligen íconos claros u oscuros.
 */
@CapacitorPlugin(name = "SystemBarColors")
public class SystemBarColorsPlugin extends Plugin {

    @PluginMethod
    public void setColors(PluginCall call) {
        final Integer top = parse(call.getString("top"));
        final Integer bottom = parse(call.getString("bottom"));
        if (top == null || bottom == null) {
            call.reject("Colores no válidos");
            return;
        }
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            View decor = window.getDecorView();
            decor.setBackground(new SplitColorDrawable(top, bottom));
            // Android 14 y anteriores todavía respetan estos colores
            if (Build.VERSION.SDK_INT < 35) {
                window.setStatusBarColor(top);
                window.setNavigationBarColor(bottom);
            }
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decor);
            controller.setAppearanceLightStatusBars(isLight(top));
            controller.setAppearanceLightNavigationBars(isLight(bottom));
            call.resolve();
        });
    }

    /** Solo «#RRGGBB»: lo que manda la web, sin transparencia. */
    private static Integer parse(String hex) {
        if (hex == null || !hex.matches("^#[0-9a-fA-F]{6}$")) return null;
        return Color.parseColor(hex);
    }

    /** Fondo claro → íconos oscuros (luminancia relativa aproximada). */
    private static boolean isLight(int color) {
        double luminance = (0.299 * Color.red(color) + 0.587 * Color.green(color) + 0.114 * Color.blue(color)) / 255.0;
        return luminance > 0.6;
    }

    /** Mitad de arriba de un color y mitad de abajo de otro. */
    private static final class SplitColorDrawable extends Drawable {
        private final Paint topPaint = new Paint();
        private final Paint bottomPaint = new Paint();

        SplitColorDrawable(int top, int bottom) {
            topPaint.setColor(top);
            bottomPaint.setColor(bottom);
        }

        @Override
        public void draw(Canvas canvas) {
            Rect b = getBounds();
            int middle = b.top + b.height() / 2;
            canvas.drawRect(b.left, b.top, b.right, middle, topPaint);
            canvas.drawRect(b.left, middle, b.right, b.bottom, bottomPaint);
        }

        @Override
        public void setAlpha(int alpha) {}

        @Override
        public void setColorFilter(ColorFilter colorFilter) {}

        @Override
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }
    }
}
