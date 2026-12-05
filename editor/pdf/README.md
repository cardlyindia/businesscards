# PDF OP — static PDF toolkit

31 PDF tools that run entirely in the browser: no server, no uploads, no build step.
Every library is bundled in `lib/`, so the site also works offline and on intranets
(the public CDNs are used only as a fallback if a local file is missing).

## Tools
Organize: Merge · Split · Rotate · Organize pages
Optimize: Compress · PDF/A · Repair · Page numbers
Convert to PDF: Word · PowerPoint · Excel · JPG/images · HTML/URL · Scan (camera)
Convert from PDF: Word · PowerPoint · Excel · JPG (pages or embedded images) · Markdown
Edit: Edit (text, shapes, drawing, images, white-out) · Sign · Watermark · Crop · Forms (auto-detect, create, fill)
Security: Unlock · Protect (AES-256/128, permissions) · Redact (true removal)
Intelligence: OCR · Compare (text + visual) · AI Summarizer · Translate
Plus **PDF Studio** (`#studio`): every tool on one screen. Upload once, pick tools from the side rail,
and each result becomes the working file for the next tool, with undo/redo, a clickable history
trail and an exports tray for Word/Excel/image outputs.
Plus **Workflows**: chain tools into saved recipes and batch-run them.

## Deploy
It is plain static files — upload the folder as-is.

| Host | How |
|---|---|
| Any web server | Copy the folder to the web root (`index.html` at the top). |
| Netlify | Drag the folder onto app.netlify.com/drop, or `netlify deploy --dir . --prod`. |
| Vercel | `vercel --prod` in this folder (framework: “Other”, no build command). |
| GitHub Pages | Push to a repo, Settings → Pages → deploy from branch root. |
| Cloudflare Pages | Create project → upload folder, no build command. |
| Docker | `docker run -p 8080:80 -v "$PWD":/usr/share/nginx/html:ro nginx:alpine` |
| Local test | `python3 -m http.server 8080` then open http://localhost:8080 |

Serve over HTTP(S), not `file://` (browsers block the PDF worker from local files).
The `.gz` OCR language file must be served as a plain binary (the default everywhere);
don't add a `Content-Encoding: gzip` header for it.

## AI tools
AI Summarizer and Translate PDF need a language model. Open **AI settings** and paste an
Anthropic API key; it is stored in that browser only and sent only to `api.anthropic.com`,
together with text extracted from the PDF (never the file). When the page runs as a Claude
artifact it uses Claude directly and needs no key. Without AI, the summarizer falls back to
an offline extractive summary.

## Compression
Compress PDF resamples photos and scans to the chosen resolution (Light 200 dpi, Recommended 144 dpi,
Extreme 96 dpi), re-encodes them as JPEG, packs uncompressed page content, strips thumbnails and
unused objects, and rebuilds scanned PDFs as images when that is smaller. It handles JPEG, Flate
(including PNG/TIFF predictors), indexed-colour, CMYK and soft-masked images. Text-only PDFs are
already compact, so expect small savings there. Results are never larger than the original.

## Honest limits
- Office → PDF conversions rebuild layout in the browser; complex designs, charts and SmartArt may differ.
- Word/PPT/HTML → PDF pages are high-resolution images with an invisible text layer (searchable, selectable).
- Sign PDF places a visual signature, not a certificate-based digital signature; “request signatures” needs a server.
- PDF/A output adds the required metadata, output intent and ID; use “Flatten” for files with non-embedded fonts and verify with veraPDF if compliance is contractual.
- OCR ships with English offline; other languages download from the tesseract CDN on first use.
