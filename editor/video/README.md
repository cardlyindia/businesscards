# TechCircuit Studio 2.4 (app bundle)

A video and image editor that runs entirely in the browser: nothing is uploaded.

## Run it on your computer
- **Mac:** double-click `Start TechCircuit Studio.command` (first time: right-click > Open). It starts a small local server and opens the editor.
- **Windows:** double-click `Start TechCircuit Studio (Windows).bat` (needs Python from python.org).
- **Any system:** `python3 serve.py`, then open http://localhost:8765

Then use the browser's **Install** button (address bar, or Share > Add to Home Screen on iPhone) to get its own app window and icon.

## Put it on the web (static hosting, free)
Upload this whole folder to any static host:
- **Netlify** (drag the folder onto app.netlify.com/drop) or **Cloudflare Pages**: the included `_headers` file switches on multi-core FFmpeg.
- **GitHub Pages**: works too; the service worker adds the needed headers itself (the page reloads once on first visit).

## What's inside
| File | Purpose |
|---|---|
| `index.html`, `app.css`, `app.js` | the editor |
| `vendor/mp4box.all.min.js`, `vendor/mp4-muxer.js` | read and write MP4 without re-encoding |
| `vendor/ffmpeg/` | FFmpeg compiled to WebAssembly: `core-mt` uses every CPU core, `core` is the single-thread fallback |
| `sw.js` | offline cache and cross-origin isolation |
| `manifest.webmanifest`, `icons/` | installable app, opens video/image files from your computer |

## How it uses your hardware
- **Graphics card (WebGL2):** looks, light effects, parallax, sharpening and all 33 transitions.
- **Hardware video encoder/decoder (WebCodecs):** H.264 up to 4K.
- **All CPU cores (WebAssembly threads):** FFmpeg import and conversion of WebM, MKV, AVI, WMV, FLV, MPEG and more.
- **Background threads (Web Workers):** GIF encoding and FFmpeg, so the interface stays smooth.
- **WebGPU** (when the browser has it): AI depth detection.
