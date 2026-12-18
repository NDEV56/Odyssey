/* =====================================================================
   v4 — MODUL A: DRAWING SUITE (overlay canvas, tools, settings, tree, template)
   ===================================================================== */
const DRAW_TF_LABELS = ['1m', '5m', '15m', '1H', '4H', '1D', '1W'];
const DRAW_SWATCHES = ['accent-primary', 'accent-amber', 'accent-hot', 'data-up', 'data-down', 'data-neutral', 'text-primary', 'text-muted'];
const DRAW_SWATCH_NAMES = { 'accent-primary': 'Copper', 'accent-amber': 'Amber', 'accent-hot': 'Merah panas', 'data-up': 'Naik', 'data-down': 'Turun', 'data-neutral': 'Netral', 'text-primary': 'Putih', 'text-muted': 'Abu-abu' };
const DRAW_DEFAULT_LEVELS = {
  fib: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1],
  fibext: [0, 0.618, 1, 1.272, 1.618, 2.0, 2.618],
  fibfan: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1],
  fibchan: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1],
  fibtime: [1, 2, 3, 5, 8, 13, 21, 34],
};
const DRAW_TOOLS = [
  { grp: 1, id: 'cursor', ico: '↖', name: 'Kursor — geser/pan chart & pilih objek (Esc)' },
  { grp: 1, id: 'crosshair', ico: '✛', name: 'Crosshair — seleksi tanpa menggeser chart (pointer-events: none)' },
  { grp: 1, id: 'zoom', ico: '🔍', name: 'Zoom — drag area atau klik untuk perbesar' },
  { grp: 1, id: 'magnet', ico: '🧲', name: 'Magnet — snap titik ke OHLC terdekat' },
  { grp: 2, id: 'trend', ico: '╱', name: 'Trend Line (T)' },
  { grp: 2, id: 'ray', ico: '◺', name: 'Ray' },
  { grp: 2, id: 'hline', ico: '─', name: 'Horizontal Line (H)' },
  { grp: 2, id: 'vline', ico: '│', name: 'Vertical Line (V)' },
  { grp: 2, id: 'extended', ico: '⇢', name: 'Extended Line' },
  { grp: 2, id: 'channel', ico: '⌇', name: 'Parallel Channel' },
  { grp: 3, id: 'fib', ico: 'Φ', name: 'Fib Retracement (F)' },
  { grp: 3, id: 'fibext', ico: 'Φₑ', name: 'Fib Extension' },
  { grp: 3, id: 'fibfan', ico: 'Φf', name: 'Fib Fan' },
  { grp: 3, id: 'fibchan', ico: 'Φc', name: 'Fib Channel' },
  { grp: 3, id: 'fibtime', ico: 'Φt', name: 'Fib Time Zones' },
  { grp: 4, id: 'rect', ico: '▭', name: 'Rectangle (R)' },
  { grp: 4, id: 'ellipse', ico: '◯', name: 'Ellipse' },
  { grp: 4, id: 'triangle', ico: '△', name: 'Triangle' },
  { grp: 4, id: 'brush', ico: '✎', name: 'Brush — drag untuk menggambar bebas' },
  { grp: 4, id: 'arrow', ico: '➤', name: 'Arrow' },
  { grp: 5, id: 'text', ico: 'T', name: 'Text — klik lalu ketik, Enter simpan' },
  { grp: 5, id: 'callout', ico: '💬', name: 'Callout' },
  { grp: 5, id: 'measure', ico: '📏', name: 'Measure (M)' },
  { grp: 5, id: 'daterange', ico: '📅', name: 'Date Range' },
  { grp: 5, id: 'pricerange', ico: '⇕', name: 'Price Range' },
  { grp: 6, id: 'long', ico: '⬆', name: 'Long Position' },
  { grp: 6, id: 'short', ico: '⬇', name: 'Short Position' },
  { grp: 6, id: 'projection', ico: '▷', name: 'Projection' },
  { grp: 7, id: 'lockAll', ico: '🔒', name: 'Lock All / Unlock All', act: true },
  { grp: 7, id: 'hideAll', ico: '👁', name: 'Hide All / Show All', act: true },
  { grp: 7, id: 'delSel', ico: '🗑', name: 'Hapus Terpilih (Delete)', act: true },
  { grp: 7, id: 'delAll', ico: '⌫', name: 'Hapus Semua', act: true },
  { grp: 7, id: 'tree', ico: '🌳', name: 'Object Tree', act: true },
  { grp: 7, id: 'tpl', ico: '⚙', name: 'Template Gaya', act: true },
];
const DRAW_TYPE_NAME = {
  trend: 'Trend Line', ray: 'Ray', hline: 'Horizontal Line', vline: 'Vertical Line', extended: 'Extended Line', channel: 'Parallel Channel',
  fib: 'Fib Retracement', fibext: 'Fib Extension', fibfan: 'Fib Fan', fibchan: 'Fib Channel', fibtime: 'Fib Time Zones',
  rect: 'Rectangle', ellipse: 'Ellipse', triangle: 'Triangle', brush: 'Brush', arrow: 'Arrow',
  text: 'Text', callout: 'Callout', measure: 'Measure', daterange: 'Date Range', pricerange: 'Price Range',
  long: 'Long Position', short: 'Short Position', projection: 'Projection',
};
const DRAW_TYPE_ICO = {
  trend: '╱', ray: '◺', hline: '─', vline: '│', extended: '⇢', channel: '⌇', fib: 'Φ', fibext: 'Φₑ', fibfan: 'Φf', fibchan: 'Φc', fibtime: 'Φt',
  rect: '▭', ellipse: '◯', triangle: '△', brush: '✎', arrow: '➤', text: 'T', callout: '💬', measure: '📏', daterange: '📅', pricerange: '⇕',
  long: '⬆', short: '⬇', projection: '▷',
};
const DRAW_FIB_TYPES = { fib: 1, fibext: 1, fibfan: 1, fibchan: 1, fibtime: 1 };
const DRAW_POINTS = {
  trend: 2, ray: 2, extended: 2, channel: 2, fib: 2, fibext: 3, fibfan: 2, fibchan: 3, fibtime: 2, rect: 2, ellipse: 2, triangle: 3,
  arrow: 2, measure: 2, daterange: 2, pricerange: 2, long: 2, short: 2, projection: 3, hline: 1, vline: 1, text: 1, callout: 1,
};
const draw = {
  tool: 'cursor', magnet: false, layer: [], selId: null, undo: [], redo: [], clip: null,
  dirty: true, drawing: null, preview: null, drag: null, zoomDrag: null, hoverOn: false, ctxId: null,
  setTab: 'GAYA', settingsOpen: false, textEdit: null, treeOpen: false, tplOpen: false, treeCollapsed: {},
  saveTimer: 0, styleUndo: false, idSeq: 1, inited: false, reorderFrom: null,
};
let drawCanvasEl = null, drawToolbarEl = null, drawPanelEl = null, drawTreeEl = null, drawTplEl = null, drawCtxEl = null, drawTextEl = null;
const drawToolBtns = {};

function drawDirtySoon() {
  draw.dirty = true;
  requestAnimationFrame(function () { draw.dirty = true; });
}
function drawHasHoverOnly() {
  for (let i = 0; i < draw.layer.length; i++) if (draw.layer[i].style && draw.layer[i].style.hoverOnly) return true;
  return false;
}
function drawTemplates() {
  const t = lsGet('odyssey_draw_templates_v1', {});
  return (t && typeof t === 'object' && !Array.isArray(t)) ? t : {};
}
function drawSaveTemplates(t) { lsSet('odyssey_draw_templates_v1', t); }

function initDraw() {
  drawCanvasEl = document.getElementById('draw-canvas');
  drawToolbarEl = document.getElementById('draw-toolbar');
  drawPanelEl = document.getElementById('draw-panel');
  drawTreeEl = document.getElementById('draw-tree');
  drawTplEl = document.getElementById('draw-tpl');
  drawCtxEl = document.getElementById('draw-ctx');
  drawTextEl = document.getElementById('draw-text-in');
  if (!drawCanvasEl || !drawToolbarEl || !drawPanelEl) return;
  buildDrawToolbar();
  if (drawCtxEl) drawCtxEl.addEventListener('mousedown', function (ev) { ev.stopPropagation(); });
  document.addEventListener('mousedown', function (ev) {
    if (drawCtxEl && drawCtxEl.classList.contains('on') && !drawCtxEl.contains(ev.target)) closeDrawCtx();
  });
  drawCanvasEl.addEventListener('pointerdown', drawOverlayDown);
  drawCanvasEl.addEventListener('pointermove', drawOverlayMove);
  drawCanvasEl.addEventListener('pointerup', drawOverlayUp);
  drawCanvasEl.addEventListener('pointercancel', drawOverlayUp);
  drawCanvasEl.addEventListener('dblclick', drawOverlayDblClick);
  drawCanvasEl.addEventListener('contextmenu', drawOverlayCtx);
  chartContainerEl.addEventListener('mousemove', drawContainerMove, true);
  chartContainerEl.addEventListener('mouseleave', function () {
    draw.hoverOn = false;
    if (draw.tool === 'cursor' && drawCanvasEl) drawCanvasEl.style.pointerEvents = 'none';
    if (drawHasHoverOnly()) draw.dirty = true;
  });
  if (drawTextEl) {
    drawTextEl.addEventListener('keydown', drawTextKey);
    drawTextEl.addEventListener('blur', function () { if (draw.textEdit && !draw.textEdit.done) drawCommitText(); });
  }
  draw.inited = true;
  loadDrawLayer();
}

function buildDrawToolbar() {
  drawToolbarEl.textContent = '';
  let lastGrp = 0;
  for (let i = 0; i < DRAW_TOOLS.length; i++) {
    const t = DRAW_TOOLS[i];
    if (lastGrp && t.grp !== lastGrp) drawToolbarEl.appendChild(h('div', 'dt-sep'));
    lastGrp = t.grp;
    const b = h('button', 'dt-btn', t.ico);
    b.type = 'button'; b.title = t.name;
    (function (id) { b.addEventListener('click', function () { setDrawTool(id); }); })(t.id);
    drawToolbarEl.appendChild(b);
    drawToolBtns[t.id] = b;
  }
  syncDrawToolbar();
}
function syncDrawToolbar() {
  for (let i = 0; i < DRAW_TOOLS.length; i++) {
    const t = DRAW_TOOLS[i], b = drawToolBtns[t.id];
    if (!b) continue;
    if (t.id === 'magnet') { b.classList.toggle('mag-on', draw.magnet); continue; }
    if (t.id === 'tree') { b.classList.toggle('active', draw.treeOpen); continue; }
    if (t.id === 'tpl') { b.classList.toggle('active', draw.tplOpen); continue; }
    if (t.act) { b.classList.remove('active'); continue; }
    b.classList.toggle('active', t.id === draw.tool);
  }
}

/* ---------- gaya default + template ---------- */
function drawStripStyle(st) {
  const o = JSON.parse(JSON.stringify(st || {}));
  delete o.text; delete o.name; delete o.locked; delete o.hidden; delete o.tfVis; delete o.hoverOnly; delete o.textPos; delete o.showPrice;
  return o;
}
function drawDefaultStyle(type) {
  const st = {
    color: COL['--accent-primary'], width: 1.5, lineStyle: 'solid', opacity: 100,
    fill: COL['--accent-primary'], fillOpacity: 12, fontSize: 11, textColor: COL['--text-primary'],
    text: '', textPos: 'top', showPrice: true,
    extendLeft: type === 'hline', extendRight: type === 'hline',
    locked: false, hidden: false, name: '', hoverOnly: false, tfVis: DRAW_TF_LABELS.slice(),
  };
  if (DRAW_FIB_TYPES[type]) {
    st.color = COL['--accent-amber']; st.fill = COL['--accent-amber'];
    st.levels = DRAW_DEFAULT_LEVELS[type].map(function (v) { return { v: v, on: true, color: '' }; });
  }
  if (type === 'rect' || type === 'ellipse' || type === 'channel' || type === 'triangle' || type === 'projection') { st.fillOpacity = 10; }
  if (type === 'long') { st.color = COL['--data-up']; st.fill = COL['--data-up']; }
  if (type === 'short') { st.color = COL['--data-down']; st.fill = COL['--data-down']; }
  if (type === 'measure' || type === 'daterange' || type === 'pricerange') { st.color = COL['--accent-amber']; st.fill = COL['--accent-amber']; st.fillOpacity = 10; }
  if (type === 'arrow') st.color = COL['--accent-hot'];
  if (type === 'fibext') st.extendLeft = false;
  if (type === 'brush') st.width = 2;
  if (type === 'text') st.fontSize = 12;
  const tpl = drawTemplates()[type];
  if (tpl && typeof tpl === 'object') {
    const t = drawStripStyle(tpl);
    for (const k in t) {
      if ((k === 'levels' || k === 'extendLeft' || k === 'extendRight') && !(k in st)) continue;
      if (k === 'levels' && Array.isArray(t.levels) && st.levels) { st.levels = JSON.parse(JSON.stringify(t.levels)); continue; }
      if (k !== 'levels') st[k] = t[k];
    }
    if (tpl.hoverOnly) st.hoverOnly = true;
  }
  st.tfVis = DRAW_TF_LABELS.slice(); st.locked = false; st.hidden = false; st.name = '';
  if (type === 'text' || type === 'callout') st.text = '';
  if (type === 'hline') { st.extendLeft = true; st.extendRight = true; }
  return st;
}
function drawNewObj(type, pts) {
  return { id: 'd' + Date.now().toString(36) + (draw.idSeq++).toString(36), type: type, pts: pts, style: drawDefaultStyle(type) };
}

/* ---------- persistensi (timestamp, per simbol+timeframe) ---------- */
function drawStorageKey() { return 'odyssey_draw_' + state.coin + '_' + state.tf; }
function loadDrawLayer() {
  draw.layer = []; draw.selId = null; draw.preview = null; draw.drawing = null; draw.drag = null; draw.zoomDrag = null; draw.undo = []; draw.redo = [];
  draw.styleUndo = false;
  closeDrawSettings(); closeDrawCtx();
  const raw = lsGet(drawStorageKey(), null);
  if (raw && Array.isArray(raw.objs)) {
    draw.layer = raw.objs.filter(function (o) { return o && o.type && Array.isArray(o.pts) && o.pts.length && o.style; }).slice(0, 300);
    for (let i = 0; i < draw.layer.length; i++) {
      const o = draw.layer[i];
      if (!o.id) o.id = 'd' + Date.now().toString(36) + (draw.idSeq++).toString(36);
      if (!Array.isArray(o.style.tfVis)) o.style.tfVis = DRAW_TF_LABELS.slice();
    }
  }
  draw.dirty = true;
  renderDrawTree(); renderDrawTpl(); renderDrawSettings();
}
function drawSaveLayer() {
  const key = drawStorageKey();
  const payload = JSON.stringify({ v: 1, sym: state.coin, tf: state.tf, ts: Date.now(), objs: draw.layer });
  const LIMIT = 4 * 1024 * 1024;
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k === key) continue;
      total += ((k || '').length + (localStorage.getItem(k) || '').length) * 2;
    }
  } catch (e) { total = 0; }
  if (total + payload.length * 2 > LIMIT) {
    toast('PENYIMPANAN PENUH', 'Gambar tidak disimpan: total localStorage akan melebihi 4 MB. Hapus sebagian gambar atau data lain.', true);
    return false;
  }
  try { localStorage.setItem(key, payload); return true; }
  catch (e) { toast('PENYIMPANAN GAGAL', 'Gambar tidak dapat disimpan ke localStorage (penuh / diblokir browser).', true); return false; }
}
function drawSaveDebounced() {
  if (draw.saveTimer) clearTimeout(draw.saveTimer);
  draw.saveTimer = setTimeout(function () { draw.saveTimer = 0; try { drawSaveLayer(); } catch (e) { /* noop */ } }, 260);
}
function drawSnapshot() { return JSON.stringify(draw.layer); }
function drawPushUndo() {
  draw.undo.push(drawSnapshot());
  if (draw.undo.length > 50) draw.undo.shift();
  draw.redo.length = 0;
}
function drawPushUndoOnce() { if (!draw.styleUndo) { drawPushUndo(); draw.styleUndo = true; } }
function drawRestoreSnap(s) {
  try { const arr = JSON.parse(s); draw.layer = Array.isArray(arr) ? arr : []; } catch (e) { draw.layer = []; }
  if (draw.selId && !draw.layer.some(function (o) { return o.id === draw.selId; })) { draw.selId = null; closeDrawSettings(); }
  draw.styleUndo = false; draw.dirty = true;
  renderDrawTree(); renderDrawSettings();
}
function drawUndo() {
  if (!draw.undo.length) { toast('UNDO', 'Tidak ada langkah untuk dibatalkan.'); return; }
  draw.redo.push(drawSnapshot());
  if (draw.redo.length > 50) draw.redo.shift();
  drawRestoreSnap(draw.undo.pop());
  drawSaveLayer();
}
function drawRedo() {
  if (!draw.redo.length) { toast('REDO', 'Tidak ada langkah untuk diulang.'); return; }
  draw.undo.push(drawSnapshot());
  if (draw.undo.length > 50) draw.undo.shift();
  drawRestoreSnap(draw.redo.pop());
  drawSaveLayer();
}

/* ---------- util format + geometri koordinat (WAJIB via API chart) ---------- */
function drawFmtP(v, c) {
  if (v == null || !Number.isFinite(+v)) return '—';
  return (+v).toLocaleString('id-ID', { minimumFractionDigits: c.dec, maximumFractionDigits: c.dec });
}
function drawLvTxt(v) {
  const n = +v; if (!Number.isFinite(n)) return '0';
  return String(Math.round(n * 100000) / 100000);
}
function drawFmtDur(sec) {
  sec = Math.abs(Math.round(sec));
  const d = Math.floor(sec / 86400), hh = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  let out = '';
  if (d) out += d + 'h ';
  if (hh) out += hh + 'j ';
  if (m) out += m + 'm ';
  if (!d && !hh) out += s + 'd';
  return out.trim() || '0d';
}
function drawFmtDate(t, withTime) {
  const d = new Date((+t || 0) * 1000);
  if (isNaN(d.getTime())) return '—';
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][d.getUTCMonth()];
  let s = d.getUTCDate() + ' ' + mon + ' ' + d.getUTCFullYear();
  if (withTime) s += ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes());
  return s;
}
function drawRayEdge(ax, ay, bx, by, W, H) {
  let dx = bx - ax, dy = by - ay, t = Infinity;
  if (dx > 1e-9) t = Math.min(t, (W - ax) / dx); else if (dx < -1e-9) t = Math.min(t, (0 - ax) / dx);
  if (dy > 1e-9) t = Math.min(t, (H - ay) / dy); else if (dy < -1e-9) t = Math.min(t, (0 - ay) / dy);
  if (!Number.isFinite(t) || t < 0) t = 1;
  return { x: ax + dx * t, y: ay + dy * t };
}
function fbDrawGeom(W, H) {
  const bars = state.klines, padR = 62, padT = 14, padB = 14, n = bars.length;
  const plotW = Math.max(10, W - padR);
  let count = Math.max(20, Math.floor(plotW / 7)); count = Math.min(count, Math.max(1, n));
  const start = Math.max(0, n - count), cw = plotW / Math.max(1, count);
  const volH = Math.round((H - padT - padB) * 0.18);
  const priceTop = padT, priceBot = Math.max(priceTop + 20, H - padB - volH - 4);
  let lo = Infinity, hi = -Infinity;
  for (let i = start; i < n; i++) { const k = bars[i]; if (k.low < lo) lo = k.low; if (k.high > hi) hi = k.high; }
  if (!(hi > lo)) { const base = Number.isFinite(lo) ? lo : 0; hi = base + 1; lo = base - 1; }
  const padP = (hi - lo) * 0.06; lo -= padP; hi += padP;
  const xOfI = function (i) { return (i - start + 0.5) * cw; };
  const yOfP = function (p) { return priceTop + (hi - p) / (hi - lo) * (priceBot - priceTop); };
  return {
    fb: true, W: W, H: H, yOfPrice: yOfP, priceOfY: function (y) { return hi - (y - priceTop) / (priceBot - priceTop) * (hi - lo); },
    xOfTime: function (t) {
      if (!n) return null;
      let best = -1, bd = Infinity;
      for (let i = start; i < n; i++) { const d = Math.abs(bars[i].time - t); if (d < bd) { bd = d; best = i; } }
      return best < 0 ? null : xOfI(best);
    },
    timeOfX: function (x) { if (!n) return null; const i = clamp(Math.round(start + x / cw - 0.5), 0, n - 1); return { i: i, time: bars[i].time, bar: bars[i] }; },
  };
}
function makeDrawGeom(W, H) {
  if (chartMode === 'lwc' && chart) {
    return {
      fb: false, W: W, H: H,
      xOfTime: function (t) { try { const x = chart.timeScale().timeToCoordinate(t); return (x == null || !Number.isFinite(x)) ? null : x; } catch (e) { return null; } },
      yOfPrice: function (p) { try { const y = candleSeries ? candleSeries.priceToCoordinate(p) : null; return (y == null || !Number.isFinite(y)) ? null : y; } catch (e) { return null; } },
      priceOfY: function (y) { try { const p = candleSeries ? candleSeries.coordinateToPrice(y) : null; return (p == null || !Number.isFinite(p)) ? null : +p; } catch (e) { return null; } },
    };
  }
  return fbDrawGeom(W, H);
}
function drawNearestBar(x) {
  const kl = state.klines; if (!kl.length) return null;
  if (chartMode === 'lwc' && chart) {
    try {
      const li = chart.timeScale().coordinateToLogical(x);
      if (li == null || !Number.isFinite(li)) return null;
      const i = clamp(Math.round(li), 0, kl.length - 1);
      return { i: i, time: kl[i].time, bar: kl[i] };
    } catch (e) { return null; }
  }
  return fbDrawGeom(Math.max(10, fbMainEl.clientWidth), Math.max(10, fbMainEl.clientHeight)).timeOfX(x);
}
function drawPtFromXY(x, y) {
  const nb = drawNearestBar(x);
  if (!nb) return null;
  const w = drawCanvasEl.clientWidth || chartContainerEl.clientWidth, hh = drawCanvasEl.clientHeight || 200;
  const g = makeDrawGeom(Math.max(10, w), Math.max(10, hh));
  let price = g.priceOfY(y);
  if (price == null) return null;
  if (draw.magnet && nb.bar) {
    const bar = nb.bar, vals = [bar.open, bar.high, bar.low, bar.close];
    let best = bar.close, bd = Infinity;
    for (let i = 0; i < vals.length; i++) {
      const yy = g.yOfPrice(vals[i]); if (yy == null) continue;
      const d = Math.abs(yy - y); if (d < bd) { bd = d; best = vals[i]; }
    }
    price = best;
  }
  return { time: nb.time, price: price };
}
function drawSizeCanvas() {
  const ref = chartMode === 'lwc' ? lwcHostEl : fbMainEl;
  let w = ref ? ref.clientWidth : 0, hh = ref ? ref.clientHeight : 0;
  if (w < 10 || hh < 10) {
    w = chartContainerEl.clientWidth;
    hh = Math.max(60, chartContainerEl.clientHeight - (!fallbackPanesEl.hidden ? fallbackPanesEl.offsetHeight : 0));
  }
  const dpr = window.devicePixelRatio || 1;
  const pw = Math.round(w * dpr), ph = Math.round(hh * dpr);
  if (drawCanvasEl.width !== pw || drawCanvasEl.height !== ph) { drawCanvasEl.width = pw; drawCanvasEl.height = ph; }
  if (drawCanvasEl.style.width !== w + 'px') drawCanvasEl.style.width = w + 'px';
  if (drawCanvasEl.style.height !== hh + 'px') drawCanvasEl.style.height = hh + 'px';
  return { w: w, hh: hh, dpr: dpr };
}
function drawObjVisible(o, forHit) {
  if (!o || !o.style) return false;
  if (o.style.hidden) return false;
  const tfv = o.style.tfVis;
  if (Array.isArray(tfv) && tfv.indexOf(state.tf) < 0) return false;
  if (o.style.hoverOnly && !draw.hoverOn) return false;
  return true;
}
/* __DRAW_PART2__ */
