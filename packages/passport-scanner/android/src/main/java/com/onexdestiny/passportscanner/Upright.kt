package com.onexdestiny.passportscanner

/** Turns points back: from a picture that was turned clockwise for reading, to the upright frame everything else uses. */
object Upright {
  /** @param width size of the upright frame, not of the turned one */
  fun back(x: Float, y: Float, turn: Int, width: Int, height: Int): Pair<Float, Float> = when (turn) {
    90 -> Pair(y, height - x)
    180 -> Pair(width - x, height - y)
    270 -> Pair(width - y, x)
    else -> Pair(x, y)
  }
}
