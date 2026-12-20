import Foundation
import UniformTypeIdentifiers
import ImageIO

enum PhotoLimit: Error {
    static let count = 4
    static let bytes = 32_000_000
    case fileSize, dimensions

    static func fits(_ width: Int, _ height: Int) -> Bool {
        (1...8192).contains(width) && (1...8192).contains(height) && width * height <= 32_000_000
    }
}

// Pass through web-friendly originals, including JPEG maker notes. Other
// ImageIO formats use a temporary, metadata-aware JPEG representation.
func importPhoto(_ url: URL) throws -> (data:Data,ext:String,mime:String)? {
    guard let size = (try? FileManager.default.attributesOfItem(atPath: url.path))?[.size] as? Int else { return nil }
    guard size <= PhotoLimit.bytes else { throw PhotoLimit.fileSize }
    guard let source = CGImageSourceCreateWithURL(url as CFURL,nil),
          let kind = CGImageSourceGetType(source) as String?,
          CGImageSourceGetCount(source)>0 else {return nil}
    let index = CGImageSourceGetPrimaryImageIndex(source)
    let noCache = [kCGImageSourceShouldCache: false] as CFDictionary
    guard let props = CGImageSourceCopyPropertiesAtIndex(source,index,noCache) as? [CFString: Any],
          let width = props[kCGImagePropertyPixelWidth] as? Int,
          let height = props[kCGImagePropertyPixelHeight] as? Int else { return nil }
    guard PhotoLimit.fits(width,height) else { throw PhotoLimit.dimensions }
    for type in [UTType.jpeg, .png, .webP] where kind == type.identifier {
        guard let file = try? FileHandle(forReadingFrom: url) else {return nil}
        defer { try? file.close() }
        guard let data = try? file.read(upToCount: PhotoLimit.bytes + 1) else {return nil}
        guard data.count <= PhotoLimit.bytes else {throw PhotoLimit.fileSize}
        guard data.count == size else {return nil}
        return (data, type.preferredFilenameExtension ?? "jpg",type.preferredMIMEType ?? "image/jpeg")
    }
    let bytes = NSMutableData()
    guard let dest = CGImageDestinationCreateWithData(bytes,UTType.jpeg.identifier as CFString,1,nil) else {return nil}
    let options = [kCGImageDestinationLossyCompressionQuality:0.98] as CFDictionary
    CGImageDestinationAddImageFromSource(dest,source,index,options)
    guard CGImageDestinationFinalize(dest) else {return nil}
    guard bytes.length <= PhotoLimit.bytes else {throw PhotoLimit.fileSize}
    return (bytes as Data,"jpg","image/jpeg")
}
