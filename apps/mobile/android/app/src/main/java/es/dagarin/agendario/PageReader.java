package es.dagarin.agendario;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Bitmap;
import android.os.Handler;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.util.regex.Pattern;
import org.json.JSONObject;
import org.json.JSONTokener;

/**
 * Lee la ficha de un producto de Amazon en un navegador oculto del propio móvil. Amazon suele dar al
 * servidor una página de bloqueo o sin precio; al móvil le da la normal. No se expone nada de la app a
 * esa página (sin interfaces de JavaScript, sin archivos) y el navegador se destruye al terminar.
 */
class PageReader {
    private static final Pattern AMAZON = Pattern.compile("(^|\\.)(amazon\\.(com|[a-z]{2}|com\\.[a-z]{2}|co\\.[a-z]{2})|amzn\\.(eu|to|com|asia|in)|a\\.co)$");
    private static final long TIMEOUT_MS = 15000;
    private static final long EVERY_MS = 600;

    static boolean isAmazon(String host) {
        return host != null && AMAZON.matcher(host.toLowerCase()).find();
    }

    /** Precio de la opción elegida (caja de compra, nunca el tachado), foto principal y título. */
    private static final String SCRIPT = "(function(){"
        + "function q(s){return document.querySelector(s)}"
        + "function txt(e){return e?(e.textContent||'').trim():''}"
        + "var price='';"
        + "var boxes=['#corePriceDisplay_desktop_feature_div .priceToPay','#corePriceDisplay_mobile_feature_div .priceToPay',"
        + "'#corePrice_feature_div .priceToPay','#corePrice_mobile_feature_div .priceToPay','#apex_desktop .priceToPay',"
        + "'#corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price)','#corePriceDisplay_mobile_feature_div .a-price:not(.a-text-price)',"
        + "'#corePrice_feature_div .a-price:not(.a-text-price)','#corePrice_mobile_feature_div .a-price:not(.a-text-price)',"
        + "'#apex_desktop .a-price:not(.a-text-price)','.priceToPay'];"
        + "for(var i=0;i<boxes.length&&!price;i++){var b=q(boxes[i]);if(!b)continue;"
        + "var o=txt(b.querySelector('.a-offscreen'));if(/[0-9]/.test(o)){price=o;break}"
        + "var w=txt(b.querySelector('.a-price-whole')).replace(/[^0-9]/g,'');"
        + "if(w){var f=txt(b.querySelector('.a-price-fraction')).replace(/[^0-9]/g,'');price=w+','+(f||'00')}}"
        + "var old=['#price_inside_buybox','#newBuyBoxPrice','#priceblock_ourprice','#priceblock_dealprice','#kindle-price'];"
        + "for(var j=0;j<old.length&&!price;j++){var t=txt(q(old[j]));if(/[0-9]/.test(t))price=t}"
        + "if(!price){var h=q('#twister-plus-price-data-price,#attach-base-product-price');if(h&&h.value)price=String(h.value)}"
        + "var img='';"
        + "var m=q('#landingImage')||q('#imgTagWrapperId img')||q('#main-image')||q('#imgBlkFront')||q('#ebooksImgBlkFront')||q('#image-block img');"
        + "if(m){img=m.getAttribute('data-old-hires')||'';"
        + "if(!img){try{var d=JSON.parse(m.getAttribute('data-a-dynamic-image')||'{}'),best=0;for(var k in d){if(d[k][0]>best){best=d[k][0];img=k}}}catch(e){}}"
        + "if(!img)img=m.getAttribute('data-a-hires')||m.src||''}"
        + "if(img.indexOf('https://')!==0)img='';"
        + "img=img.replace(/\\/images\\/W\\/[^\\/]+\\/images\\//,'/images/').replace(/(\\/images\\/I\\/[^.\\/]+)\\._[^\\/]*_\\.(jpg|jpeg|png)$/,'$1._AC_SL1500_.$2');"
        + "var title=txt(q('#productTitle'))||txt(q('#title'));"
        + "return JSON.stringify({title:title,price:price,image:img})})()";

    private final Activity activity;
    private final PluginCall call;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private WebView web;
    private boolean done = false;
    private long start;
    private JSONObject last = new JSONObject();
    private int complete = 0;

    PageReader(Activity activity, PluginCall call) {
        this.activity = activity;
        this.call = call;
    }

    @SuppressLint("SetJavaScriptEnabled")
    void read(String url) {
        try {
            web = new WebView(activity);
            WebSettings s = web.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setAllowFileAccess(false);
            s.setAllowContentAccess(false);
            // Sin la marca «wv», Amazon da la misma página que al navegador del móvil
            s.setUserAgentString(s.getUserAgentString().replace("; wv", ""));
            web.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    // Solo páginas web: nada de abrir otras apps desde aquí
                    String scheme = request.getUrl().getScheme();
                    return !"https".equals(scheme);
                }

                @Override
                public void onPageStarted(WebView view, String u, Bitmap favicon) {
                    complete = 0;
                }
            });
            // Fuera de la pantalla: no se ve ni recibe toques
            ViewGroup.LayoutParams lp = new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
            web.setTranslationX(activity.getResources().getDisplayMetrics().widthPixels * 3f);
            web.setImportantForAccessibility(android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
            web.setFocusable(false);
            activity.addContentView(web, lp);
            start = System.currentTimeMillis();
            web.loadUrl(url);
            handler.postDelayed(this::poll, EVERY_MS);
            handler.postDelayed(this::finish, TIMEOUT_MS + 1000);
        } catch (Exception e) {
            finish();
        }
    }

    private void poll() {
        if (done) return;
        web.evaluateJavascript(SCRIPT, (value) -> {
            if (done) return;
            try {
                Object inner = new JSONTokener(value).nextValue();
                if (inner instanceof String) {
                    JSONObject o = new JSONObject((String) inner);
                    boolean price = !o.optString("price").isEmpty();
                    boolean image = !o.optString("image").isEmpty();
                    if (price || image || !o.optString("title").isEmpty()) last = o;
                    // Con precio y foto, se espera una vuelta más por si la página aún los está cambiando
                    if (price && image && ++complete >= 2) { finish(); return; }
                }
            } catch (Exception ignored) {
                // página a medio cargar
            }
            if (System.currentTimeMillis() - start >= TIMEOUT_MS) finish();
            else handler.postDelayed(this::poll, EVERY_MS);
        });
    }

    private void finish() {
        if (done) return;
        done = true;
        handler.removeCallbacksAndMessages(null);
        JSObject ret = new JSObject();
        ret.put("title", last.optString("title"));
        ret.put("price", last.optString("price"));
        ret.put("image", last.optString("image"));
        if (web != null) {
            web.stopLoading();
            if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        call.resolve(ret);
    }
}
