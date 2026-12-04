/* PDF OP compression engine: image resampling, stream recompression, cleanup and garbage collection */
'use strict';

const Compressor = {
  LEVELS: {
    low: { q: 0.82, dpi: 200, label: 'Light' },
    rec: { q: 0.70, dpi: 144, label: 'Recommended' },
    high: { q: 0.50, dpi: 96, label: 'Extreme' },
  },

  /** compress a PDF; returns {bytes, stats} */
  async run(bytes, o, info = {}) {
    await need('pdflib');
    const L = { ...this.LEVELS[o.level || 'rec'] };
    if (o.dpi) L.dpi = +o.dpi;
    const prog = info.progress || (() => { });
    const stats = { images: 0, imagesDone: 0, streams: 0, removed: 0, method: 'optimized' };
    const doc = await loadPdf(bytes, info);
    const scanned = o.raster ? true : await this.looksScanned(bytes, info);
    let best = bytes;

    if (!o.raster) {
      await this.images(doc, L, !!o.gray, stats, (p, m) => prog(p * 0.8, m));
      prog(0.82, 'Compressing page content…');
      this.streams(doc, stats);
      this.cleanup(doc, o.level === 'high');
      stats.removed = this.collectGarbage(doc);
      prog(0.9, 'Writing file…');
      doc.setProducer('PDF OP');
      const out = await doc.save({ useObjectStreams: true, addDefaultPage: false });
      if (out.length < best.length) best = out;
    }
    // scanned documents (no text layer) can be rebuilt as images at the target resolution
    if (o.raster || (scanned && best.length > bytes.length * 0.6)) {
      prog(0.9, 'Rebuilding scanned pages…');
      try {
        const r = await rasterizePdf(bytes, { dpi: L.dpi, q: L.q, info, gray: !!o.gray, progress: (p, m) => prog(0.9 + p * 0.09, m) });
        if (r.length < best.length) { best = r; stats.method = 'pages rebuilt as images'; }
      } catch (e) { console.warn(e); }
    }
    prog(1, 'Done');
    stats.scanned = scanned;
    return { bytes: best, stats };
  },

  /** true when no page has a real text layer */
  async looksScanned(bytes, info) {
    try {
      const js = await openJs(bytes, { ...info, prompt: false });
      const n = Math.min(js.numPages, 5); let text = 0;
      for (let i = 1; i <= n; i++) { const tc = await (await js.getPage(i)).getTextContent(); text += tc.items.reduce((a, it) => a + it.str.trim().length, 0); }
      js.destroy();
      return text < 20 * n;
    } catch (_) { return false; }
  },

  num(o) { if (o == null) return null; if (typeof o.asNumber === 'function') return o.asNumber(); const v = +o.toString(); return isNaN(v) ? null : v; },

  /** colour space → {comps, palette?, base} or null if unsupported */
  colorSpace(ctx, cs) {
    const { PDFName, PDFArray, PDFRef, PDFRawStream, PDFString, PDFHexString } = PDFLib;
    if (cs instanceof PDFRef) cs = ctx.lookup(cs);
    if (cs instanceof PDFName) {
      const n = cs.toString();
      if (n === '/DeviceRGB' || n === '/CalRGB') return { comps: 3 };
      if (n === '/DeviceGray' || n === '/CalGray') return { comps: 1 };
      if (n === '/DeviceCMYK') return { comps: 4 };
      return null;
    }
    if (cs instanceof PDFArray) {
      const kind = cs.get(0).toString();
      if (kind === '/CalRGB') return { comps: 3 };
      if (kind === '/CalGray') return { comps: 1 };
      if (kind === '/ICCBased') {
        const icc = ctx.lookup(cs.get(1)); const n = icc && this.num(icc.dict.get(PDFName.of('N')));
        return n === 1 || n === 3 || n === 4 ? { comps: n } : null;
      }
      if (kind === '/Indexed') {
        const base = this.colorSpace(ctx, cs.get(1)); if (!base || base.palette) return null;
        const hival = this.num(cs.get(2)); let lut = cs.get(3); if (lut instanceof PDFRef) lut = ctx.lookup(lut);
        let bytes;
        if (lut instanceof PDFRawStream) bytes = PDFLib.decodePDFRawStream(lut).decode();
        else if (lut instanceof PDFHexString) bytes = lut.asBytes();
        else if (lut instanceof PDFString) bytes = lut.asBytes();
        if (!bytes) return null;
        return { comps: 1, palette: bytes, base: base.comps, hival };
      }
    }
    return null;
  },

  /** undo PNG / TIFF predictors */
  unpredict(data, parms, comps, bpc, width) {
    const P = { Predictor: 1, Colors: comps, BitsPerComponent: bpc, Columns: width };
    if (parms) for (const k of Object.keys(P)) { const v = parms.get(PDFLib.PDFName.of(k)); if (v != null) P[k] = this.num(v); }
    if (P.Predictor <= 1) return data;
    const bpp = Math.max(1, Math.ceil(P.Colors * P.BitsPerComponent / 8));
    const row = Math.ceil(P.Columns * P.Colors * P.BitsPerComponent / 8);
    if (P.Predictor === 2) {
      if (P.BitsPerComponent !== 8) throw new Error('tiff predictor bpc');
      const out = new Uint8Array(data);
      for (let r = 0; r * row < out.length; r++) for (let i = bpp; i < row; i++) out[r * row + i] = (out[r * row + i] + out[r * row + i - bpp]) & 255;
      return out;
    }
    const rows = Math.floor(data.length / (row + 1));
    const out = new Uint8Array(rows * row); let prev = new Uint8Array(row);
    for (let r = 0; r < rows; r++) {
      const ft = data[r * (row + 1)]; const src = data.subarray(r * (row + 1) + 1, (r + 1) * (row + 1)); const cur = out.subarray(r * row, (r + 1) * row);
      for (let i = 0; i < row; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0; let v = src[i];
        if (ft === 1) v += a; else if (ft === 2) v += b; else if (ft === 3) v += (a + b) >> 1;
        else if (ft === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        cur[i] = v & 255;
      }
      prev = cur;
    }
    return out;
  },

  decodeParms(ctx, dict, filters) {
    const { PDFName, PDFArray, PDFDict } = PDFLib;
    let dp = dict.get(PDFName.of('DecodeParms')) || dict.get(PDFName.of('DP'));
    if (!dp) return null; dp = ctx.lookup(dp) || dp;
    if (dp instanceof PDFArray) { for (let i = dp.size() - 1; i >= 0; i--) { const d = ctx.lookup(dp.get(i)); if (d instanceof PDFDict) return d; } return null; }
    return dp instanceof PDFDict ? dp : null;
  },

  /** decoded raw image → RGBA ImageData */
  toImageData(raw, w, h, cs, bpc) {
    const id = new ImageData(w, h); const px = id.data; const n = w * h;
    if (cs.palette) {
      const pal = cs.palette, bc = cs.base, rowBytes = Math.ceil(w * bpc / 8), mask = (1 << bpc) - 1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let idx;
        if (bpc === 8) idx = raw[y * rowBytes + x];
        else { const bit = x * bpc; idx = (raw[y * rowBytes + (bit >> 3)] >> (8 - bpc - (bit & 7))) & mask; }
        const o = (y * w + x) * 4, p = idx * bc;
        if (bc === 3) { px[o] = pal[p]; px[o + 1] = pal[p + 1]; px[o + 2] = pal[p + 2]; }
        else if (bc === 1) { px[o] = px[o + 1] = px[o + 2] = pal[p]; }
        else { const C = pal[p] / 255, M = pal[p + 1] / 255, Y = pal[p + 2] / 255, K = pal[p + 3] / 255; px[o] = 255 * (1 - C) * (1 - K); px[o + 1] = 255 * (1 - M) * (1 - K); px[o + 2] = 255 * (1 - Y) * (1 - K); }
        px[o + 3] = 255;
      }
      return id;
    }
    const c = cs.comps;
    for (let k = 0, j = 0; k < n; k++) {
      if (c === 3) { px[j++] = raw[k * 3]; px[j++] = raw[k * 3 + 1]; px[j++] = raw[k * 3 + 2]; }
      else if (c === 1) { px[j++] = px[j++] = px[j++] = raw[k]; }
      else { const C = raw[k * 4] / 255, M = raw[k * 4 + 1] / 255, Y = raw[k * 4 + 2] / 255, K = raw[k * 4 + 3] / 255; px[j++] = 255 * (1 - C) * (1 - K); px[j++] = 255 * (1 - M) * (1 - K); px[j++] = 255 * (1 - Y) * (1 - K); }
      px[j++] = 255;
    }
    return id;
  },

  /** largest page edge in inches → pixel cap */
  maxPixels(doc, dpi) {
    let m = 11.7;
    for (const p of doc.getPages()) { const { width, height } = p.getSize(); m = Math.max(m, width / 72, height / 72); }
    return Math.round(Math.min(m, 24) * dpi);
  },

  async images(doc, L, gray, stats, prog) {
    const { PDFName, PDFRawStream, PDFArray, PDFRef } = PDFLib;
    const ctx = doc.context;
    const all = ctx.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'));
    // soft masks are handled together with their image
    const masks = new Set();
    for (const [, s] of all) { const m = s.dict.get(PDFName.of('SMask')); if (m instanceof PDFRef) masks.add(m.toString()); }
    const objs = all.filter(([r]) => !masks.has(r.toString()));
    stats.images = objs.length;
    const maxPx = this.maxPixels(doc, L.dpi);
    let i = 0;
    for (const [ref, s] of objs) {
      i++; prog(i / Math.max(1, objs.length), `Optimizing image ${i} of ${objs.length}`);
      if (i % 3 === 0) await tick();
      try {
        const d = s.dict;
        const w = this.num(ctx.lookup(d.get(PDFName.of('Width')))), h = this.num(ctx.lookup(d.get(PDFName.of('Height'))));
        if (!w || !h || w * h < 22500) continue;
        if (d.get(PDFName.of('ImageMask')) || d.get(PDFName.of('Mask')) || d.get(PDFName.of('Decode'))) continue;
        const f = ctx.lookup(d.get(PDFName.of('Filter')));
        const filters = f instanceof PDFArray ? f.asArray().map(x => x.toString()) : f ? [f.toString()] : [];
        if (filters.some(x => /JPX|JBIG2|CCITT/.test(x))) continue;
        const cs = this.colorSpace(ctx, d.get(PDFName.of('ColorSpace')));
        if (!cs) continue;
        const bpc = this.num(ctx.lookup(d.get(PDFName.of('BitsPerComponent')))) || 8;
        let src;
        if (filters.length === 1 && filters[0] === '/DCTDecode') {
          if (cs.palette) continue;
          src = await createImageBitmap(new Blob([s.contents], { type: 'image/jpeg' }));
        } else if (!filters.includes('/DCTDecode')) {
          if (!(bpc === 8 || (cs.palette && bpc <= 8))) continue;
          let raw = PDFLib.decodePDFRawStream(s).decode();
          raw = this.unpredict(raw, this.decodeParms(ctx, d, filters), cs.palette ? 1 : cs.comps, bpc, w);
          const need = cs.palette ? Math.ceil(w * bpc / 8) * h : w * h * cs.comps;
          if (raw.length < need) continue;
          src = this.toImageData(raw, w, h, cs, bpc);
        } else continue;
        const sc = Math.min(1, maxPx / Math.max(w, h));
        const nw = Math.max(1, Math.round(w * sc)), nh = Math.max(1, Math.round(h * sc));
        const c = document.createElement('canvas'); c.width = nw; c.height = nh;
        const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        if (src instanceof ImageData) { const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').putImageData(src, 0, 0); g.drawImage(t, 0, 0, nw, nh); }
        else { g.drawImage(src, 0, 0, nw, nh); src.close && src.close(); }
        const isGray = gray || (cs.comps === 1 && !cs.palette);
        if (isGray) toGray(c);
        const jpg = await canvasBytes(c, 'image/jpeg', L.q);
        if (jpg.length >= s.contents.length * 0.9) continue;
        // JPEGs from canvas always carry three colour components, so DeviceRGB is the correct declaration
        const ns = ctx.stream(jpg, { Type: 'XObject', Subtype: 'Image', Width: nw, Height: nh, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' });
        for (const k of ['SMask', 'Interpolate', 'Intent', 'OC', 'Metadata']) { const v = d.get(PDFName.of(k)); if (v) ns.dict.set(PDFName.of(k), v); }
        const smRef = d.get(PDFName.of('SMask'));
        if (smRef instanceof PDFRef && sc < 1) this.shrinkMask(ctx, smRef, sc);
        ctx.assign(ref, ns);
        stats.imagesDone++;
      } catch (e) { console.warn('image skipped', e); }
    }
  },

  /** downscale a soft mask (grayscale, 8 bpc) by the same factor as its image */
  shrinkMask(ctx, ref, sc) {
    try {
      const { PDFName } = PDFLib; const m = ctx.lookup(ref);
      const w = this.num(m.dict.get(PDFName.of('Width'))), h = this.num(m.dict.get(PDFName.of('Height')));
      if ((this.num(m.dict.get(PDFName.of('BitsPerComponent'))) || 8) !== 8 || m.dict.get(PDFName.of('Matte'))) return;
      const f = m.dict.get(PDFName.of('Filter')); if (f && /DCT|JPX|JBIG2|CCITT/.test(f.toString())) return;
      let raw = PDFLib.decodePDFRawStream(m).decode();
      raw = this.unpredict(raw, this.decodeParms(ctx, m.dict), 1, 8, w);
      if (raw.length < w * h) return;
      const id = new ImageData(w, h); for (let k = 0; k < w * h; k++) { id.data[k * 4] = id.data[k * 4 + 1] = id.data[k * 4 + 2] = raw[k]; id.data[k * 4 + 3] = 255; }
      const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').putImageData(id, 0, 0);
      const nw = Math.max(1, Math.round(w * sc)), nh = Math.max(1, Math.round(h * sc));
      const c = document.createElement('canvas'); c.width = nw; c.height = nh; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, nw, nh);
      const px = g.getImageData(0, 0, nw, nh).data; const out = new Uint8Array(nw * nh); for (let k = 0; k < out.length; k++) out[k] = px[k * 4];
      ctx.assign(ref, ctx.flateStream(out, { Type: 'XObject', Subtype: 'Image', Width: nw, Height: nh, ColorSpace: 'DeviceGray', BitsPerComponent: 8 }));
    } catch (e) { console.warn('mask kept', e); }
  },

  /** Flate-compress streams stored without compression (or only ASCII-encoded) */
  streams(doc, stats) {
    const { PDFName, PDFRawStream, PDFArray } = PDFLib; const ctx = doc.context;
    for (const [ref, s] of ctx.enumerateIndirectObjects()) {
      if (!(s instanceof PDFRawStream) || s.contents.length < 256) continue;
      const t = s.dict.get(PDFName.of('Type')); if (t && /XRef|ObjStm/.test(t.toString())) continue;
      if (t && t.toString() === '/Metadata') continue; // XMP stays readable for archivers
      const f = s.dict.get(PDFName.of('Filter'));
      const fl = f instanceof PDFArray ? f.asArray().map(x => x.toString()) : f ? [f.toString()] : [];
      if (fl.length && !fl.every(x => x === '/ASCIIHexDecode' || x === '/ASCII85Decode' || x === '/AHx' || x === '/A85')) continue;
      try {
        const data = fl.length ? PDFLib.decodePDFRawStream(s).decode() : s.contents;
        const dict = s.dict.clone(ctx);
        dict.delete(PDFName.of('Filter')); dict.delete(PDFName.of('DecodeParms')); dict.delete(PDFName.of('Length'));
        const ns = ctx.flateStream(data, {});
        for (const [k, v] of dict.entries()) ns.dict.set(k, v);
        if (ns.contents.length < s.contents.length * 0.95) { ctx.assign(ref, ns); stats.streams++; }
      } catch (e) { /* leave as is */ }
    }
  },

  /** drop data that viewers don't need */
  cleanup(doc, aggressive) {
    const { PDFName } = PDFLib; const cat = doc.catalog;
    cat.delete(PDFName.of('PieceInfo'));
    if (aggressive) cat.delete(PDFName.of('Metadata'));
    for (const p of doc.getPages()) { p.node.delete(PDFName.of('Thumb')); p.node.delete(PDFName.of('PieceInfo')); }
  },

  /** remove objects no longer reachable from the trailer */
  collectGarbage(doc) {
    const { PDFRef, PDFDict, PDFArray, PDFRawStream, PDFStream } = PDFLib; const ctx = doc.context;
    const seen = new Set(); const stack = [];
    const ti = ctx.trailerInfo; for (const k of ['Root', 'Info', 'Encrypt']) if (ti[k]) stack.push(ti[k]);
    while (stack.length) {
      const o = stack.pop();
      if (o instanceof PDFRef) { const k = o.toString(); if (seen.has(k)) continue; seen.add(k); stack.push(ctx.lookup(o)); }
      else if (o instanceof PDFDict) { for (const [, v] of o.entries()) stack.push(v); }
      else if (o instanceof PDFArray) { for (const v of o.asArray()) stack.push(v); }
      else if (o && o.dict instanceof PDFDict) stack.push(o.dict);
    }
    let n = 0;
    for (const [ref] of ctx.enumerateIndirectObjects()) if (!seen.has(ref.toString())) { ctx.delete(ref); n++; }
    return n;
  },
};
