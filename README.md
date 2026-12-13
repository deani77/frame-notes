# Frame Notes

Frame photographs with camera and lens details, exposure settings, focal length and Fujifilm film simulation. All processing runs locally in the browser.

## Use on a Mac

1. Download the repository with **Code → Download ZIP** and unzip it.
2. Open **Frame-Notes.html** in Safari. No server or installation is required.
3. Add original JPEGs for the best metadata support. PNG and WebP also work. Check the editable details, especially for photos with missing maker notes.
4. Choose a frame shape and border. Classic Film includes an optional italic signature in the lower right of the image. Leave the signature blank to hide it.
5. Save a JPEG, export all as a ZIP, or share the selected JPEG through AirDrop to your iPhone.

Exports fit the whole photo and target 1–5 MB per JPEG by adjusting resolution and quality. Photos outside that range may be skipped. The app reports skipped files. Originals stay unchanged.

## Photo details and privacy

The default **Auto · original orientation (web)** frame follows each photo's orientation. Every photo has a black hairline around it. The lower left shows an editable nearby place and the capture month and year when available. Missing details are omitted. The signature is optional and starts blank.

**By default, JPEGs with source GPS retain precise latitude and longitude.** Anyone who receives the file can read these coordinates. Changing the visible name leaves the coordinates intact. To omit the location, select **Remove GPS and hide text** before exporting. The file-only option hides the name but keeps the GPS tags. These choices apply to the entire batch. Some phone pickers may omit location data before the editor receives the image.

Location suggestions use the nearest listed place within 25 km. Check the label before sharing, especially in rural areas or near borders. The app makes no online location requests.

## Instagram framing

**Instagram · auto by orientation** exports landscape photos at the wide feed ratio (1080 × 566 proportions), portraits at 4:5 and square photos at 1:1. The wide preset fits the full 4:3 frame inside the JPEG with side margins. Choose **Instagram landscape · 1.91:1** to force that shape across a landscape carousel. The 16:9 and 3:2 presets are also available.

**Mixed carousel · 4:5 fit** places the complete frame in the middle of a 4:5 JPEG. A centered square or 3:4 crop removes only background. Use this before AirDrop or saving to Photos. For a carousel, export all photos with this same setting. Zooming or moving the crop in Instagram may still cut off details.

For Instagram on the web, choose **Auto** in Frame Notes and **Original** in the upload dialog. Auto retains the previous orientation-based frame shapes (4:3 landscape, 4:5 portrait, 1:1 square). All options resize for the 1–5 MB export range.

## Development

Edit the HTML and styles in `src/page.html` or the rendering and export logic in `src/app.js`. Run `sh build.sh` from the repository root and commit the regenerated **Frame-Notes.html** with any changes.

The build bundles exifr 7.1.3 for metadata and fflate 0.8.2 for ZIP exports. Their MIT licenses are in `vendor/` and included in the standalone file.

### Offline location data

The bundled town index is adapted from [GeoNames cities500](https://download.geonames.org/export/dump/cities500.zip), © [GeoNames](https://www.geonames.org/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It contains names, country codes and rounded coordinates grouped by latitude and compressed for offline use. To refresh it, put cities500.zip in the project root and run `python3 tools/places.py` followed by `sh build.sh`. The archive is excluded from Git.

Run `node tests/location.cjs` with Node 20 or later to check the lookup and JPEG GPS data.

## Mobile apps

On iPhone, iPad and Android, the installed app is named **Photo Frame**. The GitHub repository and standalone web editor remain Frame Notes.

Both apps embed the offline editor and use system photo selection, sharing and saving. Save all exports each JPEG separately. The first error stops a batch and reports the number saved. Use original JPEGs with metadata. HEIC and RAW are not supported.

Under **Actions → Frame Notes mobile**, select a successful run and download its artifacts. Unzip the downloaded files before use.

- **Android 10 or later** with a current Android System WebView. The Java app saves to Pictures/Frame Notes using MediaStore. The APK is debug signed. Each clean CI build generates a fresh debug key, so installing a different build may require uninstalling the old test app first.
- **iOS 16 or later**. The Swift app requests add-only Photos access on save. CI produces a simulator app. For a physical iPhone, generate the project, open ios/FrameNotes.xcodeproj in Xcode, select a development team and run on the connected device.

### Local builds

For Android install JDK 17, Android SDK Platform 35 and Build Tools 35.0.0. Set JAVA_HOME and ANDROID_HOME, then run `sh android/build.sh` with zip on your PATH. The APK is in build/android.

For iOS use Xcode and XcodeGen on macOS and run `sh ios/build.sh`. For project generation alone run `sh mobile.sh && xcodegen generate --spec ios/project.yml`. Regenerate the embedded editor with `sh mobile.sh` after changing its sources.
