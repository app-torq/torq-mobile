package tech.torqapp.mobile.qrscanner

import android.content.Context
import android.view.ViewGroup
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class TorqQrScannerView(
  context: Context,
  appContext: AppContext,
) : ExpoView(context, appContext) {
  val onQrScanned by EventDispatcher()

  private val previewView = PreviewView(context).apply {
    layoutParams = LayoutParams(
      ViewGroup.LayoutParams.MATCH_PARENT,
      ViewGroup.LayoutParams.MATCH_PARENT,
    )
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
    scaleType = PreviewView.ScaleType.FILL_CENTER
  }

  private val analyzerExecutor: ExecutorService = Executors.newSingleThreadExecutor()
  private val scanningEnabled = AtomicBoolean(true)
  private val qrReader = QRCodeReader()
  private val decodeHints: Map<DecodeHintType, Any> = mapOf(
    DecodeHintType.POSSIBLE_FORMATS to listOf(BarcodeFormat.QR_CODE),
    DecodeHintType.TRY_HARDER to true,
  )

  private var cameraProvider: ProcessCameraProvider? = null
  private var camera: Camera? = null
  private var torchEnabled: Boolean = false

  init {
    addView(previewView)
  }

  fun setTorchEnabled(enabled: Boolean) {
    torchEnabled = enabled
    camera?.cameraControl?.enableTorch(enabled)
  }

  fun setScanningEnabled(enabled: Boolean) {
    scanningEnabled.set(enabled)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    startCamera()
  }

  override fun onDetachedFromWindow() {
    camera?.cameraControl?.enableTorch(false)
    cameraProvider?.unbindAll()
    camera = null
    analyzerExecutor.shutdown()
    super.onDetachedFromWindow()
  }

  private fun startCamera() {
    val lifecycleOwner = appContext.currentActivity as? LifecycleOwner ?: return
    val providerFuture = ProcessCameraProvider.getInstance(context)
    providerFuture.addListener(
      {
        val provider = try {
          providerFuture.get()
        } catch (_: Exception) {
          return@addListener
        }
        cameraProvider = provider

        val preview = Preview.Builder().build().also {
          it.surfaceProvider = previewView.surfaceProvider
        }

        val analysis = ImageAnalysis.Builder()
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .build()
          .also {
            it.setAnalyzer(analyzerExecutor) { imageProxy ->
              analyzeFrame(imageProxy)
            }
          }

        try {
          provider.unbindAll()
          val boundCamera = provider.bindToLifecycle(
            lifecycleOwner,
            CameraSelector.DEFAULT_BACK_CAMERA,
            preview,
            analysis,
          )
          camera = boundCamera
          if (torchEnabled) {
            boundCamera.cameraControl.enableTorch(true)
          }
        } catch (_: Exception) {
          // Camera unavailable or lifecycle ended before bind completed.
        }
      },
      ContextCompat.getMainExecutor(context),
    )
  }

  private fun analyzeFrame(imageProxy: ImageProxy) {
    try {
      if (!scanningEnabled.get()) return
      val plane = imageProxy.planes.firstOrNull() ?: return
      val width = imageProxy.width
      val height = imageProxy.height
      if (width <= 0 || height <= 0) return

      val buffer = plane.buffer
      val rowStride = plane.rowStride
      val bytes = ByteArray(width * height)
      if (rowStride == width) {
        buffer.get(bytes, 0, bytes.size)
      } else {
        val rowBuffer = ByteArray(rowStride)
        for (row in 0 until height) {
          val remaining = buffer.remaining()
          val toRead = minOf(rowStride, remaining)
          if (toRead <= 0) break
          buffer.get(rowBuffer, 0, toRead)
          System.arraycopy(rowBuffer, 0, bytes, row * width, minOf(width, toRead))
        }
      }

      val source = PlanarYUVLuminanceSource(
        bytes,
        width,
        height,
        0,
        0,
        width,
        height,
        false,
      )
      val bitmap = BinaryBitmap(HybridBinarizer(source))
      val decoded = try {
        qrReader.decode(bitmap, decodeHints)
      } catch (_: ReaderException) {
        null
      } finally {
        qrReader.reset()
      }

      val text = decoded?.text
      if (!text.isNullOrEmpty() && scanningEnabled.get()) {
        post {
          onQrScanned(mapOf("data" to text))
        }
      }
    } finally {
      imageProxy.close()
    }
  }
}
