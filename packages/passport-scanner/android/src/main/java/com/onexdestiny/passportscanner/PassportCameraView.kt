package com.onexdestiny.passportscanner

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CaptureRequest
import android.hardware.camera2.CaptureResult
import android.hardware.camera2.TotalCaptureResult
import android.os.SystemClock
import android.util.Size
import android.view.WindowManager
import androidx.annotation.OptIn
import androidx.camera.camera2.interop.Camera2CameraInfo
import androidx.camera.camera2.interop.Camera2Interop
import androidx.camera.camera2.interop.ExperimentalCamera2Interop
import androidx.camera.core.AspectRatio
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.google.mlkit.vision.common.InputImage
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.Executors
import kotlin.math.atan
import kotlin.math.ln
import kotlin.math.max

/** The camera window. It reports what each frame holds and takes one photo when asked. All decisions are made in src/core. */
@OptIn(ExperimentalCamera2Interop::class)
class PassportCameraView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  val onFrame by EventDispatcher()
  val onReady by EventDispatcher()
  val onFault by EventDispatcher()

  private val preview = PreviewView(context).apply {
    layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
    scaleType = PreviewView.ScaleType.FILL_CENTER
    // A texture follows React Native's own clipping and layering; a surface doesn't.
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
  }
  private val worker = Executors.newSingleThreadExecutor()
  private val main = ContextCompat.getMainExecutor(context)
  private val reader = PageReader()
  private val store = PhotoStore(context)
  private var provider: ProcessCameraProvider? = null
  private var camera: Camera? = null
  private var capture: ImageCapture? = null
  private var closed = false
  private var lastSent = 0L
  @Volatile private var stops: Double? = null
  @Volatile private var turn = 0
  private var active = false
  private var torch = false
  private var zoom = 1f
  /** Set when a frame arrives. Some phones bind the camera and then send nothing, mostly just after the permission dialog. */
  @Volatile private var seen = false
  private var retries = 0
  private val nudge = Runnable {
    if (closed || !active || seen) return@Runnable
    if (retries >= MAX_RETRIES) return@Runnable
    retries++
    provider?.unbindAll()
    camera = null
    capture = null
    start()
  }

  init {
    addView(preview)
  }

  /** React Native sets this view's size but doesn't pass it on to views it didn't make. */
  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    val width = right - left
    val height = bottom - top
    preview.measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
    preview.layout(0, 0, width, height)
  }

  fun setActive(value: Boolean) {
    if (value == active) return
    active = value
    if (value) {
      retries = 0
      start()
    } else {
      removeCallbacks(nudge)
      provider?.unbindAll()
      camera = null
      capture = null
    }
  }

  fun setTurn(value: Int) { turn = value }

  fun setTorch(value: Boolean) {
    torch = value
    camera?.takeIf { it.cameraInfo.hasFlashUnit() }?.cameraControl?.enableTorch(value)
  }

  fun setZoom(value: Float) {
    zoom = value
    camera?.cameraControl?.setZoomRatio(value)
  }

  private fun start() {
    val waiting = ProcessCameraProvider.getInstance(context)
    waiting.addListener({
      if (closed || !active) return@addListener
      try {
        provider = waiting.get().also(::bind)
      } catch (e: Exception) {
        onFault(mapOf("code" to "camera-unavailable"))
      }
    }, main)
  }

  private fun sized(width: Int, height: Int) = ResolutionSelector.Builder()
    .setAspectRatioStrategy(AspectRatioStrategy(AspectRatio.RATIO_4_3, AspectRatioStrategy.FALLBACK_RULE_AUTO))
    .setResolutionStrategy(ResolutionStrategy(Size(width, height), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
    .build()

  private fun bind(cameras: ProcessCameraProvider) {
    val owner = appContext.currentActivity as? LifecycleOwner ?: return onFault(mapOf("code" to "camera-unavailable"))
    if (!cameras.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA)) return onFault(mapOf("code" to "no-camera"))
    val shown = Preview.Builder()
      .setResolutionSelector(sized(1440, 1080))
      .also { Camera2Interop.Extender(it).setSessionCaptureCallback(light) }
      .build()
      .also { it.surfaceProvider = preview.surfaceProvider }
    val looking = ImageAnalysis.Builder()
      .setResolutionSelector(sized(1920, 1440))
      .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
      .build()
      .also { it.setAnalyzer(worker, ::look) }
    val still = ImageCapture.Builder()
      .setResolutionSelector(sized(3264, 2448))
      .setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY)
      .build()
    cameras.unbindAll()
    capture = still
    seen = false
    camera = cameras.bindToLifecycle(owner, CameraSelector.DEFAULT_BACK_CAMERA, shown, looking, still).also(::describe)
    setZoom(zoom)
    if (torch) setTorch(true)
    // If no frame comes, bind again rather than leave a black window.
    removeCallbacks(nudge)
    postDelayed(nudge, FIRST_FRAME_MS)
  }

  /** Tells the app what this lens can do, so it can pick a zoom that keeps the phone at a comfortable distance. */
  private fun describe(camera: Camera) {
    val info = Camera2CameraInfo.from(camera.cameraInfo)
    val sensor = info.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE)
    val focal = info.getCameraCharacteristic(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS)?.firstOrNull()
    val nearest = info.getCameraCharacteristic(CameraCharacteristics.LENS_INFO_MINIMUM_FOCUS_DISTANCE) ?: 0f
    val view = if (sensor != null && focal != null) Math.toDegrees(2.0 * atan(sensor.height / (2.0 * focal))) else 53.0
    onReady(
      mapOf(
        "fieldOfView" to view,
        "nearest" to if (nearest > 0f) 1000.0 / nearest else 0.0,
        "maxZoom" to (camera.cameraInfo.zoomState.value?.maxZoomRatio ?: 1f).toDouble(),
        "hasTorch" to camera.cameraInfo.hasFlashUnit(),
      ),
    )
  }

  /** Works out how bright the room is from the shutter, gain and aperture the camera chose. */
  private val light = object : CameraCaptureSession.CaptureCallback() {
    override fun onCaptureCompleted(session: CameraCaptureSession, request: CaptureRequest, result: TotalCaptureResult) {
      val shutter = result.get(CaptureResult.SENSOR_EXPOSURE_TIME) ?: return
      val gain = result.get(CaptureResult.SENSOR_SENSITIVITY) ?: return
      val aperture = result.get(CaptureResult.LENS_APERTURE) ?: 1.8f
      if (shutter > 0 && gain > 0) stops = ln(aperture * aperture / (shutter / 1e9) * 100.0 / gain) / ln(2.0)
    }
  }

  @OptIn(ExperimentalGetImage::class)
  private fun look(proxy: ImageProxy) {
    val image = proxy.image
    if (image != null) seen = true
    val now = SystemClock.elapsedRealtime()
    if (closed || image == null || now - lastSent < GAP_MS) return proxy.close()
    lastSent = now
    val sensorTurn = proxy.imageInfo.rotationDegrees
    val extra = turn
    val sideways = sensorTurn % 180 != 0
    val width = if (sideways) proxy.height else proxy.width
    val height = if (sideways) proxy.width else proxy.height
    val plane = proxy.planes[0]
    val bytes = plane.buffer
    val grid = LumaGrid.of(proxy.width, proxy.height, plane.rowStride, sensorTurn) { bytes.get(it).toInt() and 0xff }
    reader.read(InputImage.fromMediaImage(image, (sensorTurn + extra) % 360))
      .addOnSuccessListener(worker) { text ->
        val frame = PageReader.frame(now, width, height, PageReader.lines(text, extra, width, height), grid, stops, extra)
        main.execute { if (!closed && active) onFrame(frame) }
      }
      .addOnCompleteListener(worker) { proxy.close() }
  }

  fun takePhoto(promise: Promise) {
    val still = capture ?: return promise.reject(CodedException("ERR_CAMERA", "The camera is not running", null))
    still.takePicture(worker, object : ImageCapture.OnImageCapturedCallback() {
      override fun onCaptureSuccess(image: ImageProxy) {
        try {
          finish(upright(image), promise)
        } catch (e: Exception) {
          promise.reject(CodedException("ERR_PHOTO", "The photo could not be read", null))
        }
      }

      override fun onError(e: ImageCaptureException) = promise.reject(CodedException("ERR_PHOTO", "The photo could not be taken", null))
    })
  }

  private fun upright(image: ImageProxy): Bitmap = image.use {
    val buffer = it.planes[0].buffer
    val bytes = ByteArray(buffer.remaining()).also(buffer::get)
    val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: throw IllegalStateException("not a picture")
    val turned = it.imageInfo.rotationDegrees
    if (turned == 0) raw else Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, Matrix().apply { postRotate(turned.toFloat()) }, true).also { _ -> raw.recycle() }
  }

  /** The photo is read again, at a size the reader is quick with, so it can be checked against the frames. */
  private fun finish(photo: Bitmap, promise: Promise) {
    val scale = minOf(1f, READ_LONGEST.toFloat() / max(photo.width, photo.height))
    val small = if (scale < 1f) Bitmap.createScaledBitmap(photo, (photo.width * scale).toInt(), (photo.height * scale).toInt(), true) else photo
    val pixels = IntArray(small.width * small.height)
    small.getPixels(pixels, 0, small.width, 0, 0, small.width, small.height)
    val grid = LumaGrid.of(small.width, small.height, small.width, 0) { i ->
      val p = pixels[i]
      (299 * (p shr 16 and 0xff) + 587 * (p shr 8 and 0xff) + 114 * (p and 0xff)) / 1000
    }
    val extra = turn
    reader.read(InputImage.fromBitmap(small, extra))
      .addOnSuccessListener(worker) { text ->
        val file = store.save(photo, 95)
        val lines = PageReader.lines(text, extra, small.width, small.height)
        val frame = PageReader.frame(SystemClock.elapsedRealtime(), small.width, small.height, lines, grid, null, extra)
        promise.resolve(mapOf("uri" to "file://${file.path}", "width" to photo.width, "height" to photo.height, "frame" to frame))
      }
      .addOnFailureListener(worker) { promise.reject(CodedException("ERR_PHOTO", "The photo could not be read", null)) }
  }

  /** Keeps the passport out of screenshots, recordings and the list of recent apps while the camera is open. */
  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    appContext.currentActivity?.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    // Turned on before it was on screen and nothing bound: try now.
    if (active && !closed && camera == null) start()
  }

  override fun onDetachedFromWindow() {
    appContext.currentActivity?.window?.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    super.onDetachedFromWindow()
  }

  @SuppressLint("MissingSuperCall")
  fun close() {
    closed = true
    removeCallbacks(nudge)
    provider?.unbindAll()
    reader.close()
    worker.shutdown()
  }

  private companion object {
    const val GAP_MS = 110L
    /** A working camera sends its first frame well inside this. */
    const val FIRST_FRAME_MS = 2500L
    const val MAX_RETRIES = 2
    const val READ_LONGEST = 2560
  }
}
