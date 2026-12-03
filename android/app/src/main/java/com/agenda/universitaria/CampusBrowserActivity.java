package com.agenda.universitaria;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import java.lang.ref.WeakReference;
import org.json.JSONObject;
import org.json.JSONTokener;

/**
 * Pantalla con la página del campus (ver CampusBrowserPlugin). Su WebView no tiene acceso a la
 * agenda ni puentes con ella: solo https, sin archivos locales, sin descargas ni ventanas nuevas.
 * Arriba se ve siempre el sitio real, que es donde el estudiante escribe su contraseña.
 */
public class CampusBrowserActivity extends Activity {
    static final String EXTRA_URL = "url";
    private static WeakReference<CampusBrowserActivity> active = new WeakReference<>(null);

    private WebView webView;
    private TextView hostView;
    private View busyView;
    private TextView busyText;
    private boolean closedByApp = false;
    private boolean hasLoaded = false;
    /** La página principal falló: su página de error no cuenta como cargada. */
    private boolean mainFrameFailed = false;

    /** Lectura: se ejecuta en cada página del campus y se consulta su estado (ver campusPageScripts.cjs). */
    private static final long POLL_MS = 700;
    private static final long MAX_READ_MS = 6 * 60 * 1000;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private String base;
    private String readerScript;
    private String busyMessage;
    /** Cambia con cada página: una consulta de la página anterior ya no sirve. */
    private int pageToken = 0;
    private long readingSince = 0;
    private boolean resultSent = false;

    static CampusBrowserActivity current() {
        CampusBrowserActivity screen = active.get();
        return screen != null && !screen.isFinishing() && !screen.isDestroyed() ? screen : null;
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        active = new WeakReference<>(this);
        String url = getIntent().getStringExtra(EXTRA_URL);
        base = CampusBrowserPlugin.pendingBase;
        readerScript = CampusBrowserPlugin.pendingScript;
        busyMessage = CampusBrowserPlugin.pendingBusyText;
        if (url == null || !url.startsWith("https://") || base == null || readerScript == null) {
            finish();
            return;
        }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);

        // Barra superior: el sitio real y «Cerrar»
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setBackgroundColor(Color.parseColor("#081d33"));
        bar.setPadding(dp(16), dp(8), dp(8), dp(8));
        LinearLayout titles = new LinearLayout(this);
        titles.setOrientation(LinearLayout.VERTICAL);
        TextView title = new TextView(this);
        title.setText("Inicia sesión en tu campus");
        title.setTextColor(Color.WHITE);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        hostView = new TextView(this);
        hostView.setTextColor(Color.parseColor("#c9d6e3"));
        hostView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        hostView.setText(Uri.parse(url).getHost());
        titles.addView(title);
        titles.addView(hostView);
        bar.addView(titles, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        Button close = new Button(this);
        close.setText("Cerrar");
        close.setAllCaps(false);
        close.setOnClickListener(v -> finish());
        bar.addView(close);
        root.addView(bar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        FrameLayout frame = new FrameLayout(this);
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSaveFormData(false);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Solo https: la contraseña nunca debe viajar sin cifrar
                return !"https".equalsIgnoreCase(request.getUrl().getScheme());
            }

            @Override
            public void onPageStarted(WebView view, String pageUrl, android.graphics.Bitmap favicon) {
                mainFrameFailed = false;
                pageToken++;
            }

            @Override
            public void onPageFinished(WebView view, String pageUrl) {
                if (mainFrameFailed || pageUrl == null || !pageUrl.startsWith("https://")) return;
                hasLoaded = true;
                hostView.setText(Uri.parse(pageUrl).getHost());
                if (!resultSent && (pageUrl.equals(base) || pageUrl.startsWith(base + "/"))) startReader();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                mainFrameFailed = true;
                if (!hasLoaded) CampusBrowserPlugin.emit("failed", null);
            }
        });
        frame.addView(webView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // Aviso mientras la agenda lee (tapa la página)
        LinearLayout busy = new LinearLayout(this);
        busy.setOrientation(LinearLayout.VERTICAL);
        busy.setGravity(Gravity.CENTER);
        busy.setBackgroundColor(Color.WHITE);
        busy.setClickable(true);
        busy.addView(new ProgressBar(this));
        busyText = new TextView(this);
        busyText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        busyText.setTextColor(Color.parseColor("#1a1c1e"));
        busyText.setGravity(Gravity.CENTER);
        busyText.setPadding(dp(24), dp(16), dp(24), 0);
        busy.addView(busyText);
        busy.setVisibility(View.GONE);
        busyView = busy;
        frame.addView(busy, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.addView(frame, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        // Android 15+ dibuja detrás de las barras del sistema: se dejan libres
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        setContentView(root);
        webView.loadUrl(url);
    }

    /** Empieza (o retoma) la lectura en la página actual y consulta su estado hasta que termine. */
    private void startReader() {
        final int token = pageToken;
        webView.evaluateJavascript(readerScript, ignored -> handler.postDelayed(() -> poll(token), POLL_MS));
    }

    private void poll(int token) {
        if (webView == null || resultSent || token != pageToken) return;
        webView.evaluateJavascript("JSON.stringify(window.__agendaAll||null)", value -> {
            if (webView == null || resultSent || token != pageToken) return;
            String state = "";
            String result = null;
            try {
                // evaluateJavascript devuelve JSON: aquí, un texto que a su vez es JSON
                Object outer = value == null ? null : new JSONTokener(value).nextValue();
                if (outer instanceof String) {
                    JSONObject current = new JSONObject((String) outer);
                    state = current.optString("state");
                    result = current.isNull("value") ? null : current.optString("value");
                }
            } catch (Exception ignored) {
                state = "";
            }
            if ("done".equals(state)) {
                resultSent = true;
                CampusBrowserPlugin.emit("result", result);
                return;
            }
            if ("waiting".equals(state)) {
                // Todavía sin sesión: se espera a la siguiente página
                setBusy(null);
                return;
            }
            if ("reading".equals(state)) {
                if (readingSince == 0) readingSince = System.currentTimeMillis();
                setBusy(busyMessage);
                if (System.currentTimeMillis() - readingSince > MAX_READ_MS) {
                    resultSent = true;
                    CampusBrowserPlugin.emit("result", "{\"status\":\"timeout\"}");
                    return;
                }
            }
            handler.postDelayed(() -> poll(token), POLL_MS);
        });
    }

    void evaluate(String script, ValueCallback<String> callback) {
        runOnUiThread(() -> {
            if (webView == null) {
                callback.onReceiveValue(null);
                return;
            }
            webView.evaluateJavascript(script, callback);
        });
    }

    void setBusy(String text) {
        runOnUiThread(() -> {
            if (busyView == null) return;
            busyView.setVisibility(text == null ? View.GONE : View.VISIBLE);
            busyText.setText(text == null ? "" : text);
        });
    }

    /** La app terminó: se cierra la pantalla y se borran las cookies y datos de ese campus. */
    void closeAndClean(String campusUrl) {
        runOnUiThread(() -> {
            closedByApp = true;
            // Un momento para que termine la salida del campus que la app acaba de pedir
            handler.postDelayed(() -> {
                clearCampusData(campusUrl);
                finish();
            }, 2000);
        });
    }

    private void clearCampusData(String campusUrl) {
        if (campusUrl == null) return;
        try {
            CookieManager cookies = CookieManager.getInstance();
            String all = cookies.getCookie(campusUrl);
            if (all != null) {
                for (String part : all.split(";")) {
                    String name = part.split("=", 2)[0].trim();
                    if (name.isEmpty()) continue;
                    cookies.setCookie(campusUrl, name + "=; Max-Age=0; Path=/");
                    cookies.setCookie(campusUrl, name + "=; Max-Age=0");
                }
            }
            cookies.flush();
            Uri uri = Uri.parse(campusUrl);
            WebStorage.getInstance().deleteOrigin(uri.getScheme() + "://" + uri.getAuthority());
            if (webView != null) {
                webView.clearHistory();
                webView.clearFormData();
            }
        } catch (Exception ignored) {
            // Lo importante ya pasó: la sesión se cerró en el campus antes de llegar aquí
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack() && (busyView == null || busyView.getVisibility() != View.VISIBLE)) {
            webView.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (!closedByApp) {
            // Cerrada por el estudiante: también se borra lo del campus
            String url = getIntent().getStringExtra(EXTRA_URL);
            clearCampusData(url);
            CampusBrowserPlugin.emit("closed", null);
        }
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        if (active.get() == this) active = new WeakReference<>(null);
        super.onDestroy();
    }
}
