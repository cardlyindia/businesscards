/* PDF OP interactive surfaces: page thumbnails (organize/rotate) and page editor (edit/sign/redact/crop/forms) */
'use strict';

/* ================= Thumbs ================= */
/* items: [{src, page, rot, blank, w, h}] where src indexes jsDocs */
const Thumbs = {
  async mount(host, { docs, items, buttons = ['left', 'right', 'rotl', 'rotr', 'dup', 'blank', 'del'], selectable = false, onChange }) {
    host.innerHTML = '';
    const grid = document.createElement('div'); grid.className = 'thumbs'; host.appendChild(grid);
    const cache = new Map();
    let dragFrom = null;
    const B = {
      left: ['←', 'Move left'], right: ['→', 'Move right'], rotl: ['↺', 'Rotate left'], rotr: ['↻', 'Rotate right'],
      dup: ['⧉', 'Duplicate'], blank: ['+', 'Insert blank page after'], del: ['×', 'Delete'],
    };
    async function thumb(it) {
      if (it.blank) { const d = document.createElement('div'); d.className = 'blank'; return d; }
      const k = it.src + ':' + it.page;
      if (!cache.has(k)) cache.set(k, renderThumb(docs[it.src], it.page, 110));
      const src = await cache.get(k);
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
      return c;
    }
    async function draw() {
      grid.innerHTML = '';
      items.forEach((it, i) => {
        const card = document.createElement('div'); card.className = 'th1' + (it.sel ? ' sel' : ''); card.draggable = true; card.dataset.i = i;
        card.innerHTML = `<div class="tv" style="display:grid;place-items:center;height:150px;width:100%"></div><span>${it.blank ? 'Blank' : (docs.length > 1 ? 'File ' + (it.src + 1) + ' · p' : 'Page ') + it.page}</span><div class="tb">${buttons.map(b => `<button type="button" class="ib" data-b="${b}" title="${B[b][1]}" aria-label="${B[b][1]}">${B[b][0]}</button>`).join('')}</div>`;
        grid.appendChild(card);
        thumb(it).then(el => { el.style.transform = `rotate(${it.rot}deg)`; el.style.transition = 'transform .2s'; card.querySelector('.tv').appendChild(el); });
      });
      onChange && onChange(items);
    }
    grid.addEventListener('click', e => {
      const card = e.target.closest('.th1'); if (!card) return;
      const i = +card.dataset.i; const b = e.target.closest('button')?.dataset.b;
      if (!b) { if (selectable) { items[i].sel = !items[i].sel; card.classList.toggle('sel', items[i].sel); onChange && onChange(items); } return; }
      if (b === 'left' && i > 0) [items[i - 1], items[i]] = [items[i], items[i - 1]];
      if (b === 'right' && i < items.length - 1) [items[i + 1], items[i]] = [items[i], items[i + 1]];
      if (b === 'rotl' || b === 'rotr') {
        items[i].rot = (items[i].rot + (b === 'rotr' ? 90 : 270)) % 360;
        const el = card.querySelector('.tv > *'); if (el) el.style.transform = `rotate(${items[i].rot}deg)`;
        onChange && onChange(items); return;
      }
      if (b === 'dup') items.splice(i + 1, 0, { ...items[i], sel: false });
      if (b === 'blank') items.splice(i + 1, 0, { blank: true, rot: 0, w: items[i].w, h: items[i].h, src: items[i].src });
      if (b === 'del') items.splice(i, 1);
      draw();
    });
    grid.addEventListener('dragstart', e => { const c = e.target.closest('.th1'); if (!c) return; dragFrom = +c.dataset.i; c.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
    grid.addEventListener('dragend', e => { e.target.closest('.th1')?.classList.remove('drag'); });
    grid.addEventListener('dragover', e => e.preventDefault());
    grid.addEventListener('drop', e => {
      e.preventDefault(); const c = e.target.closest('.th1'); if (!c || dragFrom == null) return;
      const to = +c.dataset.i; const [m] = items.splice(dragFrom, 1); items.splice(to, 0, m); dragFrom = null; draw();
    });
    await draw();
    return { redraw: draw, items };
  },
};

/** build a PDF from thumb items: [{src,page,rot,blank}] using pdf-lib docs aligned with src */
async function buildFromItems(libDocs, items) {
  const { PDFDocument, degrees } = PDFLib;
  const out = await PDFDocument.create();
  for (const it of items) {
    if (it.blank) { out.addPage([it.w || 595.28, it.h || 841.89]); continue; }
    const [p] = await out.copyPages(libDocs[it.src], [it.page - 1]);
    if (it.rot) p.setRotation(degrees((p.getRotation().angle + it.rot) % 360));
    out.addPage(p);
  }
  return out;
}

/* ================= PageStage: page editor with overlay items ================= */
const PageStage = {
  /* opts: {doc (pdf.js), host, modes:[...], state, toolbar:fn(host), onSelect, single:bool, pages:[nums]} */
  async mount(opts) {
    const { doc, host, state } = opts;
    state.items = state.items || [];
    state.vps = {};
    state.mode = state.mode || opts.modes[0];
    state.style = state.style || { color: '#14161a', size: 16, font: 'Helvetica', stroke: 2, fill: 'none' };
    host.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'toolbar'; host.appendChild(bar);
    const pagesEl = document.createElement('div'); pagesEl.className = 'pages'; host.appendChild(pagesEl);
    const S = this; S.state = state; S.host = host; S.opts = opts; S.pagesEl = pagesEl; S.doc = doc;
    opts.toolbar && opts.toolbar(bar, S);
    const avail = Math.min(860, (pagesEl.clientWidth || host.clientWidth || 800) - 36);
    const nums = opts.pages || [...Array(doc.numPages).keys()].map(i => i + 1);
    S.k = {};
    for (const n of nums) {
      const page = await doc.getPage(n);
      const vp = page.getViewport({ scale: 1, rotation: page.rotate });
      state.vps[n] = vp;
      const k = avail / vp.width; S.k[n] = k;
      const pg = document.createElement('div'); pg.className = 'pg'; pg.dataset.p = n;
      pg.style.width = vp.width * k + 'px'; pg.style.height = vp.height * k + 'px';
      pg.innerHTML = `<div class="ov"></div><span class="pnum">${n}</span>`;
      pagesEl.appendChild(pg);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      renderPage(doc, n, k * dpr).then(c => pg.insertBefore(c, pg.firstChild));
      S.bindPage(pg, n);
    }
    S.redraw();
    if (!S._keys) {
      S._keys = true;
      document.addEventListener('keydown', e => {
        if (!S.host || !S.host.isConnected) return;
        if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel && !e.target.isContentEditable && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { S.remove(S.sel); e.preventDefault(); }
        if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.target.isContentEditable && !/INPUT|TEXTAREA/.test(e.target.tagName)) { S.undo(); e.preventDefault(); }
      });
    }
    return S;
  },
  _hist: [],
  snap() { this._hist.push(JSON.stringify(this.state.items)); if (this._hist.length > 60) this._hist.shift(); },
  undo() { const h = this._hist.pop(); if (h != null) { this.state.items = JSON.parse(h); this.sel = null; this.redraw(); } },
  remove(id) { this.snap(); this.state.items = this.state.items.filter(i => i.id !== id); this.sel = null; this.redraw(); },
  add(it) { this.snap(); it.id = it.id || 'i' + Math.random().toString(36).slice(2, 9); if (this.opts.single) this.state.items = this.state.items.filter(i => i.type !== it.type); this.state.items.push(it); this.sel = it.id; this.redraw(); this.opts.onChange && this.opts.onChange(this.state.items); return it; },
  find(id) { return this.state.items.find(i => i.id === id); },
  setMode(m) { this.state.mode = m; this.host.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m)); this.pagesEl.style.cursor = m === 'select' ? 'default' : 'crosshair'; },
  bindPage(pg, n) {
    const S = this; const ov = pg.querySelector('.ov');
    const pt = e => { const r = ov.getBoundingClientRect(); return [(e.clientX - r.left) / S.k[n], (e.clientY - r.top) / S.k[n]]; };
    ov.addEventListener('pointerdown', e => {
      if (e.target.closest('.it')) return;
      const m = S.state.mode; const st = S.state.style; const [x, y] = pt(e);
      S.sel = null;
      if (m === 'select') { S.redraw(); return; }
      if (m === 'text') {
        e.preventDefault();
        const it = S.add({ type: 'text', page: n, x, y: y - st.size * 0.6, w: 10, h: st.size * 1.2, text: '', size: st.size, color: st.color, font: st.font, bold: st.bold });
        S.setMode('select'); setTimeout(() => S.editText(it.id), 30); return;
      }
      if (m === 'image' || m === 'stamp') {
        const p = S.state.pending; if (!p) { toast('Create a signature or choose an image first.'); return; }
        const w = p.w || 160, h = w / p.ratio;
        S.add({ type: 'image', page: n, x: x - w / 2, y: y - h / 2, w, h, src: p.src, ratio: p.ratio });
        if (!S.state.keepPlacing) S.setMode('select');
        return;
      }
      if (m === 'textstamp') {
        const p = S.state.pendingText; if (!p) return;
        S.add({ type: 'text', page: n, x, y: y - p.size * 0.6, w: 10, h: p.size * 1.2, text: p.text, size: p.size, color: p.color || st.color, font: p.font || st.font });
        S.setMode('select'); return;
      }
      ov.setPointerCapture(e.pointerId);
      const draft = { type: m, page: n, x, y, w: 0, h: 0, color: st.color, stroke: st.stroke, fill: st.fill };
      if (m === 'draw') draft.pts = [[x, y]];
      if (m === 'line') draft.pts = [[x, y], [x, y]];
      if (m.startsWith('field')) { draft.type = 'field'; draft.ftype = m.slice(6) || 'text'; }
      const ghost = document.createElement('div'); ghost.className = 'it sel ' + draft.type; ov.appendChild(ghost);
      const move = ev => {
        const [x2, y2] = pt(ev);
        if (m === 'draw') draft.pts.push([x2, y2]);
        else if (m === 'line') draft.pts[1] = [x2, y2];
        else { draft.x = Math.min(x, x2); draft.y = Math.min(y, y2); draft.w = Math.abs(x2 - x); draft.h = Math.abs(y2 - y); }
        if (draft.pts) bbox(draft);
        S.paint(ghost, draft, n);
      };
      const up = () => {
        ov.removeEventListener('pointermove', move); ov.removeEventListener('pointerup', up); ghost.remove();
        if (draft.type === 'field' && draft.w < 6) { const d = { text: [150, 22], check: [14, 14], radio: [14, 14], dropdown: [150, 22], sig: [180, 50] }[draft.ftype] || [150, 22]; draft.x -= d[0] / 2; draft.y -= d[1] / 2; draft.w = d[0]; draft.h = d[1]; }
        if ((draft.pts && draft.pts.length > 1 && (draft.w > 2 || draft.h > 2)) || (!draft.pts && draft.w > 3 && draft.h > 3)) {
          if (draft.type === 'field') draft.name = (draft.ftype === 'check' ? 'check_' : draft.ftype === 'radio' ? 'choice_' : 'field_') + (S.state.items.filter(i => i.type === 'field').length + 1);
          S.add(draft);
        }
      };
      ov.addEventListener('pointermove', move); ov.addEventListener('pointerup', up);
    });
  },
  editText(id) {
    const el = this.pagesEl.querySelector(`[data-id="${id}"] .tx`); if (!el) return;
    const it = this.find(id);
    el.contentEditable = 'true'; el.parentElement.classList.add('editing'); el.focus();
    const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    el.onblur = () => {
      el.contentEditable = 'false'; it.text = el.innerText.replace(/\n$/, '');
      if (!it.text.trim()) this.remove(id); else { this.measure(it); this.redraw(); }
    };
    el.onkeydown = e => { if (e.key === 'Escape') el.blur(); e.stopPropagation(); };
  },
  measure(it) {
    const c = this._mc || (this._mc = document.createElement('canvas').getContext('2d'));
    c.font = `${it.bold ? 'bold ' : ''}${it.size}px ${cssFont(it.font)}`;
    const lines = String(it.text).split('\n');
    it.w = Math.max(10, ...lines.map(l => c.measureText(l).width)) + 2; it.h = it.size * 1.2 * lines.length;
  },
  redraw() {
    const S = this;
    for (const pg of S.pagesEl.querySelectorAll('.pg')) {
      const n = +pg.dataset.p, ov = pg.querySelector('.ov');
      ov.querySelectorAll('.it').forEach(e => e.remove());
      for (const it of S.state.items.filter(i => i.page === n)) {
        const el = document.createElement('div'); el.className = 'it ' + it.type + (S.sel === it.id ? ' sel' : ''); el.dataset.id = it.id;
        S.paint(el, it, n);
        el.insertAdjacentHTML('beforeend', '<span class="h"></span><button class="x" type="button" aria-label="Delete">×</button>');
        ov.appendChild(el); S.bindItem(el, it, n);
      }
    }
    S.opts.onSelect && S.opts.onSelect(S.sel && S.find(S.sel));
  },
  paint(el, it, n) {
    const k = this.k[n];
    el.style.left = it.x * k + 'px'; el.style.top = it.y * k + 'px'; el.style.width = Math.max(it.w, 1) * k + 'px'; el.style.height = Math.max(it.h, 1) * k + 'px';
    const keep = [...el.querySelectorAll('.h,.x')];
    let inner = '';
    if (it.type === 'text') inner = `<div class="tx" style="font:${it.bold ? 'bold ' : ''}${it.size * k}px/1.2 ${cssFont(it.font)};color:${it.color};white-space:pre">${esc(it.text)}</div>`;
    else if (it.type === 'rect' || it.type === 'ellipse') {
      const sw = it.stroke * k;
      inner = `<svg viewBox="0 0 ${it.w * k} ${it.h * k}" preserveAspectRatio="none">${it.type === 'rect' ? `<rect x="${sw / 2}" y="${sw / 2}" width="${Math.max(0, it.w * k - sw)}" height="${Math.max(0, it.h * k - sw)}"` : `<ellipse cx="${it.w * k / 2}" cy="${it.h * k / 2}" rx="${Math.max(0, it.w * k / 2 - sw / 2)}" ry="${Math.max(0, it.h * k / 2 - sw / 2)}"`} fill="${it.fill === 'none' ? 'none' : it.fill}" stroke="${it.color}" stroke-width="${sw}"/></svg>`;
    } else if (it.type === 'draw' || it.type === 'line') {
      inner = `<svg viewBox="0 0 ${Math.max(it.w, 1) * k} ${Math.max(it.h, 1) * k}" style="overflow:visible"><polyline points="${it.pts.map(([px, py]) => ((px - it.x) * k).toFixed(1) + ',' + ((py - it.y) * k).toFixed(1)).join(' ')}" fill="none" stroke="${it.color}" stroke-width="${it.stroke * k}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    } else if (it.type === 'image') inner = `<img src="${it.src}" alt="">`;
    else if (it.type === 'field') inner = esc({ text: 'Text', check: '☐', radio: '◯', dropdown: '▾ List', sig: 'Signature' }[it.ftype] + ' · ' + (it.name || ''));
    el.innerHTML = inner; keep.forEach(x => el.appendChild(x));
  },
  bindItem(el, it, n) {
    const S = this;
    el.querySelector('.x').onclick = e => { e.stopPropagation(); S.remove(it.id); };
    if (it.type === 'text') el.ondblclick = () => S.editText(it.id);
    el.addEventListener('pointerdown', e => {
      if (e.target.classList.contains('x') || e.target.isContentEditable) return;
      e.preventDefault(); e.stopPropagation();
      if (S.sel !== it.id) { S.sel = it.id; S.pagesEl.querySelectorAll('.it.sel').forEach(x => x.classList.remove('sel')); el.classList.add('sel'); S.opts.onSelect && S.opts.onSelect(it); }
      const resize = e.target.classList.contains('h');
      const k = S.k[n]; const sx = e.clientX, sy = e.clientY; const o = JSON.parse(JSON.stringify(it)); let moved = false;
      el.setPointerCapture(e.pointerId);
      const mv = ev => {
        const dx = (ev.clientX - sx) / k, dy = (ev.clientY - sy) / k;
        if (!moved && Math.abs(dx) + Math.abs(dy) > 1) { moved = true; S.snap(); }
        if (!moved) return;
        if (resize) {
          let w = Math.max(6, o.w + dx), h = Math.max(6, o.h + dy);
          if (it.type === 'image' || it.type === 'text') { h = w * o.h / o.w; }
          if (it.type === 'text') { it.size = o.size * w / o.w; }
          if (it.pts) it.pts = o.pts.map(([px, py]) => [o.x + (px - o.x) * w / Math.max(o.w, 1), o.y + (py - o.y) * h / Math.max(o.h, 1)]);
          it.w = w; it.h = h;
        } else {
          it.x = o.x + dx; it.y = o.y + dy;
          if (it.pts) it.pts = o.pts.map(([px, py]) => [px + dx, py + dy]);
        }
        S.paint(el, it, n);
      };
      const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); if (moved) S.opts.onChange && S.opts.onChange(S.state.items); };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
    });
  },
};
function bbox(d) {
  const xs = d.pts.map(p => p[0]), ys = d.pts.map(p => p[1]);
  d.x = Math.min(...xs); d.y = Math.min(...ys); d.w = Math.max(...xs) - d.x; d.h = Math.max(...ys) - d.y;
}
function cssFont(f) { return f === 'Times' ? '"Times New Roman",Times,serif' : f === 'Courier' ? '"Courier New",Courier,monospace' : 'Helvetica,Arial,sans-serif'; }

/* ---- apply overlay items to pdf-lib doc. vps: {pageNum: pdf.js viewport at scale 1} ---- */
const WINANSI_OK = s => /^[\x20-\x7E\xA0-\xFF\n\r\t€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]*$/.test(s);
async function applyItems(pdf, items, vps, { skip = [] } = {}) {
  const { StandardFonts, degrees, rgb } = PDFLib;
  const fonts = {};
  const font = async (f, bold) => {
    const name = { Helvetica: bold ? 'HelveticaBold' : 'Helvetica', Times: bold ? 'TimesRomanBold' : 'TimesRoman', Courier: bold ? 'CourierBold' : 'Courier' }[f || 'Helvetica'];
    return fonts[name] || (fonts[name] = await pdf.embedFont(StandardFonts[name]));
  };
  const imgs = {};
  for (const it of items) {
    if (skip.includes(it.type)) continue;
    const page = pdf.getPage(it.page - 1); const vp = vps[it.page];
    const rot = page.getRotation().angle % 360;
    const P = (x, y) => vp.convertToPdfPoint(x, y);
    const [bx, by] = P(it.x, it.y + it.h); // bottom-left in display → pdf
    if (it.type === 'text') {
      const lines = String(it.text).split('\n');
      if (WINANSI_OK(it.text)) {
        const f = await font(it.font, it.bold);
        lines.forEach((l, i) => {
          const [tx, ty] = P(it.x, it.y + it.size * (0.93 + i * 1.2));
          page.drawText(l, { x: tx, y: ty, size: it.size, font: f, color: rgbOf(it.color), rotate: degrees(rot) });
        });
      } else {
        // non-Latin text: rasterise at high resolution so any script works
        const sc = 4, c = document.createElement('canvas'); c.width = Math.ceil(it.w * sc); c.height = Math.ceil(it.h * sc);
        const x = c.getContext('2d'); x.scale(sc, sc); x.fillStyle = it.color; x.font = `${it.bold ? 'bold ' : ''}${it.size}px ${cssFont(it.font)}`; x.textBaseline = 'top';
        lines.forEach((l, i) => x.fillText(l, 0, i * it.size * 1.2 + it.size * 0.1));
        const im = await pdf.embedPng(await canvasBytes(c, 'image/png'));
        page.drawImage(im, { x: bx, y: by, width: it.w, height: it.h, rotate: degrees(rot) });
      }
    } else if (it.type === 'rect' || it.type === 'whiteout') {
      const o = { x: bx, y: by, width: it.w, height: it.h, rotate: degrees(rot) };
      if (it.type === 'whiteout') page.drawRectangle({ ...o, color: rgb(1, 1, 1) });
      else page.drawRectangle({ ...o, borderColor: rgbOf(it.color), borderWidth: it.stroke, color: it.fill !== 'none' ? rgbOf(it.fill) : undefined });
    } else if (it.type === 'ellipse') {
      const [cx, cy] = P(it.x + it.w / 2, it.y + it.h / 2);
      page.drawEllipse({ x: cx, y: cy, xScale: it.w / 2, yScale: it.h / 2, rotate: degrees(rot), borderColor: rgbOf(it.color), borderWidth: it.stroke, color: it.fill !== 'none' ? rgbOf(it.fill) : undefined });
    } else if (it.type === 'draw' || it.type === 'line') {
      const d = it.pts.map(([px, py], i) => { const [qx, qy] = P(px, py); return (i ? 'L' : 'M') + qx.toFixed(2) + ',' + (-qy).toFixed(2); }).join(' ');
      page.drawSvgPath(d, { x: 0, y: 0, borderColor: rgbOf(it.color), borderWidth: it.stroke, borderLineCap: 1 });
    } else if (it.type === 'image') {
      let im = imgs[it.src];
      if (!im) { const b = await (await fetch(it.src)).arrayBuffer(); im = imgs[it.src] = /^data:image\/png/.test(it.src) ? await pdf.embedPng(b) : await pdf.embedJpg(b); }
      page.drawImage(im, { x: bx, y: by, width: it.w, height: it.h, rotate: degrees(rot) });
    }
  }
}
/** pdf rect [x,y,w,h] in user space for a display box */
function itemPdfRect(it, vp) {
  const [x1, y1] = vp.convertToPdfPoint(it.x, it.y), [x2, y2] = vp.convertToPdfPoint(it.x + it.w, it.y + it.h);
  return [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)];
}

/* ---- signature pad ---- */
function signaturePad(canvas, color = '#14161a') {
  const x = canvas.getContext('2d'); let drawing = false, last = null, dirty = false;
  const fit = () => { const r = canvas.getBoundingClientRect(); canvas.width = r.width * 2; canvas.height = r.height * 2; x.setTransform(2, 0, 0, 2, 0, 0); x.lineWidth = 2.4; x.lineCap = x.lineJoin = 'round'; };
  fit();
  const p = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.onpointerdown = e => { drawing = true; last = p(e); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (!drawing) return; const q = p(e); x.strokeStyle = pad.color; x.beginPath(); x.moveTo(...last); x.lineTo(...q); x.stroke(); last = q; dirty = true; };
  canvas.onpointerup = () => { drawing = false; };
  const pad = {
    color,
    clear() { x.clearRect(0, 0, canvas.width, canvas.height); dirty = false; },
    empty: () => !dirty,
    /** trimmed PNG data URL + aspect ratio */
    export() {
      const d = x.getImageData(0, 0, canvas.width, canvas.height).data; let a = canvas.width, b = canvas.height, c = 0, e = 0;
      for (let yy = 0; yy < canvas.height; yy++) for (let xx = 0; xx < canvas.width; xx++) if (d[(yy * canvas.width + xx) * 4 + 3] > 10) { a = Math.min(a, xx); c = Math.max(c, xx); b = Math.min(b, yy); e = Math.max(e, yy); }
      if (c <= a) return null;
      const o = document.createElement('canvas'); o.width = c - a + 8; o.height = e - b + 8; o.getContext('2d').drawImage(canvas, a - 4, b - 4, o.width, o.height, 0, 0, o.width, o.height);
      return { src: o.toDataURL('image/png'), ratio: o.width / o.height };
    },
  };
  return pad;
}
function textToSignature(text, font, color) {
  const c = document.createElement('canvas'); const x = c.getContext('2d'); const sz = 120;
  x.font = `${sz}px ${font}`; const w = Math.ceil(x.measureText(text).width) + 40;
  c.width = w; c.height = sz * 1.5; x.font = `${sz}px ${font}`; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(text, 20, c.height / 2);
  return { src: c.toDataURL('image/png'), ratio: c.width / c.height };
}
