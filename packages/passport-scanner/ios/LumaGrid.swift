/// Light and sharpness on a coarse grid, read straight from the camera's brightness plane. No picture is made.
/// The same sums as harness/film.py and LumaGrid.kt.
struct LumaGrid {
  static let cols = 48
  static let rows = 64
  /// At or above this a pixel is burnt out: nothing printed there can be read.
  private static let burnt = 250

  var mean = [Int](repeating: 0, count: cols * rows)
  var hot = [Double](repeating: 0, count: cols * rows)
  var near = [Double](repeating: 0, count: cols * rows)
  var wide = [Double](repeating: 0, count: cols * rows)

  /// - Parameter plane: brightness bytes of an upright picture
  init(plane: UnsafePointer<UInt8>, width: Int, height: Int, stride: Int) {
    let cw = width / Self.cols
    let ch = height / Self.rows
    guard cw >= 5, ch >= 1 else { return }
    for r in 0..<Self.rows {
      for c in 0..<Self.cols {
        var sum = 0, hotCount = 0, d1 = 0, d4 = 0, taken = 0
        for y in Swift.stride(from: 0, to: ch, by: 2) {
          let row = plane + (r * ch + y) * stride + c * cw
          for x in 0..<cw {
            let v = Int(row[x])
            sum += v
            if v >= Self.burnt { hotCount += 1 }
            if x >= 1 { let d = v - Int(row[x - 1]); d1 += d * d }
            if x >= 4 { let d = v - Int(row[x - 4]); d4 += d * d }
          }
          taken += 1
        }
        let n = r * Self.cols + c
        mean[n] = Int((Double(sum) / Double(taken * cw)).rounded())
        hot[n] = Double(hotCount) / Double(taken * cw)
        near[n] = Double(d1) / Double(taken * (cw - 1))
        wide[n] = Double(d4) / Double(taken * (cw - 4))
      }
    }
  }

  var body: [String: Any] {
    ["cols": Self.cols, "rows": Self.rows, "mean": mean, "hot": hot, "near": near, "wide": wide]
  }
}
