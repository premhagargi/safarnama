package com.onexdestiny.passportscanner

import org.junit.Assert.assertEquals
import org.junit.Test
import kotlin.math.abs

class LumaGridTest {
  private val width = 288
  private val height = 384
  private val upright = javaClass.getResource("/grid.luma")!!.readBytes()
  private val want = javaClass.getResource("/grid.txt")!!.readText().trim().lines().map { l -> l.split(" ").map { it.toFloat() } }

  private fun check(grid: LumaGrid) {
    val got = listOf(grid.mean.map { it.toFloat() }, grid.hot.toList(), grid.near.toList(), grid.wide.toList())
    val room = listOf(1f, 0.006f, 0.06f, 0.06f)
    got.forEachIndexed { k, list -> list.forEachIndexed { i, v -> assertEquals("sum $k cell $i", want[k][i], v, room[k] + abs(v) * 1e-4f) } }
  }

  @Test fun `an upright picture matches the reference`() = check(LumaGrid.of(width, height, width, 0) { upright[it].toInt() and 0xff })

  /** Phone sensors lie on their side. The same picture stored turned, with padding, has to give the same grid. */
  @Test fun `a turned picture gives the same grid`() {
    for (turn in listOf(90, 180, 270)) {
      val w = if (turn == 180) width else height
      val h = if (turn == 180) height else width
      val stride = w + 13
      val raw = ByteArray(stride * h)
      for (y in 0 until height) for (x in 0 until width) {
        // Where this upright pixel sits before the picture is turned clockwise by `turn`.
        val (rx, ry) = when (turn) {
          90 -> Pair(y, h - 1 - x)
          180 -> Pair(w - 1 - x, h - 1 - y)
          else -> Pair(w - 1 - y, x)
        }
        raw[ry * stride + rx] = upright[y * width + x]
      }
      check(LumaGrid.of(w, h, stride, turn) { raw[it].toInt() and 0xff })
    }
  }

  @Test fun `boxes come back to the upright frame`() {
    // A point 10 across and 20 down in a 288 by 384 frame, as seen after each turn clockwise.
    assertEquals(Pair(10f, 20f), Upright.back(384f - 20f, 10f, 90, 288, 384))
    assertEquals(Pair(10f, 20f), Upright.back(288f - 10f, 384f - 20f, 180, 288, 384))
    assertEquals(Pair(10f, 20f), Upright.back(20f, 288f - 10f, 270, 288, 384))
  }
}
