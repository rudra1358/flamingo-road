package game.flamingoroad;

import android.app.Activity;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.util.Map;

/**
 * The whole app: one WebView (a browser without address bar) that fills the screen and shows the game.
 *
 * <p>JavaScript modules need a real address, not a file. So the page is opened at https://appassets.androidplatform.net,
 * an address that Google keeps free for this. Nothing is loaded from there: Files catches every request and answers
 * with a file from inside the app.
 */
public class MainActivity extends Activity {
    private static final String TAG = "FlamingoRoad";
    private static final String HOME = "https://appassets.androidplatform.net/";
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html", "js", "text/javascript", "css", "text/css",
            "webp", "image/webp", "png", "image/png", "woff2", "font/woff2");

    // On the title the back button leaves the game. Everywhere else it does the same as Esc on a computer
    private static final String BACK = "(() => { const g = window.game, mode = g ? g.now().mode : 'load';"
            + "if (mode === 'load' || (mode === 'title' && !g.menus.at)) return 'leave';"
            + "if (mode === 'over') g.home();"
            + "else dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); return ''; })()";

    private WebView page;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        page = new WebView(this);
        page.setBackgroundColor(getColor(R.color.ink));
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true); // localStorage: here the game keeps the progress
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setTextZoom(100); // big letters in the settings of the phone would break the boards
        page.setWebViewClient(new Files());
        page.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                boolean bad = m.messageLevel() == ConsoleMessage.MessageLevel.ERROR;
                Log.println(bad ? Log.ERROR : Log.INFO, TAG, m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        setContentView(page);
        page.loadUrl(HOME + "index.html");
    }

    private class Files extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (!request.getUrl().toString().startsWith(HOME)) return null;
            String name = request.getUrl().getPath().substring(1);
            String type = TYPES.get(name.substring(name.lastIndexOf('.') + 1));
            try {
                return new WebResourceResponse(type, null, getAssets().open("game/" + name));
            } catch (IOException e) {
                Log.w(TAG, "not in the app: " + name);
                return new WebResourceResponse("text/plain", null, 404, "Not found", Map.of(), null);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !request.getUrl().toString().startsWith(HOME); // the game never leaves its own page
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            Log.i(TAG, "page loaded");
        }

        // The phone needed the memory and has ended the page. The progress is saved, so just begin again
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            Log.e(TAG, "the page was ended");
            view.destroy();
            page = null;
            recreate();
            return true;
        }
    }

    @Override
    @SuppressWarnings("deprecation") // the new way exists only since Android 11
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (!focus) return;
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    // the page notices this: it pauses the ride and saves
    @Override
    protected void onPause() {
        if (page != null) page.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (page != null) page.onResume();
    }

    @Override
    protected void onDestroy() {
        if (page != null) page.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (page == null) return;
        page.evaluateJavascript(BACK, answer -> {
            if ("\"leave\"".equals(answer)) moveTaskToBack(true);
        });
    }
}
