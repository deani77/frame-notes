import UIKit
import WebKit
import Photos

@main
final class App: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let root = Editor()
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = root
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

final class Editor: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var web: WKWebView!
    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "photos")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        view.backgroundColor = UIColor(white: 0.94, alpha: 1)
        view.addSubview(web)
        web.translatesAutoresizingMaskIntoConstraints = false
        let area = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: area.topAnchor),
            web.bottomAnchor.constraint(equalTo: area.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: area.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: area.trailingAnchor)
        ])
        let file = Bundle.main.url(forResource: "editor", withExtension: "html")!
        web.loadFileURL(file, allowingReadAccessTo: file)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let file = Bundle.main.url(forResource: "editor", withExtension: "html")
        decisionHandler(action.request.url == file ? .allow : .cancel)
    }

    private func finish(_ error: String = "") {
        web.callAsyncJavaScript("window.exportFinished(error)", arguments: ["error":error], in: nil, in: .page)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String:String],
              let encoded = body["data"], encoded.count <= 2700000,
              let data = Data(base64Encoded: encoded), data.starts(with: [255,216,255])
        else { finish("Invalid JPEG."); return }
        if body["action"] == "share" {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".jpg")
            do { try data.write(to: url) } catch { finish("Cannot prepare photo."); return }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = view
            sheet.popoverPresentationController?.sourceRect = CGRect(x:view.bounds.midX,y:view.bounds.midY,width:1,height:1)
            sheet.completionWithItemsHandler = { _,_,_,error in
                try? FileManager.default.removeItem(at: url)
                self.finish(error == nil ? "" : "Could not share photo.")
            }
            present(sheet, animated: true)
            return
        }
        guard body["action"] == "save" else { finish("Unknown action."); return }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                DispatchQueue.main.async { self.finish("Allow adding photos in Settings to save.") }
                return
            }
            PHPhotoLibrary.shared().performChanges {
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: nil)
            } completionHandler: { ok,_ in
                DispatchQueue.main.async { self.finish(ok ? "" : "Could not save to Photos.") }
            }
        }
    }
}
