# Photo Frame

Frame photographs with camera and lens details, exposure settings, focal length and Fujifilm film simulation. All processing runs locally in the browser.

## Use on a Mac

1. Download the repository with **Code → Download ZIP** and unzip it.
2. Open **Frame-Notes.html** in Safari. No server or installation is required.
3. Add original JPEGs for the best metadata support. The browser can also open PNG, WebP, GIF, BMP and other formats supported by its image decoder. Check the editable details, especially for photos with missing maker notes.
4. Choose a frame shape and border. The preview and saved JPEG use bundled Open Sans Regular for the place and date and Inter Italic for the optional lower-right signature. Both fonts work offline. Leave the signature blank to hide it.
5. Save a JPEG, export all as a ZIP, or share the selected JPEG through AirDrop to your iPhone.

Auto keeps the imported width and height, adds the border outside the photo and overlays place and date inside the lower left. Camera settings stay in the border. Mobile Auto JPEGs can be up to 32 MB. Other presets fit the whole photo and target 1–5 MB per JPEG by adjusting resolution and quality. Photos outside that range may be skipped. The app reports skipped files. Originals stay unchanged.

## Photo import limits

Choose up to **4 photos** at once. Larger selections are refused. Within a selection the editor skips oversized items and keeps the others in order. Each photo may be up to **32,000,000 bytes**, **32,000,000 pixels** and **8,192 pixels on either side**. A 6,240 × 4,160 X-M5 JPEG fits the pixel limits and Auto keeps all its pixels. The four-file limit bounds accepted input to 128 MB. One 32 MP RGBA bitmap alone takes about 128 MB, before borders, copies and export buffers. Available device memory may still limit exports.

The web editor checks JPEG, PNG and GIF dimensions from at most the first MiB. If JPEG dimensions come later, try a fresh JPEG copy. Other formats depend on browser image loading, which can decode internally. Native pickers may download or copy selected files before the app gets access. Android retains its existing conversion limits for non-web formats. A provider with unknown file length may require an additional bounded read. The limits also apply to converted files passed to the editor. Originals stay untouched.

## Photo details and privacy

The default **Auto** frame follows each photo's orientation. Every photo has a black hairline around it. The lower left shows an editable nearby place and the capture month and year when available. Missing details are omitted. The signature is optional and starts blank.

**By default, the frame can show the editable place name, but the JPEG does not include exact GPS coordinates.** If you need exact coordinates, choose one of the two **keep exact GPS** options. Anyone who receives that file can read the coordinates. **Hide place and omit GPS** removes both. This applies to the entire batch and does not change originals. Some phone pickers may omit location data before the editor receives the image.

Location suggestions use the nearest listed place within 25 km. Check the label before sharing, especially in rural areas or near borders. The app makes no online location requests.

## Instagram framing

**Auto** keeps the original picture dimensions and adds a border outside; there is no aspect ratio selector. **Instagram** always centres the entire photo in a portrait 4:5 frame, whether the imported photo is portrait, landscape or square. Camera details stay close to the photo, not the outer frame edges. No aspect ratio selector is shown. **Custom** offers 1:1, Landscape (3:2, 4:3, 16:9) and Portrait (4:5, 3:4, 9:16). Each selected fixed ratio fits the entire photo with its border; nothing is cropped. The same choices apply on web, iOS and Android. Check the crop in Instagram before posting.

For a square Instagram post, choose **Instagram** in Photo Frame and keep the square image when uploading.

## Development

Edit the HTML and styles in `src/page.html` or the rendering and export logic in `src/app.js`. Run `sh build.sh` from the repository root and commit the regenerated **Frame-Notes.html** with any changes.

The build bundles exifr 7.1.3 for metadata and fflate 0.8.2 for ZIP exports. The bundled Open Sans and Inter fonts use the SIL Open Font License. Both font licenses and the libraries’ MIT licenses are in `vendor/` and included in the standalone file.

### Offline location data

The bundled town index is adapted from [GeoNames cities500](https://download.geonames.org/export/dump/cities500.zip), © [GeoNames](https://www.geonames.org/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It contains names, country codes, first-level administrative region names (state/province) and rounded coordinates grouped by latitude and compressed for offline use. Region names come from [GeoNames admin1CodesASCII](https://download.geonames.org/export/dump/admin1CodesASCII.txt) under the same license. Automatic labels use town and region, never the country; if the region is unavailable or duplicates the town, show only the town. This applies to all framing modes and platforms, with manual labels unchanged. To refresh, supply cities500.zip and admin1CodesASCII.txt outside the repository or in the project root and run `python3 tools/places.py --cities PATH --admin1 PATH` followed by `sh build.sh`. Use `--preserve-index` to enrich exact matching existing rows without changing the nearest-town coordinates or choices. Missing or ambiguous matches leave the region blank. Raw downloads are excluded from Git. Run `python3 tests/places.py` and `node tests/location.cjs` for generator, lookup and coordinate regression checks. After `sh mobile.sh`, the optional `node tests/location-render.cjs` exercises both shared editors with an installed Playwright Chromium (set `PLAYWRIGHT` and `CHROME_PATH` to reuse existing tools).

Run `node tests/location.cjs` with Node 20 or later to check the lookup and JPEG GPS data.

On macOS, run `sh mobile.sh` and then `swift tests/visibility.swift Frame-Notes.html tests/visibility.js` and `swift tests/visibility.swift build/assets/editor.html tests/visibility.js` to check actual WebKit selector visibility in Auto, Instagram and Custom.

## Mobile apps

The standalone editor shows Photo Frame · Web 1.4 (15). Download the updated Frame-Notes.html and reopen it to refresh an offline copy. Mobile builds keep their own version numbers. The web file keeps its original name for existing bookmarks. Batch exports use Photo Frame.zip.

Pinch and drag directly on the photo, then use **Fit photo** to reset. Tap the fitted photo or select **Zoom preview** for full screen. Zoom affects the preview only.

In Auto and Custom on web, iOS and Android, and in Instagram in the installed mobile editor, camera settings and film simulation share the left side of the footer below the photo; date and place share the right, separated by a vertical bar when both are available. Fixed-ratio portraits use the available side margins for more room. Auto preserves the original picture dimensions and Custom preserves the selected aspect ratio. The signature stays inside the bottom-right of the photo. Standalone web Instagram retains its existing metadata layout.

Classic Film remains the default. Vintage Stamp adds scalloped cream paper. The film menu can read the original label, select an X-M5 simulation, hide it or enter a custom name. This only changes the label.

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
