/* PDF OP tools part 2: conversions to and from PDF, OCR, Markdown */
'use strict';

const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792], legal: [612, 1008], a3: [841.89, 1190.55], a5: [419.53, 595.28] };
const pageSizeField = { k: 'size', label: 'Page size', type: 'select', def: 'a4', options: [['a4', 'A4'], ['letter', 'US Letter'], ['legal', 'US Legal'], ['a3', 'A3'], ['a5', 'A5']] };
const orientField = { k: 'orient', label: 'Orientation', type: 'select', def: 'portrait', options: [['portrait', 'Portrait'], ['landscape', 'Landscape']] };
const marginField = { k: 'margin', label: 'Margin', type: 'select', def: '36', options: [['0', 'None'], ['20', 'Small'], ['36', 'Normal'], ['56', 'Large']] };
function pageDims(o) { let [w, h] = PAGE_SIZES[o.size || 'a4']; if (o.orient === 'landscape') [w, h] = [h, w]; return [w, h]; }

/* ---------- sanitize HTML into an inert string ---------- */
function sanitizeHtml(html, baseUrl) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,iframe,object,embed,frame,frameset,meta[http-equiv],link[rel=import],form button[type=submit],noscript').forEach(e => e.remove());
  doc.querySelectorAll('*').forEach(el => {
    for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name)) el.removeAttribute(a.name);
      else if (/^(href|src|xlink:href|action|formaction)$/i.test(a.name) && /^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name);
    }
  });
  if (baseUrl) { const b = doc.createElement('base'); b.href = baseUrl; doc.head.prepend(b); }
  return '<!DOCTYPE html>' + doc.documentElement.outerHTML;
}

/* ---------- render HTML into paged PDF (html2canvas per chunk, smart page breaks, invisible text layer) ---------- */
async function htmlToPdf(html, o, progress, { width, css = '' } = {}) {
  await need('pdflib', 'html2canvas');
  const [PW, PH] = pageDims(o); const m = +(o.margin ?? 36);
  const cw = PW - 2 * m, ch = PH - 2 * m;
  const W = Math.round(width || cw * 96 / 72);
  const ifr = document.createElement('iframe');
  ifr.setAttribute('sandbox', 'allow-same-origin');
  ifr.style.cssText = `position:fixed;left:-20000px;top:0;width:${W}px;height:10px;border:0;background:#fff`;
  document.body.appendChild(ifr);
  try {
    await new Promise(r => { ifr.onload = r; ifr.srcdoc = html.replace(/<head[^>]*>/i, m0 => m0 + `<style>html,body{margin:0;background:#fff}body{width:${W}px;overflow:hidden}${css}</style>`); });
    const d = ifr.contentDocument; const body = d.body;
    await Promise.all([...d.images].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
    if (d.fonts) await d.fonts.ready;
    let fullW = Math.max(W, body.scrollWidth);
    if (fullW > W) { body.style.width = fullW + 'px'; ifr.style.width = fullW + 'px'; }
    const total = Math.max(body.scrollHeight, d.documentElement.scrollHeight);
    ifr.style.height = total + 'px';
    await tick();
    const pxPerPt = fullW / cw; const pageH = ch * pxPerPt;
    // page breaks that avoid cutting blocks
    const blocks = [...d.querySelectorAll('p,li,tr,h1,h2,h3,h4,h5,h6,img,pre,blockquote,figure,hr,dt,dd,caption,.keep')].map(e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }).filter(([t, b]) => b - t > 0 && b - t < pageH);
    const forced = [...d.querySelectorAll('.pagebreak,[style*="page-break-before"],[style*="break-before"]')].map(e => e.getBoundingClientRect().top).filter(y => y > 1);
    const pages = []; let start = 0;
    while (start < total - 2) {
      let end = Math.min(total, start + pageH);
      const f = forced.find(y => y > start + 4 && y < end); if (f) end = f;
      else if (end < total) { const cut = blocks.filter(([t, b]) => t < end && b > end && t > start + pageH * 0.3).map(([t]) => t); if (cut.length) end = Math.min(...cut); }
      if (end - start > 24 || !pages.length) pages.push([start, end]); start = end;
    }
    // collect words for the text layer
    const words = [];
    const tw = d.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const rg = d.createRange();
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const s = n.nodeValue; if (!s.trim()) continue;
      const st = d.defaultView.getComputedStyle(n.parentElement); if (st.visibility === 'hidden' || st.display === 'none') continue;
      const re = /\S+/g; let mm;
      while ((mm = re.exec(s))) { rg.setStart(n, mm.index); rg.setEnd(n, mm.index + mm[0].length); const r = rg.getBoundingClientRect(); if (r.width && r.height) words.push({ t: mm[0], x: r.left, y: r.top, w: r.width, h: r.height }); }
      if (words.length > 60000) break;
    }
    const pdf = await PDFLib.PDFDocument.create(); const font = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
    const scale = 2; const maxChunk = 12000 / scale;
    let i = 0;
    while (i < pages.length) {
      let j = i; while (j + 1 < pages.length && pages[j + 1][1] - pages[i][0] <= maxChunk) j++;
      const y0 = pages[i][0], y1 = pages[j][1];
      progress && progress(i / pages.length, `Rendering page ${i + 1} of ${pages.length}`);
      const canvas = await html2canvas(body, { scale, backgroundColor: '#ffffff', useCORS: true, logging: false, x: 0, y: y0, width: fullW, height: Math.ceil(y1 - y0), windowWidth: fullW, windowHeight: total, scrollX: 0, scrollY: 0 });
      for (let k = i; k <= j; k++) {
        const [a, b] = pages[k]; const sh = Math.max(1, Math.round((b - a) * scale));
        const c = document.createElement('canvas'); c.width = canvas.width; c.height = Math.round(pageH * scale);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, Math.round((a - y0) * scale), canvas.width, sh, 0, 0, canvas.width, sh);
        const im = await pdf.embedJpg(await canvasBytes(c, 'image/jpeg', 0.9));
        const p = pdf.addPage([PW, PH]); p.drawImage(im, { x: m, y: m, width: cw, height: ch });
        for (const w of words) {
          if (w.y < a || w.y + w.h > b + 1) continue;
          const t = w.t.replace(/[^\x20-\x7E\xA0-\xFF]/g, ''); if (!t) continue;
          const size = Math.max(1, w.h / pxPerPt * 0.78); const wid = font.widthOfTextAtSize(t, size);
          p.drawText(t, { x: m + w.x / pxPerPt, y: PH - m - (w.y - a + w.h * 0.8) / pxPerPt, size: wid > 0 ? Math.min(size * (w.w / pxPerPt) / wid, size * 1.4) : size, font, opacity: 0 });
        }
      }
      i = j + 1;
    }
    if (!pages.length) pdf.addPage([PW, PH]);
    return pdf.save();
  } finally { ifr.remove(); }
}
const DOC_CSS = 'body{font:11pt/1.5 Calibri,Carlito,"Segoe UI",Arial,sans-serif;color:#111;padding:0}h1{font-size:20pt}h2{font-size:16pt}h3{font-size:13pt}img{max-width:100%;height:auto}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #999;padding:4px 6px;vertical-align:top}p{margin:0 0 8pt}';

/* ================= TO PDF ================= */
defTool({
  id: 'word-to-pdf', name: 'Word to PDF', cat: 'to', multiple: true, accept: '.docx', keys: 'doc docx word',
  desc: 'Make DOCX files easy to read by converting them to PDF.',
  fields: [pageSizeField, orientField, marginField],
  note: 'Converts .docx files (Word 2007 and later). Layout is rebuilt from the document’s structure, so complex page designs may shift slightly. Text stays searchable.',
  async run(ctx) {
    await need('mammoth'); const outs = [];
    for (let i = 0; i < ctx.files.length; i++) {
      const f = ctx.files[i]; ctx.progress(i / ctx.files.length, 'Reading ' + f.name);
      const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
      const html = sanitizeHtml(`<html><head></head><body>${r.value}</body></html>`);
      outs.push(outFile(baseName(f.name) + '.pdf', await htmlToPdf(html, ctx.opts, (p, m) => ctx.progress((i + p) / ctx.files.length, m), { css: DOC_CSS })));
    }
    return outs;
  },
});

defTool({
  id: 'excel-to-pdf', name: 'Excel to PDF', cat: 'to', multiple: true, accept: '.xlsx,.xls,.xlsm,.ods,.csv', keys: 'xls xlsx spreadsheet sheet csv',
  desc: 'Make Excel spreadsheets easy to read by converting them to PDF.',
  fields: [pageSizeField, { ...orientField, def: 'landscape' }, { ...marginField, def: '20' }, { k: 'grid', label: 'Show gridlines', type: 'check', def: true }, { k: 'names', label: 'Print sheet names as headings', type: 'check', def: true }],
  note: 'Each worksheet starts on a new page. Wide sheets are scaled to fit the page width.',
  async run(ctx) {
    await need('xlsx'); const outs = [];
    for (let i = 0; i < ctx.files.length; i++) {
      const f = ctx.files[i]; ctx.progress(i / ctx.files.length, 'Reading ' + f.name);
      const wb = XLSX.read(new Uint8Array(await f.arrayBuffer()), { type: 'array', cellDates: true });
      let body = '';
      wb.SheetNames.forEach((n, k) => {
        const ws = wb.Sheets[n]; if (!ws['!ref']) return;
        const t = XLSX.utils.sheet_to_html(ws, { header: '', footer: '' }).replace(/<\/?(html|head|body)[^>]*>/gi, '').replace(/<meta[^>]*>|<title>.*?<\/title>/gi, '');
        body += `<section class="${k ? 'pagebreak' : ''}">${ctx.opts.names ? `<h2>${esc(n)}</h2>` : ''}${t}</section>`;
      });
      const css = `body{font:9pt/1.3 Calibri,Carlito,Arial,sans-serif;color:#111;width:max-content;min-width:100%}h2{font-size:12pt;margin:0 0 6px}table{border-collapse:collapse}td{padding:2px 6px;white-space:nowrap;${ctx.opts.grid ? 'border:1px solid #c8c8c8;' : ''}}td[t=n]{text-align:right}section{padding-bottom:10px}`;
      const html = sanitizeHtml(`<html><head></head><body>${body}</body></html>`);
      outs.push(outFile(baseName(f.name) + '.pdf', await htmlToPdf(html, ctx.opts, (p, m) => ctx.progress((i + p) / ctx.files.length, m), { css })));
    }
    return outs;
  },
});

defTool({
  id: 'html-to-pdf', name: 'HTML to PDF', cat: 'to', noFiles: true, keys: 'web page url website',
  desc: 'Convert web pages or HTML code to PDF.',
  fields: [
    { k: 'src', label: 'Source', type: 'select', def: 'code', options: [['code', 'Paste HTML code'], ['url', 'Web address (URL)'], ['file', 'HTML file']] },
    { k: 'html', label: 'HTML', type: 'textarea', def: '<h1>Quarterly update</h1>\n<p>Revenue grew <b>12%</b> on the prior quarter.</p>\n<ul><li>North: 41%</li><li>South: 33%</li><li>West: 26%</li></ul>', show: v => v.src === 'code' },
    { k: 'url', label: 'URL', type: 'url', def: '', placeholder: 'https://example.com', show: v => v.src === 'url', help: 'Many sites block other pages from reading them. If that happens, open the page, view its source and paste it as code.' },
    { k: 'file', label: 'HTML file', type: 'file', accept: '.html,.htm', show: v => v.src === 'file' },
    { k: 'width', label: 'Viewport width (px)', type: 'number', def: 1024, min: 320, max: 2400 },
    pageSizeField, orientField, { ...marginField, def: '20' },
  ],
  runLabel: 'Convert to PDF',
  async run(ctx) {
    const o = ctx.opts; let html, base, name = 'webpage';
    if (o.src === 'url') {
      if (!/^https?:\/\//i.test(o.url)) throw new Error('Enter a full web address starting with https://');
      ctx.progress(0.05, 'Fetching page…');
      try { const r = await fetch(o.url); if (!r.ok) throw new Error(r.status); html = await r.text(); }
      catch (e) { throw new Error('This site does not allow its page to be read from another website (or it is unreachable). Paste its HTML code instead.'); }
      base = o.url; name = new URL(o.url).hostname.replace(/^www\./, '');
    } else if (o.src === 'file') { if (!o.file) throw new Error('Choose an HTML file.'); html = await o.file.text(); name = baseName(o.file.name); }
    else { html = o.html; if (!html.trim()) throw new Error('Paste some HTML first.'); if (!/<html/i.test(html)) html = `<html><head></head><body style="font:16px/1.5 system-ui,sans-serif;padding:24px">${html}</body></html>`; }
    return [outFile(name + '.pdf', await htmlToPdf(sanitizeHtml(html, base), o, ctx.progress, { width: o.width }))];
  },
});

/* ---------- PowerPoint → PDF ---------- */
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main', NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main', NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
async function pptxToPdf(file, progress) {
  await need('jszip', 'pdflib');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xml = async p => { const f = zip.file(p); return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null; };
  const rels = async p => { const dir = p.replace(/[^/]+$/, ''); const rp = dir + '_rels/' + p.split('/').pop() + '.rels'; const d = await xml(rp); const m = {}; if (d) for (const r of d.getElementsByTagName('Relationship')) { let t = r.getAttribute('Target'); if (r.getAttribute('TargetMode') !== 'External') t = new URL(t, 'http://x/' + dir).pathname.slice(1); m[r.getAttribute('Id')] = { t, type: r.getAttribute('Type') }; } return m; };
  const pres = await xml('ppt/presentation.xml'); if (!pres) throw new Error('This does not look like a .pptx presentation.');
  const sz = pres.getElementsByTagNameNS(NS_P, 'sldSz')[0]; const SW = +sz.getAttribute('cx'), SH = +sz.getAttribute('cy');
  const prels = await rels('ppt/presentation.xml');
  const ids = [...pres.getElementsByTagNameNS(NS_P, 'sldId')].map(e => prels[e.getAttributeNS(NS_R, 'id')]?.t).filter(Boolean);
  const DPI = 144, px = e => e / 914400 * DPI, pt = e => e / 12700;
  const pdf = await PDFLib.PDFDocument.create(); const font = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
  const themeCache = {};
  const kids = (el, ns, name) => [...el.children].filter(c => c.localName === name && (!ns || c.namespaceURI === ns));
  const kid = (el, name) => el && [...el.children].find(c => c.localName === name);
  const deep = (el, name) => el && el.getElementsByTagNameNS(NS_A, name)[0];
  for (let si = 0; si < ids.length; si++) {
    progress && progress(si / ids.length, `Slide ${si + 1} of ${ids.length}`);
    const sp = ids[si]; const sd = await xml(sp); if (!sd) continue; const srels = await rels(sp);
    const layoutP = Object.values(srels).find(r => /slideLayout/.test(r.type))?.t; const ld = layoutP && await xml(layoutP); const lrels = layoutP ? await rels(layoutP) : {};
    const masterP = Object.values(lrels).find(r => /slideMaster/.test(r.type))?.t; const md = masterP && await xml(masterP); const mrels = masterP ? await rels(masterP) : {};
    const themeP = Object.values(mrels).find(r => /theme/.test(r.type))?.t;
    if (themeP && !themeCache[themeP]) { const td = await xml(themeP); const cs = {}; const scheme = td && td.getElementsByTagNameNS(NS_A, 'clrScheme')[0]; if (scheme) for (const c of scheme.children) { const v = c.firstElementChild; cs[c.localName] = '#' + (v.getAttribute('val') && v.localName === 'srgbClr' ? v.getAttribute('val') : (v.getAttribute('lastClr') || '000000')); } themeCache[themeP] = cs; }
    const theme = themeCache[themeP] || {};
    const color = el => {
      if (!el) return null; const s = kid(el, 'srgbClr'); if (s) return '#' + s.getAttribute('val');
      const sc = kid(el, 'schemeClr'); if (sc) { const v = sc.getAttribute('val'); const map = { tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2' }; return theme[map[v] || v] || null; }
      const sys = kid(el, 'sysClr'); if (sys) return '#' + (sys.getAttribute('lastClr') || '000000');
      return null;
    };
    const c = document.createElement('canvas'); c.width = Math.round(px(SW)); c.height = Math.round(px(SH));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    const textLayer = [];
    // background: slide → layout → master
    for (const d of [sd, ld, md]) { const bg = d && d.getElementsByTagNameNS(NS_P, 'bg')[0]; if (bg) { const f = bg.getElementsByTagNameNS(NS_A, 'solidFill')[0]; const col = color(f); if (col) { g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); } const blip = bg.getElementsByTagNameNS(NS_A, 'blip')[0]; if (blip) { const rr = (d === sd ? srels : d === ld ? lrels : mrels)[blip.getAttributeNS(NS_R, 'embed')]; if (rr) await drawPic(rr.t, 0, 0, c.width, c.height); } break; } }
    async function drawPic(path, x, y, w, h) {
      const f = zip.file(path); if (!f || /\.(emf|wmf|svg)$/i.test(path)) return;
      try { const b = await f.async('blob'); const bm = await createImageBitmap(b); g.drawImage(bm, x, y, w, h); } catch (_) { }
    }
    const phIndex = d => { const m = {}; if (!d) return m; for (const s of d.getElementsByTagNameNS(NS_P, 'sp')) { const ph = s.getElementsByTagNameNS(NS_P, 'ph')[0]; if (!ph) continue; const x = s.getElementsByTagNameNS(NS_A, 'xfrm')[0]; m['t:' + (ph.getAttribute('type') || 'body')] = m['t:' + (ph.getAttribute('type') || 'body')] || { x, s }; if (ph.getAttribute('idx')) m['i:' + ph.getAttribute('idx')] = { x, s }; } return m; };
    const lph = phIndex(ld), mph = phIndex(md);
    const findPh = ph => { const ty = ph.getAttribute('type') || 'body', idx = ph.getAttribute('idx'); for (const M of [lph, mph]) { const r = (idx && M['i:' + idx]) || M['t:' + ty] || (ty === 'ctrTitle' && M['t:title']) || (ty === 'subTitle' && M['t:body']); if (r && r.x) return r; } return null; };
    const geom = (xf, T) => { const off = kid(xf, 'off'), ext = kid(xf, 'ext'); const [x, y] = T(+off.getAttribute('x'), +off.getAttribute('y')); const [x2, y2] = T(+off.getAttribute('x') + +ext.getAttribute('cx'), +off.getAttribute('y') + +ext.getAttribute('cy')); return { x, y, w: x2 - x, h: y2 - y }; };
    async function walk(tree, T, scl) {
      for (const el of tree.children) {
        const ln = el.localName;
        if (ln === 'grpSp') {
          const xf = deep(kid(el, 'grpSpPr'), 'xfrm'); if (!xf) { await walk(el, T, scl); continue; }
          const off = kid(xf, 'off'), ext = kid(xf, 'ext'), co = kid(xf, 'chOff'), ce = kid(xf, 'chExt');
          const sx = +ext.getAttribute('cx') / (+ce.getAttribute('cx') || 1), sy = +ext.getAttribute('cy') / (+ce.getAttribute('cy') || 1);
          const T2 = (a, b) => T(+off.getAttribute('x') + (a - +co.getAttribute('x')) * sx, +off.getAttribute('y') + (b - +co.getAttribute('y')) * sy);
          await walk(el, T2, scl * sy); continue;
        }
        if (ln === 'pic') {
          const xf = deep(kid(el, 'spPr'), 'xfrm'); const blip = el.getElementsByTagNameNS(NS_A, 'blip')[0];
          if (xf && blip) { const r = geom(xf, T); const rr = srels[blip.getAttributeNS(NS_R, 'embed')]; if (rr) await drawPic(rr.t, r.x, r.y, r.w, r.h); }
          continue;
        }
        if (ln === 'graphicFrame') {
          const tbl = el.getElementsByTagNameNS(NS_A, 'tbl')[0]; const xf = kid(el, 'xfrm'); if (!tbl || !xf) continue;
          const r = geom(xf, T); const cols = [...tbl.getElementsByTagNameNS(NS_A, 'gridCol')].map(gc => px(+gc.getAttribute('w')));
          let yy = r.y;
          for (const tr of tbl.getElementsByTagNameNS(NS_A, 'tr')) {
            const rh = px(+tr.getAttribute('h')) || 30; let xx = r.x;
            [...tr.getElementsByTagNameNS(NS_A, 'tc')].forEach((tc, ci) => {
              const cwd = cols[ci] || 80; g.strokeStyle = '#999'; g.lineWidth = 1; g.strokeRect(xx, yy, cwd, rh);
              const tf = color(kid(kid(tc, 'tcPr') || tc, 'solidFill')); if (tf) { g.fillStyle = tf; g.fillRect(xx, yy, cwd, rh); g.strokeRect(xx, yy, cwd, rh); }
              const txt = [...tc.getElementsByTagNameNS(NS_A, 't')].map(t => t.textContent).join(' ');
              const fs = 14 * DPI / 72 * 0.75; g.fillStyle = '#111'; g.font = `${fs}px Calibri,Carlito,Arial,sans-serif`; g.textBaseline = 'top';
              g.fillText(txt, xx + 6, yy + 6, cwd - 12); textLayer.push({ t: txt, x: xx + 6, y: yy + 6, s: fs });
              xx += cwd;
            });
            yy += rh;
          }
          continue;
        }
        if (ln !== 'sp' && ln !== 'cxnSp') continue;
        const spPr = kid(el, 'spPr'); let xf = deep(spPr, 'xfrm'); const ph = el.getElementsByTagNameNS(NS_P, 'ph')[0];
        let inh = null; if (ph) inh = findPh(ph); if (!xf && inh) xf = inh.x; if (!xf) continue;
        const r = geom(xf, T);
        const fill = spPr && kid(spPr, 'solidFill'); const fc = color(fill);
        const geomName = spPr && deep(spPr, 'prstGeom')?.getAttribute('prst');
        if (fc) { g.fillStyle = fc; if (geomName === 'ellipse') { g.beginPath(); g.ellipse(r.x + r.w / 2, r.y + r.h / 2, Math.abs(r.w / 2), Math.abs(r.h / 2), 0, 0, 7); g.fill(); } else if (geomName === 'roundRect') { g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, Math.min(r.w, r.h) * 0.16); g.fill(); } else g.fillRect(r.x, r.y, r.w, r.h); }
        const lnEl = spPr && kid(spPr, 'ln'); const lc = lnEl && color(kid(lnEl, 'solidFill'));
        if (lc) { g.strokeStyle = lc; g.lineWidth = Math.max(1, px(+(lnEl.getAttribute('w') || 12700))); if (ln === 'cxnSp') { g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x + r.w, r.y + r.h); g.stroke(); } else g.strokeRect(r.x, r.y, r.w, r.h); }
        const tb = kid(el, 'txBody'); if (!tb) continue;
        const type = ph ? (ph.getAttribute('type') || 'body') : 'sp';
        const isTitle = /title/i.test(type);
        const defSz = isTitle ? 40 : type === 'subTitle' ? 24 : ph ? 22 : 18;
        const bodyPr = kid(tb, 'bodyPr'); const anchor = bodyPr?.getAttribute('anchor') || (isTitle ? 'ctr' : 't');
        const ins = { l: 91440, t: 45720, r: 91440, b: 45720 };
        const nas = deep(bodyPr, 'normAutofit'); const fscale = nas && nas.getAttribute('fontScale') ? +nas.getAttribute('fontScale') / 100000 : 1;
        const lines = [];
        for (const p of kids(tb, NS_A, 'p')) {
          const pPr = kid(p, 'pPr'); const algn = pPr?.getAttribute('algn') || (type === 'ctrTitle' || type === 'subTitle' ? 'ctr' : 'l');
          const lvl = +(pPr?.getAttribute('lvl') || 0);
          const bullet = !isTitle && ph && type !== 'subTitle' && !kid(pPr || p, 'buNone') && kids(p, NS_A, 'r').length;
          const runs = kids(p, NS_A, 'r').concat(kids(p, NS_A, 'fld')).map(rn => { const rp = kid(rn, 'rPr'); return { t: kid(rn, 't')?.textContent || '', sz: (rp?.getAttribute('sz') ? +rp.getAttribute('sz') / 100 : defSz) * fscale * scl, b: rp?.getAttribute('b') === '1', i: rp?.getAttribute('i') === '1', c: color(kid(rp || rn, 'solidFill')) || (fc && !isTitle ? '#000' : theme.dk1 || '#000') }; });
          const endSz = (kid(p, 'endParaRPr')?.getAttribute('sz') ? +kid(p, 'endParaRPr').getAttribute('sz') / 100 : defSz) * fscale;
          if (!runs.length) { lines.push({ runs: [], h: endSz * DPI / 72 * 1.2, algn }); continue; }
          // wrap
          const maxW = r.w - px(ins.l + ins.r) - lvl * 24 - (bullet ? 22 : 0);
          let cur = { runs: [], w: 0, h: 0, algn, indent: lvl * 24 + (bullet ? 22 : 0), bullet: bullet ? '•' : '' };
          for (const rn of runs) {
            const fs = rn.sz * DPI / 72; g.font = `${rn.i ? 'italic ' : ''}${rn.b ? 'bold ' : ''}${fs}px Calibri,Carlito,Arial,sans-serif`;
            for (const word of rn.t.split(/(\s+)/)) {
              if (!word) continue; const ww = g.measureText(word).width;
              if (cur.w + ww > maxW && cur.runs.length && word.trim()) { lines.push(cur); cur = { runs: [], w: 0, h: 0, algn, indent: lvl * 24 + (bullet ? 22 : 0), bullet: '' }; if (!word.trim()) continue; }
              cur.runs.push({ ...rn, t: word, fs, ww }); cur.w += ww; cur.h = Math.max(cur.h, fs * 1.2);
            }
          }
          lines.push(cur);
        }
        const totalH = lines.reduce((a, l) => a + l.h, 0);
        let y = anchor === 'ctr' ? r.y + (r.h - totalH) / 2 : anchor === 'b' ? r.y + r.h - totalH - px(ins.b) : r.y + px(ins.t);
        for (const L of lines) {
          const x0 = r.x + px(ins.l) + (L.indent || 0); const avail = r.w - px(ins.l + ins.r) - (L.indent || 0);
          let x = L.algn === 'ctr' ? x0 + (avail - L.w) / 2 : L.algn === 'r' ? x0 + avail - L.w : x0;
          if (L.bullet && L.runs[0]) { g.fillStyle = L.runs[0].c; g.font = `${L.runs[0].fs}px Arial`; g.textBaseline = 'top'; g.fillText('•', x - 20, y); }
          for (const rn of L.runs) {
            g.font = `${rn.i ? 'italic ' : ''}${rn.b ? 'bold ' : ''}${rn.fs}px Calibri,Carlito,Arial,sans-serif`; g.fillStyle = rn.c; g.textBaseline = 'top';
            g.fillText(rn.t, x, y + (L.h - rn.fs * 1.2) * 0.8); if (rn.t.trim()) textLayer.push({ t: rn.t, x, y: y + (L.h - rn.fs * 1.2) * 0.8, s: rn.fs, w: rn.ww }); x += rn.ww;
          }
          y += L.h;
        }
      }
    }
    // layout/master non-placeholder decorations first, then slide shapes
    for (const d of [md, ld]) { if (!d) continue; const tree = d.getElementsByTagNameNS(NS_P, 'spTree')[0]; if (!tree) continue; const clone = tree.cloneNode(true); [...clone.children].forEach(ch => { if (ch.getElementsByTagNameNS(NS_P, 'ph').length) ch.remove(); }); const save = Object.assign({}, srels); Object.assign(srels, d === md ? mrels : lrels); await walk(clone, (a, b) => [px(a), px(b)], 1); Object.keys(srels).forEach(k => delete srels[k]); Object.assign(srels, save); }
    const tree = sd.getElementsByTagNameNS(NS_P, 'spTree')[0]; if (tree) await walk(tree, (a, b) => [px(a), px(b)], 1);
    const PW = pt(SW), PH = pt(SH);
    const im = await pdf.embedJpg(await canvasBytes(c, 'image/jpeg', 0.9));
    const page = pdf.addPage([PW, PH]); page.drawImage(im, { x: 0, y: 0, width: PW, height: PH });
    const k = PW / c.width;
    for (const t of textLayer) { const s = t.t.replace(/[^\x20-\x7E\xA0-\xFF]/g, ''); if (!s.trim()) continue; const size = Math.max(1, t.s * k); page.drawText(s, { x: t.x * k, y: PH - (t.y + t.s * 0.85) * k, size, font, opacity: 0 }); }
  }
  return pdf.save();
}
defTool({
  id: 'powerpoint-to-pdf', name: 'PowerPoint to PDF', cat: 'to', multiple: true, accept: '.pptx', keys: 'ppt pptx slides presentation',
  desc: 'Make PPTX slideshows easy to view by converting them to PDF.',
  note: 'Text, shapes, pictures and tables are redrawn slide by slide. Charts, SmartArt and animations are not rendered. Text stays searchable.',
  async run(ctx) {
    const outs = [];
    for (let i = 0; i < ctx.files.length; i++) { const f = ctx.files[i]; outs.push(outFile(baseName(f.name) + '.pdf', await pptxToPdf(f, (p, m) => ctx.progress((i + p) / ctx.files.length, m)))); }
    return outs;
  },
});

defTool({
  id: 'jpg-to-pdf', name: 'JPG to PDF', cat: 'to', multiple: true, accept: 'image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp', keys: 'image photo png picture',
  desc: 'Convert JPG, PNG and other images to PDF. Adjust orientation and margins.',
  dropTitle: 'Choose images',
  fields: [
    { k: 'size', label: 'Page size', type: 'select', def: 'fit', options: [['fit', 'Same as image'], ['a4', 'A4'], ['letter', 'US Letter']] },
    { k: 'orient', label: 'Orientation', type: 'select', def: 'auto', options: [['auto', 'Automatic'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], show: v => v.size !== 'fit' },
    { k: 'margin', label: 'Margin', type: 'select', def: '0', options: [['0', 'None'], ['20', 'Small'], ['40', 'Big']] },
    { k: 'merge', label: 'Merge all images into one PDF', type: 'check', def: true },
    { k: 'q', label: 'Image quality', type: 'range', def: 90, min: 40, max: 100, unit: '%' },
  ],
  async run(ctx) {
    await need('pdflib'); const o = ctx.opts; const outs = []; let pdf = null;
    for (let i = 0; i < ctx.files.length; i++) {
      const f = ctx.files[i]; ctx.progress(i / ctx.files.length, 'Adding ' + f.name);
      if (!pdf || !o.merge) pdf = await PDFLib.PDFDocument.create();
      const c = await imageFileToCanvas(f); const im = await pdf.embedJpg(await canvasBytes(c, 'image/jpeg', o.q / 100));
      const m = +o.margin; let PW, PH;
      if (o.size === 'fit') { PW = c.width * 0.75 + 2 * m; PH = c.height * 0.75 + 2 * m; }
      else { [PW, PH] = PAGE_SIZES[o.size]; const land = o.orient === 'landscape' || (o.orient === 'auto' && c.width > c.height); if (land) [PW, PH] = [PH, PW]; }
      const s = Math.min((PW - 2 * m) / c.width, (PH - 2 * m) / c.height);
      const p = pdf.addPage([PW, PH]); p.drawImage(im, { x: (PW - c.width * s) / 2, y: (PH - c.height * s) / 2, width: c.width * s, height: c.height * s });
      if (!o.merge) outs.push(outFile(baseName(f.name) + '.pdf', await pdf.save()));
    }
    if (o.merge) outs.push(outFile((ctx.files.length === 1 ? baseName(ctx.files[0].name) : 'images') + '.pdf', await pdf.save()));
    return outs;
  },
});

defTool({
  id: 'scan-to-pdf', name: 'Scan to PDF', cat: 'to', multiple: true, accept: 'image/*', capture: true, keys: 'camera photo document scanner phone',
  desc: 'Turn photos of paper documents into clean, scanner-style PDF pages.',
  dropTitle: 'Take photos or choose images', dropHint: 'On a phone this opens the camera',
  fields: [
    { k: 'mode', label: 'Scan look', type: 'select', def: 'gray', options: [['color', 'Color (enhanced)'], ['gray', 'Grayscale document'], ['bw', 'Black & white (smallest)']] },
    { k: 'trim', label: 'Auto-crop to the paper edges', type: 'check', def: true },
    pageSizeField,
    { k: 'ocr', label: 'Make text searchable (OCR, English)', type: 'check', def: false },
  ],
  note: 'Shoot pages flat, in even light, against a darker surface for the best automatic cropping.',
  async run(ctx) {
    await need('pdflib'); const o = ctx.opts; const pdf = await PDFLib.PDFDocument.create();
    for (let i = 0; i < ctx.files.length; i++) {
      ctx.progress(i / ctx.files.length * (o.ocr ? 0.5 : 1), `Cleaning page ${i + 1}`);
      let c = await imageFileToCanvas(ctx.files[i]);
      const maxD = 2400; if (Math.max(c.width, c.height) > maxD) { const s = maxD / Math.max(c.width, c.height); const d = document.createElement('canvas'); d.width = c.width * s; d.height = c.height * s; d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); c = d; }
      if (o.trim) c = autoCrop(c);
      enhanceScan(c, o.mode);
      const im = await pdf.embedJpg(await canvasBytes(c, 'image/jpeg', o.mode === 'bw' ? 0.6 : 0.8));
      let [PW, PH] = PAGE_SIZES[o.size]; if (c.width > c.height) [PW, PH] = [PH, PW];
      const s = Math.min(PW / c.width, PH / c.height);
      pdf.addPage([PW, PH]).drawImage(im, { x: (PW - c.width * s) / 2, y: (PH - c.height * s) / 2, width: c.width * s, height: c.height * s });
    }
    let bytes = await pdf.save();
    if (o.ocr) bytes = await TOOLS['ocr-pdf'].pipe(bytes, { lang: 'eng', skip: false }, { name: 'scan.pdf', progress: (p, m) => ctx.progress(0.5 + p / 2, m) });
    return [outFile('scan_' + new Date().toISOString().slice(0, 10) + '.pdf', bytes)];
  },
});
/** find the bright paper region and crop to it */
function autoCrop(c) {
  const sm = 200, s = sm / Math.max(c.width, c.height); const w = Math.round(c.width * s), h = Math.round(c.height * s);
  const t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d'); g.drawImage(c, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data; const lum = new Float32Array(w * h); let sum = 0;
  for (let i = 0; i < w * h; i++) { lum[i] = d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114; sum += lum[i]; }
  const thr = Math.max(sum / (w * h), 110);
  const rowOk = y => { let n = 0; for (let x = 0; x < w; x++) if (lum[y * w + x] > thr) n++; return n > w * 0.35; };
  const colOk = x => { let n = 0; for (let y = 0; y < h; y++) if (lum[y * w + x] > thr) n++; return n > h * 0.35; };
  let t0 = 0, b0 = h - 1, l0 = 0, r0 = w - 1;
  while (t0 < h / 3 && !rowOk(t0)) t0++; while (b0 > h * 2 / 3 && !rowOk(b0)) b0--; while (l0 < w / 3 && !colOk(l0)) l0++; while (r0 > w * 2 / 3 && !colOk(r0)) r0--;
  if ((r0 - l0) * (b0 - t0) > w * h * 0.95 || (r0 - l0) < w * 0.3) return c;
  const ix = Math.round((r0 - l0) * 0.012), iy = Math.round((b0 - t0) * 0.012); l0 += ix; r0 -= ix; t0 += iy; b0 -= iy;
  const o = document.createElement('canvas'); o.width = Math.round((r0 - l0 + 1) / s); o.height = Math.round((b0 - t0 + 1) / s);
  o.getContext('2d').drawImage(c, l0 / s, t0 / s, o.width, o.height, 0, 0, o.width, o.height); return o;
}
function enhanceScan(c, mode) {
  const g = c.getContext('2d'); const im = g.getImageData(0, 0, c.width, c.height); const d = im.data;
  // estimate white & black points from a luminance histogram
  const hist = new Uint32Array(256); for (let i = 0; i < d.length; i += 16) hist[Math.round(d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114)]++;
  const tot = hist.reduce((a, b) => a + b, 0); let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > tot * 0.02) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > tot * 0.25) { hi = i; break; } }
  lo = Math.max(0, Math.min(lo, hi - 120));
  const span = Math.max(60, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    if (mode === 'color') { for (let k = 0; k < 3; k++) d[i + k] = clamp((d[i + k] - lo) * 255 / span, 0, 255); continue; }
    let v = (d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114 - lo) * 255 / span;
    v = mode === 'bw' ? (v > 150 ? 255 : 0) : clamp(v, 0, 255);
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  g.putImageData(im, 0, 0);
}

/* ================= FROM PDF ================= */
/** images painted on a pdf.js page, with display boxes */
async function pageImages(page, vp) {
  const ops = await page.getOperatorList(); const O = pdfjsLib.OPS; const U = pdfjsLib.Util;
  let ctm = [1, 0, 0, 1, 0, 0]; const stack = []; const out = [];
  const getObj = name => new Promise(res => { const store = name.startsWith('g_') ? page.commonObjs : page.objs; try { store.get(name, res); } catch (_) { try { res(store.get(name)); } catch (e) { res(null); } } setTimeout(() => res(null), 4000); });
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], args = ops.argsArray[i];
    if (fn === O.save) stack.push(ctm.slice());
    else if (fn === O.restore) ctm = stack.pop() || ctm;
    else if (fn === O.transform) ctm = U.transform(ctm, args);
    else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject || fn === O.paintImageXObjectRepeat) {
      const img = fn === O.paintInlineImageXObject ? args[0] : await getObj(args[0]); if (!img) continue;
      const m = U.transform(vp.transform, ctm);
      const xs = [m[4], m[0] + m[4], m[2] + m[4], m[0] + m[2] + m[4]], ys = [m[5], m[1] + m[5], m[3] + m[5], m[1] + m[3] + m[5]];
      const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      const c = imgObjToCanvas(img); if (c && c.width > 24 && c.height > 24) out.push({ canvas: c, ...box, flipY: m[3] > 0 });
    }
  }
  return out;
}
function imgObjToCanvas(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  if (img.bitmap) { g.drawImage(img.bitmap, 0, 0); return c; }
  if (!img.data) return null;
  const id = g.createImageData(img.width, img.height); const d = id.data, s = img.data;
  if (img.kind === 3) d.set(s.subarray(0, d.length));
  else if (img.kind === 2) for (let i = 0, j = 0; i < s.length && j < d.length; i += 3, j += 4) { d[j] = s[i]; d[j + 1] = s[i + 1]; d[j + 2] = s[i + 2]; d[j + 3] = 255; }
  else if (img.kind === 1) { const rb = (img.width + 7) >> 3; for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) { const bit = (s[y * rb + (x >> 3)] >> (7 - (x & 7))) & 1; const v = bit ? 255 : 0; const j = (y * img.width + x) * 4; d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255; } }
  else return null;
  g.putImageData(id, 0, 0); return c;
}

defTool({
  id: 'pdf-to-jpg', name: 'PDF to JPG', cat: 'from', multiple: true, keys: 'image png picture export',
  desc: 'Convert each PDF page into a JPG, or extract all images contained in a PDF.',
  fields: [
    { k: 'mode', label: 'Mode', type: 'select', def: 'pages', options: [['pages', 'Page to JPG (every page becomes an image)'], ['extract', 'Extract images found in the PDF']] },
    { k: 'pages', label: 'Pages', type: 'text', def: 'all', show: v => v.mode === 'pages' },
    { k: 'dpi', label: 'Resolution', type: 'select', def: '150', options: [['72', 'Low · 72 dpi'], ['150', 'Normal · 150 dpi'], ['300', 'High · 300 dpi']], show: v => v.mode === 'pages' },
    { k: 'fmt', label: 'Format', type: 'select', def: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG (lossless)']] },
    { k: 'q', label: 'JPG quality', type: 'range', def: 88, min: 40, max: 100, unit: '%', show: v => v.fmt === 'jpg' },
  ],
  async run(ctx) {
    const o = ctx.opts; const outs = []; const mime = o.fmt === 'png' ? 'image/png' : 'image/jpeg';
    for (let fi = 0; fi < ctx.files.length; fi++) {
      const f = ctx.files[fi]; const d = await openJsFile(f); const bn = baseName(f.name);
      if (o.mode === 'pages') {
        const sel = parseRanges(o.pages, d.numPages);
        for (let k = 0; k < sel.length; k++) {
          ctx.progress((fi + k / sel.length) / ctx.files.length, `Page ${sel[k] + 1} of ${d.numPages}`);
          const c = await renderPage(d, sel[k] + 1, +o.dpi / 72, { intent: 'print' });
          outs.push(outFile(`${bn}_page${String(sel[k] + 1).padStart(String(d.numPages).length, '0')}.${o.fmt}`, await canvasBlob(c, mime, o.q / 100)));
        }
      } else {
        let n = 0;
        for (let p = 1; p <= d.numPages; p++) {
          ctx.progress((fi + p / d.numPages) / ctx.files.length, `Scanning page ${p}`);
          const page = await d.getPage(p); const ims = await pageImages(page, page.getViewport({ scale: 1 }));
          for (const im of ims) outs.push(outFile(`${bn}_p${p}_img${++n}.${o.fmt}`, await canvasBlob(im.canvas, mime, o.q / 100)));
        }
      }
      d.destroy();
    }
    if (!outs.length) throw new Error(o.mode === 'extract' ? 'No embedded images were found. Try “Page to JPG” instead.' : 'No pages matched.');
    return { outs, zipName: ctx.files.length === 1 ? baseName(ctx.files[0].name) + '_images' : 'pdf_images' };
  },
});

/** structure a page into blocks: paragraphs and headings */
function linesToBlocks(lines, bodySize) {
  const blocks = []; let cur = null;
  for (const L of lines) {
    const head = L.size > bodySize * 1.22 && L.text.length < 160 ? (L.size > bodySize * 1.7 ? 1 : L.size > bodySize * 1.4 ? 2 : 3) : 0;
    const list = /^([•●▪◦‣\-–*]|\(?\d{1,3}[.)]|\(?[a-z][.)])\s+/.test(L.text);
    const gap = cur ? L.y - (cur.last.y + cur.last.h) : 99;
    const multi = lineCells(L).length >= 2;
    const cont = cur && !head && !cur.head && !list && !multi && !cur.multi && gap < L.h * 0.9 && Math.abs(L.size - cur.last.size) < 1.5 && L.x - cur.x < L.h * 3;
    if (cont) { cur.text = cur.text.endsWith('-') && /[a-z]$/i.test(cur.text.slice(-2, -1)) ? cur.text.slice(0, -1) + L.text : cur.text + ' ' + L.text; cur.lines.push(L); cur.last = L; }
    else { cur = { text: L.text, head, list, multi, x: L.x, y: L.y, size: L.size, bold: L.bold, lines: [L], last: L }; blocks.push(cur); }
  }
  return blocks;
}
/** detect a table starting at lines[i]: ≥3 consecutive lines split into ≥2 cells with similar counts */
function lineCells(L) { const out = []; let cur = null; for (const it of L.items) { if (cur && it.x - cur.end < it.h * 1.2) { cur.t += (it.x - cur.end > it.h * 0.15 ? ' ' : '') + it.str; cur.end = it.x + it.w; } else { cur = { t: it.str, end: it.x + it.w }; out.push(cur); } } return out.map(c => c.t.trim()); }
function findTable(lines, i) {
  let j = i; const rows = [];
  while (j < lines.length) { const c = lineCells(lines[j]); if (c.length >= 2 && (!rows.length || Math.abs(c.length - rows[0].length) <= 1) && (j === i || lines[j].y - (lines[j - 1].y + lines[j - 1].h) < lines[j].h * 1.6)) { rows.push(c); j++; } else break; }
  if (rows.length < 3) return null;
  const n = Math.max(...rows.map(r => r.length));
  return { rows: rows.map(r => r.concat(Array(n - r.length).fill(''))), end: j, n };
}
function medianSize(allLines) { const s = allLines.map(l => Math.round(l.size * 2) / 2).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 11; }

defTool({
  id: 'pdf-to-word', name: 'PDF to Word', cat: 'from', multiple: true, keys: 'doc docx word editable',
  desc: 'Convert PDFs into editable DOCX documents with headings, paragraphs and images.',
  fields: [
    { k: 'mode', label: 'Conversion', type: 'select', def: 'edit', options: [['edit', 'Editable text (recommended)'], ['exact', 'Exact look (pages as pictures)']] },
    { k: 'images', label: 'Include images', type: 'check', def: true, show: v => v.mode === 'edit' },
    { k: 'breaks', label: 'Keep page breaks', type: 'check', def: true, show: v => v.mode === 'edit' },
  ],
  note: 'Scanned PDFs have no text to extract: run OCR PDF first, then convert.',
  async run(ctx) {
    await need('docx', 'pdfjs'); const D = docx; const outs = [];
    for (let fi = 0; fi < ctx.files.length; fi++) {
      const f = ctx.files[fi]; const js = await openJsFile(f); const sections = [];
      const first = await js.getPage(1); const v1 = first.getViewport({ scale: 1 });
      const pageProps = { page: { size: { width: Math.round(v1.width * 20), height: Math.round(v1.height * 20) }, margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } };
      if (ctx.opts.mode === 'exact') {
        const kids = [];
        for (let p = 1; p <= js.numPages; p++) {
          ctx.progress((fi + p / js.numPages) / ctx.files.length, `Page ${p} of ${js.numPages}`);
          const c = await renderPage(js, p, 2); const vp = (await js.getPage(p)).getViewport({ scale: 1 });
          kids.push(new D.Paragraph({ children: [new D.ImageRun({ data: await canvasBytes(c, 'image/jpeg', 0.88), transformation: { width: vp.width * 96 / 72, height: vp.height * 96 / 72 } })], pageBreakBefore: p > 1 }));
        }
        sections.push({ properties: { page: { size: pageProps.page.size, margin: { top: 0, bottom: 0, left: 0, right: 0 } } }, children: kids });
      } else {
        const pagesL = [];
        for (let p = 1; p <= js.numPages; p++) { const page = await js.getPage(p); const vp = page.getViewport({ scale: 1 }); pagesL.push({ page, vp, lines: await pageLines(page, vp) }); ctx.progress((fi + p / js.numPages * 0.5) / ctx.files.length, `Reading page ${p}`); }
        const body = medianSize(pagesL.flatMap(x => x.lines));
        const kids = []; let hadText = false;
        for (let p = 0; p < pagesL.length; p++) {
          ctx.progress((fi + 0.5 + p / pagesL.length * 0.5) / ctx.files.length, `Building page ${p + 1}`);
          const { page, vp, lines } = pagesL[p]; if (lines.length) hadText = true;
          const items = []; let buf = [];
          const flush = () => { if (buf.length) items.push(...linesToBlocks(buf, body).map(b => ({ y: b.y, b }))); buf = []; };
          for (let li = 0; li < lines.length;) { const T = findTable(lines, li); if (T) { flush(); items.push({ y: lines[li].y, table: T.rows }); li = T.end; } else buf.push(lines[li++]); }
          flush();
          if (ctx.opts.images) for (const im of await pageImages(page, vp)) { if (im.w < 30 || im.h < 30) continue; items.push({ y: im.y, im }); }
          items.sort((a, b) => a.y - b.y);
          items.forEach((it, i) => {
            const pb = ctx.opts.breaks && p > 0 && i === 0;
            if (it.im) {
              const maxW = (v1.width - 110) * 96 / 72; const s = Math.min(1, maxW / (it.im.w * 96 / 72));
              const cc = it.im.canvas; const url = cc.toDataURL('image/jpeg', 0.88);
              kids.push(new D.Paragraph({ pageBreakBefore: pb, children: [new D.ImageRun({ data: Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0)), transformation: { width: it.im.w * 96 / 72 * s, height: it.im.h * 96 / 72 * s } })] }));
              return;
            }
            if (it.table) {
              if (pb) kids.push(new D.Paragraph({ pageBreakBefore: true, children: [] }));
              kids.push(new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, rows: it.table.map((r, ri) => new D.TableRow({ children: r.map(c => new D.TableCell({ children: [new D.Paragraph({ children: [new D.TextRun({ text: c, bold: ri === 0 })] })] })) })) }));
              kids.push(new D.Paragraph({ children: [] }));
              return;
            }
            const b = it.b; const size = Math.round(b.size * 2);
            const runs = [new D.TextRun({ text: b.list ? b.text.replace(/^([•●▪◦‣\-–*])\s+/, '') : b.text, bold: b.bold || !!b.head, size: b.head ? undefined : size })];
            const indent = b.x > 120 ? { left: Math.round((b.x - 72) * 20) } : undefined;
            const para = { children: runs, pageBreakBefore: pb, spacing: { after: 120 }, indent };
            if (b.head) para.heading = [D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3][b.head - 1];
            if (b.list && /^[•●▪◦‣\-–*]/.test(b.text)) para.bullet = { level: 0 };
            if (b.lines.length === 1 && b.lines[0].x + b.lines[0].w / 2 > vp.width * 0.42 && b.lines[0].x + b.lines[0].w / 2 < vp.width * 0.58 && b.lines[0].w < vp.width * 0.6) para.alignment = D.AlignmentType.CENTER;
            kids.push(new D.Paragraph(para));
          });
        }
        if (!hadText) throw new Error(f.name + ' has no selectable text (it is probably scanned). Run OCR PDF first or use “Exact look”.');
        sections.push({ properties: pageProps, children: kids });
      }
      const doc = new D.Document({ creator: 'PDF OP', title: baseName(f.name), styles: { default: { document: { run: { font: 'Calibri' } } } }, sections });
      outs.push(outFile(baseName(f.name) + '.docx', await D.Packer.toBlob(doc)));
      js.destroy();
    }
    return outs;
  },
});

defTool({
  id: 'pdf-to-powerpoint', name: 'PDF to PowerPoint', cat: 'from', multiple: true, keys: 'ppt pptx slides presentation',
  desc: 'Turn PDF pages into PPTX slides, either as exact pictures or with editable text.',
  fields: [
    { k: 'mode', label: 'Slides', type: 'select', def: 'exact', options: [['exact', 'Exact look (each page as a picture)'], ['edit', 'Editable text boxes and images']] },
    { k: 'notes', label: 'Put page text in speaker notes', type: 'check', def: true, show: v => v.mode === 'exact' },
  ],
  async run(ctx) {
    await need('pptxgen', 'pdfjs'); const outs = [];
    for (let fi = 0; fi < ctx.files.length; fi++) {
      const f = ctx.files[fi]; const js = await openJsFile(f);
      const v1 = (await js.getPage(1)).getViewport({ scale: 1 });
      const P = new PptxGenJS(); P.defineLayout({ name: 'PDF', width: v1.width / 72, height: v1.height / 72 }); P.layout = 'PDF';
      for (let p = 1; p <= js.numPages; p++) {
        ctx.progress((fi + p / js.numPages) / ctx.files.length, `Slide ${p} of ${js.numPages}`);
        const page = await js.getPage(p); const vp = page.getViewport({ scale: 1 }); const s = P.addSlide();
        const kx = v1.width / vp.width;
        if (ctx.opts.mode === 'exact') {
          const c = await renderPage(js, p, 2);
          s.addImage({ data: c.toDataURL('image/jpeg', 0.88), x: 0, y: 0, w: v1.width / 72, h: v1.height / 72 });
          if (ctx.opts.notes) { const ls = await pageLines(page, vp); if (ls.length) s.addNotes(ls.map(l => l.text).join('\n')); }
        } else {
          for (const im of await pageImages(page, vp)) s.addImage({ data: im.canvas.toDataURL('image/png'), x: im.x * kx / 72, y: im.y * kx / 72, w: im.w * kx / 72, h: im.h * kx / 72 });
          const body = medianSize(await pageLines(page, vp));
          for (const b of linesToBlocks(await pageLines(page, vp), body)) {
            const w = Math.max(...b.lines.map(l => l.x + l.w)) - b.x; const h = b.last.y + b.last.h - b.y;
            s.addText(b.text, { x: b.x * kx / 72, y: b.y * kx / 72 - 0.03, w: (w + 6) * kx / 72, h: (h + 4) * kx / 72, fontSize: Math.max(6, Math.round(b.size * kx * 0.92)), bold: b.bold || !!b.head, margin: 0, valign: 'top', fontFace: 'Calibri', color: '222222', fit: 'shrink' });
          }
        }
      }
      outs.push(outFile(baseName(f.name) + '.pptx', await P.write({ outputType: 'blob' })));
      js.destroy();
    }
    return outs;
  },
});

defTool({
  id: 'pdf-to-excel', name: 'PDF to Excel', cat: 'from', multiple: true, keys: 'xls xlsx spreadsheet table csv',
  desc: 'Pull tables and data straight from PDFs into Excel spreadsheets.',
  fields: [
    { k: 'layout', label: 'Sheets', type: 'select', def: 'page', options: [['page', 'One sheet per page'], ['one', 'All pages on one sheet']] },
    { k: 'numbers', label: 'Convert numbers, percentages and currency to numeric cells', type: 'check', def: true },
    { k: 'tol', label: 'Column detection sensitivity', type: 'range', def: 10, min: 3, max: 30, help: 'Lower splits into more columns.' },
  ],
  async run(ctx) {
    await need('xlsx', 'pdfjs'); const outs = [];
    const num = s => { if (!ctx.opts.numbers) return s; const t = s.replace(/[\s,$€£¥₹]/g, ''); if (/^\(?-?\d+(\.\d+)?\)?%?$/.test(t)) { let v = parseFloat(t.replace(/[()%]/g, '')); if (/^\(.*\)$/.test(t)) v = -v; if (t.endsWith('%')) v /= 100; return v; } return s; };
    for (let fi = 0; fi < ctx.files.length; fi++) {
      const f = ctx.files[fi]; const js = await openJsFile(f); const wb = XLSX.utils.book_new(); const all = [];
      for (let p = 1; p <= js.numPages; p++) {
        ctx.progress((fi + p / js.numPages) / ctx.files.length, `Page ${p} of ${js.numPages}`);
        const page = await js.getPage(p); const lines = await pageLines(page);
        // split each line into cells on large gaps
        const segs = lines.map(L => { const out = []; let cur = null; for (const it of L.items) { if (cur && it.x - (cur.x + cur.w) < Math.max(ctx.opts.tol * 0.6, it.h * 0.9)) { cur.t += (it.x - (cur.x + cur.w) > it.h * 0.15 ? ' ' : '') + it.str; cur.w = it.x + it.w - cur.x; } else { cur = { x: it.x, w: it.w, t: it.str }; out.push(cur); } } return out; });
        // column anchors from all segment starts
        const xs = segs.flat().map(s => s.x).sort((a, b) => a - b); const anchors = [];
        for (const x of xs) { if (!anchors.length || x - anchors[anchors.length - 1].x > ctx.opts.tol) anchors.push({ x, n: 1 }); else anchors[anchors.length - 1].n++; }
        const rows = segs.map(line => { const row = []; for (const s of line) { let ci = 0; for (let k = 0; k < anchors.length; k++) if (anchors[k].x <= s.x + ctx.opts.tol / 2) ci = k; row[ci] = row[ci] != null ? row[ci] + ' ' + s.t.trim() : s.t.trim(); } return [...row].map(v => v == null ? '' : num(v)); });
        if (ctx.opts.layout === 'page') XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows.length ? rows : [['(no text on this page)']]), 'Page ' + p);
        else { if (all.length) all.push([]); all.push(...rows); }
      }
      if (ctx.opts.layout === 'one') XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(all), 'Data');
      outs.push(outFile(baseName(f.name) + '.xlsx', new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }))));
      js.destroy();
    }
    return outs;
  },
});

defTool({
  id: 'pdf-to-markdown', name: 'PDF to Markdown', cat: 'from', multiple: true, isNew: true, keys: 'md llm notes text',
  desc: 'Turn PDFs into Markdown for notes, docs and LLMs. Headings, tables, lists and links are preserved.',
  fields: [{ k: 'pageMarks', label: 'Mark page boundaries with comments', type: 'check', def: false }, { k: 'tables', label: 'Detect tables', type: 'check', def: true }],
  async run(ctx) {
    const outs = []; let preview = '';
    for (let fi = 0; fi < ctx.files.length; fi++) {
      const f = ctx.files[fi]; const js = await openJsFile(f); const pages = [];
      for (let p = 1; p <= js.numPages; p++) { const page = await js.getPage(p); const vp = page.getViewport({ scale: 1 }); const lines = await pageLines(page, vp); const ann = (await page.getAnnotations()).filter(a => a.subtype === 'Link' && a.url); pages.push({ lines, ann, vp }); ctx.progress((fi + p / js.numPages) / ctx.files.length, `Page ${p}`); }
      const body = medianSize(pages.flatMap(x => x.lines));
      let md = '';
      pages.forEach(({ lines, ann, vp }, pi) => {
        if (ctx.opts.pageMarks) md += `<!-- page ${pi + 1} -->\n\n`;
        // links: map annotation rects onto lines
        for (const a of ann) { const [x1, y1, x2, y2] = pdfjsLib.Util.normalizeRect([...vp.convertToViewportPoint(a.rect[0], a.rect[1]), ...vp.convertToViewportPoint(a.rect[2], a.rect[3])]); for (const L of lines) if (L.y + L.h / 2 > y1 && L.y + L.h / 2 < y2) { const words = L.items.filter(it => it.x + it.w / 2 > x1 && it.x + it.w / 2 < x2).map(it => it.str).join('').trim(); if (words && !L.linked) { L.text = L.text.replace(words, `[${words}](${a.url})`); L.linked = true; } } }
        let i = 0;
        while (i < lines.length) {
          // table: ≥3 consecutive lines with ≥2 wide gaps and similar cell counts
          if (ctx.opts.tables) {
            const T = findTable(lines, i);
            if (T) { const fix = r => '| ' + r.map(x => x.replace(/\|/g, '\\|')).join(' | ') + ' |'; md += fix(T.rows[0]) + '\n|' + ' --- |'.repeat(T.n) + '\n' + T.rows.slice(1).map(fix).join('\n') + '\n\n'; i = T.end; continue; }
          }
          const blocks = linesToBlocks(lines.slice(i, i + 1), body); const b = blocks[0];
          // merge forward paragraph lines
          let j = i + 1; let text = b.text;
          if (!b.head && !b.list) { while (j < lines.length) { const L = lines[j], prev = lines[j - 1]; const gap = L.y - (prev.y + prev.h); if (gap < L.h * 0.9 && Math.abs(L.size - prev.size) < 1.5 && !(L.size > body * 1.22) && !/^([•●▪◦‣\-–*]|\d{1,3}[.)])\s+/.test(L.text)) { text = text.endsWith('-') ? text.slice(0, -1) + L.text : text + ' ' + L.text; j++; } else break; } }
          if (b.head) md += '#'.repeat(b.head) + ' ' + text + '\n\n';
          else if (b.list) md += text.replace(/^([•●▪◦‣\-–*])\s+/, '- ').replace(/^\(?(\d{1,3})[.)]\s+/, '$1. ') + '\n' + (j < lines.length && /^([•●▪◦‣\-–*]|\d{1,3}[.)])\s+/.test(lines[j].text) ? '' : '\n');
          else md += (b.bold && text.length < 120 ? `**${text}**` : text) + '\n\n';
          i = j;
        }
      });
      md = md.replace(/\n{3,}/g, '\n\n').trim() + '\n';
      if (!md.trim()) throw new Error(f.name + ' has no extractable text. Run OCR PDF first.');
      outs.push(outFile(baseName(f.name) + '.md', md)); if (!preview) preview = md; js.destroy();
    }
    const node = document.createElement('div');
    node.innerHTML = `<div class="resacts"><button class="btn" type="button" id="cpMd">Copy Markdown</button></div><pre class="textout"></pre>`;
    node.querySelector('pre').textContent = preview.slice(0, 20000);
    node.querySelector('#cpMd').onclick = async () => { try { await navigator.clipboard.writeText(preview); toast('Copied'); } catch (_) { toast('Copy was blocked. Select the text instead.'); } };
    return { outs, node };
  },
});

/* ================= OCR ================= */
const OCR_LANGS = [['eng', 'English'], ['spa', 'Spanish'], ['fra', 'French'], ['deu', 'German'], ['ita', 'Italian'], ['por', 'Portuguese'], ['nld', 'Dutch'], ['swe', 'Swedish'], ['dan', 'Danish'], ['nor', 'Norwegian'], ['fin', 'Finnish'], ['ind', 'Indonesian'], ['eng+spa', 'English + Spanish'], ['eng+fra', 'English + French'], ['eng+deu', 'English + German']];
defTool({
  id: 'ocr-pdf', name: 'OCR PDF', cat: 'smart', multiple: true, suffix: '_ocr', keys: 'scan searchable recognize text',
  desc: 'Convert scanned PDFs into searchable, selectable documents.',
  fields: [
    { k: 'lang', label: 'Document language', type: 'select', def: 'eng', options: OCR_LANGS },
    { k: 'skip', label: 'Skip pages that already have text', type: 'check', def: true },
    { k: 'dpi', label: 'Recognition quality', type: 'select', def: '200', options: [['150', 'Fast'], ['200', 'Balanced'], ['300', 'Best (slower)']] },
  ],
  note: 'The page looks exactly the same; an invisible text layer is added so you can search, select and copy. The recognition engine (about 10 MB) downloads on first use. Latin-script languages are supported.',
  async pipe(bytes, o, info) {
    await need('tesseract', 'pdflib', 'pdfjs');
    const prog = info.progress || (() => { });
    prog(0.01, 'Loading OCR engine…');
    const lang = o.lang || 'eng'; const local = LIB_SRC.tesseract === 'local';
    const topts = local ? { workerPath: LOCAL('tesseract/worker.min.js'), corePath: LOCAL('tesseract/'), ...(lang === 'eng' ? { langPath: LOCAL('tesseract') } : {}) } : {};
    let failed; const fail = new Promise((_, rej) => { failed = rej; });
    const worker = await Promise.race([fail, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 90000)), Tesseract.createWorker(lang, 1, { ...topts, errorHandler: e => failed(e), logger: m => { if (m.status === 'loading language traineddata' || m.status === 'loading tesseract core') prog(0.02, 'Loading OCR engine… ' + Math.round((m.progress || 0) * 100) + '%'); } })]).catch(e => { console.warn(e); throw new Error('The OCR engine could not be downloaded here' + (navigator.onLine ? '. This viewer may block it; open the deployed site to use OCR.' : ' because you are offline.')); });
    try {
      const js = await openJs(bytes, info); const pdf = await loadPdf(bytes, info); const font = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
      const dpi = +(o.dpi || 200); let done = 0;
      for (let p = 1; p <= js.numPages; p++) {
        prog((p - 1) / js.numPages, `Recognizing page ${p} of ${js.numPages}`);
        const page = await js.getPage(p); const vp = page.getViewport({ scale: 1, rotation: page.rotate });
        if (o.skip !== false && o.skip) { const tc = await page.getTextContent(); if (tc.items.filter(i => i.str.trim()).length > 8) continue; }
        const c = await renderPage(js, p, dpi / 72);
        const { data } = await worker.recognize(c);
        const pg = pdf.getPage(p - 1); const rot = pg.getRotation().angle % 360; const s = dpi / 72;
        for (const w of data.words || []) {
          if (w.confidence < 25) continue;
          const t = w.text.replace(/[^\x20-\x7E\xA0-\xFF]/g, ''); if (!t.trim()) continue;
          const x = w.bbox.x0 / s, y = w.bbox.y0 / s, ww = (w.bbox.x1 - w.bbox.x0) / s, hh = (w.bbox.y1 - w.bbox.y0) / s;
          const base = w.baseline && w.baseline.y0 ? w.baseline.y0 / s : y + hh * 0.85;
          const [px, py] = vp.convertToPdfPoint(x, base);
          let size = hh * 1.05; const tw = font.widthOfTextAtSize(t, size); if (tw > 0) size = Math.max(1, size * Math.min(1.6, ww / tw));
          pg.drawText(t, { x: px, y: py, size, font, opacity: 0, rotate: PDFLib.degrees(rot) });
        }
        done++;
      }
      js.destroy();
      info.ocrPages = done;
      return await pdf.save();
    } finally { await worker.terminate(); }
  },
  async run(ctx) {
    const outs = [];
    for (let i = 0; i < ctx.files.length; i++) {
      const f = ctx.files[i]; const info = { name: f.name, key: f.name + ':' + f.size, progress: (p, m) => ctx.progress((i + p) / ctx.files.length, m) };
      const o = outFile(baseName(f.name) + '_ocr.pdf', await this.pipe(await readBytes(f), ctx.opts, info)); o.meta = info.ocrPages + ' page' + (info.ocrPages === 1 ? '' : 's') + ' recognized'; outs.push(o);
    }
    return outs;
  },
});
