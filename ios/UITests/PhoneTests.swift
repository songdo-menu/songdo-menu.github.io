// 진짜 손가락 스크롤과 누르기로 메뉴판을 돌린다. 한 장면 = "앱:버전:가게:언어:순서[:옵션]"
import UIKit
import XCTest

final class PhoneTests: XCTestCase {
  let env = ProcessInfo.processInfo.environment
  var out = "", name_ = "", n = 0
  var app = XCUIApplication(), web = XCUIApplication().webViews.firstMatch
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")

  func log(_ s: String) {
    let p = "\(out)/log.txt", d = Data("\(String(format: "%.2f", Date().timeIntervalSince1970)) \(name_) \(s)\n".utf8)
    if let h = FileHandle(forWritingAtPath: p) { h.seekToEndOfFile(); h.write(d); h.closeFile() } else { FileManager.default.createFile(atPath: p, contents: d) }
  }
  func shot(_ what: String) {
    let png = XCUIScreen.main.screenshot().pngRepresentation
    let f = "\(name_.replacingOccurrences(of: ":", with: "_"))__\(String(format: "%02d", n))-\(what).png"; n += 1
    try? png.write(to: URL(fileURLWithPath: "\(out)/\(f)")); log("shot \(f)")
  }
  /// 느린 러너에서 기다리는 시간을 늘리는 배수
  var topDone = false
  lazy var slow = env["SLOW"].flatMap(Double.init) ?? 1
  func wait(_ s: Double) { RunLoop.current.run(until: Date().addingTimeInterval(s * (slow > 1 ? 1.5 : 1))) }
  func pt(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
  /// 손가락을 댄 채 천천히 끌고, 뗴기 전에 잠깐 멈춘다
  func drag(_ from: CGFloat, _ to: CGFloat, hold: Double = 0.4, fast: Bool = false) {
    pt(0.5, from).press(forDuration: 0.02, thenDragTo: pt(0.5, to), withVelocity: fast ? .fast : 220, thenHoldForDuration: hold)
  }
  func fling(up: Bool = true) {
    if slow > 1 && name_.hasPrefix("ext") { pt(0.5, up ? 0.72 : 0.35).press(forDuration: 0.02, thenDragTo: pt(0.5, up ? 0.3 : 0.78), withVelocity: 1500, thenHoldForDuration: 0); return }   // 느린 러너의 사파리는 아주 빠른 튕김에서 멈춘 적이 있다
    pt(0.5, up ? 0.78 : 0.3).press(forDuration: 0.01, thenDragTo: pt(0.5, up ? 0.12 : 0.85), withVelocity: 4500, thenHoldForDuration: 0)
  }
  /// 가로로 눕힌 사파리에서는 isHittable 이 "Failed to determine hittability" 로 시험을 끝내 버린다. 그때는 자리만 보고 좌표로 누른다
  var byPlace = false
  func canHit(_ e: XCUIElement) -> Bool { byPlace ? !e.frame.isEmpty && app.frame.contains(CGPoint(x: e.frame.midX, y: e.frame.midY)) : e.isHittable }
  func press(_ e: XCUIElement) {
    if byPlace { app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: e.frame.midX, dy: e.frame.midY)).tap() } else { e.tap() }
  }
  @discardableResult func tap(_ label: String, prefix: Bool = false, last: Bool = false, any: Bool = false, coord: Bool = false) -> Bool {
    let pr = NSPredicate(format: prefix ? "label BEGINSWITH %@" : "label == %@", label)
    var q = (any ? web.descendants(matching: .any) : web.buttons).matching(pr)
    if !q.firstMatch.waitForExistence(timeout: 4 * slow) { q = app.descendants(matching: .any).matching(pr); if q.firstMatch.exists { log("다른 종류로 찾음 \(label) \(q.firstMatch.elementType.rawValue)") } }   // 누른 상태를 가진 버튼은 iOS 버전에 따라 종류가 다르게 잡힌다
    guard q.firstMatch.waitForExistence(timeout: 3 * slow) else { log("MISS \(label)"); shot("MISS-\(label.prefix(12))"); try? app.debugDescription.write(toFile: "\(out)/miss-\(n).txt", atomically: true, encoding: .utf8); return false }
    let els = q.allElementsBoundByIndex.filter { canHit($0) }
    guard let e = (last ? els.last : els.first) else { log("NOHIT \(label)"); shot("NOHIT-\(label.prefix(12))"); return false }
    log("tap \(label) \(e.frame)")
    if coord { e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() } else { press(e) }
    return true
  }
  /// 화면 가운데를 작게 줄인 회색 그림. 밀렸는지 비교하는 데 쓴다
  func mid() -> [UInt8] {
    guard let g = XCUIScreen.main.screenshot().image.cgImage else { return [] }
    let w = 60, h = 120; var px = [UInt8](repeating: 0, count: w * h)
    let ok = px.withUnsafeMutableBytes { b -> Bool in
      guard let c = CGContext(data: b.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }
      c.draw(g, in: CGRect(x: 0, y: 0, width: w, height: h)); return true }
    return ok ? Array(px[(w * 36)..<(w * 84)]) : []
  }
  func differ(_ a: [UInt8], _ b: [UInt8]) -> Double { a.isEmpty || a.count != b.count ? 1 : Double(zip(a, b).filter { abs(Int($0) - Int($1)) > 24 }.count) / Double(a.count) }
  /// 창을 닫은 뒤 손가락으로 실제로 밀리는지. 맨 끝일 수 있어 양쪽으로 밀어 본다
  func moves(_ what: String) {
    let a = mid(); var d = 0.0
    for (x, y) in [(0.66, 0.5), (0.4, 0.6)] { drag(CGFloat(x), CGFloat(y)); wait(0.6); d = differ(a, mid()); if d > 0.03 { break } }
    log("\(d > 0.03 ? "RESULT 밀림" : "FAIL 안 밀림") \(what) 닫은 뒤, 바뀐 화면 \(Int(d * 100))%"); if d <= 0.03 { shot("STUCK-\(what)") }
  }
  /// 도구막대가 접힌 화면의 맨 아래를 누르면 iOS 가 첫 누르기를 막대 펴는 데 쓴다. 화면이 안 바뀌면 한 번 더 누르고 적는다
  func tapSure(_ label: String, prefix: Bool = false, last: Bool = false) -> Bool {
    func open() -> Bool { ["닫기", "Close"].contains { web.buttons.matching(NSPredicate(format: "label == %@", $0)).count > 0 } }
    func opened() -> Bool { for _ in 0..<Int(4 * slow) { if open() { return true }; wait(0.8) }; return false }   // 느린 러너에서는 창이 늦게 뜬다. 떴는데 또 누르면 창 안의 줄이 눌린다
    guard tap(label, prefix: prefix, last: last) else { return false }
    if !opened() { log("참고: 첫 누르기에 창이 안 열려 다시 누름 \(label)"); shot("tap-again"); return tap(label, prefix: prefix, last: last) || open() }
    return true
  }
  func back(_ mode: String) {
    if mode == "wk" { let b = app.buttons["AppBack"]; if b.exists && b.isHittable { b.tap() } else { pt(0.0, 0.5).press(forDuration: 0.05, thenDragTo: pt(0.9, 0.5)); log("앱의 뒤로 버튼이 숨어 왼쪽 끝에서 밀어 뒤로") } }
    else {
      let b = app.buttons.matching(NSPredicate(format: "identifier == 'BackButton' OR label == 'Back'")).firstMatch
      if !(b.exists && b.isHittable) { pt(0.5, 0.975).tap(); wait(1.2); log("접힌 도구막대 펴기") }   // 사파리는 도구막대가 접히면 뒤로 버튼이 없다
      if b.exists && b.isHittable { b.tap(); log("back button") } else { pt(0.0, 0.5).press(forDuration: 0.05, thenDragTo: pt(0.9, 0.5)); log("back swipe") }
    }
    wait(1.2)
  }

  func open(_ mode: String, _ url: String, _ opt: [String: String]) -> Bool {
    let lab = XCUIApplication(); lab.terminate()
    if mode == "ext" { safari.terminate() }
    lab.launchArguments = ["-mode", mode, "-url", url, "-log", "\(out)/js.txt"]
    if let z = opt["zoom"] { lab.launchArguments += ["-zoom", z] }
    if opt["inset"] == "1" { lab.launchArguments += ["-inset", "YES"] }
    if let z = opt["text"] { lab.launchArguments += ["-text", z] }
    lab.launch()
    if mode == "ext" {
      app = safari
      if !safari.wait(for: .runningForeground, timeout: 30 * slow) {
        for l in ["Open", "열기"] { let b = XCUIApplication(bundleIdentifier: "com.apple.springboard").buttons[l]; if b.exists { b.tap() } }
        _ = safari.wait(for: .runningForeground, timeout: 20)
      }
    } else { app = lab }
    web = app.webViews.firstMatch
    for l in ["Continue", "계속", "Not Now", "나중에"]   // "Close"는 탭을 닫아 버리므로 누르지 않는다
      where mode == "ext" { let b = safari.buttons[l]; if b.exists && b.isHittable && !web.buttons[l].exists { b.tap(); log("dismiss \(l)"); wait(1) } }
    var ok = web.buttons.firstMatch.waitForExistence(timeout: slow > 1 ? 90 : 60)
    if !ok && mode == "ext" { log("다시 열기"); lab.terminate(); lab.launch(); _ = safari.wait(for: .runningForeground, timeout: 60); ok = web.buttons.firstMatch.waitForExistence(timeout: 120) }
    wait(1.5)
    if !ok { log("FAIL page did not open") }
    return ok
  }

  func scroll(_ bottom: Bool) {
    shot("top")
    for i in 1...4 { drag(0.7, 0.62); wait(0.4); shot("small\(i)") }                 // 조금씩: 사장님이 본 상황
    drag(0.6, 0.68); wait(0.4); shot("small-back")
    for i in 1...3 { drag(0.75, 0.35); wait(0.4); shot("mid\(i)") }
    if slow > 1 && name_.hasPrefix("ext") { return }   // 느린 인텔 러너에서는 튕기기 도중 시험이 멈춘다
    for i in 1...2 { fling(); shot("fling\(i)a"); wait(1.4); shot("fling\(i)b") }     // 튕기는 도중과 멎은 뒤
    fling(up: false); shot("flingdown-a"); wait(1.4); shot("flingdown-b")
    guard bottom else { return }
    for _ in 0..<(env["LONG_FLINGS"].flatMap(Int.init) ?? 9) { fling(); wait(0.25) }
    wait(1.5); shot("bottom"); drag(0.7, 0.3); wait(1.2); shot("bottom-over")
    for _ in 0..<12 { fling(up: false); wait(0.2) }
    wait(1.5); shot("back-top"); drag(0.35, 0.8, hold: 0.6); wait(1.2); shot("top-over")
  }

  /// 사파리 주소창을 위쪽(단일 탭)으로 옮긴다. iOS 17까지는 주소창 메뉴에 항목이 없어 설정 앱에서 바꾼다. 사파리를 열기 전에 부른다
  func topBar() {
    let set = XCUIApplication(bundleIdentifier: "com.apple.Preferences"); set.terminate(); set.launch(); app = set
    let any = set.descendants(matching: .any)
    func find(_ l: [String]) -> XCUIElement? {
      let q = any.matching(NSPredicate(format: "label IN %@", l))
      _ = q.firstMatch.waitForExistence(timeout: 10 * slow)
      for _ in 0..<14 { if let e = q.allElementsBoundByIndex.first(where: { $0.isHittable && $0.frame.minY > 90 && $0.frame.maxY < set.frame.height - 40 }) { return e }; drag(0.75, 0.45, hold: 0.2); wait(0.3) }
      return nil
    }
    if #available(iOS 18, *) { find(["Apps"])?.tap(); wait(1.5) }
    guard let sf = find(["Safari"]) else { log("MISS 설정 Safari"); shot("MISS-safari"); return }
    sf.tap(); wait(2)
    guard let one = find(["Single Tab", "Top"]) else { log("MISS 단일 탭"); try? set.debugDescription.write(toFile: "\(out)/settings.txt", atomically: true, encoding: .utf8); shot("MISS-single"); return }
    one.tap(); wait(1); log("주소창 위로"); shot("settings"); set.terminate()
  }
  /// 사장님이 본 상황: 위쪽 주소창, 맨 위에서 조금 내려 주소창이 접히는 순간과 멈춘 직후
  func owner() {
    shot("top")
    for (i, d) in [(0.7, 0.62), (0.7, 0.55), (0.7, 0.45)].enumerated() {
      drag(CGFloat(d.0), CGFloat(d.1), hold: 0.05); shot("r\(i + 1)-a"); wait(0.5); shot("r\(i + 1)-b"); wait(1.5); shot("r\(i + 1)-c")
      drag(0.35, 0.85, hold: 0.05); wait(1); drag(0.35, 0.85, hold: 0.05); wait(1); shot("r\(i + 1)-back")          // 맨 위로 돌아가 주소창을 다시 편다
    }
    pt(0.5, 0.7).press(forDuration: 0.01, thenDragTo: pt(0.5, 0.52), withVelocity: 900, thenHoldForDuration: 0); shot("flick-a"); wait(0.6); shot("flick-b"); wait(2); shot("flick-c")   // 가볍게 휙
    for i in 1...4 { drag(0.7, 0.62, hold: 0.05); wait(0.5); shot("step\(i)") }
    for i in 1...3 { drag(0.62, 0.7, hold: 0.05); wait(0.5); shot("up\(i)") }
  }

  // 언어별 글자
  let W: [String: [String]] = ["ko": ["못 먹는 재료 고르기", "돼지고기", "메뉴 보기", "직원에게 보여 주기", "닫기", "전체 분류", "언어"],
                               "en": ["Choose what you don’t eat", "Pork", "See the menu", "Show to staff", "Close", "All sections", "Language"]]

  /// 화면 가운데가 한 색뿐인지(덮개만 보이고 창과 메뉴가 안 그려진 상태)
  func flat() -> Bool { let m = mid(); guard let a = m.min(), let b = m.max() else { return false }; return Int(b) - Int(a) < 14 }
  /// 창을 거듭 여닫으며 창이 제대로 그려지는지 본다
  func sheets(_ lang: String) {
    let w = W[lang]!; var bad = 0, all = 0, late = 0, eaten = 0, slowest = 0.0
    func isOpen() -> Bool { web.buttons.matching(NSPredicate(format: "label == %@", w[4])).count > 0 }
    for i in 1...6 {
      for (k, l) in [("cats", w[5]), ("lang", "\(w[6]):"), ("avoid", w[0])] {
        let before = mid(); guard tap(l, prefix: k == "lang", last: k != "cats") else { continue }
        var pressed = Date(); wait(1.5); var up = differ(before, mid()) > 0.1
        if !isOpen() { wait(2); if !isOpen() { eaten += 1; log("참고: 첫 누르기를 도구막대가 가져감 \(i) \(k)"); guard tap(l, prefix: k == "lang", last: k != "cats") else { continue }; pressed = Date(); wait(1.5); up = differ(before, mid()) > 0.1 } }
        if !up {   // 누른 뒤에도 화면이 그대로다. 창이 문서에는 떴는지(isOpen)와 나눠 적고, 보일 때까지 기다린다
          late += 1; log("FAIL 창이 안 보임 \(i) \(k), 문서에는 \(isOpen() ? "열림" : "안 열림")"); shot("UNSEEN-\(i)-\(k)")
          while !up && Date().timeIntervalSince(pressed) < 60 { wait(1); up = differ(before, mid()) > 0.1 }
          log("\(up ? "보임" : "60초 뒤에도 안 보임"), 누른 뒤 \(Int(Date().timeIntervalSince(pressed)))초, 문서에는 \(isOpen() ? "열림" : "안 열림")"); shot("UNSEEN-\(i)-\(k)-later")
        }
        log("창 \(i) \(k) \(String(format: "%.1f", Date().timeIntervalSince(pressed)))초"); slowest = max(slowest, Date().timeIntervalSince(pressed)); all += 1; let t = Date(); var g = flat()
        if g { bad += 1; log("FAIL 창이 안 그려짐 \(i) \(k)"); shot("GREY-\(i)-\(k)"); while g && Date().timeIntervalSince(t) < 40 { wait(3); g = flat() }; log(g ? "FAIL 40초 뒤에도 그대로" : "\(Int(Date().timeIntervalSince(t)))초 뒤 그려짐"); shot("GREY-\(i)-\(k)-later") }
        else if i == 1 { shot("ok-\(k)") }
        tap(w[4]); wait(1.2)
        if flat() { log("FAIL 닫은 뒤 메뉴가 안 그려짐 \(i) \(k)"); shot("GREY-\(i)-\(k)-closed") }
      }
      drag(0.7, 0.5); wait(0.5)
    }
    log("RESULT 창 \(all)번 중 안 그려짐 \(bad)번, 늦게 보임 \(late)번, 가장 늦은 것 \(String(format: "%.1f", slowest))초, 첫 누르기를 도구막대가 가져간 것 \(eaten)번")
  }

  /// 시뮬레이터를 막 켠 뒤(reboot=1) 처음 여는 창이 보일 때까지 걸리는 시간. 전체 흐름처럼 조금 민 다음 언어, 전체 분류, 재료 순서로 한 번씩 연다
  func first(_ lang: String) {
    let w = W[lang]!; func isOpen() -> Bool { web.buttons.matching(NSPredicate(format: "label == %@", w[4])).count > 0 }
    drag(0.72, 0.5); wait(1)
    for (k, l) in [("lang", "\(w[6]):"), ("cats", w[5]), ("avoid", w[0])] {
      let before = mid(); guard tap(l, prefix: k == "lang", last: k != "cats") else { continue }
      var t = Date(), up = false, eaten = false
      while !up && Date().timeIntervalSince(t) < 90 {
        wait(0.3); let m = mid(); up = differ(before, m) > 0.25 && isOpen()   // 도구막대만 펴진 것과 가르려고 문서에 창이 열렸는지도 본다
        if !up && !eaten && Date().timeIntervalSince(t) > 6 && !isOpen() { eaten = true; log("참고: 6초 동안 안 열려 다시 누름 \(k)"); shot("AGAIN-\(k)"); tap(l, prefix: k == "lang", last: k != "cats"); t = Date() }
      }
      let s = Date().timeIntervalSince(t); log("\(up && s < 5 ? "RESULT" : "FAIL") 첫 창 \(k) \(up ? "보임" : "안 보임") \(String(format: "%.1f", s))초\(eaten ? ", 두 번째 누르기부터" : "")"); if !up || s >= 5 { shot("LATE-\(k)") }
      tap(w[4]); wait(1.5)
    }
  }

  /// 맨 끝 분류와 맨 앞 분류를 번갈아 고르며, 옮겨 간 뒤 메뉴가 그려지는지와 그때 캡처 한 장에 걸리는 시간(러너가 막힌 정도)을 함께 잰다. direct 면 창 없이 분류 탭을 바로 누른다
  func jumps(_ lang: String, direct: Bool, again: (() -> Bool)? = nil) {
    let w = W[lang]!; let c = lang == "ko" ? ["마실 것", "국밥·찌개"] : ["Drinks", "Soups & stews"]; var bad = 0, all = 0, worst = 0.0, rec: [String] = []
    let began = Date(), f = { (x: Double) in String(format: "%.1f", x) }
    for i in 1...20 where Date().timeIntervalSince(began) < 900 {
      let want = c[again == nil ? (i - 1) % 2 : 0]
      if let again {   // 처음 하얬던 때와 같은 순서: 새로 연 화면 → 조금 밀기 → 두 번째 분류 탭 → 전체 분류에서 맨 끝
        guard again() else { log("참고: 안 열림 \(i)"); continue }
        drag(0.72, 0.5); wait(0.5); let l = web.links.allElementsBoundByIndex.filter { $0.isHittable }; if l.count > 1 { l[1].tap(); wait(1.6) }
      }
      if direct {
        guard let l = web.links.allElementsBoundByIndex.first(where: { $0.isHittable }) else { log("MISS 분류 탭"); continue }
        let y = l.frame.midY / app.frame.height
        for _ in 1...2 { pt(i % 2 == 1 ? 0.75 : 0.15, y).press(forDuration: 0.02, thenDragTo: pt(i % 2 == 1 ? 0.05 : 0.8, y), withVelocity: 900, thenHoldForDuration: 0.1) }
        wait(0.6)
        guard let t = web.links.matching(NSPredicate(format: "label == %@", want)).allElementsBoundByIndex.first(where: { $0.isHittable }) else { log("MISS 탭 \(want)"); if i < 3 { shot("MISS-tab") }; continue }
        log("tap 탭 \(want) \(t.frame)"); t.tap()
      } else { guard tap(w[5]) else { continue }; wait(0.9); guard tap(want, last: true) else { continue } }
      all += 1; wait(2); let t = Date(); var g = flat(); let lag = Date().timeIntervalSince(t); worst = max(worst, lag)
      guard g else { log("그려짐 \(i) 캡처 \(f(lag))초"); if i < 3 { shot("ok-\(i)") }; continue }
      bad += 1; log("FAIL 고른 뒤 하얌 \(i) 캡처 \(f(lag))초"); shot("WHITE-\(i)-a"); wait(7); g = flat(); let own = Date().timeIntervalSince(t)
      if g { log("\(f(own))초 뒤에도 하얌, 살짝 밀어 본다"); shot("WHITE-\(i)-b"); drag(0.6, 0.55); wait(0.5); g = flat(); shot("WHITE-\(i)-c"); rec.append(g ? "밀어도 그대로" : "밀자 그려짐"); log("살짝 민 뒤 \(g ? "그대로 하얌" : "그려짐")") } else { rec.append("\(f(own))초 안에 저절로") }
      while g && Date().timeIntervalSince(t) < 120 { wait(4); g = flat() }
      log(g ? "FAIL 120초 뒤에도 하얌" : "\(f(Date().timeIntervalSince(t)))초째에는 그려져 있음"); shot("WHITE-\(i)-d")
    }
    log("RESULT \(again != nil ? "새로 열어 맨 끝 고르기" : direct ? "분류 탭 바로 누르기" : "전체 분류에서 고르기") \(all)번 중 하얌 \(bad)번 \(rec), 캡처 가장 느림 \(f(worst))초")
  }

  /// 재료를 거듭 누르며, 다시 그리는 사이 창 뒤 분류 탭 줄이 비는지 잰다. 누르기 전의 탭 줄 그림과 견준다
  func picks(_ lang: String) {
    let w = W[lang]!; drag(0.72, 0.5); wait(0.6); drag(0.72, 0.5); wait(0.6)
    guard let l = web.links.allElementsBoundByIndex.first(where: { $0.isHittable }) else { log("MISS 분류 탭"); return }
    let y = l.frame.midY / app.frame.height
    func strip() -> (Double, [UInt8]) {
      let t = Date().timeIntervalSince1970; guard let g = XCUIScreen.main.screenshot().image.cgImage, let c = g.cropping(to: CGRect(x: 0, y: CGFloat(g.height) * (y - 0.018), width: CGFloat(g.width) * 0.8, height: CGFloat(g.height) * 0.036)) else { return (t, []) }
      var px = [UInt8](repeating: 0, count: 120 * 12); px.withUnsafeMutableBytes { CGContext(data: $0.baseAddress, width: 120, height: 12, bitsPerComponent: 8, bytesPerRow: 120, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)?.draw(c, in: CGRect(x: 0, y: 0, width: 120, height: 12)) }
      return (t, px)
    }
    guard tap(w[0], last: true) else { return }; wait(1.5); let base = strip().1; shot("before"); var bad = 0, all = 0, worst = 0.0
    guard let t = web.staticTexts.matching(NSPredicate(format: "label == %@", w[1])).allElementsBoundByIndex.last(where: { $0.isHittable }) else { log("MISS 재료"); return }
    let at = t.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
    for i in 1...24 {
      at.tap(); let t0 = Date().timeIntervalSince1970; all += 1; var gone = 0.0, seen = 0
      for _ in 0..<8 { let (t, s) = strip(); if differ(base, s) > 0.3 { gone = t - t0; seen += 1; if seen == 1 && bad < 4 { shot("GONE-\(i)") } } }
      if seen > 0 { bad += 1; worst = max(worst, gone); log("FAIL 탭 줄이 빔 \(i): \(seen)장, 누른 뒤 \(String(format: "%.2f", gone))초까지") }; wait(0.4)
    }
    shot("after"); log("RESULT 재료 누르기 \(all)번 중 탭 줄이 빈 적 \(bad)번, 길게는 \(String(format: "%.2f", worst))초")
  }

  /// 재료 창을 밀 때 덜 그려진 곳이 완전히 검게 남는지. 처음 화면에 있던 검은 칸은 뺀다
  func blacks(_ lang: String) {
    let w = W[lang]!
    func black() -> [Bool] {
      guard let g = XCUIScreen.main.screenshot().image.cgImage else { return [] }
      let W = 120, H = 240; var b = [UInt8](repeating: 0, count: W * H * 4)
      b.withUnsafeMutableBytes { let c = CGContext(data: $0.baseAddress, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue); c?.interpolationQuality = .none; c?.draw(g, in: CGRect(x: 0, y: 0, width: W, height: H)) }
      return (H * 12 / 100 * W ..< H * 97 / 100 * W).map { b[$0 * 4] < 4 && b[$0 * 4 + 1] < 4 && b[$0 * 4 + 2] < 4 }
    }
    drag(0.72, 0.5); wait(0.6); guard tapSure(w[0], last: true) else { return }; wait(2); let base = black(); shot("before"); var bad = 0, all = 0, shots = 0
    for i in 1...24 {
      drag(i % 2 == 1 ? 0.7 : 0.4, i % 2 == 1 ? 0.4 : 0.7, hold: 0.05); all += 1; var most = 0.0, seen = 0
      for _ in 0..<5 { let k = black(); shots += 1; guard k.count == base.count, !k.isEmpty else { continue }; let r = Double(zip(base, k).filter { !$0 && $1 }.count) / Double(k.count); if r > 0.003 { seen += 1; most = max(most, r); if bad < 5 && seen == 1 { shot("BLACK-\(i)") } } }
      if seen > 0 { bad += 1; log("FAIL 검은 조각 \(i): \(seen)장, 넓이 \(String(format: "%.1f", most * 100))%") }
    }
    shot("after"); log("RESULT 재료 창 밀기 \(all)번(화면 \(shots)장) 중 검은 조각 \(bad)번")
  }

  /// 새로 연 화면에서 처음 밀었을 때 덜 그려진 곳이 검은 띠로 남는지. 가로로 20칸 넘게 이어진 검은 줄만 세어 글자는 뺀다. 남으면 건드리지 않고 얼마나 가는지도 잰다
  func firsts(_ again: () -> Bool) {
    func band() -> Double {
      guard let g = XCUIScreen.main.screenshot().image.cgImage else { return 0 }
      let W = 120, H = 240; var b = [UInt8](repeating: 0, count: W * H * 4)
      b.withUnsafeMutableBytes { let c = CGContext(data: $0.baseAddress, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue); c?.interpolationQuality = .none; c?.draw(g, in: CGRect(x: 0, y: 0, width: W, height: H)) }
      var n = 0
      for y in H * 20 / 100 ..< H * 97 / 100 { var run = 0; for x in 0...W { let k = (y * W + min(x, W - 1)) * 4; if x < W && b[k] < 4 && b[k + 1] < 4 && b[k + 2] < 4 { run += 1 } else { if run >= 20 { n += run }; run = 0 } } }
      return Double(n) / Double(W * H)
    }
    var bad = 0, all = 0
    for i in 1...15 {
      if i > 1 && !again() { log("MISS 다시 열기 \(i)"); continue }
      if band() > 0.003 { log("참고: 밀기 전부터 검은 곳 \(i)"); shot("PRE-\(i)") }
      all += 1; drag(0.72, 0.5); wait(0.5); var r = band(); if i == 1 { shot("first") }
      if r <= 0.003 { drag(0.7, 0.35); wait(0.3); r = band() }
      if r > 0.003 { bad += 1; shot("BAND-\(i)"); let t = Date(); var last = 0.0; for _ in 0..<8 { wait(1.5); if band() > 0.003 { last = Date().timeIntervalSince(t) } else { break } }; log("FAIL 검은 띠 \(i): 넓이 \(String(format: "%.1f", r * 100))%, 그대로 두고 \(String(format: "%.0f", last))초까지 남음") }
    }
    log("RESULT 새로 열고 처음 밀기 \(all)번 중 검은 띠 \(bad)번")
  }

  func full(_ mode: String, _ lang: String, _ shop: String) {
    var w = W[lang]!
    shot("top"); drag(0.72, 0.5); wait(0.5); shot("scrolled")
    // 분류 탭 누르기
    let links = web.links.allElementsBoundByIndex.filter { $0.isHittable }
    if links.count > 1 { log("tab \(links[1].label)"); links[1].tap(); wait(1.6); shot("tab2") } else { log("MISS tabs") }
    // 전체 분류 시트에서 맨 끝으로
    if tap(w[5]) { wait(0.9); shot("cats"); let lastCat = shop == "long" ? (lang == "ko" ? "음료·주류" : "Drinks & alcohol") : (lang == "ko" ? "마실 것" : "Drinks")
      if !tap(lastCat, last: true) { drag(0.8, 0.5); wait(0.8); shot("cats-scrolled"); tap(lastCat, last: true) }; wait(1.8)   // 낮은 화면에서는 창을 밀어야 마지막 줄이 나온다
      if let x = web.buttons.matching(NSPredicate(format: "label == %@", w[4])).allElementsBoundByIndex.first(where: { $0.isHittable }) { log("참고: 맨 아래를 누른 첫 누르기가 안 먹어 다시 누름 \(x.frame)"); shot("tap-again"); tap(lastCat, last: true); wait(1.8) }
      shot("cats-last"); moves("전체 분류") }
    // 언어 바꾸기
    if tapSure("\(w[6]):", prefix: true, last: true) { wait(0.9); shot("lang"); tap(lang == "ko" ? "English" : "한국어"); wait(1.4); shot("lang-done"); moves("언어"); w = W[lang == "ko" ? "en" : "ko"]! }
    let L = lang == "ko" ? "en" : "ko"
    // 재료 고르기: 시트를 연 채 뒤 화면이 밀리는지도 본다
    drag(0.35, 0.7); wait(0.6); shot("before-sheet")
    if tapSure(w[0], last: true) {
      wait(0.9); shot("avoid"); drag(0.75, 0.45); wait(0.5); shot("avoid-scrolled"); drag(0.45, 0.8); wait(0.5)
      pt(0.5, 0.14).press(forDuration: 0.05, thenDragTo: pt(0.5, 0.2)); wait(0.3)   // 시트 밖 어두운 곳을 끌기
     
      let c = web.switches.firstMatch.exists ? web.switches.firstMatch : web.checkBoxes.firstMatch
      let t = web.staticTexts.matching(NSPredicate(format: "label == %@", w[1])).allElementsBoundByIndex.last { $0.isHittable }
      if let t { t.tap(); log("pork by text") } else if c.exists { c.tap(); log("pork by box") } else { log("MISS pork") }
      wait(0.6); shot("avoid-picked"); tap(w[2]); wait(0.15); shot("apply-during"); wait(1.2); shot("applied"); moves("재료 고르기")
    }
    // 메뉴 상세
    let items = web.buttons.matching(NSPredicate(format: "label CONTAINS '₩' OR label CONTAINS '원'"))
    if let it = items.allElementsBoundByIndex.first(where: { $0.isHittable && $0.frame.midY > app.frame.height * 0.3 && $0.frame.midY < app.frame.height * 0.75 }) {
      it.tap(); wait(1); shot("item"); drag(0.8, 0.4); wait(0.6); shot("item-scrolled"); for _ in 0..<2 { fling(up: true); wait(0.4) }; shot("item-end")
      if tap(w[3]) { wait(1.2); if web.buttons.matching(NSPredicate(format: "label == %@", w[3])).allElementsBoundByIndex.contains(where: { $0.isHittable }) { log("참고: 첫 누르기에 직원 화면이 안 열려 다시 누름"); tap(w[3]); wait(1) }; shot("staff"); drag(0.75, 0.45); wait(0.5); shot("staff-scrolled"); back(mode); shot("back-to-item"); back(mode); shot("back-to-menu"); moves("직원 화면에서 뒤로"); shot("menu-after")
        if let b = items.allElementsBoundByIndex.first(where: { $0.isHittable && $0.frame.midY > app.frame.height * 0.3 && $0.frame.midY < app.frame.height * 0.7 }) { b.tap(); wait(1.2); tap(W[L]![4]); wait(1); moves("상세 X") } }
    } else { log("MISS item"); shot("MISS-item") }
    // 재료를 고른 상태에서 스크롤
    fling(); wait(1.4); shot("avoid-fling"); drag(0.4, 0.55); wait(0.4); shot("avoid-small")
    // 가로 화면
    XCUIDevice.shared.orientation = .landscapeLeft; wait(2.2); shot("land")
    drag(0.75, 0.45); wait(0.6); shot("land-scrolled"); fling(); wait(1.2); shot("land-fling")
    if let it = items.allElementsBoundByIndex.first(where: { $0.isHittable && $0.frame.midY > app.frame.height * 0.3 && $0.frame.midY < app.frame.height * 0.7 }) { it.tap(); wait(1); shot("land-item"); tap(W[L]![4]); wait(1) }
    XCUIDevice.shared.orientation = .portrait; wait(2.2); shot("port-again"); drag(0.7, 0.6); wait(0.4); shot("port-small")
    // 두 손가락 확대 뒤 스크롤과 누르기
    web.pinch(withScale: 2, velocity: 2); wait(0.8); shot("pinch"); drag(0.7, 0.5); wait(0.5); shot("pinch-drag"); web.pinch(withScale: 0.4, velocity: -2); wait(1); shot("pinch-back")
    // 다른 앱에 갔다 오기
    XCUIDevice.shared.press(.home); wait(1.5); app.activate(); wait(1.5); shot("resume"); drag(0.6, 0.5); wait(0.4); shot("resume-small")
  }

  /// 세로와 가로에서 화면을 하나씩 열어 좌우 안전 영역에 깔리는 것이 있는지 본다. 값은 시험 앱이 js.txt 에 적는다(wk 만)
  func wide(_ lang: String) {
    let w = W[lang]!; byPlace = name_.hasPrefix("ext"); defer { byPlace = false }
    for (o, d) in [(UIDeviceOrientation.portrait, "port"), (.landscapeLeft, "landL"), (.landscapeRight, "landR")] {
      XCUIDevice.shared.orientation = o; wait(2.5); shot("\(d)-top"); drag(0.72, 0.4); wait(1.5); shot("\(d)-scrolled")
      for (k, l) in [("cats", w[5]), ("lang", "\(w[6]):"), ("avoid", w[0])] { if tapSure(l, prefix: k == "lang", last: k != "cats") { wait(1.8); shot("\(d)-\(k)"); tap(w[4]); wait(1.5) } }
      // 탭 줄에 반쯤 가린 메뉴를 누르면 탭이 대신 눌린다
      let bar = web.buttons[w[5]].firstMatch, edge = bar.exists ? bar.frame.maxY + 8 : 0
      let dock = web.buttons.matching(NSPredicate(format: "label == %@", w[0])).firstMatch, low = dock.exists ? dock.frame.minY - 8 : app.frame.maxY
      let q = web.buttons.allElementsBoundByIndex.filter { canHit($0) && $0.frame.height > 70 }
      if let e = q.first(where: { $0.frame.midY > edge && $0.frame.midY < low }) ?? (byPlace ? nil : q.first) { press(e); wait(1.8); shot("\(d)-item"); if tap(w[3]) { wait(1.8); shot("\(d)-staff"); tap(w[4]); wait(1.5) }; if web.buttons[w[4]].exists { tap(w[4]); wait(1.5) } } else { log("MISS 메뉴 줄 \(d)") }
    }
    XCUIDevice.shared.orientation = .portrait; wait(1)
  }

  func testAll() throws {
    continueAfterFailure = true
    out = env["OUT"] ?? NSTemporaryDirectory()
    try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
    for (i, s) in (env["SCENES"] ?? "wk:new:long:ko:small").split(separator: " ").enumerated() {
      let p = s.split(separator: ":").map(String.init); guard p.count >= 5 else { continue }
      let opt = Dictionary(uniqueKeysWithValues: p.dropFirst(5).compactMap { x -> (String, String)? in let k = x.split(separator: "="); return k.count == 2 ? (String(k[0]), String(k[1])) : nil })
      name_ = String(s); n = 0
      XCUIDevice.shared.orientation = .portrait
      if #available(iOS 15, *) { XCUIDevice.shared.appearance = opt["look"] == "light" ? .light : .dark }
      let probe = ["jumps", "tabs", "fresh"].contains(p[4]) ? "?probe=1" : ""
      let url = p[1] == "live" ? "https://songdo-menu.github.io/?s=sample&preview=1&lang=\(p[3])" : p[1] == "lab" ? "http://127.0.0.1:\((Int(env["PORT"] ?? "") ?? 4200) + i)/lab/\(p[2] == "jump" ? "jump" : "sheet").html\(p[2] == "cjk" ? "?cjk" : probe)" : "http://127.0.0.1:\((Int(env["PORT"] ?? "") ?? 4200) + i)/\(p[1])/?s=\(p[2])&preview=1&lang=\(p[3])\(probe.replacingOccurrences(of: "?", with: "&"))"
      log("START"); if p[4] == "owner" && !topDone { topBar(); topDone = true }; guard open(p[0], url, opt) else { shot("noopen"); continue }
      switch p[4] { case "small": scroll(false); case "owner": owner(); case "sheets": sheets(p[3]); case "picks": picks(p[3]); case "blacks": blacks(p[3]); case "firsts": firsts { self.open(p[0], url, opt) }; case "first": first(p[3]); case "wide": wide(p[3]); case "jumps": jumps(p[3], direct: false); case "tabs": jumps(p[3], direct: true); case "fresh": jumps(p[3], direct: false) { self.open(p[0], url, opt) }; case "scroll": scroll(true); default: full(p[0], p[3], p[2]) }
      log("END")
    }
  }
}
