import Foundation
import ImageIO
import UniformTypeIdentifiers

@main
struct ImportChecks {
    static func main() throws {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: url) }
        try Data("invalid".utf8).write(to: url)
        precondition(importPhoto(url) == nil)
        let context = CGContext(data:nil, width:64, height:48, bitsPerComponent:8,
            bytesPerRow:0, space:CGColorSpaceCreateDeviceRGB(),
            bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
        let image = context.makeImage()!
        for type in [UTType.jpeg, .png, .gif, .tiff, .bmp] {
            let bytes = NSMutableData()
            let dest = CGImageDestinationCreateWithData(bytes,type.identifier as CFString,1,nil)!
            CGImageDestinationAddImage(dest,image,nil)
            precondition(CGImageDestinationFinalize(dest))
            try (bytes as Data).write(to:url)
            let result = importPhoto(url)!
            precondition(result.mime == (type == .png ? "image/png" : "image/jpeg"))
            if type == .jpeg || type == .png { precondition(result.data == bytes as Data) }
            let src = CGImageSourceCreateWithData(result.data as CFData,nil)!
            let decoded = CGImageSourceCreateImageAtIndex(src,0,nil)!
            precondition(decoded.width == 64 && decoded.height == 48)
        }
        print("Image import checks passed")
    }
}
