/* PDF OP core: library loading, file helpers, rendering, saving, dialogs, forms, AI bridge */
'use strict';
const PDFJS_V = '3.11.174';
/* Libraries are bundled in lib/ (works offline and on any static host); the public CDN is the fallback. */
const APP_BASE = new URL('../', (document.currentScript && document.currentScript.src) || location.href).href;
const LOCAL = p => new URL('lib/' + p, APP_BASE).href;
const LIBS = {
  pdflib: [LOCAL('pdf-lib.min.js'), 'https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.11.1/dist/pdf-lib.min.js'],
  pdfjs: [LOCAL('pdfjs/pdf.min.js'), `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_V}/pdf.min.js`],
  jszip: [LOCAL('jszip.min.js'), 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'],
  tesseract: [LOCAL('tesseract/tesseract.min.js'), 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'],
  mammoth: [LOCAL('mammoth.browser.min.js'), 'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js'],
  xlsx: [LOCAL('xlsx.full.min.js'), 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'],
  docx: [LOCAL('docx.umd.js'), 'https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js'],
  pptxgen: [LOCAL('pptxgen.bundle.js'), 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'],
  html2canvas: [LOCAL('html2canvas.min.js'), 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'],
};
const LIB_SRC = {}; // which source each library actually came from
const _loaded = {};
function addScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = res; s.onerror = () => { s.remove(); rej(new Error('load failed: ' + src)); };
    document.head.appendChild(s);
  });
}
function loadLib(name) {
  if (_loaded[name]) return _loaded[name];
  const [local, cdn] = LIBS[name];
  _loaded[name] = addScript(local).then(() => { LIB_SRC[name] = 'local'; }, () => addScript(cdn).then(() => { LIB_SRC[name] = 'cdn'; }))
    .catch(() => { delete _loaded[name]; throw new Error('Could not load the ' + name + ' component. Check your connection and try again.'); });
  return _loaded[name];
}
async function need(...names) {
  await Promise.all(names.map(loadLib));
  if (names.includes('pdfjs') && !need._pdfjsReady) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = LIB_SRC.pdfjs === 'local' ? LOCAL('pdfjs/pdf.worker.min.js') : `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_V}/pdf.worker.min.js`;
    need._pdfjsReady = true;
  }
}
const pdfjsAsset = dir => LIB_SRC.pdfjs === 'local' ? LOCAL('pdfjs/' + dir + '/') : `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_V}/${dir}/`;

/* ---------- small utils ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtBytes = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
const baseName = n => n.replace(/\.[^.]+$/, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tick = () => new Promise(r => requestAnimationFrame(() => r()));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
async function readBytes(file) { return new Uint8Array(await file.arrayBuffer()); }
function hexToRgb(h) { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
function rgbOf(h) { const [r, g, b] = hexToRgb(h); return PDFLib.rgb(r, g, b); }

/** "1-3, 5, 8-" → zero-based indices within n pages, in given order */
function parseRanges(str, n) {
  const out = [];
  const s = String(str || '').trim();
  if (!s || s.toLowerCase() === 'all') return [...Array(n).keys()];
  for (const part of s.split(/[,;\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
    if (m) {
      const a = m[1] ? +m[1] : 1, b = m[2] ? +m[2] : n;
      if (a > b) for (let i = a; i >= b; i--) { if (i >= 1 && i <= n) out.push(i - 1); }
      else for (let i = a; i <= b; i++) { if (i >= 1 && i <= n) out.push(i - 1); }
    } else if (/^\d+$/.test(part)) { const i = +part; if (i >= 1 && i <= n) out.push(i - 1); }
    else throw new Error('Could not read the page range "' + part + '". Use forms like 1-3, 5, 8-.');
  }
  return out;
}

/* ---------- PDF loading ---------- */
const _pw = new Map(); // file bytes length+name → password, remembered for this session
async function loadPdf(bytes, opts = {}) {
  await need('pdflib');
  const { PDFDocument } = PDFLib;
  const key = opts.key;
  let pw = key && _pw.get(key);
  try {
    return await PDFDocument.load(bytes, { password: pw, ignoreEncryption: !!opts.ignoreEncryption, updateMetadata: false, throwOnInvalidObject: false });
  } catch (e) {
    const msg = String(e && e.message || e);
    if (/encrypt|password/i.test(msg) && !opts.ignoreEncryption) {
      // try empty user password first
      try { const d = await PDFDocument.load(bytes, { password: '', updateMetadata: false }); return d; } catch (_) { }
      for (let tries = 0; tries < 3; tries++) {
        pw = await askPassword(opts.name || 'This PDF', tries > 0);
        if (pw == null) throw new Error('A password is needed to open ' + (opts.name || 'this PDF') + '.');
        try { const d = await PDFDocument.load(bytes, { password: pw, updateMetadata: false }); if (key) _pw.set(key, pw); return d; } catch (_) { }
      }
      throw new Error('Wrong password.');
    }
    throw e;
  }
}
async function loadPdfFile(f, opts = {}) { return loadPdf(await readBytes(f), { ...opts, name: f.name, key: f.name + ':' + f.size }); }

async function openJs(bytes, opts = {}) {
  await need('pdfjs');
  const params = {
    data: bytes.slice ? bytes.slice(0) : bytes,
    cMapUrl: pdfjsAsset('cmaps'), cMapPacked: true,
    standardFontDataUrl: LIB_SRC.pdfjs === 'local' ? pdfjsAsset('standard_fonts') : undefined, useSystemFonts: true,
    isEvalSupported: false,
  };
  const key = opts.key;
  if (key && _pw.has(key)) params.password = _pw.get(key);
  const task = pdfjsLib.getDocument(params);
  let tries = 0;
  return new Promise((res, rej) => {
    task.promise.then(res, rej);
    task.onPassword = async (update, reason) => {
      if (opts.prompt === false) { rej(new Error('password protected')); task.destroy(); return; }
      const pw = await askPassword(opts.name || 'This PDF', reason === 2 || tries++ > 0);
      if (pw == null) { rej(new Error('A password is needed to open ' + (opts.name || 'this PDF') + '.')); task.destroy(); return; }
      if (key) _pw.set(key, pw);
      update(pw);
    };
  });
}
async function openJsFile(f, o = {}) { return openJs(await readBytes(f), { name: f.name, key: f.name + ':' + f.size, ...o }); }

async function renderPage(doc, num, scale = 1, opts = {}) {
  const page = await doc.getPage(num);
  const vp = page.getViewport({ scale, rotation: (page.rotate + (opts.rotate || 0)) % 360 });
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp, annotationMode: opts.annotations === false ? 0 : 1, intent: opts.intent || 'display' }).promise;
  page.cleanup();
  return c;
}
/** Render to a target width in CSS px (thumbnail) */
async function renderThumb(doc, num, width = 120) {
  const page = await doc.getPage(num);
  const vp = page.getViewport({ scale: 1 });
  return renderPage(doc, num, (width * (window.devicePixelRatio || 1)) / vp.width);
}
function canvasBytes(canvas, type = 'image/jpeg', q = 0.85) {
  return new Promise((res, rej) => canvas.toBlob(b => b ? b.arrayBuffer().then(a => res(new Uint8Array(a))) : rej(new Error('Image encoding failed')), type, q));
}
function canvasBlob(canvas, type = 'image/jpeg', q = 0.9) { return new Promise(r => canvas.toBlob(r, type, q)); }
async function imageFileToCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

/** Text items of a pdf.js page grouped into lines: [{y,x,h,text,items,size,bold}] in viewport (top-left) coords */
async function pageLines(page, vp) {
  vp = vp || page.getViewport({ scale: 1 });
  const tc = await page.getTextContent();
  const items = [];
  for (const it of tc.items) {
    if (!it.str || !it.str.trim() && !it.hasEOL) { if (!it.str) continue; }
    const t = pdfjsLib.Util.transform(vp.transform, it.transform);
    const h = Math.hypot(t[2], t[3]) || 10;
    const font = tc.styles[it.fontName] || {};
    items.push({ str: it.str, x: t[4], y: t[5] - h, w: it.width * vp.scale, h, base: t[5], font: it.fontName, family: font.fontFamily || '', bold: /bold|black|heavy/i.test(it.fontName + ' ' + (font.fontFamily || '')) });
  }
  items.sort((a, b) => a.base - b.base || a.x - b.x);
  const lines = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const L = lines.find(l => Math.abs(l.base - it.base) < Math.max(2, Math.min(l.h, it.h) * 0.45));
    if (L) { L.items.push(it); L.h = Math.max(L.h, it.h); }
    else lines.push({ base: it.base, h: it.h, items: [it] });
  }
  for (const L of lines) {
    L.items.sort((a, b) => a.x - b.x);
    let text = '', lastEnd = null;
    for (const it of L.items) {
      if (lastEnd != null && it.x - lastEnd > it.h * 0.18 && !text.endsWith(' ') && !it.str.startsWith(' ')) text += ' ';
      text += it.str; lastEnd = it.x + it.w;
    }
    L.text = text.replace(/\s+/g, ' ').trim();
    L.x = L.items[0].x; L.y = L.base - L.h; L.w = lastEnd - L.x;
    L.size = L.h; L.bold = L.items.filter(i => i.bold).length > L.items.length / 2;
  }
  lines.sort((a, b) => a.y - b.y || a.x - b.x);
  return lines;
}
/** horizontal span [x, width] of characters a..b inside a text item, measured proportionally */
function charSpan(it, a, b) {
  const c = charSpan._c || (charSpan._c = document.createElement('canvas').getContext('2d'));
  c.font = '100px ' + (/serif/i.test(it.family) && !/sans/i.test(it.family) ? 'Times New Roman,serif' : /mono/i.test(it.family) ? 'Courier New,monospace' : 'Helvetica,Arial,sans-serif');
  const full = c.measureText(it.str).width || 1;
  const x0 = c.measureText(it.str.slice(0, a)).width / full * it.w, x1 = c.measureText(it.str.slice(0, b)).width / full * it.w;
  return [it.x + x0, x1 - x0];
}
async function extractText(jsDoc, onPage) {
  const pages = [];
  for (let i = 1; i <= jsDoc.numPages; i++) {
    const p = await jsDoc.getPage(i);
    const lines = await pageLines(p);
    pages.push(lines.map(l => l.text).join('\n'));
    onPage && onPage(i, jsDoc.numPages);
  }
  return pages;
}

/* ---------- output + saving ---------- */
const MIME = { pdf: 'application/pdf', zip: 'application/zip', jpg: 'image/jpeg', png: 'image/png', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', md: 'text/markdown', txt: 'text/plain', html: 'text/html' };
function outFile(name, data) {
  const ext = name.split('.').pop().toLowerCase();
  const blob = data instanceof Blob ? data : new Blob([data], { type: MIME[ext] || 'application/octet-stream' });
  return { name, blob, ext, size: blob.size };
}
let _dl;
const downloadsReady = (async () => {
  try { if (window.claude && typeof window.claude.use === 'function') _dl = await window.claude.use('downloads'); } catch (_) { _dl = null; }
  return _dl;
})();
async function saveOut(o) {
  await downloadsReady;
  if (_dl) {
    try { await _dl.save({ filename: o.name, data: o.blob }); toast('Saved ' + o.name); }
    catch (e) {
      const c = e && e.code;
      if (c === 'declined') toast('Download cancelled');
      else if (c === 'rate_limited') toast('Another download is waiting for confirmation. Try again in a moment.');
      else if (c === 'host_unavailable') toast('This app cannot save files. Open the page in a browser to download.');
      else toast('Download failed: ' + (e && e.message || c || 'unavailable'));
    }
    return;
  }
  const url = URL.createObjectURL(o.blob);
  const a = document.createElement('a'); a.href = url; a.download = o.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function zipOuts(outs, name) {
  await need('jszip');
  const z = new JSZip(); const used = new Set();
  for (const o of outs) { let n = o.name, i = 1; while (used.has(n)) n = baseName(o.name) + ` (${i++}).` + o.ext; used.add(n); z.file(n, o.blob); }
  return outFile(name, await z.generateAsync({ type: 'blob', compression: 'DEFLATE' }));
}

/* ---------- dialogs ---------- */
function dialog({ title, body, buttons = [{ label: 'OK', value: true, primary: true }], onOpen }) {
  return new Promise(res => {
    const d = $('#dlg');
    $('#dlgTitle').textContent = title;
    const b = $('#dlgBody'); b.innerHTML = '';
    if (typeof body === 'string') b.innerHTML = body; else if (body) b.appendChild(body);
    const act = $('#dlgAct'); act.innerHTML = '';
    const close = v => { d.hidden = true; dialog._close = null; document.removeEventListener('keydown', key); res(v); };
    dialog._close = close;
    for (const bt of buttons) {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'btn' + (bt.primary ? ' teal' : '');
      el.textContent = bt.label; el.onclick = () => close(typeof bt.value === 'function' ? bt.value() : bt.value); act.appendChild(el);
    }
    const key = e => { if (e.key === 'Escape') close(null); if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); act.querySelector('.teal')?.click(); } };
    document.addEventListener('keydown', key);
    d.hidden = false;
    onOpen && onOpen(b);
    setTimeout(() => (b.querySelector('input,textarea,select') || act.querySelector('.teal'))?.focus(), 30);
  });
}
function askPassword(name, wrong) {
  const body = `<p>${esc(name)} is password-protected.${wrong ? ' <b class="warn">That password did not work.</b>' : ''}</p><label class="fld"><span>Password</span><input type="password" id="dlgPw"></label>`;
  return dialog({ title: 'Enter password', body, buttons: [{ label: 'Cancel', value: null }, { label: 'Open', primary: true, value: () => $('#dlgPw').value }] });
}
let _toastT;
function toast(msg, ms = 3200) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(_toastT); _toastT = setTimeout(() => t.classList.remove('show'), ms); }

/* ---------- declarative option forms ---------- */
/* field: {k,label,type:'select'|'number'|'text'|'password'|'color'|'range'|'check'|'textarea'|'file',options:[[v,l]],def,min,max,step,help,show:(vals)=>bool} */
function renderFields(fields, host, prefix = 'o') {
  host.innerHTML = fields.map(f => {
    const id = prefix + '_' + f.k;
    const help = f.help ? `<small>${f.help}</small>` : '';
    if (f.type === 'check') return `<label class="chk" data-k="${f.k}"><input type="checkbox" id="${id}" ${f.def ? 'checked' : ''}> ${esc(f.label)}</label>`;
    let ctl;
    if (f.type === 'select' && f.options.length <= 3 && f.options.every(([, l]) => l.length <= 14) && !f.noseg) ctl = `<div class="seg" role="group" aria-label="${esc(f.label)}">${f.options.map(([v, l]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === f.def}">${esc(l)}</button>`).join('')}</div><select id="${id}" hidden>${f.options.map(([v, l]) => `<option value="${esc(v)}" ${v === f.def ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    else if (f.type === 'select') ctl = `<select id="${id}">${f.options.map(([v, l]) => `<option value="${esc(v)}" ${v === f.def ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    else if (f.type === 'range') ctl = `<div class="rng"><input type="range" id="${id}" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${f.def}" oninput="this.nextElementSibling.value=this.value${f.unit ? "+'" + f.unit + "'" : ''}"><output>${f.def}${f.unit || ''}</output></div>`;
    else if (f.type === 'textarea') ctl = `<textarea id="${id}" placeholder="${esc(f.placeholder || '')}">${esc(f.def || '')}</textarea>`;
    else if (f.type === 'file') ctl = `<input type="file" id="${id}" accept="${f.accept || ''}">`;
    else ctl = `<input type="${f.type || 'text'}" id="${id}" value="${esc(f.def ?? '')}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} ${f.step ? `step="${f.step}"` : ''} placeholder="${esc(f.placeholder || '')}">`;
    const tag = ctl.startsWith('<div class="seg"') ? 'div' : 'label';
    return `<${tag} class="fld" data-k="${f.k}"><span>${esc(f.label)}</span>${ctl}${help}</${tag}>`;
  }).join('');
  host.onclick = e => { const b = e.target.closest('.seg button'); if (!b) return; const sel = b.parentElement.nextElementSibling; sel.value = b.dataset.v; sync(); };
  const sync = () => { host.querySelectorAll('.seg').forEach(g => { const v = g.nextElementSibling.value; g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); });
    const v = readFields(fields, host, prefix); for (const f of fields) if (f.show) { const el = host.querySelector(`[data-k="${f.k}"]`); if (el) el.hidden = !f.show(v); } };
  host.oninput = host.onchange = sync; sync();
}
function readFields(fields, host, prefix = 'o') {
  const v = {};
  for (const f of fields) {
    const el = host.querySelector('#' + prefix + '_' + f.k); if (!el) { v[f.k] = f.def; continue; }
    if (f.type === 'check') v[f.k] = el.checked;
    else if (f.type === 'number' || f.type === 'range') v[f.k] = el.value === '' ? f.def : +el.value;
    else if (f.type === 'file') v[f.k] = el.files[0] || null;
    else v[f.k] = el.value;
  }
  return v;
}
function setFields(fields, host, vals, prefix = 'o') {
  for (const f of fields) {
    const el = host.querySelector('#' + prefix + '_' + f.k); if (!el || vals[f.k] == null || f.type === 'file') continue;
    if (f.type === 'check') el.checked = !!vals[f.k]; else el.value = vals[f.k];
    if (f.type === 'range') el.nextElementSibling.value = vals[f.k] + (f.unit || '');
  }
  host.onchange && host.onchange();
}

/* ---------- AI bridge: Claude in claude.ai (sample) or the viewer's own API key ---------- */
const AI = {
  _sample: undefined,
  async sample() {
    if (this._sample !== undefined) return this._sample;
    try { this._sample = (window.claude && typeof window.claude.use === 'function') ? await window.claude.use('sample') : null; } catch (_) { this._sample = null; }
    return this._sample;
  },
  key() { try { return localStorage.getItem('pdfop_key') || ''; } catch (_) { return ''; } },
  model() { try { return localStorage.getItem('pdfop_model') || 'claude-haiku-5-5'; } catch (_) { return 'claude-haiku-5-5'; } },
  async available() { return !!(await this.sample()) || !!this.key(); },
  async ask(prompt, { onText, json } = {}) {
    const s = await this.sample();
    if (s) {
      try {
        const r = await s(prompt, { modelTier: 'default', cache: false, onText: onText ? (u => onText(u.text)) : undefined });
        return r.text;
      } catch (e) {
        if (e && e.code === 'not_granted') { this._sample = null; if (!this.key()) throw new Error('Claude access was not granted to this page.'); }
        else if (e && e.code === 'rate_limited') throw new Error('Claude is busy right now. Wait a minute and try again.');
        else throw new Error(e && e.message || 'Claude request failed');
      }
    }
    const key = this.key();
    if (!key) throw new Error('No AI is connected. Open AI settings to add an Anthropic API key.');
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: this.model(), max_tokens: 8000, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!r.ok) { let m = r.status + ''; try { m = (await r.json()).error.message; } catch (_) { } throw new Error('API error: ' + m); }
    const j = await r.json();
    const text = j.content.filter(c => c.type === 'text').map(c => c.text).join('');
    onText && onText(text);
    return text;
  },
};
function parseJsonLoose(t) {
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (m) t = m[1];
  const a = t.indexOf('['), o = t.indexOf('{');
  const start = a >= 0 && (o < 0 || a < o) ? a : o;
  const end = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
  return JSON.parse(t.slice(start, end + 1));
}

/* simple markdown → HTML for previews (escaped) */
function mdToHtml(md) {
  const lines = String(md).split('\n'); let html = '', inList = null;
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/`(.+?)`/g, '<code>$1</code>');
  const close = () => { if (inList) { html += `</${inList}>`; inList = null; } };
  for (const l of lines) {
    let m;
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) { close(); const n = Math.min(m[1].length + 1, 4); html += `<h${n}>${inline(m[2])}</h${n}>`; }
    else if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (inList !== 'ul') { close(); html += '<ul>'; inList = 'ul'; } html += `<li>${inline(m[1])}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (inList !== 'ol') { close(); html += '<ol>'; inList = 'ol'; } html += `<li>${inline(m[1])}</li>`; }
    else if (!l.trim()) { close(); }
    else { close(); html += `<p>${inline(l)}</p>`; }
  }
  close(); return html;
}
