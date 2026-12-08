import ExpoModulesCore
import UserNotifications

private final class ForegroundNotificationDelegate: NSObject, UNUserNotificationCenterDelegate {
  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    completionHandler([.banner, .list, .sound])
  }
}

public class TorqLocalNotificationsModule: Module {
  private let foregroundDelegate = ForegroundNotificationDelegate()

  public func definition() -> ModuleDefinition {
    Name("TorqLocalNotifications")

    Function("configureForegroundPresentation") {
      UNUserNotificationCenter.current().delegate = self.foregroundDelegate
    }

    AsyncFunction("ensureChannel") { (_: String, _: String, _: [Double]?) in
      // Notification channels are Android-only.
    }

    AsyncFunction("getPermissionState") { (promise: Promise) in
      UNUserNotificationCenter.current().getNotificationSettings { settings in
        switch settings.authorizationStatus {
        case .authorized, .provisional, .ephemeral:
          promise.resolve("granted")
        case .notDetermined:
          promise.resolve("undetermined")
        default:
          promise.resolve("denied")
        }
      }
    }

    AsyncFunction("requestPermission") { (promise: Promise) in
      UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, error in
        if let error = error {
          promise.reject("E_NOTIF_PERMISSION", error.localizedDescription)
          return
        }
        promise.resolve(granted ? "granted" : "denied")
      }
    }

    AsyncFunction("scheduleNotification") {
      (identifier: String, title: String, body: String, _: String, triggerTimestampMs: Double?, promise: Promise) in
      let content = UNMutableNotificationContent()
      content.title = title
      content.body = body
      content.sound = .default

      let trigger: UNNotificationTrigger?
      if let ms = triggerTimestampMs {
        let interval = max(1.0, (ms / 1000.0) - Date().timeIntervalSince1970)
        trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
      } else {
        trigger = nil
      }

      let request = UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)
      UNUserNotificationCenter.current().add(request) { error in
        if let error = error {
          promise.reject("E_NOTIF_SCHEDULE", error.localizedDescription)
        } else {
          promise.resolve(nil)
        }
      }
    }

    AsyncFunction("cancelAllScheduledNotifications") {
      UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
    }
  }
}
