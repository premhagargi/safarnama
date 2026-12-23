package com.onexdestiny.passportscanner

/**
 * Light and sharpness on a coarse grid, read straight from the camera's brightness plane. No picture is made.
 * The same sums as harness/film.py and ios/LumaGrid.swift: LumaGridTest checks this one against the first.
 * Plain Kotlin with nothing from Android, so it can be tested anywhere.
 */
class LumaGrid(val cols: Int, val rows: Int) {
  val mean = IntArray(cols * rows)
  val hot = FloatArray(cols * rows)
  val near = FloatArray(cols * rows)
  val wide = FloatArray(cols * rows)

  companion object {
    const val COLS = 48
    const val ROWS = 64
    /** At or above this a pixel is burnt out: nothing printed there can be read. */
    private const val BURNT = 250

    /**
     * @param at brightness of the byte at an index into the plane
     * @param turn degrees clockwise the picture has to be turned to stand upright: 0, 90, 180 or 270
     */
    inline fun of(width: Int, height: Int, stride: Int, turn: Int, at: (Int) -> Int): LumaGrid {
      val upW = if (turn % 180 == 0) width else height
      val upH = if (turn % 180 == 0) height else width
      // Index of upright (x, y) is start + x * stepX + y * stepY.
      val start: Int
      val stepX: Int
      val stepY: Int
      when (turn) {
        90 -> { start = (height - 1) * stride; stepX = -stride; stepY = 1 }
        180 -> { start = (height - 1) * stride + width - 1; stepX = -1; stepY = -stride }
        270 -> { start = width - 1; stepX = stride; stepY = -1 }
        else -> { start = 0; stepX = 1; stepY = stride }
      }
      val grid = LumaGrid(COLS, ROWS)
      val cw = upW / COLS
      val ch = upH / ROWS
      if (cw < 5 || ch < 1) return grid
      val line = IntArray(cw)
      for (r in 0 until ROWS) for (c in 0 until COLS) {
        var sum = 0L
        var burnt = 0
        var d1 = 0L
        var d4 = 0L
        var taken = 0
        var y = 0
        while (y < ch) {
          var i = start + c * cw * stepX + (r * ch + y) * stepY
          for (x in 0 until cw) {
            val v = at(i)
            line[x] = v
            sum += v
            if (v >= burntAt) burnt++
            if (x >= 1) { val d = v - line[x - 1]; d1 += d * d }
            if (x >= 4) { val d = v - line[x - 4]; d4 += d * d }
            i += stepX
          }
          taken++
          y += 2
        }
        val n = r * COLS + c
        grid.mean[n] = Math.round(sum.toFloat() / (taken * cw))
        grid.hot[n] = burnt.toFloat() / (taken * cw)
        grid.near[n] = d1.toFloat() / (taken * (cw - 1))
        grid.wide[n] = d4.toFloat() / (taken * (cw - 4))
      }
      return grid
    }

    @PublishedApi internal const val burntAt = BURNT
  }
}
