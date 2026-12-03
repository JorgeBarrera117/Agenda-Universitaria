package com.agenda.universitaria;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;

/**
 * Campus virtual (ADR 019): abre la página del campus en una pantalla propia
 * (CampusBrowserActivity) para que el estudiante inicie sesión allí. La app ejecuta en esa página
 * las mismas funciones de lectura que la versión de Windows (electron/campusPageScripts.cjs).
 *
 * La contraseña se escribe en la página del campus: este código no la lee ni la guarda.
 */
@CapacitorPlugin(name = "CampusBrowser")
public class CampusBrowserPlugin extends Plugin {
    private static WeakReference<CampusBrowserPlugin> instance = new WeakReference<>(null);

    @Override
    public void load() {
        instance = new WeakReference<>(this);
    }

    /** Lo usa la pantalla para avisar a la app: "loaded" (con url), "failed" o "closed". */
    static void emit(String type, String url) {
        CampusBrowserPlugin plugin = instance.get();
        if (plugin == null) return;
        JSObject data = new JSObject();
        data.put("type", type);
        if (url != null) data.put("url", url);
        plugin.notifyListeners("campusBrowser", data);
    }

    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://") || url.length() > 500) {
            call.reject("La dirección del campus no es válida.");
            return;
        }
        if (CampusBrowserActivity.current() != null) {
            call.reject("Ya hay una ventana del campus abierta.");
            return;
        }
        Intent intent = new Intent(getContext(), CampusBrowserActivity.class);
        intent.putExtra(CampusBrowserActivity.EXTRA_URL, url);
        getActivity().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void evaluate(PluginCall call) {
        String script = call.getString("script");
        CampusBrowserActivity screen = CampusBrowserActivity.current();
        if (script == null || screen == null) {
            call.reject("La ventana del campus no está abierta.");
            return;
        }
        screen.evaluate(script, value -> {
            JSObject result = new JSObject();
            result.put("value", value);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void setBusy(PluginCall call) {
        CampusBrowserActivity screen = CampusBrowserActivity.current();
        if (screen != null) screen.setBusy(call.getString("text"));
        call.resolve();
    }

    @PluginMethod
    public void close(PluginCall call) {
        CampusBrowserActivity screen = CampusBrowserActivity.current();
        if (screen != null) screen.closeAndClean(call.getString("url"));
        call.resolve();
    }
}
