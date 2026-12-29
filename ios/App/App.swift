// 시험용 작은 앱. 주소를 세 가지로 연다: ext=사파리로 넘기기, wk=앱 안 브라우저(WKWebView), sf=SFSafariViewController
import SafariServices
import UIKit
import WebKit

@main class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool { true }
}
// iOS 27 SDK 로 만든 앱은 UIScene 방식이 아니면 켜지자마자 꺼진다
@objc(SceneDelegate) class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  func scene(_ scene: UIScene, willConnectTo s: UISceneSession, options o: UIScene.ConnectionOptions) {
    guard let ws = scene as? UIWindowScene else { return }
    let d = UserDefaults.standard
    let url = URL(string: d.string(forKey: "url") ?? "about:blank")!, mode = d.string(forKey: "mode") ?? "wk"
    let w = UIWindow(windowScene: ws); window = w
    switch mode {
    case "ext":
      w.rootViewController = UIViewController(); w.makeKeyAndVisible()
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { UIApplication.shared.open(url) }
    case "sf":
      let root = UIViewController(); root.view.backgroundColor = .systemGray5
      w.rootViewController = root; w.makeKeyAndVisible()
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
        let s = SFSafariViewController(url: url); s.modalPresentationStyle = .fullScreen; root.present(s, animated: false)
      }
    default:
      w.rootViewController = UINavigationController(rootViewController: Web(url, zoom: d.double(forKey: "zoom"), text: d.integer(forKey: "text"), log: d.string(forKey: "log")))
      w.makeKeyAndVisible()
    }
  }
}

final class Web: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
  let web: WKWebView, url: URL, text: Int, log: String?
  init(_ u: URL, zoom: Double, text: Int, log: String?) {
    let c = WKWebViewConfiguration(); c.allowsInlineMediaPlayback = true
    c.userContentController.addUserScript(WKUserScript(source: """
      addEventListener('error',e=>webkit.messageHandlers.lab.postMessage('ERR '+(e.message||e.target?.src||e.type)),true);
      addEventListener('unhandledrejection',e=>webkit.messageHandlers.lab.postMessage('REJ '+e.reason));
      addEventListener('securitypolicyviolation',e=>webkit.messageHandlers.lab.postMessage('CSP '+e.violatedDirective+' '+e.blockedURI));
      """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web = WKWebView(frame: .zero, configuration: c); url = u; self.text = text; self.log = log
    super.init(nibName: nil, bundle: nil)
    c.userContentController.add(self, name: "lab")
    if zoom > 0 { web.pageZoom = zoom }
  }
  required init?(coder: NSCoder) { fatalError() }
  func note(_ s: String) {
    guard let log else { return }
    let line = Data((s + "\n").utf8)
    if let h = FileHandle(forWritingAtPath: log) { h.seekToEndOfFile(); h.write(line); h.closeFile() } else { FileManager.default.createFile(atPath: log, contents: line) }
  }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { note("\(m.body)") }
  override func viewDidLoad() {
    title = "In-app browser"; view.backgroundColor = .systemBackground
    navigationItem.leftBarButtonItem = UIBarButtonItem(title: "AppBack", style: .plain, target: self, action: #selector(goBack))
    web.navigationDelegate = self; web.allowsBackForwardNavigationGestures = true
    web.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(web)
    // inset=1 이면 앱이 좌우 안전 영역을 비켜 웹 화면을 놓는다. 기본은 화면 끝까지 펼친다. 접는 아이폰은 시계가 오른쪽에 있어 둘이 다르다
    let full = UILayoutGuide(); view.addLayoutGuide(full)
    NSLayoutConstraint.activate([full.leadingAnchor.constraint(equalTo: view.leadingAnchor), full.trailingAnchor.constraint(equalTo: view.trailingAnchor), full.topAnchor.constraint(equalTo: view.topAnchor), full.bottomAnchor.constraint(equalTo: view.bottomAnchor)])
    let side = UserDefaults.standard.bool(forKey: "inset") ? view.safeAreaLayoutGuide : full
    NSLayoutConstraint.activate([web.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor), web.leadingAnchor.constraint(equalTo: side.leadingAnchor),
      web.trailingAnchor.constraint(equalTo: side.trailingAnchor), web.bottomAnchor.constraint(equalTo: view.bottomAnchor)])
    note("UA/start \(url)"); web.load(URLRequest(url: url))
  }
  var last = ""
  static let areaJS: String? = #"""
(()=>{ // 페이지가 받은 안전 영역 값과, 그 안쪽을 벗어나 있는 글자·버튼을 적는다
const d=document.createElement('div');d.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.append(d);
const c=getComputedStyle(d),[t,r,b,l]=[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(parseFloat);d.remove();
const W=innerWidth,g=document.querySelector('dialog'),o=g&&g.open,bad=[];
const L=o?[['창','dialog'],['창 제목','.sh h2'],['창 닫기','.xb'],['창 줄','.opts button,.opts label,.ing li'],['창 아래 버튼','.act button']]:[['안내 버튼','.intro button'],['가게 이름','h1'],['언어 버튼','.lang'],['분류 화살표','.more'],['분류 탭 줄','.tabs a'],['메뉴 줄','.item button'],['아래 언어','.dock .dl'],['아래 큰 버튼','.dock .cta']];
for(const [n,q] of L){let R=0,X=0;for(const e of (o?g:document).querySelectorAll(q)){const k=e.getBoundingClientRect();if(!k.width)continue;R=Math.max(R,Math.min(W,k.right)-(W-r));X=Math.max(X,l-Math.max(0,k.left))}if(r&&R>0)bad.push(n+' 오른쪽 '+Math.round(R));if(l&&X>0)bad.push(n+' 왼쪽 '+Math.round(X))}
return `${W}x${innerHeight} 위${t} 오른${r} 아래${b} 왼${l} ${o?g.className:'메뉴'} 벗어남[${bad.join(', ')}]`})()
"""#
  @objc func goBack() { web.goBack() }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    // 사파리의 글자 크기 메뉴(가가)와 같은 방식
    if text > 0 { w.evaluateJavaScript("document.documentElement.style.setProperty('-webkit-text-size-adjust','\(text)%','important')") }
    if let k = Self.areaJS { Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in guard let self else { return }
      self.web.evaluateJavaScript(k) { r, _ in if let r = r as? String, r != self.last { self.last = r; self.note("안전 영역 \(r) | 앱 \(self.view.safeAreaInsets)") } } } }
    w.evaluateJavaScript("navigator.userAgent") { r, _ in self.note("UA \(r ?? "")") }
  }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { note("CRASH web content process terminated") }
}
