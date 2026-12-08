package tech.torqapp.mobile.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class ReminderAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val identifier = intent.getStringExtra(ReminderNotificationStore.EXTRA_IDENTIFIER) ?: return
    val title = intent.getStringExtra(ReminderNotificationStore.EXTRA_TITLE) ?: return
    val body = intent.getStringExtra(ReminderNotificationStore.EXTRA_BODY) ?: ""
    val channelId = intent.getStringExtra(ReminderNotificationStore.EXTRA_CHANNEL_ID) ?: "torq-reminders"

    ReminderNotificationStore.removeRecord(context, identifier)
    ReminderNotificationStore.postNow(context, identifier, title, body, channelId)
  }
}
