package com.onexdestiny.passportscanner

import com.google.android.gms.tasks.Task
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.Closeable

/** Reads text with the reader that ships inside the app. What it reads goes to the scanner and nowhere else: never log it. */
class PageReader : Closeable {
  private val client = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)

  fun read(image: InputImage): Task<Text> = client.process(image)

  override fun close() = client.close()

  companion object {
    /** @param turn extra quarter turn used while reading. Boxes come back as if it hadn't been. */
    fun lines(text: Text, turn: Int, width: Int, height: Int): List<Map<String, Any>> =
      text.textBlocks.flatMap { it.lines }.mapNotNull { line ->
        val corners = line.cornerPoints ?: return@mapNotNull null
        if (corners.size != 4) return@mapNotNull null
        val box = corners.flatMap { p ->
          val (x, y) = Upright.back(p.x.toFloat(), p.y.toFloat(), turn, width, height)
          listOf(x.toDouble(), y.toDouble())
        }
        mapOf("text" to line.text, "box" to box)
      }

    fun frame(at: Long, width: Int, height: Int, lines: List<Map<String, Any>>, grid: LumaGrid, stops: Double?, turn: Int): Map<String, Any> {
      val out = mutableMapOf<String, Any>(
        "at" to at.toDouble(),
        "width" to width,
        "height" to height,
        "lines" to lines,
        "turn" to turn,
        "grid" to mapOf(
          "cols" to grid.cols,
          "rows" to grid.rows,
          "mean" to grid.mean.toList(),
          "hot" to grid.hot.map { it.toDouble() },
          "near" to grid.near.map { it.toDouble() },
          "wide" to grid.wide.map { it.toDouble() },
        ),
      )
      if (stops != null) out["stops"] = stops
      return out
    }
  }
}
