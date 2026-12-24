import AVFoundation
import Cocoa
import WebKit
/* Runs a page in the system WebKit (Safari's engine), without a sound and without showing a window.
     wk <url> <script.js>... [last.png]
   Every script runs as an async function body in the page, one after another; the page is loaded again between two scripts.
   What a script returns is printed. In a script:
     await wk('click',{sel:'#mT'})      a real mouse click (or x, y; count: 2), so the rules for user activation apply
     await wk('key',{key:'Space'})      a real key: Space, Enter, Escape, Tab, ArrowLeft, ArrowRight or one character; shift: true
     await wk('type',{text:'hello'})
     await wk('snap',{name:'pick'})     a picture in OUT; full: true for the whole page
     await wk('look',{w:375,h:812,dark:true})
     await wk('next',{how:'close'})     before the next script: 'reload' (usual), 'close' (closes the page and opens a new one), 'wipe' (also deletes what it saved), 'self' (the page will load itself again)
   Settings (environment): W, H, DARK=1, OUT=folder for pictures, SETUP=files that run before the page (a:b), LIMIT=seconds (170),
     STORE=a UUID: keeps saved data for the next run; delete it with: wk drop <UUID>. Without STORE nothing is written to disk.
   Exit code: 0 good, 1 a script failed, 2 time is up, 3 console errors or rejected promises.
   Silent on purpose, three times: the page's own volume is forced to 0, WebKit's page is muted, and the speech engine gets volume 0. */
let env = ProcessInfo.processInfo.environment
let args = Array(CommandLine.arguments.dropFirst())
let scripts = args.dropFirst().filter { $0.hasSuffix(".js") }, last = args.last.flatMap { $0.hasSuffix(".png") ? $0 : nil }
let url = URL(string: args.first ?? "") ?? URL(string: "about:blank")!
let drop = args.count == 2 && args[0] == "drop" ? UUID(uuidString: args[1]) : nil
if drop == nil && (scripts.isEmpty || url.scheme == "about") { print("wk <url> <script.js>... [last.png]"); exit(1) }
setvbuf(stdout, nil, _IOLBF, 0)

/* ---------- silence ---------- */
var spoken = 0
extension AVSpeechSynthesizer { @objc func wkQuiet(_ u: AVSpeechUtterance) { spoken += 1; if u.volume != 0 { print("LOUD utterance stopped, volume", u.volume); u.volume = 0 }; wkQuiet(u) } }
method_exchangeImplementations(class_getInstanceMethod(AVSpeechSynthesizer.self, #selector(AVSpeechSynthesizer.speak(_:)))!, class_getInstanceMethod(AVSpeechSynthesizer.self, #selector(AVSpeechSynthesizer.wkQuiet(_:)))!)
let quiet = """
(()=>{const S=window.SpeechSynthesis&&SpeechSynthesis.prototype,U=window.SpeechSynthesisUtterance&&SpeechSynthesisUtterance.prototype;
if(S&&U){const v=Object.getOwnPropertyDescriptor(U,'volume'),speak=S.speak;Object.defineProperty(U,'volume',{configurable:false,get(){return 0},set(){}});
  S.speak=function(u){v.set.call(u,0);if(v.get.call(u)!==0)throw new Error('not silent');return speak.call(this,u)}}
const con=AudioNode.prototype.connect,gain=AudioContext.prototype.createGain,mute=new WeakMap();
AudioNode.prototype.connect=function(to,...a){if(to instanceof AudioDestinationNode){let g=mute.get(to.context);if(!g){g=gain.call(to.context);g.gain.value=0;con.call(g,to);mute.set(to.context,g)}con.call(this,g);return to}return con.call(this,to,...a)};
const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){this.muted=true;this.volume=0;return play.call(this)};
/* never the real microphone, speech recognition or model: SETUP may put its own in their place */
class NoSR{start(){setTimeout(()=>{this.onerror&&this.onerror({error:'not-allowed'});this.onend&&this.onend()},0)}stop(){}abort(){}}
window.SpeechRecognition=window.webkitSpeechRecognition=NoSR;
if(window.MediaDevices)MediaDevices.prototype.getUserMedia=async()=>{throw new DOMException('no microphone here','NotAllowedError')};
const real=window.fetch;window.fetch=function(u,o){if(/\\/api\\/talk/.test(String(u&&u.url||u)))return Promise.resolve(new Response('{"error":"off"}',{status:503,headers:{'Content-Type':'application/json'}}));return real.call(this,u,o)};
window.wk=(op,o)=>{o={...o};if(o.sel){const e=typeof o.sel==='string'?document.querySelector(o.sel):o.sel;if(!e)return Promise.reject(new Error('nothing at '+o.sel));e.scrollIntoView({block:'nearest'});const r=e.getClientRects()[0];if(!r)return Promise.reject(new Error('not visible: '+(e.id||e.outerHTML.slice(0,80))));
  o.x=r.left+(o.dx??r.width/2);o.y=r.top+(o.dy??r.height/2);const t=document.elementFromPoint(o.x,o.y);if(!t||!(e===t||e.contains(t)||t.contains(e)))return Promise.reject(new Error('covered: '+(e.id||e.outerHTML.slice(0,80))+' by '+(t&&t.outerHTML.slice(0,80))));delete o.sel}
  return webkit.messageHandlers.wk.postMessage({op,...o})};
const say=(k,a)=>webkit.messageHandlers.wk.postMessage({op:'log',kind:k,text:a.map(x=>x instanceof Error?x.name+': '+x.message+' '+(x.stack||'').split('\\n').slice(0,3).join(' | '):typeof x==='object'?JSON.stringify(x):String(x)).join(' ')});
for(const k of ['error','warn']){const f=console[k];console[k]=function(...a){say(k,a);return f.apply(this,a)}}
addEventListener('error',e=>/youtube/.test(e.target&&e.target.src||'')||say('error',[e.message?e.message+' '+(e.filename||'')+':'+e.lineno:'could not load '+(e.target&&(e.target.src||e.target.href))]),true);
addEventListener('unhandledrejection',e=>say('error',['unhandled rejection',e.reason]));
})();
"""

/* ---------- page ---------- */
final class Win: NSWindow {   // says it is the key window, so that focus and keys work in the page; the app itself never becomes active
  override var isKeyWindow: Bool { true }
  override var isMainWindow: Bool { true }
  override var canBecomeKey: Bool { true }
}
func msg(_ o: NSObject, _ name: String, _ v: Bool) {   // private WebKit switches, skipped when they are missing
  let s = NSSelectorFromString(name); guard o.responds(to: s) else { print("no", name); return }
  typealias F = @convention(c) (NSObject, Selector, Bool) -> Void; unsafeBitCast(o.method(for: s), to: F.self)(o, s, v) }
let KEYS: [String: (UInt16, String)] = ["Space": (49, " "), "Enter": (36, "\r"), "Escape": (53, "\u{1b}"), "Tab": (48, "\t"), "Backspace": (51, "\u{7f}"),
  "ArrowLeft": (123, "\u{F702}"), "ArrowRight": (124, "\u{F703}"), "ArrowDown": (125, "\u{F701}"), "ArrowUp": (126, "\u{F700}")]

final class Run: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
  var web: WKWebView!, win: Win!, at = 0, busy = false, how = "reload", errors = 0, bad = false
  let store: WKWebsiteDataStore = env["STORE"].flatMap { UUID(uuidString: $0) }.map { WKWebsiteDataStore(forIdentifier: $0) } ?? .nonPersistent()
  var w = Int(env["W"] ?? "") ?? 1100, h = Int(env["H"] ?? "") ?? 900, dark = env["DARK"] == "1"

  func open() {
    let c = WKWebViewConfiguration(); c.websiteDataStore = store; c.mediaTypesRequiringUserActionForPlayback = env["FREE"] == "1" ? [] : .audio
    c.applicationNameForUserAgent = "Version/27.2 Safari/605.1.15"
    func add(_ js: String, all: Bool) { c.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: !all)) }
    add(quiet, all: false)
    for f in (env["SETUP"] ?? "").split(separator: ":") { guard let js = try? String(contentsOfFile: String(f), encoding: .utf8) else { print("cannot read", f); exit(1) }; add(js, all: false) }
    c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "wk")
    let block = "[" + ["youtube", "ytimg", "googlevideo"].map { "{\"trigger\":{\"url-filter\":\"\($0)\"},\"action\":{\"type\":\"block\"}}" }.joined(separator: ",") + "]"   // a video could play
    WKContentRuleListStore(url: FileManager.default.temporaryDirectory).compileContentRuleList(forIdentifier: "wk", encodedContentRuleList: block) { l, e in
      guard let l else { print("no rule list", e as Any); exit(1) }
      c.userContentController.add(l)
      let v = WKWebView(frame: NSRect(x: 0, y: 0, width: self.w, height: self.h), configuration: c); self.web = v
      v.navigationDelegate = self; v.uiDelegate = self
      let s = NSSelectorFromString("_setPageMuted:"); if v.responds(to: s) { typealias F = @convention(c) (NSObject, Selector, UInt) -> Void; unsafeBitCast(v.method(for: s), to: F.self)(v, s, 1) } else { print("no _setPageMuted:") }
      msg(v, "_setWindowOcclusionDetectionEnabled:", false)
      if self.win == nil {
        let left = NSScreen.screens.map { $0.frame.minX }.min() ?? 0
        self.win = Win(contentRect: v.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        self.win.isReleasedWhenClosed = false; self.win.ignoresMouseEvents = true; self.win.collectionBehavior = [.transient, .ignoresCycle]; self.win.hasShadow = false
        self.win.setFrameOrigin(NSPoint(x: left - 20000, y: 0)); self.win.orderBack(nil) }
      self.look(); self.win.contentView = v; self.look(); self.win.makeFirstResponder(v)
      NotificationCenter.default.post(name: NSWindow.didBecomeKeyNotification, object: self.win)
      v.load(URLRequest(url: url)) } }
  func look() { win.appearance = NSAppearance(named: dark ? .darkAqua : .aqua); win.setContentSize(NSSize(width: w, height: h)); web.frame = NSRect(x: 0, y: 0, width: w, height: h) }

  func webView(_ v: WKWebView, didFinish n: WKNavigation!) {
    if busy || v !== web { return }; busy = true
    let f = scripts[scripts.startIndex + at], js: String; do { js = try String(contentsOfFile: f, encoding: .utf8) } catch { print("cannot read", f); exit(1) }
    v.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
      switch r { case .success(let x): print(x as? String ?? String(describing: x))
      case .failure(let e): self.bad = true; print("ERROR", f, (e as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? e, "line", (e as NSError).userInfo["WKJavaScriptExceptionLineNumber"] ?? "?") }
      self.at += 1; if self.at < scripts.count && !self.bad { self.again() } else { self.finish() } } }
  func again() {
    let go = how; how = "reload"
    if go == "self" { busy = false; return }
    if go == "reload" { busy = false; web.reload(); return }
    let v = web!; let sel = NSSelectorFromString("_tryClose")   // as when a tab is closed: pagehide runs
    if v.responds(to: sel) { _ = v.perform(sel) } else { print("no _tryClose") }
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
      v.removeFromSuperview(); v.configuration.userContentController.removeAllScriptMessageHandlers(); self.web = nil
      let next = { self.busy = false; self.open() }
      if go == "wipe" { self.store.removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) { next() } } else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5, execute: next) } } }
  func finish() {
    let end = {
      if self.errors > 0 { print("\(self.errors) console error(s)") }
      let code: Int32 = self.bad ? 1 : self.errors > 0 ? 3 : 0
      exit(code) }
    if let last { snap(last, false) { _ in end() } } else { end() } }

  func shot(_ file: String, _ then: @escaping (String?) -> Void) { web.takeSnapshot(with: nil) { img, e in
    guard let t = img?.tiffRepresentation, let b = NSBitmapImageRep(data: t), let d = b.representation(using: .png, properties: [:]) else { return then("no picture \(e.map { "\($0)" } ?? "")") }
    do { try d.write(to: URL(fileURLWithPath: file)); then(nil) } catch { then("\(error)") } } }
  func snap(_ file: String, _ full: Bool, _ then: @escaping (String?) -> Void) {
    if !full { return shot(file, then) }
    web.evaluateJavaScript("document.documentElement.scrollHeight") { r, _ in
      let old = self.h; self.h = min(max(old, (r as? Int) ?? old), 6000); self.look()
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
        self.shot(file) { why in self.h = old; self.look(); DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { then(why) } } } } }
  func mouse(_ x: Double, _ y: Double, _ n: Int) {
    let p = NSPoint(x: x, y: Double(web.frame.height) - y), t = ProcessInfo.processInfo.systemUptime
    func e(_ k: NSEvent.EventType, _ c: Int) -> NSEvent { NSEvent.mouseEvent(with: k, location: p, modifierFlags: [], timestamp: t, windowNumber: win.windowNumber, context: nil, eventNumber: 0, clickCount: c, pressure: k == .leftMouseDown ? 1 : 0)! }
    web.mouseMoved(with: e(.mouseMoved, 0)); for i in 1...max(1, n) { web.mouseDown(with: e(.leftMouseDown, i)); web.mouseUp(with: e(.leftMouseUp, i)) } }
  func key(_ s: String, _ shift: Bool) {
    let (code, ch) = KEYS[s] ?? (0, s)
    for k in [NSEvent.EventType.keyDown, .keyUp] { let e = NSEvent.keyEvent(with: k, location: .zero, modifierFlags: shift ? .shift : [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, characters: ch, charactersIgnoringModifiers: ch, isARepeat: false, keyCode: code)!
      k == .keyDown ? web.keyDown(with: e) : web.keyUp(with: e) } }

  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
    guard let o = m.body as? [String: Any], let op = o["op"] as? String else { return reply(nil, "?") }
    func num(_ k: String) -> Double? { (o[k] as? NSNumber)?.doubleValue }
    switch op {
    case "log": let k = o["kind"] as? String ?? ""; if k == "error" { errors += 1 }; print("[console.\(k)]", o["text"] as? String ?? ""); reply(nil, nil)
    case "print": print(o["text"] as? String ?? ""); reply(nil, nil)
    case "click": mouse(num("x") ?? 0, num("y") ?? 0, Int(num("count") ?? 1)); DispatchQueue.main.asyncAfter(deadline: .now() + 0.06) { reply(true, nil) }
    case "key": key(o["key"] as? String ?? "", o["shift"] as? Bool ?? false); DispatchQueue.main.asyncAfter(deadline: .now() + 0.06) { reply(true, nil) }
    case "type": for ch in o["text"] as? String ?? "" { key(String(ch), false) }; DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { reply(true, nil) }
    case "look": if let x = num("w") { w = Int(x) }; if let x = num("h") { h = Int(x) }; if let x = o["dark"] as? Bool { dark = x }; look(); DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { reply(true, nil) }
    case "snap": guard let dir = env["OUT"] else { return reply(nil, nil) }; snap("\(dir)/\(o["name"] as? String ?? "snap").png", o["full"] as? Bool ?? false) { reply(nil, $0) }
    case "next": how = o["how"] as? String ?? "reload"; reply(true, nil)
    case "spoken": reply(spoken, nil)
    default: reply(nil, "unknown: \(op)") } }

  func webView(_ v: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) { print("microphone asked for: refused"); decisionHandler(.deny) }
  func webView(_ v: WKWebView, didFail n: WKNavigation!, withError e: Error) { print("load failed:", e.localizedDescription); exit(1) }
  func webView(_ v: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { print("load failed:", e.localizedDescription); exit(1) }
  func webViewWebContentProcessDidTerminate(_ v: WKWebView) { print("the page crashed"); exit(1) }
}
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let run = Run()
if let drop { WKWebsiteDataStore.remove(forIdentifier: drop) { e in print(e?.localizedDescription ?? "deleted"); exit(e == nil ? 0 : 1) } } else { run.open() }
DispatchQueue.main.asyncAfter(deadline: .now() + (Double(env["LIMIT"] ?? "") ?? 170)) { print("TIMEOUT"); exit(2) }
app.run()
