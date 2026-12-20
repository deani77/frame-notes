import Foundation
import ImageIO
import UniformTypeIdentifiers

@main
struct ImportChecks {
    static func main() throws {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: url) }
        try Data("invalid".utf8).write(to: url)
        let invalid = try importPhoto(url)
        precondition(invalid == nil)
        precondition(PhotoLimit.fits(6240,4160) && PhotoLimit.fits(8000,4000))
        precondition(!PhotoLimit.fits(8000,4001) && !PhotoLimit.fits(8193,100))
        precondition(!PhotoLimit.fits(Int.max,Int.max))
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
            let result = try importPhoto(url)!
            precondition(result.mime == (type == .png ? "image/png" : "image/jpeg"))
            if type == .jpeg || type == .png { precondition(result.data == bytes as Data) }
            let src = CGImageSourceCreateWithData(result.data as CFData,nil)!
            let decoded = CGImageSourceCreateImageAtIndex(src,0,nil)!
            precondition(decoded.width == 64 && decoded.height == 48)
        }
        // A normal narrow image exceeds just the side limit.
        let wide = CGContext(data:nil, width:8193, height:32, bitsPerComponent:8,
            bytesPerRow:0, space:CGColorSpaceCreateDeviceRGB(),
            bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
        let dest = CGImageDestinationCreateWithURL(url as CFURL,UTType.jpeg.identifier as CFString,1,nil)!
        CGImageDestinationAddImage(dest,wide.makeImage()!,nil)
        precondition(CGImageDestinationFinalize(dest))
        do {
            _ = try importPhoto(url)
            preconditionFailure("Expected dimension rejection")
        } catch PhotoLimit.dimensions {}
        print("Image import checks passed")
    }
}
