import UIKit
import WebKit
import Photos
import PhotosUI
import UniformTypeIdentifiers

import SwiftUI

@main
struct FrameNotesApp: App {
    var body: some Scene {
        WindowGroup { EditorView() }
    }
}

struct EditorView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> Editor { Editor() }
    func updateUIViewController(_ controller: Editor, context: Context) {}
}

final class Editor: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, PHPickerViewControllerDelegate {
    private var web: WKWebView!
    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "photos")
        web = WKWebView(frame: .zero, configuration: config)
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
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

    private func showPhotoPicker() {
        guard presentedViewController == nil else { return }
        var configuration = PHPickerConfiguration()
        configuration.filter = .images
        configuration.selectionLimit = 1
        configuration.preferredAssetRepresentationMode = .current
        let picker = PHPickerViewController(configuration: configuration)
        picker.delegate = self
        present(picker, animated: true)
    }

    private func importFailed(_ error: String) {
        web.callAsyncJavaScript("window.originalPhotoImportFailed(error)",
                                arguments: ["error": error], in: nil, in: .page)
    }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let provider = results.first?.itemProvider else {
            importFailed("")
            return
        }
        // Ask for the current image file, not a UIKit image or a forced JPEG conversion.
        provider.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { [weak self] url, _ in
            // The provider's temporary URL is only valid inside this callback.
            guard let url, let data = try? Data(contentsOf: url),
                  data.starts(with: [255, 216, 255]) else {
                DispatchQueue.main.async {
                    self?.importFailed("Could not read an original JPEG from Photos. Try Browse files.")
                }
                return
            }
            let proposed = provider.suggestedName ?? url.lastPathComponent
            let stem = (proposed as NSString).deletingPathExtension
            let name = (stem.isEmpty ? "Photo" : stem) + ".jpg"
            let base64 = data.base64EncodedString()
            DispatchQueue.main.async {
                guard let self else { return }
                self.web.callAsyncJavaScript("window.receiveOriginalPhoto(name, base64)",
                                             arguments: ["name": name, "base64": base64],
                                             in: nil, in: .page) { result in
                    if case .failure = result {
                        self.importFailed("Could not import this JPEG. Try Browse files.")
                    }
                }
            }
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String:String] else { return }
        if body["action"] == "pickOriginal" {
            showPhotoPicker()
            return
        }
        guard let encoded = body["data"], encoded.count <= 6_666_668,
              let data = Data(base64Encoded: encoded), (1_000_000...5_000_000).contains(data.count), data.starts(with: [255,216,255])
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
