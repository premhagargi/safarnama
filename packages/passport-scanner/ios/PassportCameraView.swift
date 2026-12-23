import AVFoundation
import CoreImage
import ExpoModulesCore
import UIKit

/// The camera window. It reports what each frame holds and takes one photo when asked. All decisions are made in src/core.
final class PassportCameraView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate, AVCapturePhotoCaptureDelegate {
  let onFrame = EventDispatcher()
  let onReady = EventDispatcher()
  let onFault = EventDispatcher()

  private let session = AVCaptureSession()
  private let video = AVCaptureVideoDataOutput()
  private let still = AVCapturePhotoOutput()
  private let preview: AVCaptureVideoPreviewLayer
  private let control = DispatchQueue(label: "passport.camera")
  private let worker = DispatchQueue(label: "passport.reader", qos: .userInitiated)
  private var device: AVCaptureDevice?
  private var waiting: Promise?
  private var configured = false
  private var lastSent = 0.0
  private var active = false
  private var torch = false
  private var zoom = 1.0
  private var turn = 0

  required init(appContext: AppContext? = nil) {
    preview = AVCaptureVideoPreviewLayer(session: session)
    super.init(appContext: appContext)
    clipsToBounds = true
    preview.videoGravity = .resizeAspectFill
    layer.addSublayer(preview)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    preview.frame = bounds
  }

  deinit {
    let session = session
    control.async { session.stopRunning() }
  }

  func setActive(_ value: Bool) {
    guard value != active else { return }
    active = value
    control.async { [weak self] in
      guard let self else { return }
      if !value { return self.session.stopRunning() }
      if !self.configured { self.configure() }
      if self.configured { self.session.startRunning() }
      self.applyTorch()
    }
  }

  func setTurn(_ value: Int) { worker.async { [weak self] in self?.turn = value } }

  func setTorch(_ value: Bool) {
    control.async { [weak self] in
      self?.torch = value
      self?.applyTorch()
    }
  }

  func setZoom(_ value: Double) {
    control.async { [weak self] in
      self?.zoom = value
      self?.adjust { $0.videoZoomFactor = max($0.minAvailableVideoZoomFactor, min($0.maxAvailableVideoZoomFactor, value)) }
    }
  }

  private func applyTorch() {
    let on = torch
    adjust { if $0.hasTorch, $0.isTorchModeSupported(on ? .on : .off) { $0.torchMode = on ? .on : .off } }
  }

  private func adjust(_ change: (AVCaptureDevice) -> Void) {
    guard let device, (try? device.lockForConfiguration()) != nil else { return }
    change(device)
    device.unlockForConfiguration()
  }

  private func configure() {
    guard let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) else { return fault("no-camera") }
    guard let input = try? AVCaptureDeviceInput(device: camera) else { return fault("camera-unavailable") }
    session.beginConfiguration()
    defer { session.commitConfiguration() }
    session.sessionPreset = .photo
    // No microphone: this session never records sound.
    session.automaticallyConfiguresApplicationAudioSession = false
    guard session.canAddInput(input), session.canAddOutput(video), session.canAddOutput(still) else { return fault("camera-unavailable") }
    session.addInput(input)
    session.addOutput(video)
    session.addOutput(still)
    video.alwaysDiscardsLateVideoFrames = true
    video.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
    video.setSampleBufferDelegate(self, queue: worker)
    [video.connection(with: .video), still.connection(with: .video), preview.connection].forEach(stand)
    device = camera
    configured = true
    adjust {
      if $0.isFocusModeSupported(.continuousAutoFocus) { $0.focusMode = .continuousAutoFocus }
      if $0.isAutoFocusRangeRestrictionSupported { $0.autoFocusRangeRestriction = .near }
      $0.videoZoomFactor = max(1, min($0.maxAvailableVideoZoomFactor, self.zoom))
    }
    describe(camera)
  }

  /// The app is upright only, so every picture is too.
  private func stand(_ connection: AVCaptureConnection?) {
    guard let connection else { return }
    if #available(iOS 17.0, *) {
      if connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
    } else if connection.isVideoOrientationSupported {
      connection.videoOrientation = .portrait
    }
  }

  /// Tells the app what this lens can do, so it can pick a zoom that keeps the phone at a comfortable distance.
  private func describe(_ camera: AVCaptureDevice) {
    let long = Double(camera.activeFormat.videoFieldOfView) * .pi / 180
    let short = 2 * atan(tan(long / 2) * 0.75) * 180 / .pi
    let body: [String: Any] = [
      "fieldOfView": short,
      "nearest": max(0, camera.minimumFocusDistance),
      "maxZoom": Double(camera.maxAvailableVideoZoomFactor),
      "hasTorch": camera.hasTorch
    ]
    DispatchQueue.main.async { [weak self] in self?.onReady(body) }
  }

  private func fault(_ code: String) {
    DispatchQueue.main.async { [weak self] in self?.onFault(["code": code]) }
  }

  /// How bright the room is, from the shutter, gain and aperture the camera chose.
  private var stops: Double? {
    guard let device else { return nil }
    let shutter = CMTimeGetSeconds(device.exposureDuration), gain = Double(device.iso), aperture = Double(device.lensAperture)
    guard shutter > 0, gain > 0 else { return nil }
    return log2(aperture * aperture / shutter * 100 / gain)
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput sample: CMSampleBuffer, from connection: AVCaptureConnection) {
    let now = CACurrentMediaTime() * 1000
    guard now - lastSent >= 110, let buffer = CMSampleBufferGetImageBuffer(sample) else { return }
    lastSent = now
    guard let frame = try? PageReader.frame(from: buffer, at: now, turn: turn, stops: stops) else { return }
    DispatchQueue.main.async { [weak self] in
      guard let self, self.active else { return }
      self.onFrame(frame)
    }
  }

  func takePhoto(_ promise: Promise) {
    control.async { [weak self] in
      guard let self, self.configured, self.session.isRunning, self.waiting == nil else { return promise.reject("ERR_CAMERA", "The camera is not running") }
      self.waiting = promise
      self.still.capturePhoto(with: AVCapturePhotoSettings(), delegate: self)
    }
  }

  func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
    control.async { [weak self] in
      guard let self, let promise = self.waiting else { return }
      self.waiting = nil
      guard error == nil, let data = photo.fileDataRepresentation(), let picture = CIImage(data: data, options: [.applyOrientationProperty: true]) else {
        return promise.reject("ERR_PHOTO", "The photo could not be taken")
      }
      self.worker.async { self.finish(picture, promise) }
    }
  }

  /// The photo is read again, so it can be checked against the frames.
  private func finish(_ picture: CIImage, _ promise: Promise) {
    do {
      let scale = min(1, 2560 / max(picture.extent.width, picture.extent.height))
      let small = picture.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
      let frame = try PageReader.frame(from: try luma(small), at: CACurrentMediaTime() * 1000, turn: turn, stops: nil)
      let saved = try PhotoStore.shared.save(picture, quality: 0.95)
      promise.resolve(["uri": saved.url.absoluteString, "width": Int(saved.size.width), "height": Int(saved.size.height), "frame": frame] as [String: Any])
    } catch {
      promise.reject("ERR_PHOTO", "The photo could not be read")
    }
  }

  private let context = CIContext()
  private func luma(_ image: CIImage) throws -> CVPixelBuffer {
    var buffer: CVPixelBuffer?
    let width = Int(image.extent.width), height = Int(image.extent.height)
    let options = [kCVPixelBufferIOSurfacePropertiesKey: [:]] as CFDictionary
    CVPixelBufferCreate(nil, width, height, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange, options, &buffer)
    guard let buffer else { throw ScanFault.photo }
    context.render(image, to: buffer)
    return buffer
  }
}
