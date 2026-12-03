package com.agenda.universitaria.campus;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Puente de la revisión del campus con la app cerrada (CampusSyncWorker). La app le pasa el
 * enlace, lo que ya conoce y los nombres de las materias; tocar un aviso le devuelve el UID.
 */
@CapacitorPlugin(name = "CampusSync")
public class CampusSyncPlugin extends Plugin {
    @Override
    public void load() {
        // La app se abrió tocando un aviso (estaba cerrada)
        if (getActivity() != null) deliverTap(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        deliverTap(intent);
    }

    private void deliverTap(Intent intent) {
        if (intent == null || !CampusSyncWorker.ACTION_OPEN.equals(intent.getAction())) return;
        JSObject data = new JSObject();
        String uid = intent.getStringExtra(CampusSyncWorker.EXTRA_UID);
        if (uid != null) data.put("uid", uid);
        // Se usa una sola vez (al girar la pantalla no se repite)
        intent.setAction(null);
        intent.removeExtra(CampusSyncWorker.EXTRA_UID);
        notifyListeners("campusNotificationTap", data, true);
    }

    /**
     * url: enlace de exportación (null = quitar la revisión y lo guardado). knownUids: lo que la app
     * ya importó. ignoredCourses: cursos ignorados. courseNames: código → materia. notify: avisos.
     */
    @PluginMethod
    public void configure(PluginCall call) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(CampusSyncWorker.PREFS, Context.MODE_PRIVATE);
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://") || url.length() > 2000) {
            prefs.edit().clear().apply();
            CampusSyncWorker.schedule(context, false);
            call.resolve();
            return;
        }
        try {
            JSArray known = call.getArray("knownUids", new JSArray());
            JSArray ignored = call.getArray("ignoredCourses", new JSArray());
            JSObject names = call.getObject("courseNames", new JSObject());
            // Lo que ya avisó el teléfono y la app aún no importó se conserva
            java.util.Set<String> merged = CampusSyncWorker.readSet(prefs, "known");
            for (int i = 0; i < known.length(); i++) merged.add(known.getString(i));
            prefs.edit()
                .putString("url", url)
                .putString("known", new JSONArray(merged).toString())
                .putString("ignored", ignored.toString())
                .putString("names", names == null ? "{}" : new JSONObject(names.toString()).toString())
                .putBoolean("notify", Boolean.TRUE.equals(call.getBoolean("notify", true)))
                .apply();
            CampusSyncWorker.schedule(context, true);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo programar la revisión del campus");
        }
    }

    /** Hace una revisión ya, en segundo plano. */
    @PluginMethod
    public void checkNow(PluginCall call) {
        CampusSyncWorker.runOnce(getContext());
        call.resolve();
    }
}
