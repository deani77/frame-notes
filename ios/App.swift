import UniformTypeIdentifiers
import UIKit
import WebKit
import Photos
import PhotosUI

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

final class Editor: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, PHPickerViewControllerDelegate, UIDocumentPickerDelegate {
    private var web: WKWebView!
    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        config.ignoresViewportScaleLimits = false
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

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        guard let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String,
              let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String else { return }
        webView.callAsyncJavaScript("document.querySelector('footer').textContent = label",
            arguments: ["label": "Photo Frame · Version \(version) (\(build))"], in: nil, in: .page)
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
        guard presentedViewController == nil else { importFailed(""); return }
        var configuration = PHPickerConfiguration(photoLibrary: .shared())
        configuration.filter = .images
        configuration.selectionLimit = PhotoLimit.count
        configuration.selection = .ordered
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
        guard !results.isEmpty else { importFailed(""); return }
        guard results.count <= PhotoLimit.count else { importFailed("Choose up to 4 photos at a time."); return }
        importNext(results.map { .asset($0.itemProvider) }, index: 0)
    }

    private enum Input {
        case asset(NSItemProvider)
        case file(URL)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        importFailed("")
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard !urls.isEmpty else { importFailed(""); return }
        guard urls.count <= PhotoLimit.count else { importFailed("Choose up to 4 photos at a time."); return }
        importNext(urls.map { .file($0) }, index: 0)
    }

    // Handle one provider at a time so full resolution images are never decoded together.
    private func importNext(_ results: [Input], index: Int, limited: Bool = false) {
        guard index < results.count else {
            web.callAsyncJavaScript("window.finishPhotos(limited)", arguments: ["limited": limited], in: nil, in: .page)
            return
        }
        web.callAsyncJavaScript("window.photoProgress(i,n)", arguments: ["i":index,"n":results.count], in:nil, in:.page)
        func append(_ photo: (data:Data,ext:String,mime:String), _ proposed: String) {
            let stem = (proposed as NSString).deletingPathExtension
            let name = (stem.isEmpty ? "Photo" : stem) + "." + photo.ext
            self.web.callAsyncJavaScript("window.appendPhoto(name,data,mime)",
                arguments: ["name":name,"data":photo.data.base64EncodedString(),"mime":photo.mime],
                in:nil, in:.page) { _ in self.importNext(results, index:index+1, limited:limited) }
        }
        func skipLimited() {
            DispatchQueue.main.async { self.importNext(results, index:index+1, limited:true) }
        }
        let provider: NSItemProvider
        switch results[index] {
        case .file(let url):
            DispatchQueue.global(qos: .userInitiated).async {
                let photo: (data:Data,ext:String,mime:String)?
                do { photo = try autoreleasepool { try importPhoto(url) } }
                catch { skipLimited(); return }
                DispatchQueue.main.async {
                    if let photo { append(photo, url.lastPathComponent) }
                    else { self.importNext(results, index:index+1, limited:limited) }
                }
            }
            return
        case .asset(let asset):
            provider = asset
        }
        let candidates = [UTType.jpeg, .png, .heic, .heif, .webP]
        let requested = candidates.first { provider.registeredTypeIdentifiers.contains($0.identifier) } ?? .image
        func attempt(_ type: UTType, fallback: Bool) {
            provider.loadFileRepresentation(forTypeIdentifier: type.identifier) { [weak self] url, _ in
                let photo: (data:Data,ext:String,mime:String)?
                do { photo = try autoreleasepool { try url.flatMap { try importPhoto($0) } } }
                catch { skipLimited(); return }
                let proposed = provider.suggestedName ?? url?.lastPathComponent ?? "Photo"
                DispatchQueue.main.async {
                    guard let self else { return }
                    guard let photo else {
                        if fallback && type != .jpeg && provider.hasItemConformingToTypeIdentifier(UTType.jpeg.identifier) {
                            attempt(.jpeg, fallback: false)
                        } else {
                            self.importNext(results, index: index+1, limited:limited)
                        }
                        return
                    }
                    append(photo, proposed)
                }
            }
        }
        attempt(requested, fallback:true)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String:String] else { return }
        if body["action"] == "pickFiles" {
            guard presentedViewController == nil else { importFailed(""); return }
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.image], asCopy: true)
            picker.allowsMultipleSelection = true
            picker.delegate = self
            present(picker, animated: true)
            return
        }
        if body["action"] == "pickOriginal" {
            showPhotoPicker()
            return
        }
        guard let encoded = body["data"], encoded.count <= 42_666_668,
              let data = Data(base64Encoded: encoded), (3...32_000_000).contains(data.count), data.starts(with: [255,216,255])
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
