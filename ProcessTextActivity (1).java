package io.github.ericsobe01526491_png.twa;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.widget.Toast;

/**
 * Reçoit un mot sélectionné dans une autre application (menu de sélection de texte, ou « Partager »).
 *  - Bulle activée et autorisation accordée : affiche la bulle flottante.
 *  - Bulle activée mais autorisation absente : explique puis demande l'autorisation (BubblePermissionActivity).
 *  - Bulle désactivée : ouvre DicMed en plein écran sur  https://<site>/DicMed/?q=<mot>.
 * Activité transparente, sans écran. Le texte n'est jamais enregistré.
 */
public class ProcessTextActivity extends Activity {

    private static final int LONGUEUR_MAX = 100;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        traiter(getIntent());
        finish();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        traiter(intent);
        finish();
    }

    private void traiter(Intent in) {
        try {
            String mot = lireMot(in);
            if (mot.isEmpty()) {
                Toast.makeText(this, "Aucun texte à rechercher", Toast.LENGTH_SHORT).show();
                return;
            }
            boolean bulleActive = getSharedPreferences(BubbleService.PREFS, MODE_PRIVATE).getBoolean("bulle_active", true);
            if (!bulleActive) {
                ouvrirDicMed(this, mot);
            } else if (PermissionBulle.autorisee(this)) {
                demarrerBulle(this, mot);
            } else {
                Intent demande = new Intent(this, BubblePermissionActivity.class);
                demande.putExtra(BubbleService.EXTRA_MOT, mot);
                startActivity(demande);
            }
        } catch (Exception e) {
            // Jamais de fermeture brutale
            Toast.makeText(this, "Impossible d'ouvrir DicMed", Toast.LENGTH_SHORT).show();
        }
    }

    /** Démarre (ou met à jour) la bulle flottante avec ce mot. */
    static void demarrerBulle(Context c, String mot) {
        Intent i = new Intent(c, BubbleService.class).putExtra(BubbleService.EXTRA_MOT, mot);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
        else c.startService(i);
    }

    /** Ouvre DicMed en plein écran sur la recherche de ce mot (sans mot : ouvre simplement DicMed). */
    static void ouvrirDicMed(Context c, String mot) {
        Uri.Builder b = new Uri.Builder()
                .scheme("https")
                .authority(c.getString(R.string.hostName))
                .appendEncodedPath("DicMed/");
        if (mot != null && !mot.isEmpty()) b.appendQueryParameter("q", mot);
        Intent ouvrir = new Intent(Intent.ACTION_VIEW, b.build());
        ouvrir.setClass(c, LauncherActivity.class);
        if (!(c instanceof Activity)) ouvrir.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(ouvrir);
    }

    /** Extrait le texte reçu, le nettoie (espaces multiples, longueur) et le renvoie. */
    private String lireMot(Intent in) {
        if (in == null) return "";
        CharSequence texte = null;
        String action = in.getAction();
        if (Intent.ACTION_PROCESS_TEXT.equals(action)) {
            texte = in.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT);
        } else if (Intent.ACTION_SEND.equals(action)) {
            texte = in.getCharSequenceExtra(Intent.EXTRA_TEXT);
        }
        if (texte == null) return "";
        String s = texte.toString().replaceAll("\\s+", " ").trim();
        if (s.length() > LONGUEUR_MAX) s = s.substring(0, LONGUEUR_MAX).trim();
        return s;
    }
}
