package com.onexdestiny.passportscanner

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.net.Uri
import java.io.File
import java.util.UUID
import kotlin.math.hypot
import kotlin.math.min

/**
 * Keeps scan photos in one private folder that is never backed up, and empties it when asked.
 * Pictures are written fresh, so none carries a location or any other hidden detail.
 */
class PhotoStore(context: Context) {
  private val folder = File(context.noBackupFilesDir, "passport-scans").apply { mkdirs() }

  fun save(bitmap: Bitmap, quality: Int): File {
    val file = File(folder, "${UUID.randomUUID()}.jpg")
    file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, quality, it) }
    return file
  }

  /** The file behind an address, only if it is one of ours. */
  fun own(uri: String): File? {
    val file = File(Uri.parse(uri).path ?: return null).canonicalFile
    return file.takeIf { it.parentFile == folder.canonicalFile && it.exists() }
  }

  fun clear() {
    folder.listFiles()?.forEach { it.delete() }
  }

  /**
   * Cuts the page out, straightens it and stands it upright.
   * @param quad the page's corners as shares of the picture, clockwise from the page's own top left
   */
  fun cut(source: File, quad: List<Double>, longest: Int, quality: Int): Pair<File, Bitmap> {
    val whole = BitmapFactory.decodeFile(source.path) ?: throw IllegalStateException("The photo could not be opened")
    val from = FloatArray(8) { i -> (quad[i] * if (i % 2 == 0) whole.width else whole.height).toFloat() }
    grow(from, 1.03f)
    val width = min(longest.toFloat(), hypot(from[2] - from[0], from[3] - from[1])).toInt().coerceAtLeast(1)
    val height = (width * hypot(from[6] - from[0], from[7] - from[1]) / hypot(from[2] - from[0], from[3] - from[1])).toInt().coerceAtLeast(1)
    val to = floatArrayOf(0f, 0f, width.toFloat(), 0f, width.toFloat(), height.toFloat(), 0f, height.toFloat())
    val page = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val matrix = Matrix().apply { setPolyToPoly(from, 0, to, 0, 4) }
    Canvas(page).drawBitmap(whole, matrix, Paint(Paint.FILTER_BITMAP_FLAG))
    whole.recycle()
    val file = save(page, quality)
    source.delete()
    return Pair(file, page)
  }

  /** A little table round the page is better than a clipped edge. */
  private fun grow(q: FloatArray, by: Float) {
    val cx = (q[0] + q[2] + q[4] + q[6]) / 4
    val cy = (q[1] + q[3] + q[5] + q[7]) / 4
    for (i in 0 until 4) {
      q[i * 2] = cx + (q[i * 2] - cx) * by
      q[i * 2 + 1] = cy + (q[i * 2 + 1] - cy) * by
    }
  }
}
