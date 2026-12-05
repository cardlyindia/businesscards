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
      html += `<h2 class="cathead">Automate<small>Batch processing</small></h2><a class="card flow" href="#workflow"><span class="go" aria-hidden="true">→</span><div class="ticon">${iconSvg({ cat: 'flow', id: 'flow' })}</div><h3>Create a workflow</h3><p>Chain tools such as compress, number, watermark and protect into a saved recipe, then run it on any batch of files.</p></a>`;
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
    $('#quickRes').innerHTML = `<p><b>${esc(f.name)}</b> · ${fmtBytes(f.size)}</p>` + (ok.length ? `<div class="qs">${ok.map(t => `<button class="chip" type="button" data-t="${t.id}">${esc(t.name)}</button>`).join('')}</div>` : '<p>No tool takes this file type.</p>');
    $('#quickRes').onclick = e => { const id = e.target.dataset.t; if (!id) return; S.carry = f; location.hash = id; };
  }
  $('#homeIn').addEventListener('change', e => { if (e.target.files[0]) quick(e.target.files[0]); e.target.value = ''; });
  const hd = $('#homeDrop');
  ['dragenter', 'dragover'].forEach(ev => hd.addEventListener(ev, e => { e.preventDefault(); hd.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => hd.addEventListener(ev, e => { e.preventDefault(); hd.classList.remove('over'); }));
  hd.addEventListener('drop', e => e.dataTransfer.files[0] && quick(e.dataTransfer.files[0]));

  /* ---------- footer ---------- */
  $('#footCols').innerHTML = CATS.slice(1).map(([k, l]) => `<div><h4>${l}</h4>${ORDER.map(id => TOOLS[id]).filter(t => t && t.cat === k).map(t => `<a href="#${t.id}">${esc(t.name)}</a>`).join('')}</div>`).join('') + '<div><h4>Automate</h4><a href="#workflow">Workflows</a></div>';
  document.addEventListener('keydown', e => { if (e.key === '/' && !$('#home').hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#search').focus(); } });

  /* ---------- routing ---------- */
  function route() {
    const id = location.hash.slice(1);
    if (!$('#dlg').hidden && dialog._close) dialog._close(null);
    $('#home').hidden = $('#tool').hidden = $('#workflow').hidden = true;
    if (id === 'workflow') { $('#workflow').hidden = false; Workflow.render($('#workflow')); }
    else if (TOOLS[id]) { $('#tool').hidden = false; openTool(TOOLS[id]); }
    else { $('#home').hidden = false; renderHome(); }
    $$('.topnav a').forEach(a => a.classList.toggle('cur', (a.dataset.nav === 'workflow') === (id === 'workflow') && (id === 'workflow' || !TOOLS[id])));
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  /* ---------- tool view ---------- */
  function openTool(t) {
    S.tool = t; S.state = {}; S.files = S.carry && t.accepts(S.carry) ? [S.carry] : []; S.carry = null;
    $('#tIcon').innerHTML = iconSvg(t); $('#tName').textContent = t.name; $('#tDesc').textContent = t.desc;
    $('#tNote').innerHTML = t.note || '';
    document.title = t.name + ' · PDF OP';
    const fi = $('#fileIn'); fi.accept = t.accept || '.pdf,application/pdf'; fi.multiple = !!t.multiple;
    if (t.capture) fi.setAttribute('capture', 'environment'); else fi.removeAttribute('capture');
    $('#drop').hidden = !!t.noFiles;
    $('#dropTitle').textContent = t.dropTitle || (t.multiple ? 'Choose files' : 'Choose a file');
    $('#dropHint').textContent = t.dropHint || 'or drop ' + (t.multiple ? 'them' : 'it') + ' here';
    $('#stage').innerHTML = ''; $('#results').innerHTML = ''; $('#prog').hidden = true;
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
      showResults(r, t, performance.now() - t0);
      progress(1, 'Done');
    } catch (e) {
      console.error(e);
      $('#results').innerHTML = `<div class="res"><div class="reshead"><span class="ok bad"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 7v6M12 16.5v.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></span><div><h3>That didn’t work</h3><p class="warn">${esc(e && e.message || e)}</p></div></div></div>`;
      $('#prog').hidden = true;
    } finally { S.busy = false; $('#runBtn').disabled = !(t.noFiles || S.files.length >= (t.min || 1)); }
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
    const pdfOut = outs.length === 1 && outs[0].ext === 'pdf' ? outs[0] : null;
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
