/* ---------- seleksi, hapus, duplikat, salin/tempel, context menu ---------- */
function closeDrawSettings() {
  draw.settingsOpen = false;
  if (drawPanelEl) { drawPanelEl.classList.remove('on'); drawPanelEl.textContent = ''; }
}
function drawSelect(id) {
  draw.selId = id || null;
  if (!id) closeDrawSettings();
  else if (draw.settingsOpen) renderDrawSettings();
  draw.dirty = true; renderDrawTree();
}
function openDrawSettings(id) {
  const o = id ? draw.layer.find(function (q) { return q.id === id; }) : drawSelObj();
  if (!o) return;
  draw.selId = o.id; draw.settingsOpen = true; draw.setTab = 'GAYA';
  renderDrawSettings(); draw.dirty = true; renderDrawTree();
}
function drawStyleLive() {
  drawPushUndoOnce();
  draw.dirty = true; drawSaveDebounced();
}
function drawStyleCommit() {
  draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree();
}
function drawDeleteObj(id) {
  const i = draw.layer.findIndex(function (o) { return o.id === id; });
  if (i < 0) return;
  drawPushUndo();
  draw.layer.splice(i, 1);
  if (draw.selId === id) { draw.selId = null; closeDrawSettings(); }
  draw.dirty = true; drawSaveLayer(); renderDrawTree();
}
function drawDeleteSel() {
  const o = drawSelObj();
  if (!o) { toast('HAPUS TERPILIH', 'Pilih objek pada chart terlebih dahulu (mode Kursor).'); return; }
  drawDeleteObj(o.id);
}
function drawDeleteAll() {
  if (!draw.layer.length) { toast('HAPUS SEMUA', 'Belum ada objek gambar di simbol & timeframe ini.'); return; }
  let ok = true;
  try { ok = window.confirm('Hapus semua gambar di ' + state.coin + '/USDT ' + state.tf + '?'); } catch (e) { ok = true; }
  if (!ok) return;
  drawPushUndo(); draw.layer = []; draw.selId = null; closeDrawSettings();
  draw.dirty = true; drawSaveLayer(); renderDrawTree();
}
function drawShiftPts(pts, dIdx, mul) {
  const kl = state.klines;
  return pts.map(function (p) {
    let t = p.time;
    const oi = timeIndex.has(p.time) ? timeIndex.get(p.time) : null;
    if (oi != null && kl.length) t = kl[clamp(oi + dIdx, 0, kl.length - 1)].time;
    return { time: t, price: p.price * mul };
  });
}
function drawDuplicate(id) {
  const o = draw.layer.find(function (q) { return q.id === id; });
  if (!o) return;
  if (draw.layer.length >= 300) { toast('BATAS GAMBAR', 'Maksimal 300 objek per simbol + timeframe.', true); return; }
  drawPushUndo();
  const c = JSON.parse(JSON.stringify(o));
  c.id = 'd' + Date.now().toString(36) + (draw.idSeq++).toString(36);
  c.pts = drawShiftPts(c.pts, 4, 1.005);
  c.style.locked = false; c.style.hidden = false;
  c.style.name = (o.style.name || DRAW_TYPE_NAME[o.type] || 'Objek') + ' (salinan)';
  draw.layer.push(c); draw.selId = c.id;
  draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); if (draw.settingsOpen) renderDrawSettings();
}
function drawCopy() {
  const o = drawSelObj(); if (!o) return;
  draw.clip = JSON.parse(JSON.stringify(o));
  toast('OBJEK DISALIN', (DRAW_TYPE_NAME[o.type] || o.type) + ' disalin. Tekan Ctrl+V untuk menempel.');
}
function drawPaste() {
  if (!draw.clip) return;
  if (draw.layer.length >= 300) { toast('BATAS GAMBAR', 'Maksimal 300 objek per simbol + timeframe.', true); return; }
  drawPushUndo();
  const c = JSON.parse(JSON.stringify(draw.clip));
  c.id = 'd' + Date.now().toString(36) + (draw.idSeq++).toString(36);
  c.pts = drawShiftPts(c.pts, 6, 1.01);
  c.style.locked = false; c.style.hidden = false;
  c.style.name = (DRAW_TYPE_NAME[c.type] || 'Objek') + ' (tempel)';
  draw.layer.push(c); draw.selId = c.id;
  draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); if (draw.settingsOpen) renderDrawSettings();
}
function openDrawCtx(x, y, o) {
  if (!drawCtxEl) return;
  draw.ctxId = o.id;
  drawCtxEl.textContent = '';
  const mk = function (label, fn, danger) {
    const b = h('button', 'dctx-item' + (danger ? ' danger' : ''), label); b.type = 'button';
    b.addEventListener('click', function () { closeDrawCtx(); fn(); });
    drawCtxEl.appendChild(b);
  };
  mk('⚙ Pengaturan', function () { openDrawSettings(o.id); });
  mk('⧉ Duplikat', function () { drawDuplicate(o.id); });
  mk('📋 Salin', function () { drawCopy(); });
  mk(o.style.locked ? '🔓 Buka Kunci' : '🔒 Kunci', function () { drawPushUndo(); o.style.locked = !o.style.locked; draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings(); });
  mk(o.style.hidden ? '👁 Tampilkan' : '🚫 Sembunyikan', function () { drawPushUndo(); o.style.hidden = !o.style.hidden; draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings(); });
  drawCtxEl.appendChild(h('div', 'dctx-sep'));
  mk('🗑 Hapus', function () { drawDeleteObj(o.id); }, true);
  drawCtxEl.classList.add('on');
  const w = 172, hgt = 206;
  drawCtxEl.style.left = Math.max(4, Math.min(x, window.innerWidth - w - 6)) + 'px';
  drawCtxEl.style.top = Math.max(4, Math.min(y, window.innerHeight - hgt - 6)) + 'px';
}
function closeDrawCtx() {
  if (drawCtxEl) drawCtxEl.classList.remove('on');
  draw.ctxId = null;
}
function drawZoomToObject(o) {
  if (chartMode !== 'lwc' || !chart) return;
  let ia = Infinity, ib = -Infinity;
  for (let i = 0; i < o.pts.length; i++) { const idx = timeIndex.get(o.pts[i].time); if (idx != null) { if (idx < ia) ia = idx; if (idx > ib) ib = idx; } }
  if (!Number.isFinite(ia)) return;
  try { chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, ia - 8), to: Math.min(state.klines.length - 1, ib + 8) }); } catch (e) { /* noop */ }
  draw.dirty = true;
}

/* ---------- editor teks inline ---------- */
function openDrawText(o, isNew, x, y) {
  if (!drawTextEl || !o) return;
  draw.textEdit = { id: o.id, isNew: !!isNew, old: o.style.text || '', done: false };
  drawTextEl.value = o.style.text || '';
  const px = clamp(x, 6, Math.max(6, chartContainerEl.clientWidth - 170)), py = clamp(y, 6, Math.max(6, chartContainerEl.clientHeight - 36));
  drawTextEl.style.left = px + 'px'; drawTextEl.style.top = py + 'px';
  drawTextEl.classList.add('on');
  setTimeout(function () { try { drawTextEl.focus(); drawTextEl.select(); } catch (e) { /* noop */ } }, 0);
}
function drawCommitText() {
  const te = draw.textEdit; if (!te || te.done) return;
  te.done = true;
  const o = draw.layer.find(function (q) { return q.id === te.id; });
  const val = drawTextEl.value.trim();
  drawTextEl.classList.remove('on');
  draw.textEdit = null;
  if (o) {
    if (!val && te.isNew) { const i = draw.layer.indexOf(o); if (i >= 0) draw.layer.splice(i, 1); draw.selId = null; closeDrawSettings(); }
    else o.style.text = val || (DRAW_TYPE_NAME[o.type] || 'Teks');
  }
  draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings();
}
function drawCancelText() {
  const te = draw.textEdit; if (!te) return;
  te.done = true;
  const o = draw.layer.find(function (q) { return q.id === te.id; });
  drawTextEl.classList.remove('on');
  draw.textEdit = null;
  if (o) {
    if (te.isNew) { const i = draw.layer.indexOf(o); if (i >= 0) draw.layer.splice(i, 1); draw.selId = null; closeDrawSettings(); }
    else o.style.text = te.old;
  }
  draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings();
}
function drawTextKey(ev) {
  if (!draw.textEdit) return;
  if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); drawCommitText(); }
  else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); drawCancelText(); }
  else ev.stopPropagation();
}

/* ---------- panel pengaturan per objek (live preview) ---------- */
function dpRange(label, min, max, step, val, fmt, onInput) {
  const r = h('div', 'dp-row'); r.appendChild(h('label', '', label));
  const inp = document.createElement('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = val;
  const out = h('span', 'dp-val', fmt(+val));
  inp.addEventListener('input', function () { const v = +inp.value; out.textContent = fmt(v); onInput(v, false); });
  inp.addEventListener('change', function () { onInput(+inp.value, true); });
  r.appendChild(inp); r.appendChild(out); return r;
}
function dpSelect(label, val, opts, onChange) {
  const r = h('div', 'dp-row'); r.appendChild(h('label', '', label));
  const s = document.createElement('select');
  for (let i = 0; i < opts.length; i++) { const op = document.createElement('option'); op.value = opts[i][0]; op.textContent = opts[i][1]; if (opts[i][0] === val) op.selected = true; s.appendChild(op); }
  s.addEventListener('change', function () { onChange(s.value); });
  r.appendChild(s); return r;
}
function dpTextRow(label, val, ph, onInput) {
  const r = h('div', 'dp-row'); r.appendChild(h('label', '', label));
  const inp = document.createElement('input'); inp.type = 'text'; inp.value = val || ''; inp.placeholder = ph || '';
  inp.addEventListener('input', function () { onInput(inp.value, false); });
  inp.addEventListener('change', function () { onInput(inp.value, true); });
  r.appendChild(inp); return r;
}
function dpCheck(label, checked, onChange) {
  const lb = h('label', 'dp-check');
  const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!checked;
  cb.addEventListener('change', function () { onChange(cb.checked); });
  lb.appendChild(cb); lb.appendChild(h('span', '', label)); return lb;
}
function drawColorRow(label, getFn, setFn) {
  const wrap = h('div');
  const row = h('div', 'dp-row'); row.appendChild(h('label', '', label));
  const inp = document.createElement('input'); inp.type = 'color'; inp.value = normHex(getFn());
  inp.addEventListener('input', function () { setFn(inp.value); drawStyleLive(); });
  inp.addEventListener('change', function () { setFn(inp.value); drawStyleCommit(); });
  row.appendChild(inp); wrap.appendChild(row);
  const sw = h('div', 'swatch-row');
  for (let i = 0; i < DRAW_SWATCHES.length; i++) {
    const k = DRAW_SWATCHES[i];
    const b = h('button', 'dp-swatch'); b.type = 'button'; b.title = DRAW_SWATCH_NAMES[k] || k;
    b.style.background = COL['--' + k];
    (function (kk) { b.addEventListener('click', function () { setFn(COL['--' + kk]); inp.value = normHex(COL['--' + kk]); drawStyleLive(); drawStyleCommit(); }); })(k);
    sw.appendChild(b);
  }
  wrap.appendChild(sw); return wrap;
}
function renderDrawSettings() {
  if (!drawPanelEl) return;
  const o = drawSelObj();
  if (!o || !draw.settingsOpen) { drawPanelEl.classList.remove('on'); return; }
  drawPanelEl.textContent = '';
  drawPanelEl.classList.add('on');
  const st = o.style;
  const head = h('div', 'dp-head');
  head.appendChild(h('span', '', (DRAW_TYPE_ICO[o.type] || '') + ' ' + (DRAW_TYPE_NAME[o.type] || o.type)));
  const x = h('button', 'dp-x', '✕'); x.type = 'button'; x.title = 'Tutup pengaturan'; x.addEventListener('click', closeDrawSettings);
  head.appendChild(x); drawPanelEl.appendChild(head);
  const tabDefs = [['GAYA', 'GAYA']];
  if (DRAW_FIB_TYPES[o.type]) tabDefs.push(['LEVELS', 'LEVELS']);
  tabDefs.push(['TEKS', 'TEKS'], ['VISIBILITY', 'VISIBILITY'], ['LAIN', 'LAIN']);
  let active = draw.setTab;
  if (!tabDefs.some(function (t) { return t[0] === active; })) active = 'GAYA';
  const tabs = h('div', 'dp-tabs');
  for (let i = 0; i < tabDefs.length; i++) {
    const td = tabDefs[i];
    const b = h('button', 'dp-tab' + (td[0] === active ? ' active' : ''), td[1]); b.type = 'button';
    (function (id) { b.addEventListener('click', function () { draw.setTab = id; renderDrawSettings(); }); })(td[0]);
    tabs.appendChild(b);
  }
  drawPanelEl.appendChild(tabs);
  const body = h('div');
  drawPanelEl.appendChild(body);
  if (active === 'GAYA') drawSettingsStyle(body, o);
  else if (active === 'LEVELS') drawSettingsLevels(body, o);
  else if (active === 'TEKS') drawSettingsText(body, o);
  else if (active === 'VISIBILITY') drawSettingsVis(body, o);
  else drawSettingsOther(body, o);
  const foot = h('div', 'dp-actions');
  const bSave = h('button', 'dp-btn primary', 'Selesai'); bSave.type = 'button'; bSave.addEventListener('click', closeDrawSettings); foot.appendChild(bSave);
  const bReset = h('button', 'dp-btn', 'Reset Gaya'); bReset.type = 'button';
  bReset.addEventListener('click', function () {
    drawPushUndo();
    const cur = o.style, keep = { text: cur.text, name: cur.name, locked: cur.locked, hidden: cur.hidden, tfVis: cur.tfVis, hoverOnly: cur.hoverOnly, textPos: cur.textPos, showPrice: cur.showPrice };
    o.style = Object.assign(drawDefaultStyle(o.type), keep);
    o.style.text = keep.text;
    draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawSettings(); renderDrawTree();
  });
  foot.appendChild(bReset);
  const bDel = h('button', 'dp-btn danger', 'Hapus'); bDel.type = 'button'; bDel.addEventListener('click', function () { drawDeleteObj(o.id); });
  foot.appendChild(bDel);
  drawPanelEl.appendChild(foot);
}
function drawSettingsStyle(body, o) {
  const st = o.style;
  body.appendChild(drawColorRow('Warna garis', function () { return st.color; }, function (v) { st.color = v; }));
  body.appendChild(dpRange('Ketebalan', 1, 4, 0.5, st.width == null ? 1.5 : st.width, function (v) { return v.toFixed(1) + 'px'; }, function (v, commit) { st.width = v; if (commit) drawStyleCommit(); else drawStyleLive(); }));
  body.appendChild(dpSelect('Style garis', st.lineStyle || 'solid', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']], function (v) { st.lineStyle = v; drawStyleLive(); drawStyleCommit(); }));
  body.appendChild(dpRange('Transparansi', 0, 100, 1, st.opacity == null ? 100 : st.opacity, function (v) { return v + '%'; }, function (v, commit) { st.opacity = v; if (commit) drawStyleCommit(); else drawStyleLive(); }));
  body.appendChild(h('div', 'dp-sec', 'ISIAN'));
  body.appendChild(drawColorRow('Warna isian', function () { return st.fill || st.color; }, function (v) { st.fill = v; }));
  body.appendChild(dpRange('Transparansi isian', 0, 100, 1, st.fillOpacity == null ? 12 : st.fillOpacity, function (v) { return v + '%'; }, function (v, commit) { st.fillOpacity = v; if (commit) drawStyleCommit(); else drawStyleLive(); }));
  body.appendChild(h('div', 'dp-sec', 'TEKS & LABEL'));
  body.appendChild(dpRange('Ukuran font', 8, 24, 1, st.fontSize == null ? 11 : st.fontSize, function (v) { return v + 'px'; }, function (v, commit) { st.fontSize = v; if (commit) drawStyleCommit(); else drawStyleLive(); }));
  body.appendChild(drawColorRow('Warna teks', function () { return st.textColor || COL['--text-primary']; }, function (v) { st.textColor = v; }));
}
function drawSettingsLevels(body, o) {
  const st = o.style;
  if (!Array.isArray(st.levels)) st.levels = (DRAW_DEFAULT_LEVELS[o.type] || [0.5]).map(function (v) { return { v: v, on: true, color: '' }; });
  body.appendChild(h('div', 'dp-sec', 'LEVEL FIBONACCI (' + st.levels.length + ')'));
  st.levels.forEach(function (l, i) {
    const row = h('div', 'dp-level');
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = l.on !== false; cb.title = 'Tampilkan level';
    cb.addEventListener('change', function () { drawPushUndo(); l.on = cb.checked; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); });
    row.appendChild(cb);
    const num = document.createElement('input'); num.type = 'number'; num.step = 'any'; num.value = l.v; num.title = 'Nilai level (bebas, mis. 0.886 atau 1.13)';
    num.addEventListener('input', function () { drawPushUndoOnce(); const v = parseFloat(num.value); if (Number.isFinite(v)) { l.v = v; draw.dirty = true; drawSaveDebounced(); } });
    num.addEventListener('change', function () { const v = parseFloat(num.value); if (Number.isFinite(v)) l.v = v; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); });
    row.appendChild(num);
    const col = document.createElement('input'); col.type = 'color'; col.value = normHex(l.color || st.color); col.title = 'Warna level (opsional)';
    col.addEventListener('input', function () { drawPushUndoOnce(); l.color = col.value; draw.dirty = true; drawSaveDebounced(); });
    col.addEventListener('change', function () { draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); });
    row.appendChild(col);
    const rm = h('button', 'dp-rm', '✕'); rm.type = 'button'; rm.title = 'Hapus level ini';
    rm.addEventListener('click', function () { drawPushUndo(); st.levels.splice(i, 1); draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawSettings(); });
    row.appendChild(rm);
    body.appendChild(row);
  });
  const acts = h('div', 'dp-actions');
  const add = h('button', 'dp-btn primary', '+ Tambah Level'); add.type = 'button';
  add.addEventListener('click', function () {
    drawPushUndo();
    const last = st.levels[st.levels.length - 1], prev = st.levels[st.levels.length - 2];
    let nv = 1.5;
    if (last && Number.isFinite(+last.v)) nv = Math.round((+last.v + (prev && Number.isFinite(+prev.v) ? (+last.v - +prev.v) : 0.1)) * 100000) / 100000;
    st.levels.push({ v: nv, on: true, color: '' });
    draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawSettings();
  });
  acts.appendChild(add);
  const rst = h('button', 'dp-btn', 'Reset ke Default'); rst.type = 'button';
  rst.addEventListener('click', function () {
    drawPushUndo();
    st.levels = (DRAW_DEFAULT_LEVELS[o.type] || []).map(function (v) { return { v: v, on: true, color: '' }; });
    draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawSettings();
  });
  acts.appendChild(rst);
  body.appendChild(acts);
  body.appendChild(h('div', 'season-note', 'Centang untuk menampilkan level, ubah angka untuk level custom (mis. 0.886 atau 1.13), warna per level opsional (default mengikuti warna garis).'));
}
function drawSettingsText(body, o) {
  const st = o.style;
  const r = h('div', 'dp-row'); r.appendChild(h('label', '', 'Isi teks'));
  const ta = document.createElement('textarea'); ta.value = st.text || ''; ta.placeholder = 'Tulis teks…';
  ta.addEventListener('input', function () { st.text = ta.value; drawStyleLive(); });
  ta.addEventListener('change', function () { st.text = ta.value; drawStyleCommit(); if (o.type === 'text' || o.type === 'callout') renderDrawTree(); });
  r.appendChild(ta); body.appendChild(r);
  body.appendChild(dpSelect('Posisi teks', st.textPos || 'top', [['top', 'Atas'], ['middle', 'Tengah'], ['bottom', 'Bawah']], function (v) { st.textPos = v; drawStyleLive(); drawStyleCommit(); }));
  body.appendChild(dpCheck('Tampilkan label harga', st.showPrice !== false, function (v) { drawPushUndo(); st.showPrice = v; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); }));
  body.appendChild(h('div', 'season-note', 'Untuk objek Text & Callout: klik ganda objek di chart untuk mengedit teks langsung. Enter menyimpan, Esc membatalkan.'));
}
function drawSettingsVis(body, o) {
  const st = o.style;
  if (!Array.isArray(st.tfVis)) st.tfVis = DRAW_TF_LABELS.slice();
  body.appendChild(h('div', 'dp-sec', 'TAMPILKAN DI TIMEFRAME'));
  for (let i = 0; i < DRAW_TF_LABELS.length; i++) {
    (function (label) {
      body.appendChild(dpCheck(label, st.tfVis.indexOf(label) >= 0, function (on) {
        drawPushUndo();
        const arr = DRAW_TF_LABELS.filter(function (x) { return x === label ? on : st.tfVis.indexOf(x) >= 0; });
        st.tfVis = arr;
        draw.styleUndo = false; draw.dirty = true; drawSaveLayer();
      }));
    })(DRAW_TF_LABELS[i]);
  }
  body.appendChild(h('div', 'dp-sec', 'HOVER'));
  body.appendChild(dpCheck('Tampilkan hanya saat hover', !!st.hoverOnly, function (on) { drawPushUndo(); st.hoverOnly = on; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); }));
}
function drawSettingsOther(body, o) {
  const st = o.style;
  body.appendChild(h('div', 'dp-sec', 'GARIS'));
  body.appendChild(dpCheck('Extend kiri', !!st.extendLeft, function (on) { drawPushUndo(); st.extendLeft = on; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); }));
  body.appendChild(dpCheck('Extend kanan', !!st.extendRight, function (on) { drawPushUndo(); st.extendRight = on; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); }));
  body.appendChild(h('div', 'dp-sec', 'STATUS'));
  body.appendChild(dpCheck('Locked (kunci posisi & bentuk)', !!st.locked, function (on) { drawPushUndo(); st.locked = on; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); }));
  body.appendChild(dpCheck('Hidden (sembunyikan)', !!st.hidden, function (on) { drawPushUndo(); st.hidden = on; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); }));
  body.appendChild(h('div', 'dp-sec', 'NAMA OBJEK'));
  body.appendChild(dpTextRow('Nama', st.name, DRAW_TYPE_NAME[o.type] || 'Objek', function (v, commit) { st.name = v; if (commit) { draw.styleUndo = false; drawSaveLayer(); renderDrawTree(); } else drawStyleLive(); }));
  body.appendChild(h('div', 'season-note', 'Titik: ' + o.pts.length + ' · ' + (o.pts[0] ? drawFmtDate(o.pts[0].time, true) : '—') + ' · disimpan per simbol+timeframe memakai timestamp.'));
  const acts = h('div', 'dp-actions');
  const bTpl = h('button', 'dp-btn primary', 'Simpan sebagai Template'); bTpl.type = 'button';
  bTpl.addEventListener('click', function () {
    const t = drawTemplates();
    t[o.type] = drawStripStyle(st);
    drawSaveTemplates(t);
    toast('TEMPLATE TERSIMPAN', 'Gaya ' + (DRAW_TYPE_NAME[o.type] || o.type) + ' disimpan. Objek baru bertipe sama otomatis memakai template ini.');
    renderDrawTpl();
  });
  acts.appendChild(bTpl);
  const bDup = h('button', 'dp-btn', 'Duplikat'); bDup.type = 'button'; bDup.addEventListener('click', function () { drawDuplicate(o.id); }); acts.appendChild(bDup);
  body.appendChild(acts);
}

/* ---------- object tree + template ---------- */
function renderDrawTree() {
  if (!drawTreeEl) return;
  const on = draw.treeOpen && state.tab === 'chart';
  drawTreeEl.classList.toggle('on', on);
  if (!on) return;
  drawTreeEl.textContent = '';
  const head = h('div', 'dp-head'); head.appendChild(h('span', '', 'OBJECT TREE'));
  const x = h('button', 'dp-x', '✕'); x.type = 'button'; x.title = 'Tutup object tree';
  x.addEventListener('click', function () { draw.treeOpen = false; renderDrawTree(); syncDrawToolbar(); });
  head.appendChild(x); drawTreeEl.appendChild(head);
  const acts = h('div', 'dt-actions');
  const mk = function (label, title, fn, danger) {
    const b = h('button', 'dp-btn' + (danger ? ' danger' : ''), label); b.type = 'button'; b.title = title;
    b.addEventListener('click', fn); acts.appendChild(b);
  };
  mk('Hapus Semua', 'Hapus semua objek di simbol & timeframe ini', function () { drawDeleteAll(); }, true);
  mk('Unlock Semua', 'Buka kunci semua objek', function () {
    if (!draw.layer.length) return;
    drawPushUndo(); draw.layer.forEach(function (o) { o.style.locked = false; });
    draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings();
  });
  mk('Show Semua', 'Tampilkan semua objek tersembunyi', function () {
    if (!draw.layer.length) return;
    drawPushUndo(); draw.layer.forEach(function (o) { o.style.hidden = false; });
    draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings();
  });
  drawTreeEl.appendChild(acts);
  drawTreeEl.appendChild(h('div', 'dt-empty', state.coin + '/USDT · ' + state.tf + ' · ' + draw.layer.length + '/300 objek'));
  if (!draw.layer.length) { drawTreeEl.appendChild(h('div', 'dt-empty', 'Belum ada gambar di simbol & timeframe ini. Pilih alat di toolbar kiri lalu klik pada chart.')); return; }
  const groups = {}, order = [];
  draw.layer.forEach(function (o, idx) { if (!groups[o.type]) { groups[o.type] = []; order.push(o.type); } groups[o.type].push({ o: o, idx: idx }); });
  order.forEach(function (tp) {
    const g = groups[tp], collapsed = !!draw.treeCollapsed[tp];
    const gh = h('button', 'dt-grp-head'); gh.type = 'button';
    gh.appendChild(h('span', '', collapsed ? '▸' : '▾'));
    gh.appendChild(h('span', '', (DRAW_TYPE_ICO[tp] || '◆') + ' ' + (DRAW_TYPE_NAME[tp] || tp) + ' (' + g.length + ')'));
    gh.addEventListener('click', function () { draw.treeCollapsed[tp] = !collapsed; renderDrawTree(); });
    drawTreeEl.appendChild(gh);
    if (collapsed) return;
    g.forEach(function (it, gi) {
      const o = it.o;
      const row = h('div', 'dt-row' + (o.id === draw.selId ? ' sel' : '') + (o.style.locked ? ' locked' : ''));
      row.draggable = true; row.title = 'Klik: pilih & zoom ke objek · Drag: ubah urutan (z-order)';
      const ico = h('span', 'dt-ico', DRAW_TYPE_ICO[o.type] || '◆'); row.appendChild(ico);
      const baseName = (DRAW_TYPE_NAME[o.type] || o.type) + ' ' + (gi + 1);
      const nm = h('span', 'dt-nm', (o.style.name || baseName) + (o.style.hidden ? ' (tersembunyi)' : ''));
      nm.title = nm.textContent; row.appendChild(nm);
      const lk = h('button', 'dt-mini' + (o.style.locked ? ' on' : ''), o.style.locked ? '🔒' : '🔓'); lk.type = 'button'; lk.title = o.style.locked ? 'Buka kunci' : 'Kunci';
      lk.addEventListener('click', function (ev) { ev.stopPropagation(); drawPushUndo(); o.style.locked = !o.style.locked; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings(); });
      row.appendChild(lk);
      const hd = h('button', 'dt-mini' + (o.style.hidden ? ' on' : ''), o.style.hidden ? '🚫' : '👁'); hd.type = 'button'; hd.title = o.style.hidden ? 'Tampilkan' : 'Sembunyikan';
      hd.addEventListener('click', function (ev) { ev.stopPropagation(); drawPushUndo(); o.style.hidden = !o.style.hidden; draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings(); });
      row.appendChild(hd);
      const dl = h('button', 'dt-mini', '✕'); dl.type = 'button'; dl.title = 'Hapus objek';
      dl.addEventListener('click', function (ev) { ev.stopPropagation(); drawDeleteObj(o.id); if (draw.selId === o.id) draw.selId = null; });
      row.appendChild(dl);
      row.addEventListener('click', function () { drawSelect(o.id); drawZoomToObject(o); renderDrawTree(); });
      row.addEventListener('dragstart', function (ev) { draw.reorderFrom = it.idx; try { ev.dataTransfer.setData('text/plain', String(it.idx)); ev.dataTransfer.effectAllowed = 'move'; } catch (e) { /* noop */ } });
      row.addEventListener('dragover', function (ev) { ev.preventDefault(); row.classList.add('drag-over'); });
      row.addEventListener('dragleave', function () { row.classList.remove('drag-over'); });
      row.addEventListener('drop', function (ev) {
        ev.preventDefault(); row.classList.remove('drag-over');
        const from = draw.reorderFrom; draw.reorderFrom = null;
        if (from == null || from === it.idx) return;
        drawPushUndo();
        const moved = draw.layer.splice(from, 1)[0];
        let to = it.idx; if (from < to) to -= 1;
        draw.layer.splice(to, 0, moved);
        draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawTree();
      });
      drawTreeEl.appendChild(row);
    });
  });
}
function renderDrawTpl() {
  if (!drawTplEl) return;
  const on = draw.tplOpen && state.tab === 'chart';
  drawTplEl.classList.toggle('on', on);
  if (!on) return;
  drawTplEl.textContent = '';
  const head = h('div', 'dp-head'); head.appendChild(h('span', '', 'TEMPLATE GAYA'));
  const x = h('button', 'dp-x', '✕'); x.type = 'button'; x.title = 'Tutup template';
  x.addEventListener('click', function () { draw.tplOpen = false; renderDrawTpl(); syncDrawToolbar(); });
  head.appendChild(x); drawTplEl.appendChild(head);
  const tpls = drawTemplates(), keys = Object.keys(tpls);
  if (!keys.length) { drawTplEl.appendChild(h('div', 'dt-empty', 'Belum ada template. Buka pengaturan sebuah objek → tab LAIN → "Simpan sebagai Template". Template terakhir dipakai otomatis saat menggambar objek baru bertipe sama.')); return; }
  keys.forEach(function (k) {
    const row = h('div', 'dt-tpl-row');
    const nm = h('span', 'nm', (DRAW_TYPE_ICO[k] || '◆') + ' ' + (DRAW_TYPE_NAME[k] || k)); nm.title = nm.textContent; row.appendChild(nm);
    const ap = h('button', 'dp-btn', 'Terapkan'); ap.type = 'button'; ap.title = 'Terapkan template ke objek terpilih';
    ap.addEventListener('click', function () {
      const o = drawSelObj();
      if (!o) { toast('TEMPLATE', 'Pilih objek di chart terlebih dahulu untuk menerapkan template.'); return; }
      drawPushUndo();
      const t = drawStripStyle(tpls[k]);
      for (const kk in t) {
        if (kk === 'levels') { if (Array.isArray(t.levels) && Array.isArray(o.style.levels)) o.style.levels = JSON.parse(JSON.stringify(t.levels)); continue; }
        o.style[kk] = t[kk];
      }
      draw.styleUndo = false; draw.dirty = true; drawSaveLayer(); renderDrawSettings(); renderDrawTree();
    });
    row.appendChild(ap);
    const del = h('button', 'dp-btn danger', 'Hapus'); del.type = 'button';
    del.addEventListener('click', function () { const t = drawTemplates(); delete t[k]; drawSaveTemplates(t); renderDrawTpl(); });
    row.appendChild(del);
    drawTplEl.appendChild(row);
  });
  drawTplEl.appendChild(h('div', 'dt-empty', 'Template terakhir untuk tiap tipe otomatis dipakai saat menggambar objek baru bertipe sama.'));
  drawTplEl.appendChild(h('div', 'dt-empty', 'Tersimpan di localStorage: odyssey_draw_templates_v1.'));
}
