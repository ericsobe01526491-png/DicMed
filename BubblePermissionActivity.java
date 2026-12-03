package io.github.ericsobe01526491_png.twa;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

/**
 * Explique à l'utilisateur pourquoi DicMed demande l'autorisation « Affichage par-dessus les autres applications »,
 * puis ouvre l'écran Android correspondant. Rien n'est contourné : c'est toujours l'utilisateur qui accorde ou refuse.
 */
public class BubblePermissionActivity extends Activity {

    private static final int DEMANDE = 501;
    private String mot;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        mot = getIntent().getStringExtra(BubbleService.EXTRA_MOT);
        if (PermissionBulle.autorisee(this)) {
            ProcessTextActivity.demarrerBulle(this, mot);
            finish();
            return;
        }
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Light_Dialog_Alert)
                .setTitle("Afficher la bulle DicMed ?")
                .setMessage("Pour afficher une définition sans quitter votre lecture, DicMed a besoin de l'autorisation Android "
                        + "« Affichage par-dessus les autres applications ».\n\n"
                        + "DicMed n'affiche que sa petite fenêtre de définition. Elle ne lit pas le contenu des autres applications "
                        + "et ne reçoit que le mot que vous sélectionnez vous-même. "
                        + "Vous pouvez retirer cette autorisation à tout moment dans les réglages d'Android.")
                .setPositiveButton("Autoriser", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int w) {
                        Intent reglage = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()));
                        startActivityForResult(reglage, DEMANDE);
                    }
                })
                .setNegativeButton("Ouvrir DicMed seulement", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int w) {
                        ProcessTextActivity.ouvrirDicMed(BubblePermissionActivity.this, mot);
                        finish();
                    }
                })
                .setNeutralButton("Ne plus proposer", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int w) {
                        getSharedPreferences(BubbleService.PREFS, MODE_PRIVATE).edit().putBoolean("bulle_active", false).apply();
                        ProcessTextActivity.ouvrirDicMed(BubblePermissionActivity.this, mot);
                        finish();
                    }
                })
                .setOnCancelListener(new DialogInterface.OnCancelListener() {
                    @Override public void onCancel(DialogInterface d) { finish(); }
                })
                .show();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == DEMANDE) {
            if (PermissionBulle.autorisee(this)) {
                ProcessTextActivity.demarrerBulle(this, mot);
            } else {
                Toast.makeText(this, "Autorisation non accordée : la bulle reste désactivée.", Toast.LENGTH_LONG).show();
            }
            finish();
        }
    }
}
