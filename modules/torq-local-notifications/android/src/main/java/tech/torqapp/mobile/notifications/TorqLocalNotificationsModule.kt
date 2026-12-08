package tech.torqapp.mobile.notifications

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TorqLocalNotificationsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TorqLocalNotifications")

    AsyncFunction("ensureChannel") { channelId: String, name: String, vibrationPattern: List<Double>? ->
      val pattern = vibrationPattern?.map { it.toLong() }?.toLongArray()
      ReminderNotificationStore.ensureChannel(context, channelId, name, pattern)
    }

    AsyncFunction("getPermissionState") {
      val manager = NotificationManagerCompat.from(context)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val granted = ContextCompat.checkSelfPermission(
          context,
          Manifest.permission.POST_NOTIFICATIONS,
        ) == PackageManager.PERMISSION_GRANTED
        if (granted && manager.areNotificationsEnabled()) {
          "granted"
        } else if (granted) {
          "denied"
        } else {
          "undetermined"
        }
      } else {
        if (manager.areNotificationsEnabled()) "granted" else "denied"
      }
    }

    AsyncFunction("scheduleNotification") {
      identifier: String,
      title: String,
      body: String,
      channelId: String,
      triggerTimestampMs: Double? ->
      if (triggerTimestampMs == null) {
        ReminderNotificationStore.postNow(context, identifier, title, body, channelId)
      } else {
        ReminderNotificationStore.schedule(
          context,
          ScheduledNotificationRecord(
            identifier = identifier,
            title = title,
            body = body,
            channelId = channelId,
            triggerTimestampMs = triggerTimestampMs.toLong(),
          ),
        )
      }
    }

    AsyncFunction("cancelAllScheduledNotifications") {
      ReminderNotificationStore.cancelAll(context)
    }
  }
}
