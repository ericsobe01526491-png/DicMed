package io.github.ericsobe01526491_png.twa;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;

/**
 * Bulle flottante DicMed : petite fenêtre affichée par-dessus l'application en cours (PDF, navigateur...).
 *  - Contenu : la page assets/bulle/bulle.html, lue DANS l'application (aucune connexion nécessaire).
 *  - Trois états : compacte (terme + définition simplifiée), développée (fiche complète), réduite (pastille ronde).
 *  - Déplaçable avec l'en-tête (ou la pastille). Position, taille, transparence et thème lus dans les préférences "dicmed_bulle".
 *  - Un nouveau mot reçu pendant que la bulle est ouverte remplace simplement le contenu.
 */
public class BubbleService extends Service {

    static final String EXTRA_MOT = "mot";
    static final String ACTION_ARRET = "io.github.ericsobe01526491_png.twa.ARRET_BULLE";
    static final String PREFS = "dicmed_bulle";

    private static final String CANAL = "bulle_dicmed";
    private static final int ID_NOTIF = 4107;
    private static final String HOTE = "appassets.androidplatform.net";

    private WindowManager wm;
    private SharedPreferences prefs;
    private LinearLayout panneau;
    private WindowManager.LayoutParams lpPanneau;
    private ImageView pastille;
    private WindowManager.LayoutParams lpPastille;
    private WebView web;
    private TextView boutonDev;
    private boolean etendu, reduit, panneauAffiche, pastilleAffichee, pageChargee, sombre;
    private String motEnAttente;
    private LinearLayout entete;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private SharedPreferences.OnSharedPreferenceChangeListener ecouteur;
    private final Runnable rappliquer = new Runnable() {
        @Override public void run() { appliquerPrefs(); }
    };
    private final Runnable autoFermeture = new Runnable() {
        @Override public void run() {
            if (prefs.getBoolean("bulle_persistante", false)) reduire(); else stopSelf();
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        // Les réglages modifiés dans la rubrique Paramètres de DicMed s'appliquent immédiatement à la bulle ouverte
        ecouteur = new SharedPreferences.OnSharedPreferenceChangeListener() {
            @Override
            public void onSharedPreferenceChanged(SharedPreferences sp, String cle) {
                boolean position = "bulle_x".equals(cle) || "bulle_y".equals(cle) || "pastille_x".equals(cle) || "pastille_y".equals(cle);
                if (position && sp.contains(cle)) return; // simple mémorisation d'un déplacement
                handler.removeCallbacks(rappliquer);
                handler.postDelayed(rappliquer, 150);
            }
        };
        prefs.registerOnSharedPreferenceChangeListener(ecouteur);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent in, int flags, int startId) {
        if (in != null && ACTION_ARRET.equals(in.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        String mot = in == null ? null : in.getStringExtra(EXTRA_MOT);
        premierPlan();
        if (!PermissionBulle.autorisee(this)) {
            ProcessTextActivity.ouvrirDicMed(this, mot);
            stopSelf();
            return START_NOT_STICKY;
        }
        try {
            // Comportement choisi dans Paramètres > Bulle DicMed > « Après une recherche »
            String apres = prefs.getString("bulle_apres", "simple");
            boolean pastilleSeule = "pastille".equals(apres);
            creerSiBesoin(!pastilleSeule);
            definirEtendu("complet".equals(apres));
            if (pastilleSeule) { if (!reduit) reduire(); }
            else if (reduit) restaurer();
            envoyer(mot);
            armerAutoFermeture();
        } catch (Exception e) {
            // Jamais de fermeture brutale : on bascule sur DicMed en plein écran
            Toast.makeText(this, "La bulle n'a pas pu s'afficher", Toast.LENGTH_SHORT).show();
            ProcessTextActivity.ouvrirDicMed(this, mot);
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    // ------------------------------------------------------------------ notification obligatoire (service au premier plan)
    private void premierPlan() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel(CANAL, "Bulle DicMed", NotificationManager.IMPORTANCE_LOW));
        }
        Intent arret = new Intent(this, BubbleService.class).setAction(ACTION_ARRET);
        PendingIntent pi = PendingIntent.getService(this, 0, arret, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CANAL) : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_stat_dicmed)
                .setContentTitle("Bulle DicMed ouverte")
                .setContentText("Touchez « Fermer » pour l'arrêter.")
                .setOngoing(true)
                .addAction(R.drawable.ic_stat_dicmed, "Fermer", pi);
        Notification n = b.build();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(ID_NOTIF, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(ID_NOTIF, n);
        }
    }

    // ------------------------------------------------------------------ préférences
    private boolean estSombre() {
        String t = prefs.getString("bulle_theme", "auto");
        if ("sombre".equals(t)) return true;
        if ("clair".equals(t)) return false;
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    private int couleurMarque() {
        try {
            return Color.parseColor(prefs.getString("bulle_couleur", "#087f8c"));
        } catch (Exception e) {
            return 0xFF087F8C;
        }
    }

    private int couleurTexteMarque() {
        if (!sombre) return couleurMarque();
        try {
            return Color.parseColor(prefs.getString("bulle_couleur_sombre", "#4fd3d9"));
        } catch (Exception e) {
            return 0xFF4FD3D9;
        }
    }

    private static String hex(int couleur) {
        return String.format("#%06X", 0xFFFFFF & couleur);
    }

    private int couleurFond() {
        int pc = Math.max(40, Math.min(100, prefs.getInt("bulle_opacite", 94)));
        int a = pc * 255 / 100;
        return sombre ? Color.argb(a, 19, 43, 55) : Color.argb(a, 255, 255, 255);
    }

    private int dp(float v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    // ------------------------------------------------------------------ construction de la fenêtre
    @SuppressLint({"SetJavaScriptEnabled", "ClickableViewAccessibility"})
    private void creerSiBesoin(boolean afficherPanneau) {
        if (panneau != null) {
            if (!reduit && !panneauAffiche && afficherPanneau) ajouterPanneau();
            return;
        }
        sombre = estSombre();
        final int marque = couleurMarque();

        panneau = new LinearLayout(this);
        panneau.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable fond = new GradientDrawable();
        fond.setCornerRadius(dp(18));
        fond.setColor(couleurFond());
        panneau.setBackground(fond);
        panneau.setClipToOutline(true);

        // En-tête : logo, nom, réduire, fermer (sert aussi de poignée pour déplacer la bulle)
        entete = new LinearLayout(this);
        entete.setOrientation(LinearLayout.HORIZONTAL);
        entete.setGravity(Gravity.CENTER_VERTICAL);
        entete.setBackgroundColor(marque);
        entete.setPadding(dp(12), 0, dp(2), 0);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher);
        entete.addView(logo, new LinearLayout.LayoutParams(dp(26), dp(26)));
        TextView titre = new TextView(this);
        titre.setText("DicMed");
        titre.setTextColor(Color.WHITE);
        titre.setTextSize(15);
        titre.setTypeface(titre.getTypeface(), android.graphics.Typeface.BOLD);
        LinearLayout.LayoutParams lpTitre = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lpTitre.leftMargin = dp(8);
        entete.addView(titre, lpTitre);
        TextView btnReduire = boutonEntete("—", "Réduire en pastille");
        btnReduire.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { reduire(); }
        });
        TextView btnFermer = boutonEntete("✕", "Fermer la bulle");
        btnFermer.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                // Bulle persistante : la croix réduit en pastille ; sinon elle ferme la bulle
                if (prefs.getBoolean("bulle_persistante", false)) reduire(); else stopSelf();
            }
        });
        entete.addView(btnReduire);
        entete.addView(btnFermer);
        panneau.addView(entete, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44)));

        // Contenu : la page de la bulle
        web = new WebView(new ContextThemeWrapper(this, android.R.style.Theme_DeviceDefault_Light));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setDomStorageEnabled(false);
        s.setSupportZoom(false);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.addJavascriptInterface(new Pont(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return servir(r.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true; // aucune navigation hors de la page de la bulle
            }
            @Override
            public void onPageFinished(WebView v, String url) {
                pageChargee = true;
                web.evaluateJavascript("mode(" + etendu + ")", null);
                if (motEnAttente != null) {
                    String m = motEnAttente;
                    motEnAttente = null;
                    envoyer(m);
                }
            }
        });
        web.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, MotionEvent e) { armerAutoFermeture(); return false; }
        });
        panneau.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        // Pied : bouton Développer / Réduire la fiche
        boutonDev = new TextView(this);
        boutonDev.setText("Développer");
        boutonDev.setTextColor(couleurTexteMarque());
        boutonDev.setTextSize(15);
        boutonDev.setTypeface(boutonDev.getTypeface(), android.graphics.Typeface.BOLD);
        boutonDev.setGravity(Gravity.CENTER);
        boutonDev.setClickable(true);
        boutonDev.setPadding(dp(12), dp(10), dp(12), dp(10));
        boutonDev.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { basculerDeveloppe(); }
        });
        panneau.addView(boutonDev, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        int flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL;
        lpPanneau = new WindowManager.LayoutParams(dp(300), dp(220), type, flags, PixelFormat.TRANSLUCENT);
        lpPanneau.gravity = Gravity.TOP | Gravity.START;
        appliquerTaille(true);
        rendreDeplacable(entete, panneau, lpPanneau, "bulle", null);

        // Pastille ronde (état réduit)
        pastille = new ImageView(this);
        GradientDrawable rond = new GradientDrawable();
        rond.setShape(GradientDrawable.OVAL);
        rond.setColor(Color.argb(235, 255, 255, 255));
        rond.setStroke(dp(2), marque);
        pastille.setBackground(rond);
        pastille.setPadding(dp(9), dp(9), dp(9), dp(9));
        pastille.setImageResource(R.mipmap.ic_launcher);
        pastille.setContentDescription("Rouvrir la bulle DicMed");
        lpPastille = new WindowManager.LayoutParams(dp(56), dp(56), type, flags, PixelFormat.TRANSLUCENT);
        lpPastille.gravity = Gravity.TOP | Gravity.START;
        DisplayMetrics dm = getResources().getDisplayMetrics();
        lpPastille.x = prefs.getInt("pastille_x", dm.widthPixels - dp(56) - dp(8));
        lpPastille.y = prefs.getInt("pastille_y", dm.heightPixels / 3);
        borner(lpPastille);
        rendreDeplacable(pastille, pastille, lpPastille, "pastille", new Runnable() {
            @Override public void run() { restaurer(); }
        });

        if (afficherPanneau) ajouterPanneau();
        String page = "https://" + HOTE + "/bulle/bulle.html?theme=" + (sombre ? "dark" : "light")
                + "&fs=" + prefs.getInt("bulle_texte", 100)
                + "&c=" + android.net.Uri.encode(hex(couleurTexteMarque()));
        web.loadUrl(page);
    }

    private TextView boutonEntete(String texte, String description) {
        TextView v = new TextView(this);
        v.setText(texte);
        v.setTextColor(Color.WHITE);
        v.setTextSize(18);
        v.setGravity(Gravity.CENTER);
        v.setPadding(dp(14), dp(8), dp(14), dp(8));
        v.setClickable(true);
        v.setContentDescription(description);
        return v;
    }

    // ------------------------------------------------------------------ taille, position, déplacement
    private void appliquerTaille(boolean initial) {
        DisplayMetrics dm = getResources().getDisplayMetrics();
        int taille = prefs.getInt("bulle_taille", 1); // 0 petite, 1 moyenne, 2 grande
        float k = taille == 0 ? 0.85f : taille == 2 ? 1.2f : 1f;
        if (etendu) {
            lpPanneau.width = Math.min(dm.widthPixels - dp(16), dp(520));
            lpPanneau.height = (int) (dm.heightPixels * 0.72f);
        } else {
            lpPanneau.width = Math.min(dm.widthPixels - dp(24), (int) (dp(340) * k));
            lpPanneau.height = Math.min(dm.heightPixels - dp(24), (int) (dp(250) * k));
        }
        if (initial) {
            lpPanneau.x = prefs.getInt("bulle_x", (dm.widthPixels - lpPanneau.width) / 2);
            lpPanneau.y = prefs.getInt("bulle_y", dm.heightPixels / 8);
        }
        borner(lpPanneau);
    }

    private void borner(WindowManager.LayoutParams lp) {
        DisplayMetrics dm = getResources().getDisplayMetrics();
        lp.x = Math.max(0, Math.min(lp.x, dm.widthPixels - lp.width));
        lp.y = Math.max(0, Math.min(lp.y, dm.heightPixels - lp.height));
    }

    @SuppressLint("ClickableViewAccessibility")
    private void rendreDeplacable(View poignee, final View fenetre, final WindowManager.LayoutParams lp, final String cle, final Runnable auToucher) {
        final int seuil = dp(8);
        poignee.setOnTouchListener(new View.OnTouchListener() {
            float departX, departY;
            int x0, y0;
            boolean deplace;
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        armerAutoFermeture();
                        x0 = lp.x; y0 = lp.y;
                        departX = e.getRawX(); departY = e.getRawY();
                        deplace = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = e.getRawX() - departX, dy = e.getRawY() - departY;
                        if (!deplace && Math.abs(dx) < seuil && Math.abs(dy) < seuil) return true;
                        deplace = true;
                        lp.x = x0 + (int) dx;
                        lp.y = y0 + (int) dy;
                        borner(lp);
                        try { wm.updateViewLayout(fenetre, lp); } catch (Exception ignore) { }
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (deplace) {
                            prefs.edit().putInt(cle + "_x", lp.x).putInt(cle + "_y", lp.y).apply();
                        } else if (auToucher != null) {
                            auToucher.run();
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });
    }

    // ------------------------------------------------------------------ états de la bulle
    private void ajouterPanneau() {
        if (panneauAffiche) return;
        wm.addView(panneau, lpPanneau);
        panneauAffiche = true;
    }

    private void retirerPanneau() {
        if (!panneauAffiche) return;
        try { wm.removeView(panneau); } catch (Exception ignore) { }
        panneauAffiche = false;
    }

    private void reduire() {
        if (reduit) return;
        retirerPanneau();
        borner(lpPastille);
        try { wm.addView(pastille, lpPastille); pastilleAffichee = true; } catch (Exception ignore) { }
        reduit = true;
    }

    private void restaurer() {
        if (pastilleAffichee) {
            try { wm.removeView(pastille); } catch (Exception ignore) { }
            pastilleAffichee = false;
        }
        reduit = false;
        appliquerTaille(false);
        ajouterPanneau();
        armerAutoFermeture();
    }

    private void basculerDeveloppe() {
        definirEtendu(!etendu);
        armerAutoFermeture();
    }

    /** Passe la bulle en mode compact (définition simplifiée) ou développé (fiche complète). */
    private void definirEtendu(boolean valeur) {
        if (panneau == null || etendu == valeur) return;
        etendu = valeur;
        boutonDev.setText(etendu ? "Réduire la fiche" : "Développer");
        if (pageChargee) web.evaluateJavascript("mode(" + etendu + ")", null);
        appliquerTaille(false);
        if (panneauAffiche) {
            try { wm.updateViewLayout(panneau, lpPanneau); } catch (Exception ignore) { }
        }
    }

    /** Si « Garder la bulle ouverte » est désactivé : fermeture (ou réduction) après 20 s sans interaction. */
    private void armerAutoFermeture() {
        handler.removeCallbacks(autoFermeture);
        if (!prefs.getBoolean("bulle_garder", true)) handler.postDelayed(autoFermeture, 20000);
    }

    /** Relit les réglages (couleur, transparence, thème, taille du texte, position) et les applique à la bulle ouverte. */
    private void appliquerPrefs() {
        if (!prefs.getBoolean("bulle_active", true)) { stopSelf(); return; }
        if (panneau == null) return;
        try {
            sombre = estSombre();
            ((GradientDrawable) panneau.getBackground()).setColor(couleurFond());
            entete.setBackgroundColor(couleurMarque());
            boutonDev.setTextColor(couleurTexteMarque());
            if (pageChargee) {
                web.evaluateJavascript("reglages(" + sombre + "," + prefs.getInt("bulle_texte", 100) + ",'" + hex(couleurTexteMarque()) + "')", null);
            }
            if (!prefs.contains("pastille_x")) {
                DisplayMetrics dm = getResources().getDisplayMetrics();
                lpPastille.x = dm.widthPixels - dp(56) - dp(8);
                lpPastille.y = dm.heightPixels / 3;
            }
            appliquerTaille(!prefs.contains("bulle_x"));
            if (panneauAffiche) wm.updateViewLayout(panneau, lpPanneau);
            if (pastilleAffichee) { borner(lpPastille); wm.updateViewLayout(pastille, lpPastille); }
            armerAutoFermeture();
        } catch (Exception ignore) { }
    }

    @Override
    public void onConfigurationChanged(Configuration nouvelle) {
        super.onConfigurationChanged(nouvelle);
        // Rotation ou changement de taille d'écran : on recalcule les dimensions et on garde la bulle dans l'écran
        try {
            if (panneau != null) {
                appliquerTaille(false);
                if (panneauAffiche) wm.updateViewLayout(panneau, lpPanneau);
            }
            if (pastille != null) {
                borner(lpPastille);
                if (pastilleAffichee) wm.updateViewLayout(pastille, lpPastille);
            }
        } catch (Exception ignore) { }
    }

    // ------------------------------------------------------------------ échange avec la page
    private void envoyer(String mot) {
        if (mot == null || mot.isEmpty() || web == null) return;
        if (!pageChargee) { motEnAttente = mot; return; }
        web.evaluateJavascript("afficher(" + JSONObject.quote(mot) + ")", null);
    }

    /** Pont appelé par la page (bouton « Ouvrir dans DicMed »). Seule la page locale de la bulle peut l'utiliser. */
    private class Pont {
        @JavascriptInterface
        public void ouvrir(final String terme) {
            new Handler(Looper.getMainLooper()).post(new Runnable() {
                @Override public void run() {
                    ProcessTextActivity.ouvrirDicMed(BubbleService.this, terme);
                    stopSelf();
                }
            });
        }
    }

    /** Sert les fichiers de assets/bulle/ à la page ; toute autre adresse (Internet compris) est refusée. */
    private WebResourceResponse servir(android.net.Uri u) {
        String chemin = u.getPath();
        if (!HOTE.equals(u.getHost()) || chemin == null || chemin.contains("..") || !chemin.startsWith("/bulle/")) {
            return reponseVide(403, "Forbidden");
        }
        try {
            InputStream in = getAssets().open(chemin.substring(1));
            String mime = chemin.endsWith(".html") ? "text/html" : chemin.endsWith(".json") ? "application/json"
                    : chemin.endsWith(".js") ? "text/javascript" : chemin.endsWith(".css") ? "text/css" : "application/octet-stream";
            return new WebResourceResponse(mime, "UTF-8", in);
        } catch (IOException e) {
            return reponseVide(404, "Not Found");
        }
    }

    private WebResourceResponse reponseVide(int code, String raison) {
        return new WebResourceResponse("text/plain", "UTF-8", code, raison, new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(rappliquer);
        handler.removeCallbacks(autoFermeture);
        if (prefs != null && ecouteur != null) prefs.unregisterOnSharedPreferenceChangeListener(ecouteur);
        retirerPanneau();
        if (pastilleAffichee) {
            try { wm.removeView(pastille); } catch (Exception ignore) { }
            pastilleAffichee = false;
        }
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
