package test.menu.lab;
import android.app.Activity; import android.os.Bundle; import android.webkit.*;
// 인스타·카톡처럼 앱 안에서 웹을 여는 화면을 흉내 낸다(시스템 WebView + 위 제목 줄 + 뒤로가기)
public class Main extends Activity { WebView w;
  protected void onCreate(Bundle b) { super.onCreate(b); setTitle("In-app browser"); WebView.setWebContentsDebuggingEnabled(true); w = new WebView(this);
    WebSettings s = w.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(!getIntent().getBooleanExtra("nostore", false)); s.setUseWideViewPort(true); s.setLoadWithOverviewMode(true);
    float f = getResources().getConfiguration().fontScale; if (f != 1f) s.setTextZoom((int) (f * 100));
    w.setFitsSystemWindows(true); w.setWebViewClient(new WebViewClient()); w.setWebChromeClient(new WebChromeClient()); setContentView(w); w.loadUrl(getIntent().getDataString()); }
  public void onBackPressed() { if (w.canGoBack()) w.goBack(); else super.onBackPressed(); } }
