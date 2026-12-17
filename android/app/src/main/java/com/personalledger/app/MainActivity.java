package com.personalledger.app;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final long BACK_PRESS_INTERVAL_MS = 2000L;
    private long lastBackPressTime = 0L;
    private Toast exitToast;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                    if (webView != null && webView.canGoBack()) {
                        webView.goBack();
                        return;
                    }

                    long now = SystemClock.elapsedRealtime();
                    if (now - lastBackPressTime <= BACK_PRESS_INTERVAL_MS) {
                        if (exitToast != null) {
                            exitToast.cancel();
                        }
                        finish();
                        return;
                    }

                    lastBackPressTime = now;
                    if (exitToast != null) {
                        exitToast.cancel();
                    }
                    exitToast = Toast.makeText(
                        MainActivity.this,
                        "Press back again to exit",
                        Toast.LENGTH_SHORT
                    );
                    exitToast.show();
                }
            }
        );
    }
}
