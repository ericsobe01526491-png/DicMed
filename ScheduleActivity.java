package io.github.ericsobe01526491_png.twa;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;

/**
 * Reçoit la liste des rappels envoyée par le site DicMed :
 *   dicmed://sync?d=<minutes,séparées,par,des,virgules>[&p=1]   ou   dicmed://sync?c=1 (tout effacer).
 * Activité transparente, sans écran : elle enregistre, arme l'alarme, demande l'autorisation de notification si besoin, puis se ferme.
 * Sécurité : la charge utile ne contient que des instants ; elle est bornée (400 entrées, 400 jours) et le texte des notifications est fixe.
 */
public class ScheduleActivity extends Activity {
    private static final int DEMANDE_AUTORISATION = 77;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        traiter(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        traiter(intent);
    }

    private void traiter(Intent in) {
        Uri u = in == null ? null : in.getData();
        if (u == null || !"dicmed".equals(u.getScheme()) || !"sync".equals(u.getHost())) { finish(); return; }
        if (u.getQueryParameter("c") != null) { ReminderScheduler.clear(this); finish(); return; }
        ReminderScheduler.replaceAll(this, lire(u.getQueryParameter("d")));
        boolean manque = Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED;
        if (manque && u.getQueryParameter("p") != null) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, DEMANDE_AUTORISATION);
            return;
        }
        finish();
    }

    private static List<Long> lire(String d) {
        TreeSet<Long> t = new TreeSet<>();
        if (d != null) {
            long maintenant = System.currentTimeMillis() / 60000L, min = maintenant - 1440L, max = maintenant + 400L * 1440L;
            for (String p : d.split(",")) {
                if (t.size() >= ReminderScheduler.MAX_ENTREES) break;
                try {
                    long m = Long.parseLong(p.trim());
                    if (m >= min && m <= max) t.add(m);
                } catch (NumberFormatException ignored) { }
            }
        }
        return new ArrayList<>(t);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        finish();
    }
}
