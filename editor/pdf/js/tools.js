/* PDF OP tools part 1: registry, icons, organize / optimize / security tools, workflows */
'use strict';
const TOOLS = {};
function defTool(t) {
  const acc = (t.accept || '.pdf,application/pdf').split(',').map(s => s.trim().toLowerCase());
  t.accepts = f => acc.some(a => a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : a.endsWith('/*') ? (f.type || '').startsWith(a.slice(0, -1)) : (f.type || '') === a);
  if (t.pipe) { const raw = t.pipe; t.pipe = async function (...a) { await need('pdflib'); return raw.apply(t, a); }; }
  if (t.pipe && !t.run) t.run = async ctx => {
    const outs = [];
    for (let i = 0; i < ctx.files.length; i++) {
      const f = ctx.files[i];
      ctx.progress(i / ctx.files.length, `Processing ${f.name}…`);
      const bytes = await t.pipe(await readBytes(f), ctx.opts, { name: f.name, key: f.name + ':' + f.size, progress: (p, m) => ctx.progress((i + p) / ctx.files.length, m) });
      outs.push(outFile(baseName(f.name) + (t.suffix || '') + '.pdf', bytes));
    }
    return outs;
  };
  TOOLS[t.id] = t; return t;
}

/* ---------- icons: a sheet with a category mark ---------- */
const CAT_COL = { organize: ['#16808a', '#0b4f55'], optimize: ['#3a9a63', '#1e6440'], to: ['#e0873f', '#b4581f'], from: ['#e0873f', '#b4581f'], edit: ['#9a5cb0', '#64307a'], security: ['#3d74c0', '#1d4581'], smart: ['#e26a4a', '#a83a22'], flow: ['#ffffff', '#d7ecec'] };
const GLYPH = {
  'merge-pdf': 'M2 10h6M5.5 7.5L8 10l-2.5 2.5M18 10h-6M14.5 7.5L12 10l2.5 2.5', 'split-pdf': 'M8 10H2M4.5 7.5L2 10l2.5 2.5M12 10h6M15.5 7.5L18 10l-2.5 2.5M10 4v12', 'compress-pdf': 'M5 6h10M5 10h10M10 2v3M10 14v-3',
  'rotate-pdf': 'M14 8a5 5 0 1 1-2-4M14 2v3h-3', 'organize-pdf': 'M4 4h5v5H4zM11 4h5v5h-5zM4 11h5v5H4zM11 11h5v5h-5z', 'page-numbers': 'M6 4v12M12 4l-2 12M15 4l-2 12M8 8h9M7 12h9',
  'pdf-to-pdfa': 'M5 16L10 4l5 12M7 12h6', 'repair-pdf': 'M13 3a4 4 0 0 0-4 5l-5 5 2 2 5-5a4 4 0 0 0 5-4l-2 2-2-1-1-2z',
  'unlock-pdf': 'M5 9h10v8H5zM7 9V6a3 3 0 0 1 6 0', 'protect-pdf': 'M5 9h10v8H5zM7 9V6a3 3 0 0 1 6 0v3', 'watermark': 'M10 3c3 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2-5 5-9z',
  'sign-pdf': 'M3 15c3-1 4-8 6-8s-1 7 2 7 3-3 6-3M3 18h14', 'edit-pdf': 'M4 16l1-4 8-8 3 3-8 8zM11 6l3 3', 'redact-pdf': 'M3 6h14M3 10h6M3 14h14', 'crop-pdf': 'M6 2v12h12M2 6h12v12',
  'pdf-forms': 'M4 4h12v12H4zM7 10l2 2 4-5', 'compare-pdf': 'M3 4h6v12H3zM11 4h6v12h-6zM5 8h2M13 10h2', 'ocr-pdf': 'M3 6V3h3M14 3h3v3M17 14v3h-3M6 17H3v-3M7 7h6M10 7v7',
  'scan-to-pdf': 'M3 6V3h3M14 3h3v3M17 14v3h-3M6 17H3v-3M5 10h10', 'ai-summarizer': 'M4 5h12M4 9h12M4 13h7M14 12l1.5 3 3 1.5-3 1.5', 'translate-pdf': 'M3 5h8M7 3v2M5 5c0 3 3 6 6 6M9 5c0 3-3 6-6 6M11 17l3-8 3 8M12 15h4',
  flow: 'M4 5h4v4H4zM12 11h4v4h-4zM8 7h3v6h1',
};
const BADGE = { 'pdf-to-word': ['W', '#3b72c9', '#1d4c95'], 'word-to-pdf': ['W', '#3b72c9', '#1d4c95'], 'pdf-to-powerpoint': ['P', '#e0663f', '#a8381c'], 'powerpoint-to-pdf': ['P', '#e0663f', '#a8381c'], 'pdf-to-excel': ['X', '#2f9a5c', '#196b3b'], 'excel-to-pdf': ['X', '#2f9a5c', '#196b3b'], 'pdf-to-jpg': ['JPG', '#d9a21f', '#9e7208'], 'jpg-to-pdf': ['JPG', '#d9a21f', '#9e7208'], 'html-to-pdf': ['</>', '#8a8f2a', '#5d6114'], 'pdf-to-markdown': ['MD', '#5a63c9', '#353d92'] };
function iconSvg(t) {
  const b = BADGE[t.id]; const [c1, c2] = b ? [b[1], b[2]] : (CAT_COL[t.cat] || CAT_COL.organize);
  const gid = 'g' + (t.id || t.cat).replace(/\W/g, '') + (iconSvg.n = (iconSvg.n || 0) + 1);
  const flow = t.cat === 'flow';
  const fg = flow ? '#0b4f55' : '#fff';
  let inner;
  if (b) {
    const dir = t.cat === 'to' ? 'M30 33h7m-3-3 3 3-3 3' : 'M30 33h7m-3-3 3 3-3 3';
    inner = `<text x="${b[0].length > 2 ? 22 : 21}" y="${b[0].length > 2 ? 27 : 29}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-weight="700" font-size="${b[0].length > 2 ? 11 : 17}" fill="#fff">${esc(b[0])}</text>`
      + `<rect x="${t.cat === 'to' ? 27 : 8}" y="30" width="15" height="9" rx="2.5" fill="rgb(255 255 255/.25)"/><text x="${t.cat === 'to' ? 34.5 : 15.5}" y="37" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-weight="700" font-size="6.2" fill="#fff">PDF</text>`
      + `<path d="${t.cat === 'to' ? 'M14 35h8m-2.5-2.5L22 35l-2.5 2.5' : 'M26 35h8m-2.5-2.5L34 35l-2.5 2.5'}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
    void dir;
  } else inner = `<path d="${GLYPH[t.id] || GLYPH.flow}" transform="translate(8.6 8.6) scale(1.44)" fill="none" stroke="${fg}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 46 46" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect x="1" y="1" width="44" height="44" rx="13" fill="url(#${gid})"/><rect x="1.5" y="1.5" width="43" height="43" rx="12.5" fill="none" stroke="rgb(255 255 255/.22)"/>${inner}</svg>`;
}

/* ================= ORGANIZE ================= */
defTool({
  id: 'merge-pdf', name: 'Merge PDF', cat: 'organize', multiple: true, min: 2, keys: 'combine join',
  desc: 'Combine PDFs in the order you want into one document.',
  fields: [
    { k: 'blank', label: 'Insert a blank page between files', type: 'check', def: false },
    { k: 'name', label: 'Output file name', type: 'text', def: 'merged' },
  ],
  note: 'Use the arrows to set the order. Password-protected files will ask for their password.',
  async run(ctx) {
    await need('pdflib');
    const out = await PDFLib.PDFDocument.create();
    for (let i = 0; i < ctx.files.length; i++) {
      ctx.progress(i / ctx.files.length, 'Adding ' + ctx.files[i].name);
      const src = await loadPdfFile(ctx.files[i]);
      const pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach(p => out.addPage(p));
      if (ctx.opts.blank && i < ctx.files.length - 1) { const s = pages[pages.length - 1].getSize(); out.addPage([s.width, s.height]); }
    }
    return [outFile((ctx.opts.name || 'merged').replace(/\.pdf$/i, '') + '.pdf', await out.save())];
  },
});

defTool({
  id: 'split-pdf', name: 'Split PDF', cat: 'organize', keys: 'extract separate',
  desc: 'Separate one page or a whole set into independent PDF files.',
  fields: [
    { k: 'mode', label: 'Split mode', type: 'select', def: 'ranges', options: [['ranges', 'Custom ranges (one file per range)'], ['every', 'Every N pages'], ['all', 'Every page as its own file'], ['extract', 'Extract chosen pages into one file']] },
    { k: 'ranges', label: 'Ranges', type: 'text', def: '1-2, 3-', help: 'Comma-separated, e.g. 1-3, 4, 7-', show: v => v.mode === 'ranges' || v.mode === 'extract' },
    { k: 'n', label: 'Pages per file', type: 'number', def: 2, min: 1, show: v => v.mode === 'every' },
  ],
  async run(ctx) {
    const src = await loadPdfFile(ctx.files[0]); const n = src.getPageCount(); const o = ctx.opts;
    let groups = [];
    if (o.mode === 'all') groups = [...Array(n).keys()].map(i => [i]);
    else if (o.mode === 'every') for (let i = 0; i < n; i += Math.max(1, o.n)) groups.push([...Array(Math.min(o.n, n - i)).keys()].map(k => i + k));
    else if (o.mode === 'extract') groups = [parseRanges(o.ranges, n)];
    else groups = o.ranges.split(',').map(r => parseRanges(r, n)).filter(g => g.length);
    if (!groups.length || !groups[0].length) throw new Error('No pages match those ranges. This file has ' + n + ' pages.');
    const outs = []; const bn = baseName(ctx.files[0].name);
    for (let g = 0; g < groups.length; g++) {
      ctx.progress(g / groups.length, `Writing file ${g + 1} of ${groups.length}`);
      const d = await PDFLib.PDFDocument.create();
      (await d.copyPages(src, groups[g])).forEach(p => d.addPage(p));
      const lab = groups[g].length === 1 ? 'p' + (groups[g][0] + 1) : 'p' + (groups[g][0] + 1) + '-' + (groups[g][groups[g].length - 1] + 1);
      outs.push(outFile(`${bn}_${lab}.pdf`, await d.save()));
    }
    return { outs, zipName: bn + '_split' };
  },
});

defTool({
  id: 'organize-pdf', name: 'Organize PDF', cat: 'organize', multiple: true, keys: 'reorder delete pages sort insert',
  desc: 'Sort, delete, rotate, duplicate and insert pages. Add more PDFs to pull in their pages.',
  note: 'Drag pages to reorder (or use ← →). Every file you add contributes its pages to the board.',
  runLabel: 'Save organized PDF',
  async setup(ctx) {
    if (!ctx.files.length) { ctx.stage.innerHTML = ''; return; }
    const st = ctx.state;
    const known = st.known || []; st.docs = st.docs || []; st.items = st.items || [];
    for (let i = 0; i < ctx.files.length; i++) {
      const f = ctx.files[i]; const key = f.name + ':' + f.size + ':' + f.lastModified;
      if (known.includes(key)) continue;
      const d = await openJsFile(f); const idx = st.docs.length; st.docs.push(d); known.push(key); st.fileOf = st.fileOf || []; st.fileOf[idx] = f;
      for (let p = 1; p <= d.numPages; p++) { const pg = await d.getPage(p); const vp = pg.getViewport({ scale: 1 }); st.items.push({ src: idx, page: p, rot: 0, w: vp.width, h: vp.height }); }
    }
    st.known = known;
    const wrap = document.createElement('div');
    ctx.stage.innerHTML = '<div class="toolbar"><button class="btn" type="button" data-z="rev">Reverse order</button><button class="btn" type="button" data-z="odd">Remove odd pages</button><button class="btn" type="button" data-z="even">Remove even pages</button><span class="note" id="pgCount" style="margin:0"></span></div>';
    ctx.stage.appendChild(wrap);
    const T = await Thumbs.mount(wrap, { docs: st.docs, items: st.items, onChange: it => { const el = $('#pgCount'); if (el) el.textContent = it.length + ' pages'; } });
    ctx.stage.querySelector('.toolbar').onclick = e => {
      const z = e.target.dataset.z; if (!z) return;
      if (z === 'rev') st.items.reverse();
      if (z === 'odd' || z === 'even') { const keep = st.items.filter((_, i) => (i % 2 === 0) !== (z === 'odd')); st.items.splice(0, st.items.length, ...keep); }
      T.redraw();
    };
  },
  async run(ctx) {
    const st = ctx.state; if (!st.items || !st.items.length) throw new Error('There are no pages left.');
    const libs = [];
    for (let i = 0; i < st.docs.length; i++) libs.push(await loadPdfFile(st.fileOf[i]));
    const out = await buildFromItems(libs, st.items);
    return [outFile(baseName(ctx.files[0].name) + '_organized.pdf', await out.save())];
  },
});

defTool({
  id: 'rotate-pdf', name: 'Rotate PDF', cat: 'organize', multiple: true, keys: 'turn orientation',
  desc: 'Rotate pages the way you need them. Rotate several PDFs at once.',
  fields: [
    { k: 'angle', label: 'Rotate by', type: 'select', def: '90', options: [['90', '90° clockwise'], ['180', '180°'], ['270', '90° counter-clockwise']] },
    { k: 'pages', label: 'Pages', type: 'text', def: 'all', help: 'all, or ranges like 1-3, 6. Odd/even: type odd or even' },
  ],
  note: 'With a single file you can also turn individual pages on the board. If you do, those turns are used instead of the setting above.',
  async setup(ctx) {
    if (ctx.files.length !== 1) { ctx.stage.innerHTML = ''; ctx.state.items = null; return; }
    const d = await openJsFile(ctx.files[0]); ctx.state.items = [];
    for (let p = 1; p <= d.numPages; p++) ctx.state.items.push({ src: 0, page: p, rot: 0 });
    ctx.stage.innerHTML = '<div class="toolbar"><button class="btn" type="button" data-r="270">↺ Rotate all left</button><button class="btn" type="button" data-r="90">↻ Rotate all right</button><button class="btn" type="button" data-r="0">Reset</button></div><div></div>';
    const T = await Thumbs.mount(ctx.stage.lastElementChild, { docs: [d], items: ctx.state.items, buttons: ['rotl', 'rotr'] });
    ctx.stage.querySelector('.toolbar').onclick = e => { const r = e.target.dataset.r; if (r == null) return; ctx.state.items.forEach(i => i.rot = r === '0' ? 0 : (i.rot + +r) % 360); T.redraw(); };
  },
  async pipe(bytes, o, info) {
    const d = await loadPdf(bytes, info); const n = d.getPageCount();
    const sel = /^odd$/i.test(o.pages) ? [...Array(n).keys()].filter(i => i % 2 === 0) : /^even$/i.test(o.pages) ? [...Array(n).keys()].filter(i => i % 2 === 1) : parseRanges(o.pages, n);
    const manual = info.manual;
    d.getPages().forEach((p, i) => {
      let add = 0;
      if (manual && manual[i]) add = manual[i]; else if (!manual || !manual.some(Boolean)) add = sel.includes(i) ? +o.angle : 0;
      if (add) p.setRotation(PDFLib.degrees((p.getRotation().angle + add) % 360));
    });
    return d.save();
  },
  async run(ctx) {
    const outs = [];
    for (const f of ctx.files) {
      const manual = ctx.files.length === 1 && ctx.state.items ? ctx.state.items.map(i => i.rot) : null;
      outs.push(outFile(baseName(f.name) + '_rotated.pdf', await this.pipe(await readBytes(f), ctx.opts, { name: f.name, key: f.name + ':' + f.size, manual })));
    }
    return outs;
  },
});

/* ================= OPTIMIZE ================= */
defTool({
  id: 'compress-pdf', name: 'Compress PDF', cat: 'optimize', multiple: true, suffix: '_compressed', keys: 'reduce size shrink optimize',
  desc: 'Reduce file size while keeping the best quality for the purpose.',
  fields: [
    { k: 'level', label: 'Compression level', type: 'select', def: 'rec', options: [['low', 'Light'], ['rec', 'Recommended'], ['high', 'Extreme']], help: 'Light keeps images at print quality (200 dpi). Recommended suits screens and email (144 dpi). Extreme gives the smallest files (96 dpi).' },
    { k: 'gray', label: 'Convert images to grayscale', type: 'check', def: false },
    { k: 'raster', label: 'Flatten every page to an image (for scans; text stops being selectable)', type: 'check', def: false },
  ],
  note: 'Photos and scans are resampled and re-encoded, uncompressed page content is packed, and unused objects are removed. Text and vector graphics stay sharp. Scanned PDFs are detected and rebuilt automatically when that is smaller. A result is never larger than the original.',
  async pipe(bytes, o, info) { return (await Compressor.run(bytes, o, info)).bytes; },
  async run(ctx) {
    const outs = []; let before = 0, after = 0; const rows = [];
    for (let i = 0; i < ctx.files.length; i++) {
      const f = ctx.files[i]; const b = await readBytes(f); before += b.length;
      const { bytes: r, stats } = await Compressor.run(b, ctx.opts, { name: f.name, key: f.name + ':' + f.size, progress: (p, m) => ctx.progress((i + p) / ctx.files.length, `${f.name}: ${m}`) });
      after += r.length;
      const pct = Math.round((1 - r.length / b.length) * 100);
      const o = outFile(baseName(f.name) + '_compressed.pdf', r);
      o.meta = pct >= 1 ? `${pct}% smaller · was ${fmtBytes(b.length)}` : 'already optimized';
      outs.push(o);
      rows.push({ name: f.name, b: b.length, r: r.length, pct, stats });
    }
    const pct = Math.round((1 - after / before) * 100);
    const node = document.createElement('div'); node.className = 'cmp';
    node.innerHTML = rows.map(x => `<div class="cmprow"><div class="cmpname">${esc(x.name)}</div><div class="cmpbars"><div class="cmpbar"><i style="width:100%"></i><span>${fmtBytes(x.b)}</span></div><div class="cmpbar now"><i style="width:${Math.max(2, x.r / x.b * 100).toFixed(1)}%"></i><span>${fmtBytes(x.r)}</span></div></div><div class="cmppct">${x.pct >= 1 ? '−' + x.pct + '%' : '0%'}</div><p class="cmpwhy">${esc(explain(x))}</p></div>`).join('');
    return { outs, node, title: pct >= 1 ? `Your PDF${outs.length > 1 ? 's are' : ' is'} ${pct}% smaller` : 'Already as small as it can get', summary: `${fmtBytes(before)} → <b>${fmtBytes(after)}</b>` };
    function explain(x) {
      const s = x.stats; const bits = [];
      if (s.method !== 'optimized') bits.push('Scanned pages were rebuilt at the chosen resolution.');
      else {
        if (s.imagesDone) bits.push(`${s.imagesDone} of ${s.images} image${s.images > 1 ? 's' : ''} resampled.`);
        if (s.streams) bits.push(`${s.streams} uncompressed stream${s.streams > 1 ? 's' : ''} packed.`);
        if (s.removed) bits.push(`${s.removed} unused object${s.removed > 1 ? 's' : ''} removed.`);
      }
      if (x.pct < 5) bits.push(s.images ? 'Its images are already efficient. Try Extreme or grayscale for more.' : 'It is mostly text and fonts, which are already compact; there is little left to remove.');
      return bits.join(' ') || 'File structure repacked and cleaned.';
    }
  },
});

/** render each page to JPEG and rebuild (used by compress-flatten, repair fallback, PDF/A option) */
async function rasterizePdf(bytes, { dpi = 150, q = 0.75, info = {}, progress, keepSize = true, gray = false } = {}) {
  const js = await openJs(bytes, info); const out = await PDFLib.PDFDocument.create();
  for (let i = 1; i <= js.numPages; i++) {
    progress && progress(i / js.numPages, `Rendering page ${i} of ${js.numPages}`);
    const page = await js.getPage(i); const vp = page.getViewport({ scale: 1, rotation: page.rotate });
    const c = await renderPage(js, i, dpi / 72);
    if (gray) toGray(c);
    const im = await out.embedJpg(await canvasBytes(c, 'image/jpeg', q));
    const p = out.addPage([vp.width, vp.height]); p.drawImage(im, { x: 0, y: 0, width: vp.width, height: vp.height });
  }
  js.destroy();
  return out.save();
}
function toGray(c) { const g = c.getContext('2d'); const im = g.getImageData(0, 0, c.width, c.height); const d = im.data; for (let k = 0; k < d.length; k += 4) { const v = d[k] * 0.299 + d[k + 1] * 0.587 + d[k + 2] * 0.114; d[k] = d[k + 1] = d[k + 2] = v; } g.putImageData(im, 0, 0); }

defTool({
  id: 'repair-pdf', name: 'Repair PDF', cat: 'optimize', multiple: true, suffix: '_repaired', keys: 'fix corrupt broken recover',
  desc: 'Repair a damaged PDF and recover what can be read from it.',
  note: 'First the file structure is rebuilt (keeps text). If that fails, each readable page is re-rendered into a fresh PDF.',
  async pipe(bytes, o, info) {
    try {
      const src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false, throwOnInvalidObject: false, updateMetadata: false, password: info.password });
      const out = await PDFLib.PDFDocument.create();
      const pages = await out.copyPages(src, src.getPageIndices()); pages.forEach(p => out.addPage(p));
      if (!pages.length) throw new Error('no pages');
      info.method = 'structure rebuilt';
      return await out.save();
    } catch (e) {
      info.method = 'pages re-rendered';
      return rasterizePdf(bytes, { dpi: 150, q: 0.85, info, progress: info.progress });
    }
  },
  async run(ctx) {
    const outs = [];
    for (const f of ctx.files) {
      const info = { name: f.name, key: f.name + ':' + f.size, progress: ctx.progress };
      const o = outFile(baseName(f.name) + '_repaired.pdf', await this.pipe(await readBytes(f), ctx.opts, info)); o.meta = info.method; outs.push(o);
    }
    return outs;
  },
});

const SRGB_ICC = 'AAACTGxjbXMEQAAAbW50clJHQiBYWVogB+oADAAEAAcAKAAGYWNzcEFQUEwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPbWAAEAAAAA0y1sY21zAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKZGVzYwAAAPwAAAA2Y3BydAAAATQAAAA2d3RwdAAAAWwAAAAUY2hhZAAAAYAAAAAsclhZWgAAAawAAAAUYlhZWgAAAcAAAAAUZ1hZWgAAAdQAAAAUclRSQwAAAegAAAAgZ1RSQwAAAegAAAAgYlRSQwAAAegAAAAgbWx1YwAAAAAAAAABAAAADGVuVVMAAAAaAAAAHABzAFIARwBCACAAYgB1AGkAbAB0AC0AaQBuAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAABoAAAAcAE4AbwAgAGMAbwBwAHkAcgBpAGcAaAB0AABYWVogAAAAAAAA9tYAAQAAAADTLXNmMzIAAAAAAAEMQgAABd7///MlAAAHkwAA/ZD///uh///9ogAAA9wAAMBuWFlaIAAAAAAAAG+gAAA49QAAA5BYWVogAAAAAAAAJJ8AAA+EAAC2xFhZWiAAAAAAAABilwAAt4cAABjZcGFyYQAAAAAAAwAAAAJmZgAA8qcAAA1ZAAAT0AAACls=';

defTool({
  id: 'pdf-to-pdfa', name: 'PDF to PDF/A', cat: 'optimize', multiple: true, suffix: '_pdfa', keys: 'archive iso archival',
  desc: 'Transform your PDF to PDF/A, the ISO-standardized format for long-term archiving.',
  fields: [
    { k: 'level', label: 'Conformance', type: 'select', def: '2B', options: [['1B', 'PDF/A-1b'], ['2B', 'PDF/A-2b (recommended)'], ['3B', 'PDF/A-3b']] },
    { k: 'raster', label: 'Flatten pages to images (guarantees font compliance; text stops being selectable)', type: 'check', def: false },
    { k: 'title', label: 'Document title', type: 'text', def: '' },
  ],
  note: 'Adds the sRGB output intent, PDF/A identification metadata and a document ID, and strips JavaScript, attachments and encryption. Files whose fonts are not embedded need the flatten option to pass strict validators such as veraPDF.',
  async pipe(bytes, o, info) {
    if (o.raster) bytes = await rasterizePdf(bytes, { dpi: 200, q: 0.85, info, progress: info.progress });
    const d = await loadPdf(bytes, info);
    const { PDFName, PDFString, PDFHexString, PDFDict } = PDFLib;
    const C = d.context, cat = d.catalog;
    // strip disallowed things
    cat.delete(PDFName.of('OpenAction')); cat.delete(PDFName.of('AA'));
    const names = cat.lookupMaybe(PDFName.of('Names'), PDFDict);
    if (names) { names.delete(PDFName.of('JavaScript')); names.delete(PDFName.of('EmbeddedFiles')); }
    d.getPages().forEach(p => { p.node.delete(PDFName.of('AA')); });
    const part = o.level[0], conf = o.level[1];
    const title = o.title || d.getTitle() || baseName(info.name || 'Document');
    const now = new Date();
    d.setTitle(title); d.setProducer('PDF OP'); d.setCreator('PDF OP'); d.setModificationDate(now); if (!d.getCreationDate()) d.setCreationDate(now);
    const iso = dt => dt.toISOString().replace(/\.\d{3}Z$/, 'Z');
    const created = d.getCreationDate() || now;
    const xe = s => String(s).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
    const xmp = `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
<pdfaid:part>${part}</pdfaid:part><pdfaid:conformance>${conf}</pdfaid:conformance>
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xe(title)}</rdf:li></rdf:Alt></dc:title>
<dc:format>application/pdf</dc:format>
<xmp:CreatorTool>PDF OP</xmp:CreatorTool><xmp:CreateDate>${iso(created)}</xmp:CreateDate><xmp:ModifyDate>${iso(now)}</xmp:ModifyDate><xmp:MetadataDate>${iso(now)}</xmp:MetadataDate>
<pdf:Producer>PDF OP</pdf:Producer>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
    const meta = C.stream(new TextEncoder().encode(xmp), { Type: 'Metadata', Subtype: 'XML' });
    cat.set(PDFName.of('Metadata'), C.register(meta));
    const icc = Uint8Array.from(atob(SRGB_ICC), c => c.charCodeAt(0));
    const iccRef = C.register(C.flateStream(icc, { N: 3 }));
    const oi = C.obj({ Type: 'OutputIntent', S: 'GTS_PDFA1', OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'), Info: PDFString.of('sRGB IEC61966-2.1'), DestOutputProfile: iccRef });
    cat.set(PDFName.of('OutputIntents'), C.obj([C.register(oi)]));
    cat.set(PDFName.of('MarkInfo'), C.obj({ Marked: true }));
    const idb = crypto.getRandomValues(new Uint8Array(16)); const hex = [...idb].map(b => b.toString(16).padStart(2, '0')).join('');
    C.trailerInfo.ID = C.obj([PDFHexString.of(hex), PDFHexString.of(hex)]);
    return d.save({ useObjectStreams: part !== '1' });
  },
});

defTool({
  id: 'page-numbers', name: 'Page numbers', cat: 'optimize', multiple: true, suffix: '_numbered', keys: 'paginate number footer',
  desc: 'Add page numbers with your choice of position, format and typography.',
  fields: [
    { k: 'pos', label: 'Position', type: 'select', def: 'bc', options: [['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right'], ['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right']] },
    { k: 'fmt', label: 'Format', type: 'select', def: '{n}', options: [['{n}', '1'], ['Page {n}', 'Page 1'], ['Page {n} of {total}', 'Page 1 of 9'], ['{n} / {total}', '1 / 9'], ['- {n} -', '- 1 -']] },
    { k: 'start', label: 'First number', type: 'number', def: 1 },
    { k: 'pages', label: 'Pages to number', type: 'text', def: 'all', help: 'e.g. 2- to skip a cover page' },
    { k: 'size', label: 'Font size', type: 'number', def: 11, min: 5, max: 72 },
    { k: 'font', label: 'Font', type: 'select', def: 'Helvetica', options: [['Helvetica', 'Helvetica'], ['TimesRoman', 'Times'], ['Courier', 'Courier'], ['HelveticaBold', 'Helvetica bold']] },
    { k: 'color', label: 'Color', type: 'color', def: '#222222' },
    { k: 'margin', label: 'Margin (pt)', type: 'number', def: 28, min: 0 },
    { k: 'mirror', label: 'Mirror left/right on even pages (book style)', type: 'check', def: false },
  ],
  async pipe(bytes, o, info) {
    const d = await loadPdf(bytes, info); const font = await d.embedFont(PDFLib.StandardFonts[o.font]);
    const pages = d.getPages(); const sel = parseRanges(o.pages, pages.length); const total = sel.length;
    sel.forEach((idx, k) => {
      const p = pages[idx]; const txt = o.fmt.replace('{n}', o.start + k).replace('{total}', total + o.start - 1);
      let pos = o.pos; if (o.mirror && (idx % 2 === 1)) pos = pos.replace('l', 'X').replace('r', 'l').replace('X', 'r');
      stampText(p, txt, { font, size: o.size, color: rgbOf(o.color), pos, margin: o.margin });
    });
    return d.save();
  },
});

/** draw text at a logical position on a page, respecting page rotation and crop box */
function stampText(p, txt, { font, size, color, pos, margin = 28, opacity = 1, angle = 0 }) {
  const { degrees } = PDFLib;
  const box = p.getCropBox(); const rot = p.getRotation().angle % 360;
  const W = rot % 180 ? box.height : box.width, H = rot % 180 ? box.width : box.height;
  const tw = font.widthOfTextAtSize(txt, size);
  const hx = pos[1] === 'l' ? margin : pos[1] === 'r' ? W - margin - tw : (W - tw) / 2;
  const vy = pos[0] === 'b' ? margin : pos[0] === 't' ? H - margin - size : (H - size) / 2;
  const [x, y] = toUser(box, rot, hx, vy);
  p.drawText(txt, { x, y, size, font, color, opacity, rotate: degrees(rot + angle) });
}
/** convert visual coords (origin bottom-left of the displayed page) into user space */
function toUser(box, rot, vx, vy) {
  if (rot === 90) return [box.x + box.width - vy, box.y + vx];
  if (rot === 180) return [box.x + box.width - vx, box.y + box.height - vy];
  if (rot === 270) return [box.x + vy, box.y + box.height - vx];
  return [box.x + vx, box.y + vy];
}

defTool({
  id: 'watermark', name: 'Watermark', cat: 'edit', multiple: true, suffix: '_watermarked', keys: 'stamp confidential draft logo',
  desc: 'Stamp text or an image over your PDF. Choose typography, transparency and position.',
  fields: [
    { k: 'kind', label: 'Watermark type', type: 'select', def: 'text', options: [['text', 'Text'], ['image', 'Image']] },
    { k: 'text', label: 'Text', type: 'text', def: 'CONFIDENTIAL', show: v => v.kind === 'text' },
    { k: 'image', label: 'Image (PNG or JPG)', type: 'file', accept: 'image/png,image/jpeg', show: v => v.kind === 'image' },
    { k: 'font', label: 'Font', type: 'select', def: 'HelveticaBold', options: [['HelveticaBold', 'Helvetica bold'], ['Helvetica', 'Helvetica'], ['TimesRomanBold', 'Times bold'], ['CourierBold', 'Courier bold']], show: v => v.kind === 'text' },
    { k: 'size', label: 'Font size', type: 'number', def: 60, min: 6, show: v => v.kind === 'text' },
    { k: 'scale', label: 'Image width (% of page)', type: 'range', def: 40, min: 5, max: 100, unit: '%', show: v => v.kind === 'image' },
    { k: 'color', label: 'Color', type: 'color', def: '#b3261e', show: v => v.kind === 'text' },
    { k: 'opacity', label: 'Opacity', type: 'range', def: 30, min: 5, max: 100, unit: '%' },
    { k: 'angle', label: 'Rotation', type: 'select', def: '45', options: [['0', 'None'], ['45', '45°'], ['-45', '-45°'], ['90', '90°']] },
    { k: 'pos', label: 'Position', type: 'select', def: 'mc', options: [['mc', 'Center'], ['tile', 'Tiled (mosaic)'], ['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right']] },
    { k: 'pages', label: 'Pages', type: 'text', def: 'all' },
  ],
  async pipe(bytes, o, info) {
    const { degrees } = PDFLib;
    const d = await loadPdf(bytes, info); const pages = d.getPages(); const sel = parseRanges(o.pages, pages.length);
    const op = o.opacity / 100, ang = +o.angle;
    let font, img;
    if (o.kind === 'image') {
      if (!o.image) throw new Error('Choose an image for the watermark.');
      const b = await readBytes(o.image); img = /png/i.test(o.image.type) || /\.png$/i.test(o.image.name) ? await d.embedPng(b) : await d.embedJpg(b);
    } else font = await d.embedFont(PDFLib.StandardFonts[o.font]);
    for (const i of sel) {
      const p = pages[i]; const box = p.getCropBox(); const rot = p.getRotation().angle % 360;
      const W = rot % 180 ? box.height : box.width, H = rot % 180 ? box.width : box.height;
      let w, h;
      if (img) { w = W * o.scale / 100; h = w * img.height / img.width; } else { w = font.widthOfTextAtSize(o.text, o.size); h = o.size * 0.72; }
      const spots = [];
      if (o.pos === 'tile') { const sx = w + 80, sy = h + 120; for (let y = -sy; y < H + sy; y += sy) for (let x = -sx / 2 + ((y / sy) % 2 ? sx / 2 : 0); x < W + sx; x += sx) spots.push([x + w / 2, y + h / 2]); }
      else { const m = 36; const cx = o.pos[1] === 'l' ? m + w / 2 : o.pos[1] === 'r' ? W - m - w / 2 : W / 2; const cy = o.pos[0] === 'b' ? m + h / 2 : o.pos[0] === 't' ? H - m - h / 2 : H / 2; spots.push([cx, cy]); }
      for (const [cx, cy] of spots) {
        // rotate the box around its centre: bottom-left corner offset
        const a = ang * Math.PI / 180; const ox = -w / 2 * Math.cos(a) + h / 2 * Math.sin(a), oy = -w / 2 * Math.sin(a) - h / 2 * Math.cos(a);
        const [x, y] = toUser(box, rot, cx + ox, cy + oy);
        if (img) p.drawImage(img, { x, y, width: w, height: h, opacity: op, rotate: degrees(rot + ang) });
        else p.drawText(o.text, { x, y, size: o.size, font, color: rgbOf(o.color), opacity: op, rotate: degrees(rot + ang) });
      }
    }
    return d.save();
  },
});

/* ================= SECURITY ================= */
defTool({
  id: 'unlock-pdf', name: 'Unlock PDF', cat: 'security', multiple: true, suffix: '_unlocked', keys: 'remove password decrypt',
  desc: 'Remove PDF password security so you can use your PDFs freely.',
  fields: [{ k: 'pw', label: 'Password (if you know it)', type: 'password', def: '', help: 'Files with only permission restrictions open without one. You will be asked if a password is required.' }],
  note: 'You need the open password for files that require one. Only unlock documents you have the right to use.',
  async pipe(bytes, o, info) {
    await need('pdflib');
    let d;
    const tryPw = async pw => PDFLib.PDFDocument.load(bytes, { password: pw, updateMetadata: false });
    try { d = await tryPw(o.pw || ''); }
    catch (e) { if (o.pw) { try { d = await tryPw(''); } catch (_) { } } if (!d) d = await loadPdf(bytes, info); }
    return d.save();
  },
});

defTool({
  id: 'protect-pdf', name: 'Protect PDF', cat: 'security', multiple: true, suffix: '_protected', keys: 'password encrypt lock secure',
  desc: 'Encrypt PDF files with a password to prevent unauthorized access.',
  fields: [
    { k: 'pw', label: 'Open password', type: 'password', def: '' },
    { k: 'pw2', label: 'Repeat password', type: 'password', def: '' },
    { k: 'owner', label: 'Permissions password (optional)', type: 'password', def: '', help: 'Needed to change the restrictions below. Defaults to a random one.' },
    { k: 'print', label: 'Allow printing', type: 'check', def: true },
    { k: 'copy', label: 'Allow copying text and images', type: 'check', def: true },
    { k: 'modify', label: 'Allow editing', type: 'check', def: false },
    { k: 'annot', label: 'Allow comments and form filling', type: 'check', def: true },
    { k: 'algo', label: 'Encryption', type: 'select', def: 'AES-256', options: [['AES-256', 'AES-256 (strongest)'], ['AES-128', 'AES-128 (older readers)']] },
  ],
  async pipe(bytes, o, info) {
    if (!o.pw && !o.owner) throw new Error('Enter an open password or a permissions password.');
    if (o.pw !== o.pw2) throw new Error('The two passwords do not match.');
    const d = await loadPdf(bytes, info);
    const owner = o.owner || [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(36)).join('');
    d.encrypt({
      userPassword: o.pw || '', ownerPassword: owner, algorithm: o.algo,
      permissions: { printing: o.print ? 'highResolution' : false, copying: !!o.copy, modifying: !!o.modify, annotating: !!o.annot, fillingForms: !!o.annot, contentAccessibility: true, documentAssembly: !!o.modify },
    });
    return d.save();
  },
});

/* ================= WORKFLOWS ================= */
const Workflow = {
  PIPES: ['compress-pdf', 'rotate-pdf', 'page-numbers', 'watermark', 'protect-pdf', 'unlock-pdf', 'pdf-to-pdfa', 'repair-pdf', 'ocr-pdf', 'crop-margins'],
  steps: [], files: [],
  presets: [
    { name: 'Share-ready', merge: true, steps: [['compress-pdf', { level: 'rec' }], ['page-numbers', { fmt: 'Page {n} of {total}' }]] },
    { name: 'Confidential handout', merge: false, steps: [['watermark', { text: 'CONFIDENTIAL', opacity: 25 }], ['protect-pdf', {}]] },
    { name: 'Archive scans', merge: false, steps: [['ocr-pdf', {}], ['pdf-to-pdfa', { level: '2B' }]] },
  ],
  saved() { try { return JSON.parse(localStorage.getItem('pdfop_flows') || '[]'); } catch (_) { return []; } },
  store(list) { try { localStorage.setItem('pdfop_flows', JSON.stringify(list)); return true; } catch (_) { return false; } },
  render(host) {
    const W = this;
    host.innerHTML = `<section class="wfhead"><div class="toolhead"><div class="inner"><a class="back" href="#">← All tools</a><div class="th"><div class="ticon big">${iconSvg({ cat: 'organize', id: 'flow' })}</div><div><h1>Create a workflow</h1><p class="lede">Chain tools into one recipe, then run it on any batch of PDFs. Each file passes through every step in order.</p></div></div></div></div></section>
    <section class="band wf"><div class="work"><div class="main">
      <label class="drop compact" id="wfDrop"><input type="file" id="wfIn" accept=".pdf,application/pdf" multiple hidden><strong>Choose PDFs</strong><span>or drop them here</span></label>
      <ul class="files" id="wfFiles"></ul>
      <h2 style="margin-top:24px">Steps</h2>
      <label class="chk"><input type="checkbox" id="wfMerge"> Merge all files into one before the steps</label>
      <ol class="steps" id="wfSteps"></ol>
      <div class="toolbar"><select id="wfAdd" style="width:auto"><option value="">Add a step…</option>${W.PIPES.map(id => `<option value="${id}">${esc((TOOLS[id] || {}).name || id)}</option>`).join('')}</select></div>
      <div id="wfResults"></div>
    </div><aside class="side"><h2>Recipes</h2><p class="note" style="margin-top:0">Start from a preset or one you saved.</p><div class="saved" id="wfSaved"></div>
      <label class="fld" style="margin-top:16px"><span>Name this workflow</span><input type="text" id="wfName" placeholder="e.g. Monthly report"></label>
      <button class="btn" type="button" id="wfSave" style="width:100%">Save workflow</button>
      <button class="primary" type="button" id="wfRun" disabled>Run workflow</button>
      <div class="progress" id="wfProg" hidden><div class="bar"><i id="wfBar"></i></div><p id="wfMsg"></p></div></aside></div></section>`;
    const drawSaved = () => {
      const all = [...W.presets.map(p => ({ ...p, preset: true })), ...W.saved()];
      $('#wfSaved').innerHTML = all.map((p, i) => `<button class="btn" type="button" data-i="${i}">${esc(p.name)}</button>${p.preset ? '' : `<button class="ib" type="button" data-del="${i - W.presets.length}" aria-label="Delete ${esc(p.name)}">×</button>`}`).join('');
      $('#wfSaved').onclick = e => {
        if (e.target.dataset.del != null) { const l = W.saved(); l.splice(+e.target.dataset.del, 1); W.store(l); drawSaved(); return; }
        const i = e.target.dataset.i; if (i == null) return; const p = all[+i];
        W.steps = p.steps.map(([id, v]) => ({ id, vals: v })); $('#wfMerge').checked = !!p.merge; $('#wfName').value = p.preset ? '' : p.name; drawSteps();
      };
    };
    const drawFiles = () => {
      $('#wfFiles').innerHTML = W.files.map((f, i) => `<li><span class="ph" style="display:grid;place-items:center;width:48px;height:60px;border:1px solid var(--rule);border-radius:4px;font:600 11px var(--sans);color:var(--teal)">PDF</span><div><div class="fn">${esc(f.name)}</div><div class="fm">${fmtBytes(f.size)}</div></div><div class="fa"><button class="ib" data-rm="${i}" aria-label="Remove">×</button></div></li>`).join('');
      $('#wfRun').disabled = !W.files.length || !W.steps.length;
    };
    const fieldsOf = id => id === 'crop-margins' ? CROP_FIELDS : (TOOLS[id].pipeFields || TOOLS[id].fields || []);
    const nameOf = id => id === 'crop-margins' ? 'Crop margins' : TOOLS[id].name;
    const drawSteps = () => {
      const ol = $('#wfSteps');
      ol.innerHTML = W.steps.map((s, i) => `<li class="step" data-i="${i}"><header><b><i>${i + 1}</i>${esc(nameOf(s.id))}</b><span><button class="ib" data-m="up" aria-label="Move up">↑</button><button class="ib" data-m="dn" aria-label="Move down">↓</button><button class="ib" data-m="rm" aria-label="Remove step">×</button></span></header><div class="fs"></div></li>`).join('') || '<p class="note">No steps yet. Add one below or pick a recipe.</p>';
      W.steps.forEach((s, i) => { const fs = ol.querySelector(`[data-i="${i}"] .fs`); renderFields(fieldsOf(s.id), fs, 'w' + i); if (s.vals) setFields(fieldsOf(s.id), fs, s.vals, 'w' + i); });
      $('#wfRun').disabled = !W.files.length || !W.steps.length;
    };
    const collect = () => W.steps.forEach((s, i) => { const fs = $(`#wfSteps [data-i="${i}"] .fs`); if (fs) s.vals = readFields(fieldsOf(s.id), fs, 'w' + i); });
    $('#wfSteps').onclick = e => {
      const m = e.target.dataset.m; if (!m) return; collect();
      const i = +e.target.closest('.step').dataset.i; const a = W.steps;
      if (m === 'rm') a.splice(i, 1); if (m === 'up' && i > 0) [a[i - 1], a[i]] = [a[i], a[i - 1]]; if (m === 'dn' && i < a.length - 1) [a[i + 1], a[i]] = [a[i], a[i + 1]];
      drawSteps();
    };
    $('#wfAdd').onchange = e => { if (!e.target.value) return; collect(); W.steps.push({ id: e.target.value }); e.target.value = ''; drawSteps(); };
    const add = fl => { W.files = W.files.concat([...fl].filter(f => /\.pdf$/i.test(f.name))); drawFiles(); };
    $('#wfIn').onchange = e => { add(e.target.files); e.target.value = ''; };
    const dz = $('#wfDrop'); dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); }; dz.ondragleave = () => dz.classList.remove('over'); dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); add(e.dataTransfer.files); };
    $('#wfFiles').onclick = e => { const r = e.target.dataset.rm; if (r == null) return; W.files.splice(+r, 1); drawFiles(); };
    $('#wfSave').onclick = () => {
      collect(); const name = $('#wfName').value.trim(); if (!name) { toast('Give the workflow a name first.'); return; }
      if (!W.steps.length) { toast('Add at least one step.'); return; }
      const l = W.saved().filter(x => x.name !== name);
      l.push({ name, merge: $('#wfMerge').checked, steps: W.steps.map(s => [s.id, Object.fromEntries(Object.entries(s.vals || {}).filter(([, v]) => !(v instanceof File) && v !== null))]) });
      toast(W.store(l) ? 'Workflow saved in this browser' : 'This browser blocks saving'); drawSaved();
    };
    $('#wfRun').onclick = async () => {
      collect(); const btn = $('#wfRun'); btn.disabled = true; $('#wfResults').innerHTML = '';
      const prog = (p, m) => { $('#wfProg').hidden = false; $('#wfBar').style.width = Math.round(p * 100) + '%'; if (m) $('#wfMsg').textContent = m; };
      try {
        let inputs = [];
        if ($('#wfMerge').checked && W.files.length > 1) {
          prog(0, 'Merging…'); const out = await PDFLib_ready().then(() => PDFLib.PDFDocument.create());
          for (const f of W.files) { const s = await loadPdfFile(f); (await out.copyPages(s, s.getPageIndices())).forEach(p => out.addPage(p)); }
          inputs = [{ name: 'merged.pdf', bytes: await out.save() }];
        } else for (const f of W.files) inputs.push({ name: f.name, bytes: await readBytes(f), key: f.name + ':' + f.size });
        const outs = []; const total = inputs.length * W.steps.length; let done = 0;
        for (const inp of inputs) {
          let b = inp.bytes;
          for (const s of W.steps) {
            prog(done / total, `${inp.name}: ${nameOf(s.id)}`);
            const vals = { ...Object.fromEntries(fieldsOf(s.id).map(f => [f.k, f.def])), ...(s.vals || {}) };
            const t = s.id === 'crop-margins' ? { pipe: cropMarginsPipe } : TOOLS[s.id];
            b = await t.pipe(b, vals, { name: inp.name, key: inp.key, progress: (p, m) => prog((done + p) / total, `${inp.name}: ${m || nameOf(s.id)}`) });
            done++;
          }
          outs.push(outFile(baseName(inp.name) + '_processed.pdf', b));
        }
        prog(1, 'Done');
        const box = document.createElement('div'); box.className = 'res'; box.innerHTML = `<h3>${outs.length} file${outs.length > 1 ? 's' : ''} ready</h3>`;
        outs.forEach(o => { const r = document.createElement('div'); r.className = 'resrow'; r.innerHTML = `<span class="ph">PDF</span><div><b style="overflow-wrap:anywhere">${esc(o.name)}</b><div class="fm" style="font-size:13px;color:var(--mute)">${fmtBytes(o.size)}</div></div><button class="btn teal" type="button">Download</button>`; r.querySelector('button').onclick = () => saveOut(o); box.appendChild(r); });
        if (outs.length > 1) { const z = document.createElement('button'); z.className = 'btn'; z.textContent = 'Download all as ZIP'; z.style.marginTop = '12px'; z.onclick = async () => saveOut(await zipOuts(outs, 'workflow.zip')); box.appendChild(z); }
        const host2 = $('#wfResults'); host2.style.cssText = 'margin-top:22px;padding:20px;border-radius:14px;border:1px solid var(--teal);background:var(--tealsoft)'; host2.appendChild(box);
      } catch (e) { console.error(e); $('#wfResults').innerHTML = `<p class="warn">${esc(e.message || e)}</p>`; }
      finally { btn.disabled = !W.files.length || !W.steps.length; }
    };
    drawSaved(); drawFiles(); drawSteps();
  },
};
async function PDFLib_ready() { await need('pdflib'); }
