package io.github.ericsobe01526491_png.twa;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/**
 * Reçoit un mot sélectionné dans une autre application (menu de sélection de texte, ou « Partager »)
 * et ouvre DicMed sur l'adresse  https://<site>/DicMed/?q=<mot>.
 * Activité transparente, sans écran : elle transmet le mot puis se ferme tout de suite.
 * Rien n'est enregistré : le texte n'est utilisé que pour la recherche.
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
            Uri adresse = new Uri.Builder()
                    .scheme("https")
                    .authority(getString(R.string.hostName))
                    .appendEncodedPath("DicMed/")
                    .appendQueryParameter("q", mot)
                    .build();
            Intent ouvrir = new Intent(Intent.ACTION_VIEW, adresse);
            ouvrir.setClass(this, LauncherActivity.class);
            startActivity(ouvrir);
        } catch (Exception e) {
            // Jamais de fermeture brutale : on prévient simplement l'utilisateur
            Toast.makeText(this, "Impossible d'ouvrir DicMed", Toast.LENGTH_SHORT).show();
        }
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
