/* PDF OP tools part 3: edit, sign, redact, crop, forms, compare, AI summarizer, translate */
'use strict';

const COLORS = ['#14161a', '#b3261e', '#1f4f8a', '#1d6b3a', '#b0861a', '#ffffff'];
function modeButtons(modes) {
  const L = { select: 'Select', text: 'Text', rect: 'Rectangle', ellipse: 'Ellipse', line: 'Line', draw: 'Draw', whiteout: 'White-out', image: 'Image', redact: 'Redact box', crop: 'Crop area', 'field-text': 'Text field', 'field-check': 'Checkbox', 'field-dropdown': 'Dropdown', 'field-radio': 'Radio', 'field-sig': 'Signature field' };
  return modes.map(m => `<button type="button" class="btn" data-mode="${m}">${L[m] || m}</button>`).join('');
}
async function mountStage(ctx, modes, extra = '', opts = {}) {
  if (!ctx.files.length) { ctx.stage.innerHTML = ''; return null; }
  const st = ctx.state;
  if (st.fileKey !== ctx.files[0].name + ctx.files[0].size) { st.fileKey = ctx.files[0].name + ctx.files[0].size; st.items = []; }
  st.js = await openJsFile(ctx.files[0]);
  PageStage._hist = [];
  const S = await PageStage.mount({
    doc: st.js, host: ctx.stage, state: st, modes, single: opts.single, pages: opts.pages,
    toolbar: (bar) => { bar.innerHTML = modeButtons(modes) + extra; bar.addEventListener('click', e => { const m = e.target.closest('[data-mode]')?.dataset.mode; if (m) S.setMode(m); }); opts.bar && opts.bar(bar); },
    onSelect: opts.onSelect, onChange: opts.onChange,
  });
  S.setMode(st.mode && modes.includes(st.mode) ? st.mode : modes[0]);
  return S;
}

/* ================= EDIT PDF ================= */
defTool({
  id: 'edit-pdf', name: 'Edit PDF', cat: 'edit', keys: 'annotate add text draw shapes whiteout',
  desc: 'Add text, images, shapes or freehand drawings to a PDF. Change size, font and color of what you add.',
  runLabel: 'Save edited PDF',
  note: 'Click a page to add text; drag to draw shapes. Double-click text to change it, drag the corner to resize, Delete removes the selected item, Ctrl/⌘+Z undoes. White-out covers existing content visually.',
  async setup(ctx) {
    const st = ctx.state;
    const extra = `<span class="sep"></span><label>Color <input type="color" id="edCol" value="${st.style?.color || '#14161a'}"></label>
      <label>Size <input type="number" id="edSize" min="4" max="200" value="${st.style?.size || 16}"></label>
      <label>Line <input type="number" id="edStroke" min="0.5" max="20" step="0.5" value="${st.style?.stroke || 2}"></label>
      <label>Fill <select id="edFill"><option value="none">None</option><option value="same">Same color</option><option value="#ffffff">White</option><option value="#fff3a0">Highlight</option></select></label>
      <label>Font <select id="edFont"><option>Helvetica</option><option>Times</option><option>Courier</option></select></label>
      <label class="chk" style="min-height:0"><input type="checkbox" id="edBold"> Bold</label>
      <input type="file" id="edImg" accept="image/png,image/jpeg" hidden><button type="button" class="btn" id="edImgBtn">Add image…</button>
      <button type="button" class="btn" id="edUndo">Undo</button>`;
    const S = await mountStage(ctx, ['select', 'text', 'rect', 'ellipse', 'line', 'draw', 'whiteout'], extra, {
      onSelect: it => { if (!it) return; if (it.color) $('#edCol').value = it.color; if (it.size) $('#edSize').value = Math.round(it.size); if (it.stroke) $('#edStroke').value = it.stroke; if (it.font) $('#edFont').value = it.font; $('#edBold').checked = !!it.bold; },
    });
    if (!S) return;
    const upd = () => {
      const fillSel = $('#edFill').value;
      st.style = { color: $('#edCol').value, size: +$('#edSize').value || 16, stroke: +$('#edStroke').value || 2, font: $('#edFont').value, fill: fillSel === 'same' ? $('#edCol').value : fillSel, bold: $('#edBold').checked };
      const it = S.sel && S.find(S.sel);
      if (it) { S.snap(); it.color = st.style.color; if (it.type === 'text') { it.size = st.style.size; it.font = st.style.font; it.bold = st.style.bold; S.measure(it); } else { it.stroke = st.style.stroke; if (it.type === 'rect' || it.type === 'ellipse') it.fill = st.style.fill; } S.redraw(); }
    };
    ['#edCol', '#edSize', '#edStroke', '#edFill', '#edFont', '#edBold'].forEach(s => $(s).addEventListener('change', upd));
    $('#edUndo').onclick = () => S.undo();
    $('#edImgBtn').onclick = () => $('#edImg').click();
    $('#edImg').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const c = await imageFileToCanvas(f); const png = /png/.test(f.type);
      st.pending = { src: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.92), ratio: c.width / c.height, w: 180 };
      S.setMode('image'); toast('Click on a page to place the image'); e.target.value = '';
    };
    upd();
  },
  async run(ctx) {
    const st = ctx.state; if (!st.items || !st.items.length) throw new Error('Add something to the page first.');
    const pdf = await loadPdfFile(ctx.files[0]);
    const items = st.items.map(i => i.type === 'text' ? { ...i } : i);
    await applyItems(pdf, items, st.vps);
    return [outFile(baseName(ctx.files[0].name) + '_edited.pdf', await pdf.save())];
  },
});

/* ================= SIGN PDF ================= */
defTool({
  id: 'sign-pdf', name: 'Sign PDF', cat: 'edit', keys: 'signature esign initials',
  desc: 'Sign a document yourself: draw, type or upload your signature, add initials and the date.',
  runLabel: 'Save signed PDF',
  fields: [{ k: 'flatten', label: 'Flatten form fields so they can’t be changed after signing', type: 'check', def: false }],
  note: 'This places a visual signature. It is not a certificate-based digital signature, and sending documents to others for signature needs a server, which this browser-only app does not have.',
  async setup(ctx) {
    const st = ctx.state;
    const extra = `<span class="sep"></span><button type="button" class="btn teal" id="sgNew">Create signature</button><button type="button" class="btn" id="sgPlace" ${st.sig ? '' : 'disabled'}>Place signature</button>
      <button type="button" class="btn" id="sgIni">Initials</button><button type="button" class="btn" id="sgDate">Date</button><button type="button" class="btn" id="sgName">Text</button><button type="button" class="btn" id="sgUndo">Undo</button>`;
    const S = await mountStage(ctx, ['select'], extra);
    if (!S) return;
    const make = async (title, initial) => {
      const box = document.createElement('div');
      box.innerHTML = `<div class="tabs"><button type="button" class="btn on" data-t="draw">Draw</button><button type="button" class="btn" data-t="type">Type</button><button type="button" class="btn" data-t="up">Upload</button></div>
        <div data-p="draw"><canvas class="sigpad"></canvas><div class="toolbar"><button type="button" class="btn" id="sgClr">Clear</button><label>Ink <input type="color" id="sgInk" value="#1f3a8a"></label></div></div>
        <div data-p="type" hidden><label class="fld"><span>${initial ? 'Initials' : 'Full name'}</span><input type="text" id="sgTxt" value="${initial ? 'J.D.' : ''}" placeholder="${initial ? 'J.D.' : 'Jane Doe'}"></label>
        <label class="fld"><span>Style</span><select id="sgFont"><option value="'Brush Script MT','Segoe Script','Snell Roundhand',cursive">Script</option><option value="'Libre Caslon Text',Georgia,serif" >Serif italic</option><option value="'Comic Sans MS','Chalkboard SE',cursive">Handwritten</option></select></label></div>
        <div data-p="up" hidden><label class="fld"><span>Image of your signature (PNG with transparent background works best)</span><input type="file" id="sgUp" accept="image/png,image/jpeg"></label></div>`;
      let tab = 'draw', pad;
      return dialog({
        title, body: box,
        onOpen: b => {
          pad = signaturePad(b.querySelector('.sigpad'), '#1f3a8a');
          b.querySelector('#sgClr').onclick = () => pad.clear(); b.querySelector('#sgInk').oninput = e => pad.color = e.target.value;
          b.querySelector('.tabs').onclick = e => { const t = e.target.dataset.t; if (!t) return; tab = t; b.querySelectorAll('.tabs .btn').forEach(x => x.classList.toggle('on', x.dataset.t === t)); b.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t); };
        },
        buttons: [{ label: 'Cancel', value: null }, {
          label: 'Use it', primary: true, value: () => ({ tab, pad, txt: $('#sgTxt').value.trim(), font: $('#sgFont').value, file: $('#sgUp').files[0], ink: $('#sgInk').value }),
        }],
      }).then(async r => {
        if (!r) return null;
        if (r.tab === 'draw') { if (r.pad.empty()) { toast('Draw your signature first'); return null; } return r.pad.export(); }
        if (r.tab === 'type') { if (!r.txt) { toast('Type your name first'); return null; } return textToSignature(r.txt, (r.font.includes('Caslon') ? 'italic ' : '') + r.font.replace(/^/, ''), r.ink); }
        if (r.file) { const c = await imageFileToCanvas(r.file); return { src: c.toDataURL('image/png'), ratio: c.width / c.height }; }
        return null;
      });
    };
    const place = (sig, w) => { st.pending = { ...sig, w }; S.setMode('image'); toast('Click where the signature goes'); };
    $('#sgNew').onclick = async () => { const s = await make('Create your signature'); if (s) { st.sig = s; $('#sgPlace').disabled = false; place(s, 170); } };
    $('#sgPlace').onclick = () => st.sig && place(st.sig, 170);
    $('#sgIni').onclick = async () => { const s = st.ini || await make('Create your initials', true); if (s) { st.ini = s; place(s, 60); } };
    $('#sgDate').onclick = () => { st.pendingText = { text: new Date().toLocaleDateString(), size: 12, color: '#14161a' }; S.setMode('textstamp'); toast('Click where the date goes'); };
    $('#sgName').onclick = () => { st.style = { ...st.style, size: 12, color: '#14161a' }; S.setMode('text'); toast('Click where the text goes'); };
    $('#sgUndo').onclick = () => S.undo();
  },
  async run(ctx) {
    const st = ctx.state; if (!st.items || !st.items.length) throw new Error('Create your signature and click on the page to place it.');
    const pdf = await loadPdfFile(ctx.files[0]); await applyItems(pdf, st.items, st.vps);
    if (ctx.opts.flatten) { try { pdf.getForm().flatten(); } catch (_) { } }
    return [outFile(baseName(ctx.files[0].name) + '_signed.pdf', await pdf.save())];
  },
});

/* ================= REDACT ================= */
const REDACT_PATTERNS = { email: /[\w.+-]+@[\w-]+\.[\w.-]+/g, phone: /(\+?\d[\d\s().-]{7,}\d)/g, card: /\b(?:\d[ -]?){13,16}\b/g, ssn: /\b\d{3}-\d{2}-\d{4}\b/g, date: /\b\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}\b/g };
defTool({
  id: 'redact-pdf', name: 'Redact PDF', cat: 'security', keys: 'blackout hide remove sensitive censor',
  desc: 'Permanently remove sensitive text and graphics from a PDF.',
  runLabel: 'Apply redactions',
  fields: [
    { k: 'meta', label: 'Also remove document metadata (author, title, etc.)', type: 'check', def: true },
    { k: 'dpi', label: 'Quality of redacted pages', type: 'select', def: '200', options: [['150', 'Standard'], ['200', 'High'], ['300', 'Print']] },
  ],
  note: 'Pages with redactions are rebuilt as images, so the hidden text is truly gone, not just covered. Pages without redactions keep their original text.',
  async setup(ctx) {
    const st = ctx.state;
    const extra = `<span class="sep"></span><input type="search" id="rdQ" placeholder="Find text to redact" style="width:200px"><button type="button" class="btn" id="rdFind">Mark matches</button>
      <select id="rdPat" style="width:auto"><option value="">Mark a pattern…</option><option value="email">Email addresses</option><option value="phone">Phone numbers</option><option value="card">Card numbers</option><option value="ssn">US SSNs</option><option value="date">Dates</option></select>
      <button type="button" class="btn" id="rdUndo">Undo</button><span class="note" id="rdCount" style="margin:0"></span>`;
    const S = await mountStage(ctx, ['redact', 'select'], extra, { onChange: () => count() });
    if (!S) return;
    const count = () => { const n = st.items.filter(i => i.type === 'redact').length; $('#rdCount').textContent = n ? n + ' area' + (n > 1 ? 's' : '') + ' marked' : ''; };
    const mark = async re => {
      let n = 0;
      for (let p = 1; p <= st.js.numPages; p++) {
        const page = await st.js.getPage(p); const vp = st.vps[p];
        for (const L of await pageLines(page, vp)) {
          for (const it of L.items) {
            re.lastIndex = 0; let m;
            while ((m = re.exec(it.str))) {
              if (!m[0].length) { re.lastIndex++; continue; }
              const [sx, sw] = charSpan(it, m.index, m.index + m[0].length);
              S.state.items.push({ id: 'r' + Math.random().toString(36).slice(2, 8), type: 'redact', page: p, x: sx - 1, y: it.y - 1, w: sw + 2, h: it.h + 3 }); n++;
              if (!re.global) break;
            }
          }
        }
      }
      S.redraw(); count(); toast(n ? `Marked ${n} match${n > 1 ? 'es' : ''}` : 'No matches found');
    };
    $('#rdFind').onclick = () => { const q = $('#rdQ').value.trim(); if (!q) return; S.snap(); mark(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')); };
    $('#rdQ').onkeydown = e => { if (e.key === 'Enter') $('#rdFind').click(); };
    $('#rdPat').onchange = e => { const k = e.target.value; if (!k) return; S.snap(); mark(new RegExp(REDACT_PATTERNS[k].source, 'g')); e.target.value = ''; };
    $('#rdUndo').onclick = () => { S.undo(); count(); };
    count();
  },
  async run(ctx) {
    const st = ctx.state; const boxes = (st.items || []).filter(i => i.type === 'redact');
    if (!boxes.length) throw new Error('Mark at least one area to redact.');
    const src = await loadPdfFile(ctx.files[0]); const out = await PDFLib.PDFDocument.create();
    const n = src.getPageCount(); const dpi = +ctx.opts.dpi;
    for (let i = 0; i < n; i++) {
      const mine = boxes.filter(b => b.page === i + 1);
      ctx.progress(i / n, `Page ${i + 1} of ${n}`);
      if (!mine.length) { const [p] = await out.copyPages(src, [i]); out.addPage(p); continue; }
      const c = await renderPage(st.js, i + 1, dpi / 72, { annotations: false }); const g = c.getContext('2d'); g.fillStyle = '#000'; const k = dpi / 72;
      for (const b of mine) g.fillRect(b.x * k, b.y * k, b.w * k, b.h * k);
      const vp = st.vps[i + 1]; const im = await out.embedJpg(await canvasBytes(c, 'image/jpeg', 0.9));
      out.addPage([vp.width, vp.height]).drawImage(im, { x: 0, y: 0, width: vp.width, height: vp.height });
    }
    if (!ctx.opts.meta) { out.setTitle(src.getTitle() || ''); out.setAuthor(src.getAuthor() || ''); out.setSubject(src.getSubject() || ''); }
    else { out.setTitle(''); out.setAuthor(''); out.setSubject(''); out.setKeywords([]); out.setCreator(''); out.setProducer('PDF OP'); }
    return { outs: [outFile(baseName(ctx.files[0].name) + '_redacted.pdf', await out.save())], summary: `${boxes.length} area${boxes.length > 1 ? 's' : ''} removed on ${new Set(boxes.map(b => b.page)).size} page(s).` };
  },
});

/* ================= CROP ================= */
const CROP_FIELDS = [
  { k: 'auto', label: 'Trim white margins automatically', type: 'check', def: false },
  { k: 'top', label: 'Top (mm)', type: 'number', def: 10, min: 0 }, { k: 'bottom', label: 'Bottom (mm)', type: 'number', def: 10, min: 0 },
  { k: 'left', label: 'Left (mm)', type: 'number', def: 10, min: 0 }, { k: 'right', label: 'Right (mm)', type: 'number', def: 10, min: 0 },
];
function contentBox(c, pad = 0.01) {
  const g = c.getContext('2d'); const { width: w, height: h } = c; const d = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return null;
  return [Math.max(0, x0 / w - pad), Math.max(0, y0 / h - pad), Math.min(1, x1 / w + pad), Math.min(1, y1 / h + pad)];
}
async function cropMarginsPipe(bytes, o, info) {
  const d = await loadPdf(bytes, info); const mm = 72 / 25.4; let js;
  if (o.auto) js = await openJs(bytes, info);
  const pages = d.getPages();
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i]; const b = p.getCropBox(); const rot = p.getRotation().angle % 360;
    let L = o.left * mm, R = o.right * mm, T = o.top * mm, B = o.bottom * mm;
    const W = rot % 180 ? b.height : b.width, H = rot % 180 ? b.width : b.height;
    if (o.auto) { info.progress && info.progress(i / pages.length, `Measuring page ${i + 1}`); const c = await renderPage(js, i + 1, 0.6); const f = contentBox(c, 0.015); if (!f) continue; L = f[0] * W; T = f[1] * H; R = (1 - f[2]) * W; B = (1 - f[3]) * H; }
    if (L + R >= W - 10 || T + B >= H - 10) continue;
    const [ax, ay] = toUser(b, rot, L, B), [bx, by] = toUser(b, rot, W - R, H - T);
    const x = Math.min(ax, bx), y = Math.min(ay, by), w = Math.abs(bx - ax), h = Math.abs(by - ay);
    p.setCropBox(x, y, w, h); p.setMediaBox(x, y, w, h);
  }
  js && js.destroy();
  return d.save();
}
defTool({
  id: 'crop-pdf', name: 'Crop PDF', cat: 'edit', keys: 'trim margins cut',
  desc: 'Crop the margins of PDF pages or select an area, then apply it to one page or the whole document.',
  fields: [
    { k: 'apply', label: 'Apply crop to', type: 'select', def: 'all', options: [['all', 'All pages'], ['this', 'Only the page I drew on'], ['range', 'Custom pages']] },
    { k: 'pages', label: 'Pages', type: 'text', def: '1-', show: v => v.apply === 'range' },
  ],
  runLabel: 'Crop PDF',
  note: 'Drag a box on any page to set the area. “Auto-trim” finds the content and crops away blank margins on every page.',
  async setup(ctx) {
    const extra = `<span class="sep"></span><button type="button" class="btn" id="crAuto">Auto-trim margins</button><button type="button" class="btn" id="crClear">Clear</button>`;
    const S = await mountStage(ctx, ['crop', 'select'], extra, { single: true });
    if (!S) return;
    $('#crClear').onclick = () => { ctx.state.items = []; ctx.state.auto = false; S.redraw(); };
    $('#crAuto').onclick = async () => {
      const c = await renderPage(ctx.state.js, 1, 0.8); const f = contentBox(c, 0.015); if (!f) { toast('The first page is blank'); return; }
      const vp = ctx.state.vps[1]; ctx.state.auto = true;
      S.add({ type: 'crop', page: 1, x: f[0] * vp.width, y: f[1] * vp.height, w: (f[2] - f[0]) * vp.width, h: (f[3] - f[1]) * vp.height });
      toast('Margins detected. Saving trims every page to its own content.');
    };
  },
  async run(ctx) {
    const st = ctx.state; const box = (st.items || []).find(i => i.type === 'crop');
    if (st.auto && box) return [outFile(baseName(ctx.files[0].name) + '_cropped.pdf', await cropMarginsPipe(await readBytes(ctx.files[0]), { auto: true }, { name: ctx.files[0].name, key: ctx.files[0].name + ':' + ctx.files[0].size, progress: ctx.progress }))];
    if (!box) throw new Error('Drag a box on a page to choose the area to keep.');
    const pdf = await loadPdfFile(ctx.files[0]); const n = pdf.getPageCount();
    const sel = ctx.opts.apply === 'this' ? [box.page - 1] : ctx.opts.apply === 'range' ? parseRanges(ctx.opts.pages, n) : [...Array(n).keys()];
    const ref = st.vps[box.page];
    for (const i of sel) {
      const vp = st.vps[i + 1] || ref;
      const sx = vp.width / ref.width, sy = vp.height / ref.height;
      const [x, y, w, h] = itemPdfRect({ x: box.x * sx, y: box.y * sy, w: box.w * sx, h: box.h * sy }, vp);
      const p = pdf.getPage(i); p.setCropBox(x, y, w, h); p.setMediaBox(x, y, w, h);
    }
    return [outFile(baseName(ctx.files[0].name) + '_cropped.pdf', await pdf.save())];
  },
});

/* ================= FORMS ================= */
defTool({
  id: 'pdf-forms', name: 'PDF Forms', cat: 'edit', isNew: true, keys: 'fillable fields fill acroform checkbox',
  desc: 'Detect form fields automatically to create fillable PDFs, or fill in existing forms.',
  runLabel: 'Save form',
  fields: [{ k: 'flatten', label: 'Flatten (lock filled values into the page)', type: 'check', def: false }],
  note: 'Auto-detect turns underscores (____) and box characters (☐) into fields. Drag on a page to add fields yourself; select a field to rename it or set dropdown choices.',
  async setup(ctx) {
    if (!ctx.files.length) { ctx.stage.innerHTML = ''; return; }
    const st = ctx.state;
    const extra = `<span class="sep"></span><button type="button" class="btn teal" id="fmAuto">Auto-detect fields</button>
      <label>Name <input type="text" id="fmName" style="width:140px" disabled></label><label id="fmOptL" hidden>Choices <input type="text" id="fmOpts" style="width:180px" placeholder="Yes, No, Maybe"></label>
      <button type="button" class="btn" id="fmUndo">Undo</button>`;
    const S = await mountStage(ctx, ['select', 'field-text', 'field-check', 'field-dropdown', 'field-radio', 'field-sig'], extra, {
      onSelect: it => { const n = $('#fmName'); if (!n) return; const f = it && it.type === 'field'; n.disabled = !f; n.value = f ? it.name : ''; $('#fmOptL').hidden = !(f && (it.ftype === 'dropdown' || it.ftype === 'radio')); $('#fmOpts').value = f && it.choices ? it.choices.join(', ') : ''; },
    });
    if (!S) return;
    $('#fmName').onchange = e => { const it = S.sel && S.find(S.sel); if (it) { it.name = e.target.value.trim().replace(/[.\s]+/g, '_') || it.name; S.redraw(); } };
    $('#fmOpts').onchange = e => { const it = S.sel && S.find(S.sel); if (it) it.choices = e.target.value.split(',').map(s => s.trim()).filter(Boolean); };
    $('#fmUndo').onclick = () => S.undo();
    $('#fmAuto').onclick = async () => {
      S.snap(); let n = 0;
      for (let p = 1; p <= st.js.numPages; p++) {
        const page = await st.js.getPage(p);
        const lines = await pageLines(page, st.vps[p]);
        for (const L of lines) for (const it of L.items) {
          let m; const re = /_{4,}|\.{8,}/g;
          while ((m = re.exec(it.str))) { const [sx, sw] = charSpan(it, m.index, m.index + m[0].length); st.items.push({ id: 'f' + Math.random().toString(36).slice(2, 8), type: 'field', ftype: 'text', page: p, x: sx, y: it.y - it.h * 0.25, w: sw, h: it.h * 1.35, name: 'field_' + (++n) }); }
          const bx = /[☐□▢❏◻]/g;
          while ((m = bx.exec(it.str))) { st.items.push({ id: 'f' + Math.random().toString(36).slice(2, 8), type: 'field', ftype: 'check', page: p, x: charSpan(it, m.index, m.index + 1)[0], y: it.y, w: Math.max(9, it.h), h: Math.max(9, it.h), name: 'check_' + (++n) }); }
          // "Label:" with nothing after it on the line → text field to the right
        }
        for (const L of lines) {
          if (/:\s*$/.test(L.text) && L.text.length < 40) { const right = Math.min(st.vps[p].width - 36, L.x + L.w + 220); if (right - (L.x + L.w) > 60) st.items.push({ id: 'f' + Math.random().toString(36).slice(2, 8), type: 'field', ftype: 'text', page: p, x: L.x + L.w + 6, y: L.y - L.h * 0.2, w: right - L.x - L.w - 6, h: L.h * 1.4, name: L.text.replace(/:\s*$/, '').replace(/[^\w]+/g, '_').slice(0, 30) || 'field_' + (++n) }); n++; }
        }
      }
      S.redraw(); toast(n ? `Detected ${n} field${n > 1 ? 's' : ''}` : 'No blanks found. Drag on the page to add fields.');
    };
    // existing fields: show a fill panel
    try {
      const pdf = await loadPdfFile(ctx.files[0]); const form = pdf.getForm(); const fs = form.getFields();
      if (fs.length) {
        const box = document.createElement('div'); box.className = 'step'; box.style.marginTop = '16px';
        box.innerHTML = `<header><b>Fill existing fields (${fs.length})</b></header><div class="fs" id="fmFill"></div>`;
        ctx.stage.prepend(box);
        st.fill = {};
        $('#fmFill').innerHTML = fs.map((f, i) => {
          const n = f.getName(); const T = f.constructor.name; const id = 'ff' + i;
          if (/CheckBox/.test(T)) return `<label class="chk"><input type="checkbox" id="${id}" data-n="${esc(n)}" data-t="check" ${f.isChecked() ? 'checked' : ''}> ${esc(n)}</label>`;
          if (/Dropdown|OptionList|RadioGroup/.test(T)) { const opts = f.getOptions(); const cur = (/Radio/.test(T) ? [f.getSelected()] : f.getSelected()) || []; return `<label class="fld"><span>${esc(n)}</span><select id="${id}" data-n="${esc(n)}" data-t="choice"><option value=""></option>${opts.map(o => `<option ${cur.includes(o) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`; }
          if (/TextField/.test(T)) return `<label class="fld"><span>${esc(n)}</span><input type="text" id="${id}" data-n="${esc(n)}" data-t="text" value="${esc(f.getText() || '')}"></label>`;
          return '';
        }).join('');
      }
    } catch (e) { console.warn(e); }
  },
  async run(ctx) {
    const st = ctx.state; const pdf = await loadPdfFile(ctx.files[0]); const form = pdf.getForm();
    // fill existing
    $$('#fmFill [data-n]').forEach(el => {
      try {
        const f = form.getField(el.dataset.n); const t = el.dataset.t;
        if (t === 'check') el.checked ? f.check() : f.uncheck();
        else if (t === 'text') f.setText(el.value);
        else if (t === 'choice' && el.value) f.select(el.value);
      } catch (e) { console.warn(e); }
    });
    const used = new Set(form.getFields().map(f => f.getName())); const uniq = n => { let k = n, i = 2; while (used.has(k)) k = n + '_' + i++; used.add(k); return k; };
    const radios = {};
    for (const it of (st.items || []).filter(i => i.type === 'field')) {
      const page = pdf.getPage(it.page - 1); const [x, y, width, height] = itemPdfRect(it, st.vps[it.page]); const r = { x, y, width, height, borderWidth: 1, borderColor: PDFLib.rgb(0.6, 0.6, 0.6) };
      if (it.ftype === 'text' || it.ftype === 'sig') { const f = form.createTextField(uniq(it.name || 'field')); f.addToPage(page, r); if (height > 40 && it.ftype === 'text') f.enableMultiline(); }
      else if (it.ftype === 'check') form.createCheckBox(uniq(it.name || 'check')).addToPage(page, r);
      else if (it.ftype === 'dropdown') { const f = form.createDropdown(uniq(it.name || 'choice')); f.addOptions(it.choices && it.choices.length ? it.choices : ['Option 1', 'Option 2']); f.addToPage(page, r); }
      else if (it.ftype === 'radio') { const g = radios[it.name] || (radios[it.name] = form.createRadioGroup(uniq(it.name || 'choice'))); g.addOptionToPage((it.choices && it.choices[0]) || 'Option ' + (Object.values(radios).length + Math.random().toString(36).slice(2, 4)), page, r); }
    }
    if (ctx.opts.flatten) form.flatten(); else form.updateFieldAppearances();
    return [outFile(baseName(ctx.files[0].name) + '_form.pdf', await pdf.save())];
  },
});

/* ================= COMPARE ================= */
function wordDiff(a, b) {
  const A = a.split(/\s+/).filter(Boolean).slice(0, 4000), B = b.split(/\s+/).filter(Boolean).slice(0, 4000);
  const n = A.length, m = B.length; const dp = new Uint16Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i * (m + 1) + j] = A[i] === B[j] ? dp[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (A[i] === B[j]) { out.push(['=', A[i]]); i++; j++; } else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) out.push(['-', A[i++]]); else out.push(['+', B[j++]]); }
  while (i < n) out.push(['-', A[i++]]); while (j < m) out.push(['+', B[j++]]);
  return out;
}
defTool({
  id: 'compare-pdf', name: 'Compare PDF', cat: 'smart', noApply: true, multiple: true, min: 2, max: 2, keys: 'diff difference changes versions',
  desc: 'Compare two versions side by side and spot every change in text and layout.',
  dropTitle: 'Choose the two PDFs', dropHint: 'Original first, then the new version',
  fields: [{ k: 'mode', label: 'Comparison', type: 'select', def: 'both', options: [['both', 'Text and visual'], ['text', 'Text changes only'], ['visual', 'Visual overlay only']] }],
  runLabel: 'Compare',
  async run(ctx) {
    const [fa, fb] = ctx.files; const A = await openJsFile(fa), B = await openJsFile(fb); const o = ctx.opts;
    const n = Math.max(A.numPages, B.numPages); const node = document.createElement('div'); let html = ''; let added = 0, removed = 0, changedPages = [];
    const report = await (await need('pdflib'), PDFLib.PDFDocument.create()); const font = await report.embedFont(PDFLib.StandardFonts.HelveticaBold);
    if (o.mode !== 'visual') {
      const ta = await extractText(A), tb = await extractText(B);
      let left = '', right = '';
      for (let p = 0; p < n; p++) {
        ctx.progress(p / n * 0.5, `Comparing text on page ${p + 1}`);
        const d = wordDiff(ta[p] || '', tb[p] || ''); if (!d.some(x => x[0] !== '=')) continue;
        changedPages.push(p + 1);
        let L = '', R = '';
        for (const [t, w] of d) { const e = esc(w) + ' '; if (t === '=') { L += e; R += e; } else if (t === '-') { L += `<del>${e}</del>`; removed++; } else { R += `<ins>${e}</ins>`; added++; } }
        left += `<div class="diffpg">Page ${p + 1}</div>${L}`; right += `<div class="diffpg">Page ${p + 1}</div>${R}`;
      }
      html += changedPages.length ? `<h3 style="margin:16px 0 8px">Text changes</h3><div class="diff"><div class="col"><b>${esc(fa.name)}</b>${left}</div><div class="col"><b>${esc(fb.name)}</b>${right}</div></div>` : '<p>The text of both documents is identical.</p>';
    }
    let visualPages = 0;
    if (o.mode !== 'text') {
      const vis = document.createElement('div'); vis.className = 'visdiff';
      for (let p = 1; p <= n; p++) {
        ctx.progress(0.5 + p / n * 0.5, `Overlaying page ${p}`);
        if (p > A.numPages || p > B.numPages) continue;
        const ca = await renderPage(A, p, 1.3), cb = await renderPage(B, p, 1.3);
        const w = Math.min(ca.width, cb.width), h = Math.min(ca.height, cb.height);
        const da = ca.getContext('2d').getImageData(0, 0, w, h).data, db = cb.getContext('2d').getImageData(0, 0, w, h).data;
        const out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d'); const im = g.createImageData(w, h); const d = im.data; let diffs = 0;
        for (let i = 0; i < d.length; i += 4) {
          const la = da[i] * .3 + da[i + 1] * .59 + da[i + 2] * .11, lb = db[i] * .3 + db[i + 1] * .59 + db[i + 2] * .11;
          if (Math.abs(la - lb) > 60) { diffs++; if (la < lb) { d[i] = 220; d[i + 1] = 40; d[i + 2] = 30; } else { d[i] = 20; d[i + 1] = 140; d[i + 2] = 70; } d[i + 3] = 255; }
          else { const v = 255 - (255 - lb) * 0.35; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
        }
        g.putImageData(im, 0, 0);
        if (diffs > 20 || ca.width !== cb.width || ca.height !== cb.height) {
          visualPages++; const cap = document.createElement('div'); cap.className = 'diffpg'; cap.textContent = `Page ${p}: red = only in original, green = only in new version`; vis.append(cap, out);
          const pg = report.addPage([w / 1.3 * 0.75 + 0, h / 1.3 * 0.75 + 30]); const img = await report.embedJpg(await canvasBytes(out, 'image/jpeg', 0.85));
          pg.drawImage(img, { x: 0, y: 0, width: w / 1.3 * 0.75, height: h / 1.3 * 0.75 }); pg.drawText(`Page ${p} · red: removed · green: added`, { x: 10, y: h / 1.3 * 0.75 + 10, size: 10, font });
        }
      }
      html += `<h3 style="margin:20px 0 8px">Visual differences</h3>`;
      node.innerHTML = html; node.appendChild(vis);
      if (!visualPages) vis.innerHTML = '<p>No visual differences on shared pages.</p>';
    } else node.innerHTML = html;
    if (A.numPages !== B.numPages) node.insertAdjacentHTML('afterbegin', `<p class="warn">Page counts differ: ${A.numPages} vs ${B.numPages}.</p>`);
    const outs = visualPages ? [outFile('comparison_report.pdf', await report.save())] : [];
    return { title: 'Comparison', outs, node, summary: o.mode === 'visual' ? `${visualPages} page(s) look different.` : `${changedPages.length} page(s) with text changes: <b>${added}</b> words added, <b>${removed}</b> removed.${o.mode === 'both' ? ` ${visualPages} page(s) look different.` : ''}` };
  },
});

/* ================= AI ================= */
function extractiveSummary(text, n) {
  const sents = text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+/g) || [text];
  const stop = new Set('the a an and or of to in on for with is are was were be been by as at it this that from which have has had not but their its they we you he she will can may also more than such these those into other our'.split(' '));
  const freq = {}; for (const w of text.toLowerCase().match(/[a-zÀ-ɏ]{3,}/g) || []) if (!stop.has(w)) freq[w] = (freq[w] || 0) + 1;
  const scored = sents.map((s, i) => { const ws = s.toLowerCase().match(/[a-zÀ-ɏ]{3,}/g) || []; const sc = ws.reduce((a, w) => a + (freq[w] || 0), 0) / Math.max(5, ws.length) * (i < 3 ? 1.3 : 1); return { s: s.trim(), i, sc }; });
  return scored.filter(x => x.s.length > 40 && x.s.length < 400).sort((a, b) => b.sc - a.sc).slice(0, n).sort((a, b) => a.i - b.i).map(x => '- ' + x.s).join('\n');
}
const LANGS = ['English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Dutch', 'Polish', 'Turkish', 'Russian', 'Ukrainian', 'Arabic', 'Hebrew', 'Hindi', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Urdu', 'Chinese (Simplified)', 'Chinese (Traditional)', 'Japanese', 'Korean', 'Vietnamese', 'Thai', 'Indonesian', 'Malay', 'Filipino', 'Swahili', 'Greek', 'Czech', 'Swedish', 'Danish', 'Norwegian', 'Finnish', 'Hungarian', 'Romanian'];
defTool({
  id: 'ai-summarizer', name: 'AI Summarizer', cat: 'smart', isNew: true, keys: 'summary tldr key points abstract',
  desc: 'Generate a clear summary and the key points of a PDF in seconds.',
  fields: [
    { k: 'len', label: 'Length', type: 'select', def: 'standard', options: [['brief', 'Brief (3–5 points)'], ['standard', 'Standard'], ['detailed', 'Detailed (section by section)']] },
    { k: 'style', label: 'Format', type: 'select', def: 'bullets', options: [['bullets', 'Key points'], ['prose', 'Paragraphs'], ['exec', 'Executive brief (summary, findings, actions)']] },
    { k: 'lang', label: 'Summary language', type: 'select', def: 'English', options: LANGS.map(l => [l, l]) },
    { k: 'focus', label: 'Focus on (optional)', type: 'text', def: '', placeholder: 'e.g. risks, deadlines, costs' },
  ],
  runLabel: 'Summarize',
  note: 'Uses Claude when this page runs inside claude.ai, or your own API key (AI settings). Without either, a simpler offline summary picks the most important sentences.',
  async run(ctx) {
    const js = await openJsFile(ctx.files[0]); const pages = await extractText(js, (i, n) => ctx.progress(i / n * 0.3, `Reading page ${i} of ${n}`));
    let text = pages.map((t, i) => `[Page ${i + 1}]\n${t}`).join('\n\n');
    if (pages.join('').trim().length < 40) throw new Error('This PDF has no extractable text. Run OCR PDF first.');
    const o = ctx.opts; const node = document.createElement('div'); node.innerHTML = '<div class="textout" aria-live="polite">Thinking…</div>'; const out = node.firstChild;
    let md, how;
    if (await AI.available()) {
      const max = 180000; const cut = text.length > max; if (cut) text = text.slice(0, max);
      const len = { brief: '3 to 5 bullet points, under 120 words total', standard: 'about 200–300 words', detailed: 'a section-by-section summary with headings, up to 700 words' }[o.len];
      const fmt = { bullets: 'Use Markdown bullet points for key points, starting with a one-sentence overview.', prose: 'Write in clear paragraphs.', exec: 'Use three Markdown sections: ## Summary, ## Key findings (bullets), ## Actions and deadlines (bullets; say "None stated" if none).' }[o.style];
      const prompt = `Summarize the document below for a busy reader. Length: ${len}. ${fmt} Write the summary in ${o.lang}. ${o.focus ? 'Pay particular attention to: ' + o.focus + '.' : ''} Cite page numbers like (p. 3) for specific facts. Do not invent facts not in the document. Output only the summary in Markdown.${cut ? ' Note: the document was truncated to fit; mention that the summary covers the first part.' : ''}\n\n<document title="${ctx.files[0].name.replace(/"/g, '')}">\n${text}\n</document>`;
      ctx.progress(0.4, 'Writing summary…');
      ctx.stage.innerHTML = ''; ctx.stage.appendChild(node);
      md = await AI.ask(prompt, { onText: t => { out.innerHTML = mdToHtml(t); } });
      how = 'Written by Claude from the document text.';
    } else {
      md = '## Key sentences\n\n' + extractiveSummary(pages.join(' '), { brief: 4, standard: 7, detailed: 12 }[o.len]);
      how = 'Offline summary: the most representative sentences, quoted from the document. Connect AI in AI settings for a written summary.';
    }
    ctx.stage.innerHTML = '';
    out.innerHTML = mdToHtml(md);
    const bar = document.createElement('div'); bar.className = 'resacts'; bar.innerHTML = '<button class="btn" type="button">Copy summary</button>';
    bar.firstChild.onclick = async () => { try { await navigator.clipboard.writeText(md); toast('Copied'); } catch (_) { toast('Copy was blocked. Select the text instead.'); } };
    node.prepend(bar);
    return { title: 'Summary', summary: esc(how), outs: [outFile(baseName(ctx.files[0].name) + '_summary.md', md)], node };
  },
});

defTool({
  id: 'translate-pdf', name: 'Translate PDF', cat: 'smart', isNew: true, keys: 'language translation',
  desc: 'Translate PDF files with AI while keeping each paragraph where it was on the page.',
  fields: [
    { k: 'lang', label: 'Translate into', type: 'select', def: 'Spanish', options: LANGS.map(l => [l, l]) },
    { k: 'pages', label: 'Pages', type: 'text', def: 'all' },
    { k: 'tone', label: 'Tone', type: 'select', def: 'neutral', options: [['neutral', 'Faithful'], ['formal', 'Formal'], ['plain', 'Plain language']] },
    { k: 'text', label: 'Also give me the translation as a text file', type: 'check', def: false },
  ],
  runLabel: 'Translate',
  note: 'Needs Claude (inside claude.ai) or your API key (AI settings). Each paragraph is replaced in place, auto-sized to fit; pages are rebuilt as high-resolution images with searchable text where the script allows. Scanned PDFs need OCR first.',
  async run(ctx) {
    if (!(await AI.available())) throw new Error('Translation needs AI. Open AI settings to add an Anthropic API key.');
    const o = ctx.opts; const js = await openJsFile(ctx.files[0]); const sel = parseRanges(o.pages, js.numPages);
    const pdf = await (await need('pdflib'), PDFLib.PDFDocument.create()); const font = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
    let fullText = ''; const dpi = 2.4;
    for (let k = 0; k < sel.length; k++) {
      const p = sel[k] + 1; ctx.progress(k / sel.length, `Translating page ${p}`);
      const page = await js.getPage(p); const vp = page.getViewport({ scale: 1, rotation: page.rotate }); const lines = await pageLines(page, vp);
      const blocks = linesToBlocks(lines, medianSize(lines));
      blocks.forEach(b => { b.w = Math.max(...b.lines.map(l => l.x + l.w)) - b.x; b.h = b.last.y + b.last.h - b.y; });
      // translate in batches
      const todo = blocks.map((b, i) => ({ i, t: b.text })).filter(x => /\p{L}/u.test(x.t));
      const res = {};
      for (let s = 0; s < todo.length;) {
        let chunk = [], size = 0; while (s < todo.length && size < 5000) { chunk.push(todo[s]); size += todo[s].t.length; s++; }
        const prompt = `Translate each item's "t" into ${o.lang}. Tone: ${o.tone}. Keep numbers, names, codes, emails and URLs unchanged. Keep each item's meaning self-contained; do not merge or split items. Return ONLY a JSON array of {"i": number, "t": string} with the same i values.\n\n${JSON.stringify(chunk)}`;
        let arr; try { arr = parseJsonLoose(await AI.ask(prompt)); } catch (e) { if (/AI|API|Claude|key/.test(e.message)) throw e; arr = []; }
        for (const r of arr) if (r && typeof r.t === 'string') res[r.i] = r.t;
        ctx.progress((k + s / todo.length) / sel.length, `Translating page ${p}`);
      }
      // draw translated page
      const c = await renderPage(js, p, dpi); const g = c.getContext('2d');
      const textLayer = [];
      for (const [i, t] of Object.entries(res)) {
        const b = blocks[+i]; const x = b.x * dpi, y = b.y * dpi, w = Math.max(b.w, 20) * dpi, h = b.h * dpi;
        const [bg, fg] = sampleColors(g, x, y, w, h);
        const pad = b.size * dpi * 0.2; g.fillStyle = bg; g.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
        let size = b.size * dpi; const fam = 'Helvetica,Arial,"Noto Sans","Noto Sans Devanagari","Noto Sans CJK SC","Hiragino Sans","Microsoft YaHei",sans-serif';
        let rows;
        const wrap = sz => { g.font = `${b.bold || b.head ? 'bold ' : ''}${sz}px ${fam}`; const words = /\s/.test(t) ? t.split(/(\s+)/) : [...t]; const out = []; let cur = ''; for (const wd of words) { if (g.measureText(cur + wd).width > w && cur.trim()) { out.push(cur.trim()); cur = wd.trimStart(); } else cur += wd; } if (cur.trim()) out.push(cur.trim()); return out; };
        for (let tries = 0; tries < 14; tries++) { rows = wrap(size); if (rows.length * size * 1.18 <= h * 1.12 + size * 0.3 || size < b.size * dpi * 0.5) break; size *= 0.93; }
        g.fillStyle = fg; g.textBaseline = 'top';
        rows.forEach((r, ri) => { g.fillText(r, x, y + ri * size * 1.18); textLayer.push({ t: r, x: x / dpi, y: (y + ri * size * 1.18) / dpi, s: size / dpi }); });
        fullText += t + '\n\n';
      }
      fullText += `\n--- page ${p} ---\n\n`;
      const im = await pdf.embedJpg(await canvasBytes(c, 'image/jpeg', 0.88));
      const pg = pdf.addPage([vp.width, vp.height]); pg.drawImage(im, { x: 0, y: 0, width: vp.width, height: vp.height });
      for (const tl of textLayer) { const s = tl.t.replace(/[^\x20-\x7E\xA0-\xFF]/g, ''); if (s.trim()) pg.drawText(s, { x: tl.x, y: vp.height - tl.y - tl.s * 0.85, size: tl.s, font, opacity: 0 }); }
    }
    const code = o.lang.slice(0, 2).toLowerCase();
    const outs = [outFile(`${baseName(ctx.files[0].name)}_${code}.pdf`, await pdf.save())];
    if (o.text) outs.push(outFile(`${baseName(ctx.files[0].name)}_${code}.txt`, fullText));
    return { outs };
  },
});
/** background = most common border colour; foreground = darkest/most contrasting pixel inside */
function sampleColors(g, x, y, w, h) {
  x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y)); w = Math.max(2, Math.ceil(w)); h = Math.max(2, Math.ceil(h));
  const d = g.getImageData(Math.max(0, x - 3), Math.max(0, y - 3), w + 6, h + 6); const W = d.width, H = d.height, px = d.data;
  const counts = {}; const add = (xx, yy) => { const i = (yy * W + xx) * 4; const k = (px[i] >> 3) + ',' + (px[i + 1] >> 3) + ',' + (px[i + 2] >> 3); counts[k] = (counts[k] || 0) + 1; };
  for (let xx = 0; xx < W; xx++) { add(xx, 0); add(xx, H - 1); } for (let yy = 0; yy < H; yy++) { add(0, yy); add(W - 1, yy); }
  const bk = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0].split(',').map(v => +v === 31 ? 255 : +v === 0 ? 0 : (+v << 3) + 4);
  const bl = bk[0] * .3 + bk[1] * .59 + bk[2] * .11; let best = null, bd = -1;
  for (let i = 0; i < px.length; i += 16) { const l = px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11; const dd = Math.abs(l - bl); if (dd > bd) { bd = dd; best = [px[i], px[i + 1], px[i + 2]]; } }
  const fg = bd > 60 ? best : (bl > 128 ? [20, 22, 26] : [240, 240, 240]);
  return [`rgb(${bk})`, `rgb(${fg})`];
}
