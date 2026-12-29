// look <명령> ...
//  blank <그림들>            그림마다 가운데 영역(18~80%)에서 글자 없이 이어지는 가장 긴 빈 띠의 비율과, 빈 색
//  frames <영상> <초당 장수> <나갈 폴더> [시작 끝]   영상을 잘라 빈 정도를 재고 frames.csv 와 작은 그림을 남긴다
//  sheet <나갈 파일> <칸 폭> <줄당 칸> <그림들>      모음 그림
import AppKit
import AVFoundation
func load(_ p: String) -> CGImage? { guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil) else { return nil }; return CGImageSourceCreateImageAtIndex(s, 0, nil) }
func blank(_ im: CGImage) -> (Double, String) {
  let w = 180, h = max(1, im.height * 180 / im.width); var b = [UInt8](repeating: 0, count: w * h * 4)
  let c = CGContext(data: &b, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  c.interpolationQuality = .medium; c.draw(im, in: CGRect(x: 0, y: 0, width: w, height: h))
  var best = 0, run = 0, col = ""; let a = h * 18 / 100, z = h * 80 / 100
  for y in a..<z {
    var lo = 255, hi = 0; for x in 6..<(w - 8) { let i = (y * w + x) * 4; let g = (Int(b[i]) + Int(b[i + 1]) + Int(b[i + 2])) / 3; lo = min(lo, g); hi = max(hi, g) }
    if hi - lo < 14 { run += 1; if run > best { best = run; let i = (y * w + 90) * 4; col = String(format: "%02x%02x%02x", b[i], b[i + 1], b[i + 2]) } } else { run = 0 }
  }
  return (Double(best) / Double(z - a), col)
}
func save(_ im: CGImage, _ p: String, _ q: Double = 0.75) { let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: p) as CFURL, "public.jpeg" as CFString, 1, nil)!; CGImageDestinationAddImage(d, im, [kCGImageDestinationLossyCompressionQuality: q] as CFDictionary); CGImageDestinationFinalize(d) }
let A = CommandLine.arguments
switch A[1] {
case "blank": for p in A.dropFirst(2) { if let i = load(p) { let (r, c) = blank(i); print(String(format: "%.2f", r), c, (p as NSString).lastPathComponent, separator: "\t") } }
case "frames":
  let as_ = AVURLAsset(url: URL(fileURLWithPath: A[2])), fps = Double(A[3])!, out = A[4]; try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
  let g = AVAssetImageGenerator(asset: as_); g.requestedTimeToleranceBefore = CMTime(value: 1, timescale: 60); g.requestedTimeToleranceAfter = g.requestedTimeToleranceBefore; g.maximumSize = CGSize(width: 0, height: 900); g.appliesPreferredTrackTransform = true
  let dur = as_.duration.seconds; var t = A.count > 5 ? Double(A[5])! : 0; let end = min(dur, A.count > 6 ? Double(A[6])! : dur); var csv = ""
  while t < end { if let i = try? g.copyCGImage(at: CMTime(seconds: t, preferredTimescale: 600), actualTime: nil) { let (r, c) = blank(i); csv += String(format: "%.2f,%.2f,%@\n", t, r, c); save(i, String(format: "%@/%07.2f.jpg", out, t), 0.6) }; t += 1 / fps }
  try? csv.write(toFile: out + "/frames.csv", atomically: true, encoding: .utf8); print("길이 \(dur)")
case "sheet":
  let cw = Int(A[3])!, cols = Int(A[4])!, ims = A.dropFirst(5).compactMap { p in load(p).map { ((p as NSString).lastPathComponent, $0) } }; let lab = 26
  let hs = ims.map { $0.1.height * cw / $0.1.width }; let rows = stride(from: 0, to: ims.count, by: cols).map { hs[$0..<min($0 + cols, hs.count)].max()! + lab }
  let W = (cw + 8) * cols, H = rows.reduce(0, +)
  let c = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!; c.setFillColor(CGColor(gray: 0.45, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: W, height: H)); c.interpolationQuality = .high
  NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false); var y = H
  for (r, rh) in rows.enumerated() { for k in 0..<cols where r * cols + k < ims.count { let (n, i) = ims[r * cols + k], h = hs[r * cols + k]; c.draw(i, in: CGRect(x: k * (cw + 8) + 4, y: y - lab - h, width: cw, height: h))
      let s = (n as NSString).deletingPathExtension.components(separatedBy: "__").last!; (s as NSString).draw(at: CGPoint(x: k * (cw + 8) + 6, y: y - 21), withAttributes: [.font: NSFont.boldSystemFont(ofSize: 14), .foregroundColor: NSColor.white]) }; y -= rh }
  save(c.makeImage()!, A[2], 0.82); print("모음 \(ims.count)장")
default: break }
