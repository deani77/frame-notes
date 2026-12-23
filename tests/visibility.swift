import WebKit
import AppKit
final class Test: NSObject, WKNavigationDelegate {
    let url: URL
    init(_ url: URL) { self.url = url }
    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        let js = try! String(contentsOfFile: CommandLine.arguments[2], encoding: .utf8)
        view.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value): print(value); exit(0)
            case .failure(let error): print(error); exit(1)
            }
        }
    }
}
guard CommandLine.arguments.count == 3 else {
    print("Usage: visibility <editor.html> <visibility.js>")
    exit(2)
}
let app = NSApplication.shared
let view = WKWebView(frame: CGRect(x:0,y:0,width:390,height:844))
let url = URL(fileURLWithPath:CommandLine.arguments[1])
let delegate = Test(url)
view.navigationDelegate = delegate
view.loadFileURL(url, allowingReadAccessTo:url.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline:.now()+30) { print("Timed out"); exit(2) }
app.run()
