import CoreImage
import Foundation
import UIKit

/// Keeps scan photos in one private folder: locked with the phone, never backed up, and emptied when asked.
/// Pictures are written fresh, so none carries a location or any other hidden detail.
final class PhotoStore {
  static let shared = PhotoStore()
  private let context = CIContext()
  private let folder: URL

  private init() {
    var url = FileManager.default.temporaryDirectory.appendingPathComponent("passport-scans", isDirectory: true)
    try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try? url.setResourceValues(values)
    folder = url
  }

  func save(_ image: CIImage, quality: Double) throws -> (url: URL, size: CGSize, bytes: Int) {
    guard let picture = context.createCGImage(image, from: image.extent.integral),
      let data = UIImage(cgImage: picture).jpegData(compressionQuality: quality)
    else { throw ScanFault.photo }
    let url = folder.appendingPathComponent("\(UUID().uuidString).jpg")
    try data.write(to: url, options: [.atomic, .completeFileProtection])
    return (url, CGSize(width: picture.width, height: picture.height), data.count)
  }

  /// The file behind an address, only if it is one of ours.
  func own(_ uri: String) -> URL? {
    guard let url = URL(string: uri), url.isFileURL else { return nil }
    let file = url.standardizedFileURL
    guard file.deletingLastPathComponent().path == folder.standardizedFileURL.path else { return nil }
    return FileManager.default.fileExists(atPath: file.path) ? file : nil
  }

  func remove(_ url: URL) { try? FileManager.default.removeItem(at: url) }

  func clear() {
    let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
    files.forEach(remove)
  }

  /// Cuts the page out, straightens it and stands it upright.
  /// - Parameter quad: the page's corners as shares of the picture, clockwise from the page's own top left
  func cut(_ source: URL, quad: [Double], longest: Double, quality: Double) throws -> (url: URL, size: CGSize, bytes: Int) {
    guard let whole = CIImage(contentsOf: source) else { throw ScanFault.photo }
    let size = whole.extent.size
    let middle = CGPoint(x: (quad[0] + quad[2] + quad[4] + quad[6]) / 4, y: (quad[1] + quad[3] + quad[5] + quad[7]) / 4)
    // A little table round the page is better than a clipped edge.
    let corner = { (i: Int) -> CIVector in
      let x = middle.x + (quad[i * 2] - middle.x) * 1.03, y = middle.y + (quad[i * 2 + 1] - middle.y) * 1.03
      return CIVector(x: x * size.width, y: (1 - y) * size.height)
    }
    let straight = whole.applyingFilter(
      "CIPerspectiveCorrection",
      parameters: ["inputTopLeft": corner(0), "inputTopRight": corner(1), "inputBottomRight": corner(2), "inputBottomLeft": corner(3)]
    )
    let scale = min(1, longest / max(straight.extent.width, straight.extent.height))
    let page = try save(straight.transformed(by: CGAffineTransform(scaleX: scale, y: scale)), quality: quality)
    remove(source)
    return page
  }
}
