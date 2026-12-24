package com.tsaritsa.chess;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Collections;

/**
 * Обвивка около играта. Показва по-новото от двете: вградения файл или изтегленото обновяване.
 * Ако изтеглена версия не тръгне, следващото пускане се връща към вградената.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int SHELL = 1;

    private WebView web;
    private SharedPreferences prefs;
    private volatile String insets = "0,0,0,0";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("update", MODE_PRIVATE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        open();
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#F0B9AC"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new Client());
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#F0B9AC"));
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        root.setOnApplyWindowInsetsListener((v, in) -> { onInsets(v, in); return in; });
        setContentView(root);
        immersive();
        web.loadUrl(HOME);
    }

    // ---------- Коя версия се пуска ----------
    private File updateFile() { return new File(new File(getFilesDir(), "update"), "game.html"); }

    private InputStream page() throws IOException {
        File f = updateFile();
        int code = prefs.getInt("code", 0);
        if (f.exists() && code > BuildConfig.VERSION_CODE) {
            // Две пускания без сигнал „тръгнах“ означават повредена версия
            int tries = prefs.getInt("tries", 0);
            if (tries < 2) {
                prefs.edit().putInt("tries", tries + 1).commit();
                return new FileInputStream(f);
            }
        }
        if (f.exists()) {
            f.delete();
            prefs.edit().remove("code").remove("tries").commit();
        }
        return getAssets().open("tsaritsa.html");
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            if ("/index.html".equals(u.getPath())) {
                try {
                    return new WebResourceResponse("text/html", "utf-8", 200, "OK",
                            Collections.singletonMap("Cache-Control", "no-store"), page());
                } catch (IOException e) { /* долу се връща празен отговор */ }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (HOST.equals(u.getHost())) return false;
            if ("https".equals(u.getScheme())) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* няма браузър */ }
            }
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            v.destroy();
            web = null;
            open();
            return true;
        }
    }

    // ---------- Връзка с играта ----------
    private class Bridge {
        @JavascriptInterface public int shell() { return SHELL; }

        /** Горе, дясно, долу, ляво в CSS пиксели. */
        @JavascriptInterface public String insets() { return insets; }

        @JavascriptInterface public void bootOk() { prefs.edit().putInt("tries", 0).apply(); }

        @JavascriptInterface public void vibrate(int ms) {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            long t = Math.max(1, Math.min(200, ms));
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(t, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(t);
        }

        /** Записва новата версия. Връща празен низ при успех или текст за грешката. */
        @JavascriptInterface public String saveUpdate(String html, int code, String sha256) {
            try {
                byte[] b = html.getBytes(StandardCharsets.UTF_8);
                StringBuilder h = new StringBuilder();
                for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) h.append(String.format("%02x", x & 0xff));
                if (!h.toString().equals(sha256)) return "Файлът пристигна непълен";
                if (code <= BuildConfig.VERSION_CODE) return "Тази версия вече е инсталирана";
                File f = updateFile(), t = new File(f.getPath() + ".new");
                File dir = f.getParentFile();
                if (dir != null && !dir.isDirectory() && !dir.mkdirs()) return "Няма място на телефона";
                try (FileOutputStream o = new FileOutputStream(t)) { o.write(b); o.getFD().sync(); }
                if (!t.renameTo(f)) return "Файлът не можа да се запише";
                prefs.edit().putInt("code", code).putInt("tries", 0).commit();
                return "";
            } catch (Exception e) {
                return "Файлът не можа да се запише";
            }
        }

        @JavascriptInterface public void restart() { runOnUiThread(() -> { if (web != null) web.loadUrl(HOME); }); }
    }

    // ---------- Екран ----------
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    /** Пази мястото около камерата и вдига играта над клавиатурата. */
    private void onInsets(View v, WindowInsets in) {
        if (Build.VERSION.SDK_INT >= 28) {
            DisplayCutout c = in.getDisplayCutout();
            float d = getResources().getDisplayMetrics().density;
            insets = c == null ? "0,0,0,0" : Math.round(c.getSafeInsetTop() / d) + "," + Math.round(c.getSafeInsetRight() / d)
                    + "," + Math.round(c.getSafeInsetBottom() / d) + "," + Math.round(c.getSafeInsetLeft() / d);
            if (web != null) web.evaluateJavascript("window.onAndroidInsets && window.onAndroidInsets()", null);
        }
        if (Build.VERSION.SDK_INT >= 30) v.setPadding(0, 0, 0, in.getInsets(WindowInsets.Type.ime()).bottom);
    }

    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) immersive(); }

    @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }

    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

    @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } super.onDestroy(); }

    @Override public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("!!(window.onAndroidBack && window.onAndroidBack())", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
    }
}
