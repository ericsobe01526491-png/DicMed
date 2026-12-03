package io.github.ericsobe01526491_png.twa;

import android.content.Context;
import android.os.Build;
import android.provider.Settings;

/** Petit utilitaire : l'autorisation « Affichage par-dessus les autres applications » est-elle accordée ? */
final class PermissionBulle {
    private PermissionBulle() { }

    static boolean autorisee(Context c) {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c);
    }
}
