import CoreVideo
import ImageIO
import Vision

/// Reads text with the reader built into iOS, on the phone. What it reads goes to the scanner and nowhere else: never log it.
enum PageReader {
  /// - Parameter turn: extra quarter turn clockwise used while reading. Boxes come back as if it hadn't been.
  static func lines(in buffer: CVPixelBuffer, turn: Int) throws -> [[String: Any]] {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    // Code lines and names aren't words, so guessing at spelling would only do harm.
    request.usesLanguageCorrection = false
    request.recognitionLanguages = ["en-US"]
    try VNImageRequestHandler(cvPixelBuffer: buffer, orientation: orientation(turn), options: [:]).perform([request])

    let width = Double(CVPixelBufferGetWidth(buffer)), height = Double(CVPixelBufferGetHeight(buffer))
    let sideways = turn % 180 != 0
    let readWidth = sideways ? height : width, readHeight = sideways ? width : height
    return (request.results ?? []).compactMap { found in
      guard let best = found.topCandidates(1).first else { return nil }
      let box = [found.topLeft, found.topRight, found.bottomRight, found.bottomLeft].flatMap { p in
        // Vision counts from the bottom left, in shares of the picture it read.
        back(x: p.x * readWidth, y: (1 - p.y) * readHeight, turn: turn, width: width, height: height)
      }
      return ["text": best.string, "box": box]
    }
  }

  /// What Vision has to be told so that it sees the picture turned clockwise by this much.
  private static func orientation(_ turn: Int) -> CGImagePropertyOrientation {
    switch turn {
    case 90: return .right
    case 180: return .down
    case 270: return .left
    default: return .up
    }
  }

  static func back(x: Double, y: Double, turn: Int, width: Double, height: Double) -> [Double] {
    switch turn {
    case 90: return [y, height - x]
    case 180: return [width - x, height - y]
    case 270: return [width - y, x]
    default: return [x, y]
    }
  }

  static func frame(from buffer: CVPixelBuffer, at: Double, turn: Int, stops: Double?) throws -> [String: Any] {
    let lines = try lines(in: buffer, turn: turn)
    CVPixelBufferLockBaseAddress(buffer, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
    let width = CVPixelBufferGetWidth(buffer), height = CVPixelBufferGetHeight(buffer)
    guard let base = CVPixelBufferGetBaseAddressOfPlane(buffer, 0) else { throw ScanFault.photo }
    let grid = LumaGrid(
      plane: base.assumingMemoryBound(to: UInt8.self),
      width: width,
      height: height,
      stride: CVPixelBufferGetBytesPerRowOfPlane(buffer, 0)
    )
    var out: [String: Any] = ["at": at, "width": width, "height": height, "lines": lines, "turn": turn, "grid": grid.body]
    if let stops { out["stops"] = stops }
    return out
  }
}

enum ScanFault: Error {
  case photo
}
