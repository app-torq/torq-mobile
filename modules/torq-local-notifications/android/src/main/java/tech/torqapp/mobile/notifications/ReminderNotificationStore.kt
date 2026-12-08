package tech.torqapp.mobile.notifications

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject

internal data class ScheduledNotificationRecord(
  val identifier: String,
  val title: String,
  val body: String,
  val channelId: String,
  val triggerTimestampMs: Long,
)

internal object ReminderNotificationStore {
  private const val PREFS_NAME = "torq_local_notifications_v1"
  private const val KEY_PREFIX = "sched:"

  const val EXTRA_IDENTIFIER = "torq.notif.identifier"
  const val EXTRA_TITLE = "torq.notif.title"
  const val EXTRA_BODY = "torq.notif.body"
  const val EXTRA_CHANNEL_ID = "torq.notif.channel_id"

  fun ensureChannel(
    context: Context,
    channelId: String,
    name: String,
    vibrationPattern: LongArray?,
  ) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val channel = NotificationChannel(channelId, name, NotificationManager.IMPORTANCE_DEFAULT).apply {
      if (vibrationPattern != null && vibrationPattern.isNotEmpty()) {
        enableVibration(true)
        setVibrationPattern(vibrationPattern)
      }
    }
    manager.createNotificationChannel(channel)
  }

  fun schedule(context: Context, record: ScheduledNotificationRecord) {
    saveRecord(context, record)
    scheduleAlarm(context, record)
  }

  fun cancelAll(context: Context) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val editor = prefs.edit()
    for (key in prefs.all.keys) {
      if (!key.startsWith(KEY_PREFIX)) continue
      val identifier = key.removePrefix(KEY_PREFIX)
      val pending = buildAlarmPendingIntent(
        context,
        identifier,
        title = "",
        body = "",
        channelId = "",
        flags = PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
      )
      if (pending != null) {
        alarmManager.cancel(pending)
        pending.cancel()
      }
      editor.remove(key)
    }
    editor.apply()
  }

  fun removeRecord(context: Context, identifier: String) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit().remove(KEY_PREFIX + identifier).apply()
  }

  fun rescheduleAllAfterBoot(context: Context) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val now = System.currentTimeMillis()
    for ((key, raw) in prefs.all) {
      if (!key.startsWith(KEY_PREFIX) || raw !is String) continue
      val record = parseRecord(raw) ?: continue
      if (record.triggerTimestampMs <= now) {
        postNow(context, record.identifier, record.title, record.body, record.channelId)
        removeRecord(context, record.identifier)
      } else {
        scheduleAlarm(context, record)
      }
    }
  }

  @SuppressLint("MissingPermission")
  fun postNow(
    context: Context,
    identifier: String,
    title: String,
    body: String,
    channelId: String,
  ) {
    val manager = NotificationManagerCompat.from(context)
    if (!manager.areNotificationsEnabled()) return

    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val contentIntent = launchIntent?.let {
      PendingIntent.getActivity(
        context,
        requestCodeFor(identifier),
        it,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }

    val smallIcon = context.applicationInfo.icon
    val notification = NotificationCompat.Builder(context, channelId)
      .setSmallIcon(if (smallIcon != 0) smallIcon else android.R.drawable.ic_dialog_info)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setPriority(NotificationCompat.PRIORITY_DEFAULT)
      .setAutoCancel(true)
      .apply {
        if (contentIntent != null) setContentIntent(contentIntent)
      }
      .build()

    manager.notify(requestCodeFor(identifier), notification)
  }

  private fun scheduleAlarm(context: Context, record: ScheduledNotificationRecord) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pending = buildAlarmPendingIntent(
      context,
      record.identifier,
      record.title,
      record.body,
      record.channelId,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    ) ?: return

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, record.triggerTimestampMs, pending)
    } else {
      alarmManager.set(AlarmManager.RTC_WAKEUP, record.triggerTimestampMs, pending)
    }
  }

  private fun buildAlarmPendingIntent(
    context: Context,
    identifier: String,
    title: String,
    body: String,
    channelId: String,
    flags: Int,
  ): PendingIntent? {
    val intent = Intent(context, ReminderAlarmReceiver::class.java).apply {
      action = "tech.torqapp.mobile.notifications.FIRE_REMINDER"
      putExtra(EXTRA_IDENTIFIER, identifier)
      putExtra(EXTRA_TITLE, title)
      putExtra(EXTRA_BODY, body)
      putExtra(EXTRA_CHANNEL_ID, channelId)
    }
    return PendingIntent.getBroadcast(context, requestCodeFor(identifier), intent, flags)
  }

  private fun saveRecord(context: Context, record: ScheduledNotificationRecord) {
    val json = JSONObject().apply {
      put("identifier", record.identifier)
      put("title", record.title)
      put("body", record.body)
      put("channelId", record.channelId)
      put("triggerTimestampMs", record.triggerTimestampMs)
    }
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit().putString(KEY_PREFIX + record.identifier, json.toString()).apply()
  }

  private fun parseRecord(raw: String): ScheduledNotificationRecord? {
    return try {
      val json = JSONObject(raw)
      ScheduledNotificationRecord(
        identifier = json.getString("identifier"),
        title = json.getString("title"),
        body = json.getString("body"),
        channelId = json.getString("channelId"),
        triggerTimestampMs = json.getLong("triggerTimestampMs"),
      )
    } catch (_: Exception) {
      null
    }
  }

  private fun requestCodeFor(identifier: String): Int = identifier.hashCode() and 0x7fffffff
}
