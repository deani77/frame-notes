# Frame Notes

Frame photographs with camera and lens details, exposure settings, focal length and Fujifilm film simulation. All processing runs locally in the browser.

## Use on a Mac

1. Download the repository with **Code → Download ZIP** and unzip it.
2. Open **Frame-Notes.html** in Safari. No server or installation is required.
3. Add original JPEGs for the best metadata support. PNG and WebP also work. Check the editable details, especially for photos with missing maker notes.
4. Choose a frame shape and border. Classic Film includes an optional italic signature in the lower right of the image. Leave the signature blank to hide it.
5. Save a JPEG, export all as a ZIP, or share the selected JPEG through AirDrop to your iPhone.

Exports fit the whole photo and target 1–2 MB per JPEG by adjusting resolution and quality. Photos outside that range may be skipped. The app reports skipped files. Originals stay unchanged.

## Development

Edit the HTML and styles in `src/page.html` or the rendering and export logic in `src/app.js`. Run `sh build.sh` from the repository root and commit the regenerated **Frame-Notes.html** with any changes.

The build bundles exifr 7.1.3 for metadata and fflate 0.8.2 for ZIP exports. Their MIT licenses are in `vendor/` and included in the standalone file.
