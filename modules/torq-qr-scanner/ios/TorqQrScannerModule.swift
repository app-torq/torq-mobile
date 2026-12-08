import AVFoundation
import ExpoModulesCore

public class TorqQrScannerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TorqQrScanner")

    AsyncFunction("getCameraPermissionGranted") {
      AVCaptureDevice.authorizationStatus(for: .video) == .authorized
    }

    AsyncFunction("requestCameraPermission") { (promise: Promise) in
      AVCaptureDevice.requestAccess(for: .video) { granted in
        promise.resolve(granted)
      }
    }

    View(TorqQrScannerView.self) {
      Events("onQrScanned")

      Prop("enableTorch") { (view: TorqQrScannerView, enabled: Bool) in
        view.setTorchEnabled(enabled)
      }

      Prop("scanningEnabled") { (view: TorqQrScannerView, enabled: Bool) in
        view.setScanningEnabled(enabled)
      }
    }
  }
}
