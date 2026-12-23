import AVFoundation
import ExpoModulesCore

public class PassportScannerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PassportScanner")

    AsyncFunction("getPermissionAsync") { Self.permission(AVCaptureDevice.authorizationStatus(for: .video)) }

    AsyncFunction("requestPermissionAsync") { (promise: Promise) in
      AVCaptureDevice.requestAccess(for: .video) { _ in
        promise.resolve(Self.permission(AVCaptureDevice.authorizationStatus(for: .video)))
      }
    }

    AsyncFunction("cutPhotoAsync") { (uri: String, quad: [Double], longest: Double, quality: Double) -> [String: Any] in
      guard quad.count == 8, let source = PhotoStore.shared.own(uri) else { throw PhotoGone() }
      let page = try PhotoStore.shared.cut(source, quad: quad, longest: longest, quality: quality / 100)
      return ["uri": page.url.absoluteString, "width": Int(page.size.width), "height": Int(page.size.height), "bytes": page.bytes]
    }

    AsyncFunction("discardAsync") { (uri: String) -> Bool in
      guard let file = PhotoStore.shared.own(uri) else { return false }
      PhotoStore.shared.remove(file)
      return true
    }

    AsyncFunction("discardAllAsync") { PhotoStore.shared.clear() }

    View(PassportCameraView.self) {
      Events("onFrame", "onReady", "onFault")
      Prop("active") { (view: PassportCameraView, value: Bool) in view.setActive(value) }
      Prop("turn") { (view: PassportCameraView, value: Int) in view.setTurn(value) }
      Prop("torch") { (view: PassportCameraView, value: Bool) in view.setTorch(value) }
      Prop("zoom") { (view: PassportCameraView, value: Double) in view.setZoom(value) }
      AsyncFunction("takePhotoAsync") { (view: PassportCameraView, promise: Promise) in view.takePhoto(promise) }
    }
  }

  private static func permission(_ status: AVAuthorizationStatus) -> [String: Any] {
    let granted = status == .authorized
    return ["granted": granted, "canAskAgain": status == .notDetermined, "status": granted ? "granted" : status == .notDetermined ? "undetermined" : "denied", "expires": "never"]
  }
}

final class PhotoGone: Exception {
  override var reason: String { "That photo is gone" }
}
