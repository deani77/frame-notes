import Foundation
import UniformTypeIdentifiers
import ImageIO

// Pass through web-friendly originals, including JPEG maker notes. Other
// ImageIO formats use a temporary, metadata-aware JPEG representation.
func importPhoto(_ url: URL) -> (data:Data,ext:String,mime:String)? {
    guard let source = CGImageSourceCreateWithURL(url as CFURL,nil),
          let kind = CGImageSourceGetType(source) as String?,
          CGImageSourceGetCount(source)>0 else {return nil}
    for type in [UTType.jpeg, .png, .webP] where kind == type.identifier {
        guard let data = try? Data(contentsOf:url) else {return nil}
        return (data, type.preferredFilenameExtension ?? "jpg",type.preferredMIMEType ?? "image/jpeg")
    }
    let bytes = NSMutableData()
    guard let dest = CGImageDestinationCreateWithData(bytes,UTType.jpeg.identifier as CFString,1,nil) else {return nil}
    let options = [kCGImageDestinationLossyCompressionQuality:0.98] as CFDictionary
    CGImageDestinationAddImageFromSource(dest,source,CGImageSourceGetPrimaryImageIndex(source),options)
    guard CGImageDestinationFinalize(dest) else {return nil}
    return (bytes as Data,"jpg","image/jpeg")
}
