import AVFoundation
import ExpoModulesCore
import UIKit

final class TorqQrScannerView: ExpoView, AVCaptureMetadataOutputObjectsDelegate {
  let onQrScanned = EventDispatcher()

  private let session = AVCaptureSession()
  private let sessionQueue = DispatchQueue(label: "tech.torqapp.mobile.qrscanner.session")
  private var previewLayer: AVCaptureVideoPreviewLayer?
  private var captureDevice: AVCaptureDevice?
  private var isConfigured = false
  private var scanningEnabled = true
  private var torchEnabled = false

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    let layer = AVCaptureVideoPreviewLayer(session: session)
    layer.videoGravity = .resizeAspectFill
    self.layer.addSublayer(layer)
    self.previewLayer = layer
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    previewLayer?.frame = bounds
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil {
      startSession()
    } else {
      stopSession()
    }
  }

  func setTorchEnabled(_ enabled: Bool) {
    torchEnabled = enabled
    sessionQueue.async { [weak self] in
      self?.applyTorch(enabled)
    }
  }

  func setScanningEnabled(_ enabled: Bool) {
    scanningEnabled = enabled
  }

  private func startSession() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      if !self.isConfigured {
        self.configureSession()
      }
      if self.isConfigured && !self.session.isRunning {
        self.session.startRunning()
        if self.torchEnabled {
          self.applyTorch(true)
        }
      }
    }
  }

  private func stopSession() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      self.applyTorch(false)
      if self.session.isRunning {
        self.session.stopRunning()
      }
    }
  }

  private func configureSession() {
    guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
          let input = try? AVCaptureDeviceInput(device: device) else {
      return
    }
    session.beginConfiguration()
    defer { session.commitConfiguration() }

    if session.canAddInput(input) {
      session.addInput(input)
      captureDevice = device
    }

    let output = AVCaptureMetadataOutput()
    if session.canAddOutput(output) {
      session.addOutput(output)
      output.setMetadataObjectsDelegate(self, queue: DispatchQueue.main)
      if output.availableMetadataObjectTypes.contains(.qr) {
        output.metadataObjectTypes = [.qr]
      }
    }

    isConfigured = true
  }

  private func applyTorch(_ enabled: Bool) {
    guard let device = captureDevice, device.hasTorch else { return }
    do {
      try device.lockForConfiguration()
      device.torchMode = enabled ? .on : .off
      device.unlockForConfiguration()
    } catch {
      // Ignore torch configuration failures on unsupported devices.
    }
  }

  func metadataOutput(
    _ output: AVCaptureMetadataOutput,
    didOutput metadataObjects: [AVMetadataObject],
    from connection: AVCaptureConnection
  ) {
    guard scanningEnabled else { return }
    guard let readable = metadataObjects.first as? AVMetadataMachineReadableCodeObject,
          readable.type == .qr,
          let value = readable.stringValue,
          !value.isEmpty else {
      return
    }
    onQrScanned(["data": value])
  }
}
