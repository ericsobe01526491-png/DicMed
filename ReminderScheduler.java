package io.github.ericsobe01526491_png.twa;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;

import java.util.ArrayList;
import java.util.List;

/**
 * Rappels locaux du suivi du cycle DicMed : aucune connexion, aucun serveur.
 * Les instants de rappel (en minutes depuis 1970) sont stockés dans les préférences privées « dicmed_rappels »
 * (exclues des sauvegardes). Une seule alarme est armée à la fois : la plus proche.
 */
final class ReminderScheduler {
    private static final String PREFS = "dicmed_rappels", KEY = "minutes", CHANNEL = "rappels_suivi";
    private static final long MANQUE_MAX_MS = 12L * 60 * 60 * 1000;   // rappel manqué (téléphone éteint) : affiché s'il date de moins de 12 h
    static final int MAX_ENTREES = 400;

    private ReminderScheduler() {}

    static List<Long> load(Context c) {
        List<Long> l = new ArrayList<>();
        String s = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "");
        if (s == null || s.isEmpty()) return l;
        for (String p : s.split(",")) {
            try { l.add(Long.parseLong(p)); } catch (NumberFormatException ignored) { }
        }
        return l;
    }

    private static void save(Context c, List<Long> l) {
        StringBuilder sb = new StringBuilder();
        for (Long m : l) { if (sb.length() > 0) sb.append(','); sb.append(m); }
        SharedPreferences.Editor e = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        e.putString(KEY, sb.toString()).apply();
    }

    /** Remplace toute la liste (triée) puis arme la prochaine alarme. */
    static void replaceAll(Context c, List<Long> sorted) { save(c, sorted); arm(c); }

    static void clear(Context c) { save(c, new ArrayList<Long>()); arm(c); }

    private static PendingIntent alarmIntent(Context c) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, ReminderReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Arme l'alarme du prochain rappel futur (alarme non exacte : aucune permission spéciale, peut glisser de quelques minutes). */
    static void arm(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = alarmIntent(c);
        am.cancel(pi);
        long now = System.currentTimeMillis();
        for (long m : load(c)) {
            long t = m * 60000L;
            if (t > now) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi); return; }
        }
    }

    /** Alarme, redémarrage ou mise à jour : affiche (une seule fois) ce qui est dû, puis réarme. */
    static void processDue(Context c) {
        long now = System.currentTimeMillis(), limite = now + 60000L;
        List<Long> reste = new ArrayList<>();
        boolean afficher = false;
        for (long m : load(c)) {
            long t = m * 60000L;
            if (t <= limite) { if (now - t <= MANQUE_MAX_MS) afficher = true; }
            else reste.add(m);
        }
        save(c, reste);
        if (afficher) show(c);
        arm(c);
    }

    private static Notification.Builder builder(Context c) {
        return Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
    }

    private static void show(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || !nm.areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Rappels de suivi", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Rappels du suivi du cycle. Le texte reste neutre.");
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            nm.createNotificationChannel(ch);
        }
        Intent ouvrir = new Intent(Intent.ACTION_VIEW, Uri.parse("https://" + c.getString(R.string.hostName) + "/DicMed/?source=app#cycle"))
                .setClass(c, LauncherActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(c, 1, ouvrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // Version affichée sur l'écran verrouillé : aucun détail
        Notification publique = builder(c).setSmallIcon(R.drawable.ic_stat_dicmed).setContentTitle("DicMed").setContentText("Nouveau rappel").build();
        Notification n = builder(c).setSmallIcon(R.drawable.ic_stat_dicmed).setContentTitle("DicMed")
                .setContentText("DicMed : votre calendrier de suivi est à consulter.")
                .setContentIntent(tap).setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(publique).build();
        nm.notify(1001, n);
    }
}
