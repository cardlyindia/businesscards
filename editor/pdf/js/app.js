/* PDF OP shell: routing, home grid, tool runner, results */
'use strict';
{
  const CATS = [
    ['all', 'All'], ['organize', 'Organize'], ['optimize', 'Optimize'], ['to', 'Convert to PDF'],
    ['from', 'Convert from PDF'], ['edit', 'Edit'], ['security', 'Security'], ['smart', 'Intelligence'],
  ];
  const ORDER = ['merge-pdf', 'split-pdf', 'compress-pdf', 'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel', 'word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf', 'edit-pdf', 'pdf-to-jpg', 'jpg-to-pdf', 'sign-pdf', 'watermark', 'rotate-pdf', 'html-to-pdf', 'unlock-pdf', 'protect-pdf', 'organize-pdf', 'pdf-to-pdfa', 'repair-pdf', 'page-numbers', 'scan-to-pdf', 'ocr-pdf', 'compare-pdf', 'redact-pdf', 'crop-pdf', 'pdf-forms', 'ai-summarizer', 'translate-pdf', 'pdf-to-markdown'];
  let cat = 'all';
  const S = { tool: null, files: [], state: {}, busy: false };
  window.App = S;

  /* ---------- home ---------- */
  function renderHome() {
    $('#chips').innerHTML = CATS.map(([k, l]) => `<button class="chip" role="tab" data-c="${k}" aria-selected="${k === cat}">${l}</button>`).join('');
    const q = $('#search').value.trim().toLowerCase();
    const list = ORDER.map(id => TOOLS[id]).filter(Boolean).filter(t => (cat === 'all' || t.cat === cat) && (!q || (t.name + ' ' + t.desc + ' ' + (t.keys || '')).toLowerCase().includes(q)));
    let html = '';
    if (cat === 'all' && !q) {
      for (const [k, l] of CATS.slice(1)) {
        const ts = list.filter(t => t.cat === k); if (!ts.length) continue;
        html += `<h2 class="cathead">${l}<small>${ts.length} tools</small></h2>` + ts.map(card).join('');
      }
      html += `<h2 class="cathead">Work faster<small>All tools together</small></h2><a class="card flow studio" href="#studio"><span class="go" aria-hidden="true">→</span><div class="ticon">${iconSvg({ cat: 'flow', id: 'organize-pdf' })}</div><h3>PDF Studio</h3><p>Every tool on one screen. Upload once, then compress, edit, sign, convert and protect in a row, with undo at every step.</p></a><a class="card flow" href="#workflow"><span class="go" aria-hidden="true">→</span><div class="ticon">${iconSvg({ cat: 'flow', id: 'flow' })}</div><h3>Create a workflow</h3><p>Chain tools such as compress, number, watermark and protect into a saved recipe, then run it on any batch of files.</p></a>`;
    } else html = list.map(card).join('');
    $('#grid').innerHTML = html;
    $('#noTools').hidden = list.length > 0;
  }
  const card = t => `<a class="card" href="#${t.id}">${t.isNew ? '<span class="new">New</span>' : ''}<span class="go" aria-hidden="true">→</span><div class="ticon">${iconSvg(t)}</div><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p></a>`;
  $('#chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.c; renderHome(); });
  $('#search').addEventListener('input', () => { cat = 'all'; renderHome(); });

  /* ---------- quick start: drop a file on the home page ---------- */
  function quick(f) {
    const ok = ORDER.map(id => TOOLS[id]).filter(t => t && !t.noFiles && t.accepts(f));
    $('#quickRes').innerHTML = `<p><b>${esc(f.name)}</b> · ${fmtBytes(f.size)}</p>` + (ok.length ? `<div class="qs"><button class="chip studio" type="button" data-t="studio">Open in Studio</button>${ok.map(t => `<button class="chip" type="button" data-t="${t.id}">${esc(t.name)}</button>`).join('')}</div>` : '<p>No tool takes this file type.</p>');
    $('#quickRes').onclick = e => { const id = e.target.dataset.t; if (!id) return; if (id === 'studio') { WS.reset([f]); location.hash = 'studio'; return; } S.carry = f; location.hash = id; };
  }
  $('#homeIn').addEventListener('change', e => { if (e.target.files[0]) quick(e.target.files[0]); e.target.value = ''; });
  const hd = $('#homeDrop');
  ['dragenter', 'dragover'].forEach(ev => hd.addEventListener(ev, e => { e.preventDefault(); hd.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => hd.addEventListener(ev, e => { e.preventDefault(); hd.classList.remove('over'); }));
  hd.addEventListener('drop', e => e.dataTransfer.files[0] && quick(e.dataTransfer.files[0]));

  /* ---------- footer ---------- */
  $('#footCols').innerHTML = CATS.slice(1).map(([k, l]) => `<div><h4>${l}</h4>${ORDER.map(id => TOOLS[id]).filter(t => t && t.cat === k).map(t => `<a href="#${t.id}">${esc(t.name)}</a>`).join('')}</div>`).join('') + '<div><h4>Work faster</h4><a href="#studio">PDF Studio</a><a href="#workflow">Workflows</a></div>';
  document.addEventListener('keydown', e => { if (e.key === '/' && !$('#home').hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#search').focus(); } });

  /* ---------- routing ---------- */
  function route() {
    const id = location.hash.slice(1);
    if (!$('#dlg').hidden && dialog._close) dialog._close(null);
    $('#home').hidden = $('#tool').hidden = $('#workflow').hidden = true;
    S.studio = id === 'studio';
    setStudioChrome(S.studio);
    if (id === 'workflow') { $('#workflow').hidden = false; Workflow.render($('#workflow')); }
    else if (id === 'studio') { $('#tool').hidden = false; openStudio(); }
    else if (TOOLS[id]) { $('#tool').hidden = false; openTool(TOOLS[id]); }
    else { $('#home').hidden = false; renderHome(); }
    $$('.topnav a').forEach(a => a.classList.toggle('cur', a.dataset.nav === (id === 'workflow' || id === 'studio' ? id : TOOLS[id] ? '' : 'home')));
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  /* ---------- tool view ---------- */
  function openTool(t, keep) {
    S.tool = t; S.state = {};
    if (S.studio) S.files = WS.filesFor(t);
    else { S.files = S.carry && t.accepts(S.carry) ? [S.carry] : []; S.carry = null; }
    $('#tIcon').innerHTML = iconSvg(t); $('#tName').textContent = t.name; $('#tDesc').textContent = t.desc;
    if (S.studio) { $('#curTool').innerHTML = `<div class="ticon">${iconSvg(t)}</div><div><b>${esc(t.name)}</b><span>${esc(t.desc)}</span></div>`; renderRail(); }
    $('#tNote').innerHTML = t.note || '';
    document.title = (S.studio ? 'Studio · ' : '') + t.name + ' · PDF OP';
    const fi = $('#fileIn'); fi.accept = S.studio ? STUDIO_ACCEPT : (t.accept || '.pdf,application/pdf'); fi.multiple = S.studio || !!t.multiple;
    if (t.capture) fi.setAttribute('capture', 'environment'); else fi.removeAttribute('capture');
    $('#drop').hidden = !!t.noFiles && !S.studio;
    $('#dropTitle').textContent = t.dropTitle || (t.multiple ? 'Choose files' : 'Choose a file');
    $('#dropHint').textContent = t.dropHint || 'or drop ' + (t.multiple ? 'them' : 'it') + ' here';
    $('#stage').innerHTML = ''; if (!keep) $('#results').innerHTML = ''; $('#prog').hidden = true;
    $('#runBtn').textContent = t.runLabel || t.name;
    const fields = typeof t.fields === 'function' ? t.fields(S) : (t.fields || []);
    S.fields = fields;
    renderFields(fields, $('#opts'));
    t.init && t.init(ctx());
    filesChanged();
  }
  function ctx() {
    return {
      tool: S.tool, files: S.files, state: S.state, stage: $('#stage'),
      opts: readFields(S.fields, $('#opts')),
      progress, refresh: filesChanged, setFiles: f => { S.files = f; filesChanged(); },
    };
  }
  function progress(frac, msg) {
    $('#prog').hidden = false;
    if (frac != null) $('#progBar').style.width = Math.round(clamp(frac, 0, 1) * 100) + '%';
    if (msg != null) $('#progMsg').textContent = msg;
  }

  async function addFiles(list) {
    const t = S.tool; if (!t) return;
    if (S.studio) { WS.add([...list]); return; }
    let fs = [...list].filter(f => t.accepts(f));
    if (!fs.length) { toast('That file type does not fit this tool.'); return; }
    if (!t.multiple) { S.files = [fs[0]]; S.state = {}; }
    else S.files = S.files.concat(fs);
    if (t.max && S.files.length > t.max) S.files = S.files.slice(-t.max);
    $('#results').innerHTML = '';
    filesChanged();
  }
  async function filesChanged() {
    const t = S.tool; const ul = $('#files');
    if (S.studio) return studioFilesChanged();
    ul.hidden = false;
    ul.innerHTML = S.files.map((f, i) => `<li data-i="${i}"><span class="tn"></span><div><div class="fn">${esc(f.name)}</div><div class="fm">${fmtBytes(f.size)}<span class="pc"></span></div></div><div class="fa">${t.multiple && S.files.length > 1 ? `<button class="ib" data-a="up" title="Move up" aria-label="Move up">↑</button><button class="ib" data-a="dn" title="Move down" aria-label="Move down">↓</button>` : ''}<button class="ib" data-a="rm" title="Remove" aria-label="Remove">×</button></div></li>`).join('');
    $('#drop').classList.toggle('compact', S.files.length > 0);
    if (S.files.length) { $('#dropTitle').textContent = t.multiple ? 'Add more files' : 'Replace file'; $('#dropHint').textContent = ''; }
    else { $('#dropTitle').textContent = t.dropTitle || (t.multiple ? 'Choose files' : 'Choose a file'); $('#dropHint').textContent = t.dropHint || 'or drop ' + (t.multiple ? 'them' : 'it') + ' here'; }
    const okCount = t.noFiles || S.files.length >= (t.min || 1);
    $('#runBtn').disabled = !okCount || S.busy;
    // thumbs (async, best-effort)
    S.files.forEach(async (f, i) => {
      const li = ul.querySelector(`li[data-i="${i}"]`); if (!li) return;
      try {
        if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
          const d = await openJsFile(f, { prompt: false });
          const c = await renderThumb(d, 1, 48); li.querySelector('.tn').appendChild(c);
          li.querySelector('.pc').textContent = ' · ' + d.numPages + (d.numPages === 1 ? ' page' : ' pages');
          d.destroy();
        } else if (/^image\//.test(f.type)) {
          const img = new Image(); img.src = URL.createObjectURL(f); img.alt = ''; li.querySelector('.tn').appendChild(img);
        } else li.querySelector('.tn').innerHTML = `<span class="ph" style="display:grid;place-items:center;width:48px;height:60px;border:1px solid var(--rule);border-radius:4px;font:600 11px var(--sans);color:var(--teal)">${esc(f.name.split('.').pop().toUpperCase().slice(0, 4))}</span>`;
      } catch (e) { li.querySelector('.pc').textContent = /password/i.test(e && (e.name + e.message)) || e === undefined ? ' · password protected' : ' · could not preview'; }
    });
    if (t.setup) {
      try { await t.setup(ctx()); } catch (e) { console.error(e); $('#stage').innerHTML = `<p class="warn">${esc(e.message || e)}</p>`; }
    }
  }
  $('#files').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const i = +b.closest('li').dataset.i, a = b.dataset.a, f = S.files;
    if (a === 'rm') { f.splice(i, 1); S.state = {}; $('#stage').innerHTML = ''; }
    if (a === 'up' && i > 0) [f[i - 1], f[i]] = [f[i], f[i - 1]];
    if (a === 'dn' && i < f.length - 1) [f[i + 1], f[i]] = [f[i], f[i + 1]];
    filesChanged();
  });
  $('#fileIn').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => { e.preventDefault(); if (!$('#tool').hidden && e.target.closest && !e.target.closest('#drop')) addFiles(e.dataTransfer.files); else if (!$('#home').hidden && e.target.closest && !e.target.closest('#homeDrop') && e.dataTransfer.files[0]) quick(e.dataTransfer.files[0]); });

  $('#runBtn').addEventListener('click', run);
  async function run() {
    const t = S.tool; if (S.busy) return;
    S.busy = true; $('#runBtn').disabled = true; $('#results').innerHTML = '';
    progress(0, 'Starting…');
    const t0 = performance.now();
    try {
      const c = ctx();
      let r = await t.run(c);
      if (Array.isArray(r)) r = { outs: r };
      if (S.studio) await WS.afterRun(t, c.files, r);
      showResults(r, t, performance.now() - t0);
      progress(1, 'Done');
    } catch (e) {
      console.error(e);
      $('#results').innerHTML = `<div class="res"><div class="reshead"><span class="ok bad"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 7v6M12 16.5v.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></span><div><h3>That didn’t work</h3><p class="warn">${esc(e && e.message || e)}</p></div></div></div>`;
      $('#prog').hidden = true;
    } finally { S.busy = false; $('#runBtn').disabled = !(t.noFiles || S.files.length >= (t.min || 1)); if (S.studio) WS.renderBar(); }
  }

  async function showResults(r, t, ms) {
    const host = $('#results'); const outs = r.outs || [];
    const box = document.createElement('div'); box.className = 'res';
    box.innerHTML = `<div class="reshead"><span class="ok"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div><h3>${esc(r.title || (outs.length ? (outs.length === 1 ? 'Your file is ready' : outs.length + ' files are ready') : 'Done'))}</h3>${r.summary ? `<p>${r.summary}</p>` : `<p>Done ${ms < 1000 ? "in under a second" : "in " + (ms / 1000).toFixed(1) + " s"}, without leaving your device.</p>`}</div></div>`;
    outs.forEach((o, i) => {
      const row = document.createElement('div'); row.className = 'resrow';
      row.innerHTML = `<span class="pv"><span class="ph">${esc(o.ext.toUpperCase())}</span></span><div><div class="fn">${esc(o.name)}</div><div class="fm">${fmtBytes(o.size)}${o.meta ? ' · ' + esc(o.meta) : ''}</div></div><button class="btn dl" type="button">Download</button>`;
      row.querySelector('button').onclick = () => saveOut(o);
      box.appendChild(row);
      if (i < 12) previewInto(o, row.querySelector('.pv'));
    });
    const acts = document.createElement('div'); acts.className = 'resacts';
    if (outs.length > 1) { const b = document.createElement('button'); b.className = 'btn dl'; b.textContent = 'Download all as ZIP'; b.onclick = async () => saveOut(await zipOuts(outs, (r.zipName || t.id) + '.zip')); acts.appendChild(b); }
    if (S.studio && r.applied) {
      const ap = document.createElement('div'); ap.className = 'applied';
      ap.innerHTML = `<span>${esc(r.applied)}</span><button class="btn" type="button">↶ Undo</button>`;
      ap.querySelector('button').onclick = () => WS.undo();
      box.insertBefore(ap, box.children[1]);
    }
    if (!S.studio && outs.some(o => STUDIO_OK(o))) {
      const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = 'Keep working in Studio';
      b.onclick = () => { WS.reset(outs.filter(STUDIO_OK).map(o => new File([o.blob], o.name, { type: MIME[o.ext] || '' }))); location.hash = 'studio'; };
      acts.appendChild(b);
    }
    const pdfOut = !S.studio && outs.length === 1 && outs[0].ext === 'pdf' ? outs[0] : null;
    if (pdfOut) {
      const sel = document.createElement('select'); sel.style.width = 'auto'; sel.setAttribute('aria-label', 'Continue with another tool');
      sel.innerHTML = '<option value="">Continue with this file in…</option>' + ORDER.filter(id => TOOLS[id] && TOOLS[id].accepts({ name: 'x.pdf', type: 'application/pdf' }) && id !== t.id).map(id => `<option value="${id}">${esc(TOOLS[id].name)}</option>`).join('');
      sel.onchange = () => { if (!sel.value) return; S.carry = new File([pdfOut.blob], pdfOut.name, { type: 'application/pdf' }); location.hash = sel.value; };
      acts.appendChild(sel);
    }
    if (acts.children.length) box.appendChild(acts);
    if (r.node) box.appendChild(r.node);
    if (r.html) { const d = document.createElement('div'); d.innerHTML = r.html; box.appendChild(d); }
    host.innerHTML = ''; host.appendChild(box);
    host.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  async function previewInto(o, el) {
    try {
      if (o.ext === 'pdf') {
        const d = await openJs(new Uint8Array(await o.blob.arrayBuffer()), { prompt: false });
        const c = await renderThumb(d, 1, 64); el.innerHTML = ''; el.appendChild(c);
        const pages = d.numPages + (d.numPages === 1 ? ' page' : ' pages');
        const fm = el.parentElement.querySelector('.fm'); if (fm && !/ pages?\b/.test(fm.textContent)) fm.textContent += ' · ' + pages;
        d.destroy();
      } else if (/^(jpg|png|webp)$/.test(o.ext)) { const img = new Image(); img.src = URL.createObjectURL(o.blob); img.alt = ''; el.innerHTML = ''; el.appendChild(img); }
    } catch (e) { /* preview optional */ }
  }


  /* ================= STUDIO: every tool on one screen ================= */
  const STUDIO_ACCEPT = '.pdf,application/pdf,.docx,.xlsx,.xls,.xlsm,.ods,.csv,.pptx,image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.html,.htm';
  const STUDIO_OK = o => /^(pdf|docx|xlsx|pptx|jpg|png)$/.test(o.ext);
  let uid = 0;
  const WS = window.WS = {
    files: [], hist: [], fut: [], exports: [],
    snap() { return this.files.map(x => ({ ...x })); },
    reset(fs) { this.files = fs.map(f => ({ id: ++uid, file: f, sel: true })); this.hist = []; this.fut = []; this.exports = []; },
    add(list) {
      const ok = list.filter(f => ORDER.some(id => TOOLS[id] && !TOOLS[id].noFiles && TOOLS[id].accepts(f)));
      if (!ok.length) { toast('No tool opens that file type.'); return; }
      this.files.push(...ok.map(f => ({ id: ++uid, file: f, sel: true })));
      if (ok.length < list.length) toast(`${list.length - ok.length} file(s) skipped: unsupported type.`);
      this.refresh();
    },
    filesFor(t) {
      if (t.noFiles) return [];
      let fs = this.files.filter(x => x.sel && t.accepts(x.file)).map(x => x.file);
      if (!fs.length) fs = this.files.filter(x => t.accepts(x.file)).map(x => x.file); // fall back to any matching file
      if (!t.multiple) fs = fs.slice(0, 1);
      if (t.max) fs = fs.slice(0, t.max);
      return fs;
    },
    refresh(keepResults) { if (S.studio && S.tool) openTool(S.tool, keepResults); },
    commit(next, label) { this.hist.push({ files: this.snap(), label }); if (this.hist.length > 40) this.hist.shift(); this.fut = []; this.files = next; },
    undo() { const h = this.hist.pop(); if (!h) return; this.fut.push({ files: this.snap(), label: h.label }); this.files = h.files; toast('Undid ' + h.label); this.refresh(); },
    redo() { const f = this.fut.pop(); if (!f) return; this.hist.push({ files: this.snap(), label: f.label }); this.files = f.files; toast('Redid ' + f.label); this.refresh(); },
    jump(i) { // step back to the state before history entry i (redo still works)
      if (i < 0 || i >= this.hist.length) return;
      while (this.hist.length > i) { const h = this.hist.pop(); this.fut.push({ files: this.snap(), label: h.label }); this.files = h.files; }
      toast('Went back in history'); this.refresh();
    },
    async afterRun(t, used, r) {
      const outs = r.outs || [];
      const keep = outs.filter(o => o.ext === 'pdf');
      const other = outs.filter(o => o.ext !== 'pdf');
      other.forEach(o => this.exports.unshift({ o, from: t.name }));
      if (!$('#autoApply').checked || t.noApply || !keep.length) { if (other.length) r.applied = null; return; }
      const usedSet = new Set(used);
      const firstIdx = this.files.findIndex(x => usedSet.has(x.file));
      const rest = this.files.filter(x => !usedSet.has(x.file));
      const clean = n => n.replace(/(_(compressed|numbered|watermarked|edited|signed|redacted|cropped|form|protected|unlocked|rotated|organized|pdfa|repaired|ocr|processed))+(?=\.pdf$)/i, '');
      const fresh = keep.map(o => ({ id: ++uid, file: new File([o.blob], clean(o.name), { type: 'application/pdf' }), sel: true }));
      const at = firstIdx < 0 ? rest.length : Math.min(firstIdx, rest.length);
      rest.splice(at, 0, ...fresh);
      this.commit(rest, t.name);
      r.applied = fresh.length === 1 ? `Applied: ${fresh[0].file.name} is now your working file.` : `Applied: ${fresh.length} files are now in your workspace.`;
      // re-open the same tool on the new file, keeping the results card visible
      setTimeout(() => this.refresh(true), 0);
    },
    renderBar() {
      const ws = $('#ws'); ws.hidden = !this.files.length && !this.exports.length && !this.hist.length;
      const trail = this.hist.length ? `<div class="trail"><span>History</span>${this.hist.map((h, i) => `<button type="button" data-j="${i}" title="Go back to before this step">${i === 0 ? 'Original' : esc(this.hist[i - 1].label)}</button><i>→</i>`).join('')}<b>${esc(this.hist[this.hist.length - 1].label)}</b></div>` : '';
      ws.innerHTML = `<div class="wshead"><h2>Workspace</h2><span>${this.files.length} file${this.files.length === 1 ? '' : 's'}${this.files.length > 1 ? ' · tick the ones the tool should use' : ''}</span><label class="btn sm" for="fileIn">+ Add files</label></div>
        <div class="wsfiles">${this.files.map((x, i) => `<div class="wsf${x.sel ? ' on' : ''}${S.files.includes(x.file) ? ' used' : ''}" data-i="${i}">
          <label class="wck" title="Use this file"><input type="checkbox" ${x.sel ? 'checked' : ''} aria-label="Use ${esc(x.file.name)}"></label>
          <span class="wtn"><span class="ph">${esc(x.file.name.split('.').pop().toUpperCase().slice(0, 4))}</span></span>
          <div class="wmeta"><b>${esc(x.file.name)}</b><span>${fmtBytes(x.file.size)}<i class="pc"></i></span></div>
          <div class="wact"><button class="ib" data-a="l" aria-label="Move left">←</button><button class="ib" data-a="r" aria-label="Move right">→</button><button class="ib" data-a="dl" aria-label="Download">⤓</button><button class="ib" data-a="x" aria-label="Remove">×</button></div></div>`).join('')}</div>
        ${trail}
        ${this.exports.length ? `<div class="exports"><span>Exports</span>${this.exports.map((e, i) => `<button class="xp" type="button" data-x="${i}" title="From ${esc(e.from)}"><b>${esc(e.o.ext.toUpperCase())}</b><span>${esc(e.o.name)}</span></button>`).join('')}</div>` : ''}`;
      this.files.forEach(async (x, i) => {
        const el = ws.querySelector(`.wsf[data-i="${i}"] .wtn`); if (!el) return;
        try {
          if (/\.pdf$/i.test(x.file.name)) { const d = await openJsFile(x.file, { prompt: false }); const c = await renderThumb(d, 1, 56); el.innerHTML = ''; el.appendChild(c); el.parentElement.querySelector('.pc').textContent = ' · ' + d.numPages + ' p'; d.destroy(); }
          else if (/^image\//.test(x.file.type)) { const im = new Image(); im.src = URL.createObjectURL(x.file); im.alt = ''; el.innerHTML = ''; el.appendChild(im); }
        } catch (_) { const pc = el.parentElement.querySelector('.pc'); if (pc) pc.textContent = ' · locked'; }
      });
      $('#wsUndo').disabled = !this.hist.length; $('#wsRedo').disabled = !this.fut.length; $('#wsSave').disabled = !this.files.length;
      $('#wsSave').textContent = this.files.length > 1 ? 'Download all' : 'Download';
    },
  };
  $('#ws').addEventListener('click', async e => {
    const j = e.target.closest('[data-j]'); if (j) { WS.jump(+j.dataset.j); return; }
    const xp = e.target.closest('[data-x]'); if (xp) { saveOut(WS.exports[+xp.dataset.x].o); return; }
    const card = e.target.closest('.wsf'); if (!card) return;
    const i = +card.dataset.i, f = WS.files;
    if (e.target.matches('.wck input')) { f[i].sel = e.target.checked; WS.refresh(); return; }
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'x') { WS.commit(f.filter((_, k) => k !== i), 'Remove ' + f[i].file.name); WS.refresh(); }
    if (a === 'l' && i > 0) { [f[i - 1], f[i]] = [f[i], f[i - 1]]; WS.refresh(); }
    if (a === 'r' && i < f.length - 1) { [f[i + 1], f[i]] = [f[i], f[i + 1]]; WS.refresh(); }
    if (a === 'dl') saveOut(outFile(f[i].file.name, f[i].file));
  });
  $('#wsUndo').onclick = () => WS.undo(); $('#wsRedo').onclick = () => WS.redo();
  $('#wsSave').onclick = async () => { const outs = WS.files.map(x => outFile(x.file.name, x.file)); saveOut(outs.length === 1 ? outs[0] : await zipOuts(outs, 'pdf-op-workspace.zip')); };
  document.addEventListener('keydown', e => {
    if (!S.studio || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
    if ($('#stage .pages')) return; // the page editor has its own undo
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? WS.redo() : WS.undo(); }
  });

  let railQ = '';
  function renderRail() {
    const rail = $('#rail');
    const has = t => t.noFiles || WS.files.some(x => t.accepts(x.file));
    const groups = CATS.slice(1).map(([k, l]) => {
      const ts = ORDER.map(id => TOOLS[id]).filter(t => t && t.cat === k && (!railQ || (t.name + ' ' + (t.keys || '')).toLowerCase().includes(railQ)));
      return ts.length ? `<div class="rg"><h4>${l}</h4>${ts.map(t => `<button type="button" class="ri${S.tool === t ? ' cur' : ''}${has(t) ? '' : ' dim'}" data-t="${t.id}"><span class="ticon">${iconSvg(t)}</span>${esc(t.name)}</button>`).join('')}</div>` : '';
    }).join('');
    const keepFocus = document.activeElement && document.activeElement.id === 'railQ';
    rail.innerHTML = `<input type="search" id="railQ" placeholder="Find a tool" value="${esc(railQ)}" aria-label="Find a tool"><div class="rlist">${groups || '<p class="note">No match.</p>'}</div>`;
    if (keepFocus) { const q = $('#railQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    const cur = rail.querySelector('.ri.cur'); if (cur && !keepFocus) cur.scrollIntoView({ block: 'nearest' });
  }
  $('#rail').addEventListener('click', e => { const b = e.target.closest('.ri'); if (!b) return; openTool(TOOLS[b.dataset.t]); if (matchMedia('(max-width:940px)').matches) $('#curTool').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('#rail').addEventListener('input', e => { if (e.target.id === 'railQ') { railQ = e.target.value.trim().toLowerCase(); renderRail(); } });

  function setStudioChrome(on) {
    $('#tool').classList.toggle('studio', on);
    $('#studioHead').hidden = !on; $('.toolhead').hidden = on;
    $('#rail').hidden = !on; $('#ws').hidden = !on; $('#curTool').hidden = !on; $('#using').hidden = !on;
  }
  function openStudio() {
    $('#sIcon').innerHTML = iconSvg({ cat: 'organize', id: 'organize-pdf' });
    const first = WS.files.length && ORDER.map(id => TOOLS[id]).find(t => t && WS.files.some(x => t.accepts(x.file)));
    const t = S.tool && (S.tool.noFiles || !WS.files.length || WS.files.some(x => S.tool.accepts(x.file))) ? S.tool : (first || TOOLS['compress-pdf']);
    openTool(t);
  }
  async function studioFilesChanged() {
    const t = S.tool; $('#files').hidden = true; $('#files').innerHTML = '';
    const empty = !WS.files.length;
    $('#drop').classList.toggle('compact', !empty); $('#drop').hidden = !empty;
    $('#dropTitle').textContent = 'Drop your files to start'; $('#dropHint').textContent = 'PDF, Word, Excel, PowerPoint, images or HTML. Then pick any tool on the left.';
    WS.renderBar();
    const n = S.files.length; const need = t.min || 1;
    const u = $('#using');
    if (t.noFiles) u.textContent = 'This tool makes a new PDF; it will be added to your workspace.';
    else if (!n) u.innerHTML = empty ? 'Add a file to begin.' : `<b>No matching file.</b> ${esc(t.name)} needs ${esc(describeAccept(t))}.`;
    else u.innerHTML = `Using <b>${n === 1 ? esc(S.files[0].name) : n + ' files'}</b>${n < need ? ` · needs ${need}` : ''}`;
    $('#runBtn').disabled = !(t.noFiles || n >= need) || S.busy;
    renderRail();
    if (t.setup) { try { await t.setup(ctx()); } catch (e) { console.error(e); $('#stage').innerHTML = `<p class="warn">${esc(e.message || e)}</p>`; } }
  }
  function describeAccept(t) {
    const a = t.accept || '.pdf';
    if (/docx/.test(a)) return 'a Word (.docx) file'; if (/pptx/.test(a)) return 'a PowerPoint (.pptx) file'; if (/xlsx/.test(a)) return 'an Excel or CSV file';
    if (/image/.test(a)) return 'image files'; return t.min > 1 ? `${t.min} PDFs` : 'a PDF';
  }

  /* ---------- AI settings ---------- */
  $('#aiBtn').addEventListener('click', async () => {
    const s = await AI.sample();
    const body = `<p>${s ? 'This page can ask Claude directly, so AI tools work without a key. You can still add a key to use your own account.' : 'AI Summarizer and Translate PDF need a language model. Paste an Anthropic API key to use them. The key is kept in this browser only and is sent only to api.anthropic.com.'}</p>
      <label class="fld"><span>Anthropic API key</span><input type="password" id="aiKey" value="${esc(AI.key())}" placeholder="sk-ant-…"></label>
      <label class="fld"><span>Model</span><input type="text" id="aiModel" value="${esc(AI.model())}"></label>
      <p class="note">Only text extracted from your PDF is sent, never the file itself.</p>`;
    const ok = await dialog({ title: 'AI settings', body, buttons: [{ label: 'Cancel', value: false }, { label: 'Save', primary: true, value: () => ({ k: $('#aiKey').value.trim(), m: $('#aiModel').value.trim() }) }] });
    if (ok) { try { localStorage.setItem('pdfop_key', ok.k); localStorage.setItem('pdfop_model', ok.m || 'claude-haiku-5-5'); toast('AI settings saved'); } catch (_) { toast('This browser blocks saving settings.'); } }
  });

  route();
}
