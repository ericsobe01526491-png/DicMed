package io.github.ericsobe01526491_png.twa;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;

import java.util.regex.Pattern;

/**
 * Reçoit les réglages envoyés par la rubrique « Paramètres » du site DicMed :
 *   dicmed://reglages?r=1&b=1&p=0&g=1&t=1&o=94&th=auto&c=%23087f8c&cs=%234fd3d9&tx=100&ap=simple[&rp=1][&nt=1]
 * Activité transparente, sans écran : elle vérifie chaque valeur (liste blanche et bornes), les enregistre localement
 * dans les préférences « dicmed_bulle », puis se ferme. Seuls des réglages d'affichage sont acceptés : aucune donnée personnelle.
 */
public class ReglagesActivity extends Activity {

    private static final Pattern COULEUR = Pattern.compile("^#[0-9a-fA-F]{6}$");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            traiter(getIntent());
        } catch (Exception ignore) {
            // Jamais de fermeture brutale
        }
        finish();
        overridePendingTransition(0, 0);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        try { traiter(intent); } catch (Exception ignore) { }
        finish();
    }

    private void traiter(Intent in) {
        Uri u = in == null ? null : in.getData();
        if (u == null || !"dicmed".equals(u.getScheme()) || !"reglages".equals(u.getHost())) return;
        SharedPreferences.Editor ed = getSharedPreferences(BubbleService.PREFS, MODE_PRIVATE).edit();

        Boolean recherche = booleen(u, "r");
        if (recherche != null) {
            // Active ou désactive l'entrée « Chercher dans DicMed » du menu de sélection de texte et du partage
            getPackageManager().setComponentEnabledSetting(new ComponentName(this, ProcessTextActivity.class),
                    recherche ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP);
        }
        Boolean v;
        if ((v = booleen(u, "b")) != null) ed.putBoolean("bulle_active", v);
        if ((v = booleen(u, "p")) != null) ed.putBoolean("bulle_persistante", v);
        if ((v = booleen(u, "g")) != null) ed.putBoolean("bulle_garder", v);

        Integer n;
        if ((n = entier(u, "t", 0, 2)) != null) ed.putInt("bulle_taille", n);
        if ((n = entier(u, "o", 40, 100)) != null) ed.putInt("bulle_opacite", n);
        if ((n = entier(u, "tx", 100, 125)) != null) ed.putInt("bulle_texte", n);

        String th = u.getQueryParameter("th");
        if ("auto".equals(th) || "clair".equals(th) || "sombre".equals(th)) ed.putString("bulle_theme", th);
        String ap = u.getQueryParameter("ap");
        if ("simple".equals(ap) || "complet".equals(ap) || "pastille".equals(ap)) ed.putString("bulle_apres", ap);
        String c = u.getQueryParameter("c");
        if (c != null && COULEUR.matcher(c).matches()) ed.putString("bulle_couleur", c);
        String cs = u.getQueryParameter("cs");
        if (cs != null && COULEUR.matcher(cs).matches()) ed.putString("bulle_couleur_sombre", cs);

        if ("1".equals(u.getQueryParameter("rp"))) {
            ed.remove("bulle_x").remove("bulle_y").remove("pastille_x").remove("pastille_y");
        }
        ed.apply();

        if ("1".equals(u.getQueryParameter("nt"))) ouvrirReglagesNotifications();
    }

    private Boolean booleen(Uri u, String cle) {
        String s = u.getQueryParameter(cle);
        if ("1".equals(s)) return Boolean.TRUE;
        if ("0".equals(s)) return Boolean.FALSE;
        return null;
    }

    private Integer entier(Uri u, String cle, int min, int max) {
        String s = u.getQueryParameter(cle);
        if (s == null) return null;
        try {
            int n = Integer.parseInt(s.trim());
            return (n < min || n > max) ? null : n;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private void ouvrirReglagesNotifications() {
        Intent i;
        if (Build.VERSION.SDK_INT >= 26) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
        }
        startActivity(i);
    }
}
