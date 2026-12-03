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
 * (CampusBrowserActivity) para que el estudiante inicie sesión allí. En cada página del campus
 * la pantalla ejecuta el lector que le da la app (electron/campusPageScripts.cjs) y espera su
 * resultado por su cuenta: mientras está abierta, Android duerme la ventana de la app.
 *
 * La contraseña se escribe en la página del campus: este código no la lee ni la guarda.
 */
@CapacitorPlugin(name = "CampusBrowser")
public class CampusBrowserPlugin extends Plugin {
    private static WeakReference<CampusBrowserPlugin> instance = new WeakReference<>(null);
    /** Lo que la pantalla necesita al crearse (una sola pantalla a la vez). */
    static String pendingBase;
    static String pendingScript;
    static String pendingBusyText;

    @Override
    public void load() {
        instance = new WeakReference<>(this);
    }

    /** Lo usa la pantalla para avisar a la app: "result" (con value), "failed" o "closed". */
    static void emit(String type, String value) {
        CampusBrowserPlugin plugin = instance.get();
        if (plugin == null) return;
        JSObject data = new JSObject();
        data.put("type", type);
        if (value != null) data.put("value", value);
        // Se guarda hasta que la app despierte si en ese momento no está escuchando
        plugin.notifyListeners("campusBrowser", data, true);
    }

    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        String base = call.getString("base");
        String script = call.getString("script");
        if (url == null || base == null || script == null || !base.startsWith("https://") || !url.startsWith(base) || url.length() > 500) {
            call.reject("La dirección del campus no es válida.");
            return;
        }
        if (CampusBrowserActivity.current() != null) {
            call.reject("Ya hay una ventana del campus abierta.");
            return;
        }
        pendingBase = base;
        pendingScript = script;
        pendingBusyText = call.getString("busyText", "");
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
    public void close(PluginCall call) {
        CampusBrowserActivity screen = CampusBrowserActivity.current();
        if (screen != null) screen.closeAndClean(call.getString("url"));
        call.resolve();
    }
}
