package tech.torqapp.mobile.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class ReminderBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
      ReminderNotificationStore.rescheduleAllAfterBoot(context)
    }
  }
}
