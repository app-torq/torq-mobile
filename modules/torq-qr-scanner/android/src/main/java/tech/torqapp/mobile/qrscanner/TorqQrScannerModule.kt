package tech.torqapp.mobile.qrscanner

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TorqQrScannerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TorqQrScanner")

    AsyncFunction("getCameraPermissionGranted") {
      ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.CAMERA,
      ) == PackageManager.PERMISSION_GRANTED
    }

    View(TorqQrScannerView::class) {
      Events("onQrScanned")

      Prop("enableTorch") { view: TorqQrScannerView, enabled: Boolean ->
        view.setTorchEnabled(enabled)
      }

      Prop("scanningEnabled") { view: TorqQrScannerView, enabled: Boolean ->
        view.setScanningEnabled(enabled)
      }
    }
  }
}
