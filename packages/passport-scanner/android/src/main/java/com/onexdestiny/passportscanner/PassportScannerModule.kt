package com.onexdestiny.passportscanner

import android.Manifest
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PassportScannerModule : Module() {
  private val store by lazy { PhotoStore(appContext.reactContext ?: throw Exceptions.ReactContextLost()) }

  override fun definition() = ModuleDefinition {
    Name("PassportScanner")

    AsyncFunction("getPermissionAsync") { promise: Promise ->
      Permissions.getPermissionsWithPermissionsManager(appContext.permissions, promise, Manifest.permission.CAMERA)
    }

    AsyncFunction("requestPermissionAsync") { promise: Promise ->
      Permissions.askForPermissionsWithPermissionsManager(appContext.permissions, promise, Manifest.permission.CAMERA)
    }

    AsyncFunction("cutPhotoAsync") { uri: String, quad: List<Double>, longest: Int, quality: Int ->
      if (quad.size != 8) throw CodedException("ERR_PHOTO", "Four corners are needed", null)
      val source = store.own(uri) ?: throw CodedException("ERR_PHOTO", "That photo is gone", null)
      val (file, page) = store.cut(source, quad, longest, quality)
      mapOf("uri" to "file://${file.path}", "width" to page.width, "height" to page.height, "bytes" to file.length().toDouble()).also { page.recycle() }
    }

    AsyncFunction("discardAsync") { uri: String -> store.own(uri)?.delete() ?: false }

    AsyncFunction("discardAllAsync") { store.clear() }

    View(PassportCameraView::class) {
      Events("onFrame", "onReady", "onFault")
      Prop("active") { view: PassportCameraView, value: Boolean -> view.setActive(value) }
      Prop("turn") { view: PassportCameraView, value: Int -> view.setTurn(value) }
      Prop("torch") { view: PassportCameraView, value: Boolean -> view.setTorch(value) }
      Prop("zoom") { view: PassportCameraView, value: Float -> view.setZoom(value) }
      AsyncFunction("takePhotoAsync") { view: PassportCameraView, promise: Promise -> view.takePhoto(promise) }
      OnViewDestroys { view: PassportCameraView -> view.close() }
    }
  }
}
