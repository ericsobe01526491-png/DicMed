package io.github.ericsobe01526491_png.twa;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Reçoit l'alarme programmée : affiche le rappel dû et arme le suivant. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        ReminderScheduler.processDue(context);
    }
}
