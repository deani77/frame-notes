# Photo Frame

Frame photographs with camera and lens details, exposure settings, focal length and Fujifilm film simulation. All processing runs locally in the browser.

## Use on a Mac

1. Download the repository with **Code → Download ZIP** and unzip it.
2. Open **Frame-Notes.html** in Safari. No server or installation is required.
3. Add original JPEGs for the best metadata support. The browser can also open PNG, WebP, GIF, BMP and other formats supported by its image decoder. Check the editable details, especially for photos with missing maker notes.
4. Choose a frame shape and border. Classic Film includes an optional italic signature in the lower right of the image. Leave the signature blank to hide it.
5. Save a JPEG, export all as a ZIP, or share the selected JPEG through AirDrop to your iPhone.

Exports fit the whole photo and target 1–5 MB per JPEG by adjusting resolution and quality. Photos outside that range may be skipped. The app reports skipped files. Originals stay unchanged.

## Photo details and privacy

The default **Auto · original orientation (web)** frame follows each photo's orientation. Every photo has a black hairline around it. The lower left shows an editable nearby place and the capture month and year when available. Missing details are omitted. The signature is optional and starts blank.

**By default, the frame can show the editable place name, but the JPEG does not include exact GPS coordinates.** If you need exact coordinates, choose one of the two **keep exact GPS** options. Anyone who receives that file can read the coordinates. **Hide place and omit GPS** removes both. This applies to the entire batch and does not change originals. Some phone pickers may omit location data before the editor receives the image.

Location suggestions use the nearest listed place within 25 km. Check the label before sharing, especially in rural areas or near borders. The app makes no online location requests.

## Instagram framing

On iOS and Android, **Instagram · auto by orientation** keeps the full 3:2 landscape photo in a square frame (within 1% of 3:2). It exports other landscapes at the wide feed ratio (1080 × 566 proportions), portraits at 4:5 and square photos at 1:1. On the web all Instagram Auto landscapes retain the wide ratio. The wide preset fits the full 4:3 frame inside the JPEG with side margins. Choose **Instagram landscape · 1.91:1** to force that shape across a landscape carousel. The 16:9 and 3:2 presets are also available.

**Mixed carousel · 4:5 fit** places the complete frame in the middle of a 4:5 JPEG. A centered square or 3:4 crop removes only background. Use this before AirDrop or saving to Photos. For a carousel, export all photos with this same setting. Zooming or moving the crop in Instagram may still cut off details.

For Instagram on the web, choose **Auto** in Photo Frame and **Original** in the upload dialog. Auto retains the previous orientation-based frame shapes (4:3 landscape, 4:5 portrait, 1:1 square). All options resize for the 1–5 MB export range.

## Development

Edit the HTML and styles in `src/page.html` or the rendering and export logic in `src/app.js`. Run `sh build.sh` from the repository root and commit the regenerated **Frame-Notes.html** with any changes.

The build bundles exifr 7.1.3 for metadata and fflate 0.8.2 for ZIP exports. Their MIT licenses are in `vendor/` and included in the standalone file.

### Offline location data

The bundled town index is adapted from [GeoNames cities500](https://download.geonames.org/export/dump/cities500.zip), © [GeoNames](https://www.geonames.org/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It contains names, country codes and rounded coordinates grouped by latitude and compressed for offline use. To refresh it, put cities500.zip in the project root and run `python3 tools/places.py` followed by `sh build.sh`. The archive is excluded from Git.

Run `node tests/location.cjs` with Node 20 or later to check the lookup and JPEG GPS data.

## Mobile apps

The web, iOS and Android editors share the **Photo Frame** name and colour scheme. The web file keeps the name `Frame-Notes.html` so existing bookmarks continue to work.

Both apps embed the offline editor and use system photo selection, sharing and saving. Save all exports each JPEG separately. Unreadable photos and images outside the export size range are skipped and reported. A save permission or storage failure stops the batch and reports how many were saved.

### Mobile photo formats

Choose photos from the gallery or use **Browse files** on iPhone and iPad. Try JPEG/JPG, PNG, WebP, GIF, BMP, HEIC/HEIF and AVIF. The available decoders depend on the device and OS version. TIFF, DNG (including ProRAW) and other RAW files are best effort. If a file fails, export a JPEG from your photo editor first. Download cloud originals before working offline.

Live Photos, Motion Photos and animations export as one still JPEG. The apps can convert images locally to temporary JPEGs for the editor. Android limits these conversions to 12 megapixels and 6,000 pixels on the long edge. Conversion can lose HDR, transparency, camera maker notes and other metadata. Use an original camera JPEG for the best chance of detecting film simulation.

Android may ask to read location metadata from selected photos. You can skip this and type the place manually. A typed place adds no coordinates. The app does not use your current location.

Under **Actions → Frame Notes mobile**, select a successful run and download its artifacts. Unzip the downloaded files before use.

- **Android 10 or later** with a current Android System WebView. The Java app saves to Pictures/Frame Notes using MediaStore. The APK is debug signed. Each clean CI build generates a fresh debug key, so installing a different build may require uninstalling the old test app first.
- **iOS 16 or later**. The Swift app requests add-only Photos access on save. CI produces a simulator app. For a physical iPhone, generate the project, open ios/FrameNotes.xcodeproj in Xcode, select a development team and run on the connected device.

### Local builds

For Android install JDK 17, Android SDK Platform 35 and Build Tools 35.0.0. Set JAVA_HOME and ANDROID_HOME, then run `sh android/build.sh` with zip on your PATH. The APK is in build/android.

For iOS use Xcode and XcodeGen on macOS and run `sh ios/build.sh`. For project generation alone run `sh mobile.sh && xcodegen generate --spec ios/project.yml`. Regenerate the embedded editor with `sh mobile.sh` after changing its sources.

## Photo preview and version

Pinch on the framed photo to zoom from 1× to 4×. Drag to pan and select **Fit photo** to reset. **Zoom preview** opens a larger view with zoom buttons. Zooming only changes the preview. The saved image keeps the complete frame. In the mobile apps the editor stays at its normal scale.

The editor footer shows the version and build. When releasing, update the mobile footer in `src/mobile.html`, `ios/project.yml` and `android/AndroidManifest.xml` together, then run `sh build.sh`.
