/* =====================================================================
   ODYSSEY - draw
   Classic script (no modules / no build step). Registers onto
   window.ODYSSEY. Load order: core, indicators, chart, drawing,
   panels, season, app.
   ===================================================================== */
(function () {
  'use strict';

  var O = window.ODYSSEY = window.ODYSSEY || {};
  var V = O._v || (O._v = {});
  var bus = O.bus;

  /* ------------------------------------------------------------------ */
  /* function declarations (hoisted inside this scope)                  */
  /* ------------------------------------------------------------------ */
  function drawTypeLabel(t) { const d = DRAW_TOOLS.find(x => x.id === t); return d ? d.label.split(' (')[0] : String(t).toUpperCase(); }

  function drawGroupLabel(g) { return { 'gb-nav': 'KURSOR & NAVIGASI', 'gb-line': 'GARIS', 'gb-fib': 'FIBONACCI', 'gb-shape': 'BENTUK', 'gb-anno': 'ANOTASI', 'gb-pos': 'POSISI', 'gb-mgmt': 'KELOLA' }[g] || g; }

  function drawStyleDefaults(type) {
  const base = { color: COL['--accent-primary'], width: 1, lineStyle: 0, opacity: 100, name: drawTypeLabel(type), locked: false, hidden: false, shownOnHover: false, vis: [], extendL: false, extendR: false, textPos: 'top', showLabel: true, fontSize: 11, levels: type === 'fib' ? FIB_RETRACE.slice() : type === 'fibext' ? FIB_EXTEND.slice() : [] };
  if (type === 'rect' || type === 'ellipse' || type === 'fib' || type === 'fibext' || type === 'fibfan' || type === 'fibchan' || type === 'triangle' || type === 'channel' || type === 'projection' || type === 'brace') base.fill = { color: COL['--accent-primary'], opacity: 8 };
  if (type === 'long' || type === 'short') base.color = type === 'long' ? COL['--data-up'] : COL['--data-down'];
  return base;
}

  function drawKey() { return 'odyssey_draw_' + (state.coin || 'BTC') + '_' + (state.tf || '15m'); }

  function drawLoad() {
  const arr = lsGet(drawKey(), []);
  draw.objs = Array.isArray(arr) ? arr : [];
  for (const o of draw.objs) { if (!o.style) o.style = drawStyleDefaults(o.type); if (!o.style.levels && (o.type.indexOf('fib') === 0)) o.style.levels = (o.type === 'fibext' ? FIB_EXTEND : FIB_RETRACE).slice(); if (o.id >= draw.lastId) draw.lastId = o.id + 1; }
}

  function drawSave() {
  try {
    if (draw.objs.length > 300) { toast('DRAW', 'Batas 300 objek per simbol+timeframe tercapai. Hapus sebagian dulu.'); draw.objs = draw.objs.slice(0, 300); }
    const packed = draw.objs.map(o => drawPack(o));
    let size = 0; try { size = new Blob([JSON.stringify(packed)]).size; } catch (e) { /* estimasi */ }
    if (size > 4 * 1024 * 1024) { toast('DRAW', 'Penyimpanan melebihi 4 MB. Hapus beberapa objek.'); return; }
    lsSet(drawKey(), packed);
  } catch (e) { toast('DRAW', 'Gagal menyimpan gambar.'); }
}

  function drawPack(o) {
  const p = { id: o.id, type: o.type, style: drawCopyStyle(o.style), name: o.name || '' };
  if (o.type === 'text' || o.type === 'callout' || o.type === 'long' || o.type === 'short') {
    p.text = o.text || ''; p.label = o.label || ''; p.pt = o.pt ? { t: o.pt.t, p: o.pt.p } : null;
    if (o.type === 'long' || o.type === 'short') { p.entry = o.entry != null ? o.entry : o.pt ? o.pt.p : null; p.pdf = o.pdf != null ? o.pdf : null; }
    return p;
  }
  if (o.type === 'brush') { p.pts = (o.pts || []).map(q => ({ t: q.t, p: q.p })); return p; }
  if (o.type === 'measure') { p.a = o.a ? { t: o.a.t, p: o.a.p } : null; p.b = o.b ? { t: o.b.t, p: o.b.p } : null; return p; }
  if (o.type === 'fib' || o.type === 'fibext' || o.type === 'fibfan' || o.type === 'fibchan') { p.a = o.a ? { t: o.a.t, p: o.a.p } : null; p.b = o.b ? { t: o.b.t, p: o.b.p } : null; p.c = o.c ? { t: o.c.t, p: o.c.p } : null; return p; }
  if (o.type === 'channel' || o.type === 'xline') { p.a = o.a ? { t: o.a.t, p: o.a.p } : null; p.b = o.b ? { t: o.b.t, p: o.b.p } : null; p.c = o.c ? { t: o.c.t, p: o.c.p } : null; return p; }
  p.a = o.a ? { t: o.a.t, p: o.a.p } : null; p.b = o.b ? { t: o.b.t, p: o.b.p } : null; p.c = o.c ? { t: o.c.t, p: o.c.p } : null;
  return p;
}

  function drawCopyStyle(s) { const o = {}; for (const k in s) { const v = s[k]; o[k] = (v && typeof v === 'object') ? Object.assign({}, v) : v; } return o; }

  function drawCanvasSize() {
  const host = draw.host;
  if (!host) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, host.clientWidth), hh = Math.max(1, host.clientHeight);
  const pw = Math.round(w * dpr), ph = Math.round(hh * dpr);
  if (draw.canvas.width !== pw || draw.canvas.height !== ph) {
    draw.canvas.width = pw; draw.canvas.height = ph;
    draw.canvas.style.width = w + 'px'; draw.canvas.style.height = hh + 'px';
  }
  draw.ctx = draw.canvas.getContext('2d');
  draw.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

  function drawShowCanvas(show) {
  if (!draw.canvas) return;
  draw.canvas.style.pointerEvents = show ? 'auto' : 'none';
}

  function drawSyncPointerMode() {
  const drawing = draw.mode && draw.mode !== 'cursor' && draw.mode !== 'crosshair' && draw.mode !== 'zoom' && draw.mode !== 'magnet';
  drawShowCanvas(drawing);
}

  function timeToX(t) { try { if (chartMode !== 'lwc' || !chart) return null; return chart.timeScale().timeToCoordinate(t); } catch (e) { return null; } }

  function xToTime(x) { try { if (chartMode !== 'lwc' || !chart) return null; return chart.timeScale().coordinateToTime(x); } catch (e) { return null; } }

  function priceToY(p) { try { if (chartMode !== 'lwc' || !candleSeries) return null; return candleSeries.priceToCoordinate(p); } catch (e) { return null; } }

  function yToPrice(y) { try { if (chartMode !== 'lwc' || !candleSeries) return null; return candleSeries.coordinateToPrice(y); } catch (e) { return null; } }

  function drawFitCanvas() {
  const host = draw.host;
  if (!host) return;
  const r = host.getBoundingClientRect();
  const w = host.clientWidth, hh = host.clientHeight;
  draw.canvas.style.width = w + 'px'; draw.canvas.style.height = hh + 'px';
  draw.canvas.style.left = '0px'; draw.canvas.style.top = '0px';
  drawCanvasSize();
  draw.dirty = true;
}

  function drawResize() { drawFitCanvas(); }

  function drawPointFromEvent(ev) {
  const r = draw.canvas.getBoundingClientRect();
  const x = ev.clientX - r.left, y = ev.clientY - r.top;
  const t = xToTime(x), p = yToPrice(y);
  if (t == null || p == null) return null;
  let out = { t: t, p: p };
  if (draw.magnet) out = drawSnap(out);
  return out;
}

  function drawSnap(pt) {
  const kl = state.klines, idx = timeIndex.get(pt.t);
  if (idx == null || !kl[idx]) return pt;
  const k = kl[idx];
  const cands = [['open', k.open], ['high', k.high], ['low', k.low], ['close', k.close]].map(q => ({ t: k.time, p: q[1], tag: q[0] }));
  let best = cands[0];
  for (const c of cands) if (Math.abs(c.p - pt.p) < Math.abs(best.p - pt.p)) best = c;
  return { t: best.t, p: best.p, tag: best.tag };
}

  function drawHitTest(x, y) {
  const R = 7;
  const t = xToTime(x), p = yToPrice(y);
  for (let i = draw.objs.length - 1; i >= 0; i--) {
    const o = draw.objs[i];
    if (o.style.hidden) continue;
    const h = drawHitObj(o, x, y, t, p, R);
    if (h) return { obj: o, idx: i, kind: h.kind, pt: h.pt };
  }
  return null;
}

  function drawPtPix(pt) { const xx = timeToX(pt.t); const yy = priceToY(pt.p); return (xx == null || yy == null) ? null : { x: xx, y: yy }; }

  function drawHitObj(o, x, y, t, p, R) {
  if (o.type === 'text' || o.type === 'callout') {
    if (o.pt == null) return null;
    const q = drawPtToPix(o.pt); if (!q) return null;
    if (Math.hypot(x - q.x, y - q.y) <= R) return { kind: 'pt', pt: 0 };
    return null;
  }
  if (o.type === 'brush') {
    if (!o.pts) return null;
    for (let i = 0; i < o.pts.length; i++) { const q = drawPtToPix(o.pts[i]); if (q && Math.hypot(x - q.x, y - q.y) <= R) return { kind: 'pt', pt: i }; }
    return null;
  }
  const pts = drawObjPts(o);
  for (let i = 0; i < pts.length; i++) { const q = drawPtToPix(pts[i]); if (q && Math.hypot(x - q.x, y - q.y) <= R) return { kind: 'pt', pt: i }; }
  if (pts.length >= 2) {
    const qa = drawPtToPix(pts[0]), qb = drawPtToPix(pts[1]);
    if (qa && qb && distToSeg(x, y, qa, qb) <= R) return { kind: 'body', pt: -1 };
  }
  return null;
}

  function drawPtToPix(q) { if (!q) return null; const xx = timeToX(q.t), yy = priceToY(q.p); return (xx == null || yy == null) ? null : { x: xx, y: yy }; }

  function distToSeg(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx === 0 && dy === 0) return Math.hypot(px - a.x, py - a.y);
  const u = ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy);
  const uu = Math.max(0, Math.min(1, u));
  return Math.hypot(px - (a.x + uu * dx), py - (a.y + uu * dy));
}

  function drawObjPts(o) {
  if (o.type === 'measure') return o.a && o.b ? [o.a, o.b] : [];
  if (o.type === 'channel' || o.type === 'fibchan' || o.type === 'xline') return [o.a, o.b, o.c].filter(Boolean);
  if (o.type.indexOf('fib') === 0) return [o.a, o.b, o.c].filter(Boolean);
  return [o.a, o.b].filter(Boolean);
}

  function drawNewObj(type) {
  const tpl = drawGetTemplate(type);
  const o = { id: draw.lastId++, type: type, style: tpl ? drawCopyStyle(tpl) : drawStyleDefaults(type), name: '' };
  if (o.style && !o.style.levels && type.indexOf('fib') === 0) o.style.levels = (type === 'fibext' ? FIB_EXTEND : FIB_RETRACE).slice();
  return o;
}

  function drawBegin() { draw.preview = null; draw.dragMode = null; draw.dragObj = null; draw.brushPts = null; draw.measure = null; draw.panel = null; draw.inText = false; drawTextInEl.hidden = true; drawPanelEl.classList.remove('on'); drawSave(); drawTreeRender(); drawTreeMark(); draw.tasking = null; }

  function drawCommit(obj) { draw.objs.push(obj); drawPushUndo('add', obj); drawSelOnly(obj); drawSave(); draw.dirty = true; drawTreeRender(); }

  function drawPushUndo(type, target) { draw.undoStack.push({ type: type, obj: drawPack(target), after: draw.objs.indexOf(target) }); if (draw.undoStack.length > 50) draw.undoStack.shift(); draw.redoStack.length = 0; }

  function drawUndo() {
  if (!draw.undoStack.length) return;
  const step = draw.undoStack.pop(); draw.redoStack.push(step);
  const idx = draw.objs.findIndex(o => o.id === step.obj.id);
  if (step.type === 'add') { if (idx >= 0) draw.objs.splice(idx, 1); }
  else if (step.type === 'remove') { if (idx < 0) { const o = drawBuildFromPack(step.obj); if (o) draw.objs.push(o); } }
  else if (step.type === 'move' || step.type === 'style') { if (idx >= 0) draw.objs[idx] = drawBuildFromPack(step.obj); }
  drawSyncSel(); drawSave(); draw.dirty = true; drawTreeRender();
}

  function drawRedo() {
  if (!draw.redoStack.length) return;
  const step = draw.redoStack.pop(); draw.undoStack.push(step);
  const idx = draw.objs.findIndex(o => o.id === step.obj.id);
  if (step.type === 'add') { if (idx < 0) { const o = drawBuildFromPack(step.obj); if (o) draw.objs.push(o); } }
  else if (step.type === 'remove') { if (idx >= 0) draw.objs.splice(idx, 1); }
  else if (step.type === 'move' || step.type === 'style') { if (idx >= 0) draw.objs[idx] = drawBuildFromPack(step.obj); }
  drawSyncSel(); drawSave(); draw.dirty = true; drawTreeRender();
}

  function drawBuildFromPack(p) {
  const o = { id: p.id, type: p.type, style: drawCopyStyle(p.style), name: p.name || '' };
  if (p.pt) o.pt = { t: p.pt.t, p: p.pt.p }; if (p.text != null) o.text = p.text; if (p.label != null) o.label = p.label;
  if (o.type === 'long' || o.type === 'short') { o.entry = p.entry; o.pdf = p.pdf; }
  if (p.pts) o.pts = p.pts.map(q => ({ t: q.t, p: q.p }));
  if (p.a) o.a = { t: p.a.t, p: p.a.p }; if (p.b) o.b = { t: p.b.t, p: p.b.p }; if (p.c) o.c = { t: p.c.t, p: p.c.p };
  if (o.type === 'measure') { o.a = p.a ? { t: p.a.t, p: p.a.p } : null; o.b = p.b ? { t: p.b.t, p: p.b.p } : null; }
  return o;
}

  function drawSelOnly(o) { for (const s of draw.sel) s.style.locked = s.style.locked; draw.sel = [o]; drawTreeMark(); draw.dirty = true; }

  function drawSyncSel() { const ids = draw.sel.map(o => o.id); draw.sel = draw.objs.filter(o => ids.indexOf(o.id) >= 0); }

  function drawDelete(o) { const idx = draw.objs.indexOf(o); if (idx < 0) return; draw.objs.splice(idx, 1); drawPushUndo('remove', o); if (draw.sel.indexOf(o) >= 0) draw.sel.splice(draw.sel.indexOf(o), 1); draw.dirty = true; drawSave(); drawTreeRender(); }

  function drawSetTool(id) {
  if (id === 'magnet') {
    draw.magnet = !draw.magnet;
    drawToolbarMark();
    draw.dirty = true;
    return;
  }
  if (id === 'lockall') { for (const o of draw.objs) o.style.locked = true; drawSave(); draw.dirty = true; drawTreeRender(); return; }
  if (id === 'hideall') { for (const o of draw.objs) o.style.hidden = true; drawSave(); draw.dirty = true; drawTreeRender(); return; }
  if (id === 'delsel') { const sel = draw.sel.slice(); for (const o of sel) drawDelete(o); draw.dirty = true; return; }
  if (id === 'delall') { draw.objs = []; draw.undoStack.length = 0; draw.redoStack.length = 0; draw.sel = []; drawSave(); draw.dirty = true; drawTreeRender(); toast('DRAW', 'Semua objek dihapus.'); return; }
  if (id === 'objtree') { draw.treeOpen = !draw.treeOpen; draw.tplOpen = false; drawTreeRender(); return; }
  if (id === 'template') { draw.tplOpen = !draw.tplOpen; draw.treeOpen = false; drawTplRender(); return; }
  if (!DRAW_TOOLS.find(t => t.id === id)) return;
  draw.mode = id;
  draw.preview = null; draw.dragMode = null; draw.brushPts = null; draw.measure = null;
  drawToolbarMark();
  drawSyncPointerMode();
  draw.dirty = true;
}

  function drawVisibleRange() { try { const r = chart && chart.timeScale().getVisibleLogicalRange(); return r ? { from: r.from, to: r.to } : null; } catch (e) { return null; } }

  function drawObjInRange(o, idx) {
  const r = drawVisibleRange(); if (!r || !timeIndex) return true;
  const getIdx = (t) => timeIndex.get(t);
  let lo = Infinity, hi = -Infinity;
  const pts = drawObjPts2(o);
  if (!pts.length) return true;
  for (const q of pts) { const i = getIdx(q); if (i < lo) lo = i; if (i > hi) hi = i; }
  return hi >= r.from && lo <= r.to;
}

  function drawObjPts2(o) { return drawObjPts(o); }

  function drawObjVisible(o) { if (!o.style) return true; if (o.style.hidden) return false; if (o.style.vis && o.style.vis.length) { if (o.style.vis.indexOf('__none__') >= 0) return false; if (o.style.vis.indexOf(state.tf) < 0) return false; } return drawObjInRange(o); }

  function drawPtToPixSafe(q) { if (!q) return null; const x = timeToX(q.t), y = priceToY(q.p); return (x == null || y == null) ? null : { x: x, y: y }; }

  function drawRenderLine(ctx, o) {
  const pts = drawObjPts(o);
  if (pts.length < 2) { const q = drawPtToPixSafe(pts[0]); if (q) { ctx.beginPath(); ctx.arc(q.x, q.y, 2.5, 0, 6.283); ctx.fill(); } return; }
  let a = drawPtToPixSafe(pts[0]), b = drawPtToPixSafe(pts[1]);
  if (!a || !b) return;
  if (o.type === 'xline' || o.type === 'ray' || o.type === 'channel') {
    const H = draw.canvas.height;
    if (o.type === 'xline' || o.type === 'ray') { if (o.style.extendL) a = drawExtendToLeft(a, b); if (o.type === 'xline' && o.style.extendR) b = drawExtendToRight(a, b); }
  }
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  if (o.type === 'channel' && pts.length >= 3) {
    const c = drawPtToPixSafe(pts[2]);
    if (c) { const dx = b.x - a.x, dy = b.y - a.y; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + dx, c.y + dy); ctx.stroke(); }
  }
}

  function drawExtendToLeft(a, b) { const dx = b.x - a.x, dy = b.y - a.y; if (dx === 0) return { x: -99999, y: a.y }; const k = (0 - a.x) / dx; return { x: 0, y: a.y + dy * k }; }

  function drawExtendToRight(a, b) { const dx = b.x - a.x, dy = b.y - a.y; if (dx === 0) return { x: 99999, y: a.y }; const k = ((draw.canvas.width || 600) - a.x) / dx; return { x: (draw.canvas.width || 600), y: a.y + dy * k }; }

  function drawRenderHline(ctx, o) { if (o.pt == null) return; const q = drawPtToPixSafe(o.pt); if (!q) return; const W = draw.canvas.width; ctx.beginPath(); ctx.moveTo(0, q.y); ctx.lineTo(W, q.y); ctx.stroke(); if (o.style.showLabel) { ctx.fillStyle = stTextColor(o.style.color); ctx.fillText('─ ' + fmtPrice(o.pt.p, getCoin(state.coin).dec), 8, q.y - 3); } }

  function drawRenderVline(ctx, o) { if (o.pt == null) return; const q = drawPtToPixSafe(o.pt); if (!q) return; const Hh = draw.canvas.height; if (o.type === 'fibtz') { const st = o.style; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(q.x, 0); ctx.lineTo(q.x, Hh); ctx.stroke(); return; } ctx.beginPath(); ctx.moveTo(q.x, 0); ctx.lineTo(q.x, Hh); ctx.stroke(); const d = new Date(o.pt.t * 1000); const lbl = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }); if (o.style.showLabel) { ctx.textAlign = 'left'; ctx.fillStyle = stTextColor(o.style.color); ctx.fillText('│ ' + lbl, q.x + 3, 12); ctx.textAlign = 'center'; } }

  function stTextColor(color) { try { return color; } catch (e) { return COL['--text-primary']; } }

  function drawRenderRect(ctx, o) { const a = drawPtToPixSafe(o.a), b = drawPtToPixSafe(o.b); if (!a || !b) return; const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y); const st0 = o.style; if (st0.fill && st0.fill.opacity > 0) { ctx.globalAlpha *= (st0.fill.opacity / 100); ctx.fillStyle = st0.fill.color || st0.color || COL['--accent-primary']; ctx.fillRect(x, y, w, h); ctx.globalAlpha = (st0.opacity || 100) / 100; } ctx.strokeRect(x, y, w, h); }

  function drawRenderEllipse(ctx, o) { const a = drawPtToPixSafe(o.a), b = drawPtToPixSafe(o.b); if (!a || !b) return; const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, rx = Math.abs(a.x - b.x) / 2, ry = Math.abs(a.y - b.y) / 2; ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(rx, 1), Math.max(ry, 1), 0, 0, 6.283); const st0 = o.style; if (st0.fill && st0.fill.opacity > 0) { ctx.globalAlpha *= (st0.fill.opacity / 100); ctx.fillStyle = st0.fill.color || st0.color || COL['--accent-primary']; ctx.fill(); ctx.globalAlpha = (st0.opacity || 100) / 100; } ctx.stroke(); }

  function drawRenderTriangle(ctx, o) { const pts = drawObjPts(o); const pix = pts.map(q => drawPtToPixSafe(q)).filter(Boolean); if (pix.length < 2) return; ctx.beginPath(); ctx.moveTo(pix[0].x, pix[0].y); for (let i = 1; i < pix.length; i++) ctx.lineTo(pix[i].x, pix[i].y); if (pix.length >= 3) { ctx.closePath(); if (o.style.fill && o.style.fill.opacity > 0) { ctx.globalAlpha *= (o.style.fill.opacity / 100); ctx.fillStyle = o.style.fill.color || o.style.color; ctx.fill(); ctx.globalAlpha = (o.style.opacity || 100) / 100; } ctx.stroke(); } }

  function drawRenderBrush(ctx, o) { const pts = (o.pts || []).map(q => drawPtToPixSafe(q)).filter(Boolean); if (!pts.length) return; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke(); }

  function drawRenderArrow(ctx, o) { const a = drawPtToPixSafe(o.a), b = drawPtToPixSafe(o.b); if (!a || !b) return; const ang = Math.atan2(b.y - a.y, b.x - a.x); const sz = 7 + (o.style.width || 1) * 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.beginPath(); ctx.moveTo(b.x - sz * Math.cos(ang - 0.4), b.y - sz * Math.sin(ang - 0.4)); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x - sz * Math.cos(ang + 0.4), b.y - sz * Math.sin(ang + 0.4)); ctx.stroke(); }

  function drawRenderFib(ctx, o) {
  const pts = drawObjPts(o); if (pts.length < 2) return;
  const a = drawPtToPixSafe(pts[0]), b = drawPtToPixSafe(pts[1]); if (!a || !b) return;
  const st = o.style; const levels = (st.levels && st.levels.length) ? st.levels : (o.type === 'fibext' ? FIB_EXTEND : FIB_RETRACE);
  const p0 = pts[0].p, p1 = pts[1].p;
  const isRet = o.type === 'fib' || o.type === 'fibfan' || o.type === 'fibchan';
  for (const lv of levels) {
    const lr = lv; const lvArr = Array.isArray(lv) ? lv : [lv, null];
    const rat = lvArr[0];
    let price;
    if (o.type === 'fibext') price = p0 + (p1 - p0) * rat;
    else if (o.type === 'fib') price = p1 - (p1 - p0) * rat;
    else price = p0 + (p1 - p0) * rat;
    ctx.beginPath();
    if (o.type === 'fibfan') { const ap = drawPtToPixSafe({ t: pts[0].t, p: price }); if (ap) { ctx.moveTo(a.x, a.y); ctx.lineTo(ap.x, ap.y); } }
    else if (o.type === 'fibchan') { const bp = drawPtToPixSafe({ t: pts[1].t, p: price }); if (bp) { ctx.moveTo(a.x, a.y); ctx.lineTo(bp.x, bp.y); } }
    else { const y1 = priceToY(price); if (y1 != null) { ctx.moveTo(0, y1); ctx.lineTo(draw.canvas.width, y1); } }
    const ccolor = Array.isArray(lv) && lv[1] ? lv[1] : COL['--text-muted'];
    const isKey = Math.round(rat * 1000) === 500;
    const isEdge = Math.round(rat * 1000) === 0 || Math.round(rat * 1000) === 1000;
    ctx.lineWidth = (st.width || 1) + (isKey ? 1.5 : isEdge ? 1 : 0);
    ctx.strokeStyle = ccolor;
    ctx.stroke();
    ctx.lineWidth = st.width || 1;
    const y1 = priceToY(price);
    if (y1 != null && o.style.showLabel && o.type === 'fib') { ctx.fillStyle = ccolor; ctx.fillText(rat.toFixed(3) + ' (' + fmtPrice(price, getCoin(state.coin).dec) + ')', draw.canvas.width - 6, y1 - 3); }
  }
  if (isRet && o.style.fill && o.style.fill.opacity > 0 && o.type === 'fib') {
    const loY = priceToY(p0 >= p1 ? p0 : p1), hiY = priceToY(p0 >= p1 ? p1 : p0);
    if (loY != null && hiY != null) { ctx.setLineDash([]); ctx.globalAlpha *= (o.style.fill.opacity / 100); ctx.fillStyle = o.style.fill.color || o.style.color; ctx.fillRect(0, hiY, draw.canvas.width, loY - hiY); ctx.globalAlpha = (o.style.opacity || 100) / 100; }
  }
}

  function drawRenderText(ctx, o) { if (!o.pt) return; const q = drawPtToPixSafe(o.pt); if (!q) return; const txt = (o.text || ''); ctx.fillStyle = o.style.color || COL['--text-primary']; ctx.textBaseline = o.style.textPos === 'bottom' ? 'top' : o.style.textPos === 'middle' ? 'middle' : 'bottom'; ctx.font = (o.style.fontSize || 11) + 'px Inter, sans-serif'; if (o.type === 'callout') { const w = Math.min(200, Math.max(40, ctx.measureText(txt || '⚠').width + 14)); const h = (o.style.fontSize || 11) + 10; const y0 = o.style.textPos === 'bottom' ? q.y + 4 : o.style.textPos === 'middle' ? q.y - h / 2 : q.y - h - 4; ctx.fillStyle = 'rgba(10,10,10,0.75)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(q.x - w / 2, y0, w, h, 3) : ctx.rect(q.x - w / 2, y0, w, h); ctx.fill(); ctx.strokeStyle = o.style.color || COL['--text-primary']; ctx.stroke(); ctx.fillStyle = o.style.color || COL['--text-primary']; ctx.fillText(txt, q.x, y0 + (h / 2)); } else { ctx.fillText(txt, q.x, q.y); } if (o.style.showLabel && canLabel(o)) { ctx.fillStyle = o.style.color || COL['--text-primary']; ctx.font = '8px Inter, sans-serif'; ctx.fillText(drawTextShort(txt), q.x, o.style.textPos === 'bottom' ? q.y + (o.style.fontSize || 11) + 8 : q.y - (o.style.fontSize || 11) - 3); } }

  function canLabel(o) { return o.type === 'text' || o.type === 'callout'; }

  function drawTextShort(txt) { const s = String(txt || ''); if (s.length <= 28) return s; return s.slice(0, 26) + '…'; }

  function drawRenderPosition(ctx, o) { if (!o.pt) return; const q = drawPtToPixSafe(o.pt); if (!q) return; const isLong = o.type === 'long'; const c = isLong ? COL['--data-up'] : COL['--data-down']; ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.fillStyle = c; const arrowY = isLong ? q.y - 4 : q.y + 4; ctx.beginPath(); if (isLong) { ctx.moveTo(q.x, arrowY - 10); ctx.lineTo(q.x - 6, arrowY - 2); ctx.lineTo(q.x - 2, arrowY - 2); ctx.lineTo(q.x - 2, arrowY + 8); ctx.lineTo(q.x + 2, arrowY + 8); ctx.lineTo(q.x + 2, arrowY - 2); ctx.lineTo(q.x + 6, arrowY - 2); } else { ctx.moveTo(q.x, arrowY + 10); ctx.lineTo(q.x - 6, arrowY + 2); ctx.lineTo(q.x - 2, arrowY + 2); ctx.lineTo(q.x - 2, arrowY - 8); ctx.lineTo(q.x + 2, arrowY - 8); ctx.lineTo(q.x + 2, arrowY + 2); ctx.lineTo(q.x + 6, arrowY + 2); } ctx.closePath(); ctx.fill(); if (o.style.showLabel) { ctx.font = '9px Inter, sans-serif'; ctx.fillText((o.entry != null ? fmtPrice(o.entry, getCoin(state.coin).dec) : '') + (o.pdf != null ? ' → ' + fmtPrice(o.pdf, getCoin(state.coin).dec) : ''), q.x, arrowY + (isLong ? 20 : -8)); } }

  function drawRenderDateRange(ctx, o) { const a = drawPtToPixSafe(o.a), b = drawPtToPixSafe(o.b); if (!a || !b) return; const x = Math.min(a.x, b.x), w = Math.abs(a.x - b.x); ctx.setLineDash([6, 4]); ctx.strokeRect(x, 0, Math.max(w, 1), draw.canvas.height); ctx.setLineDash([]); if (o.style.fill && o.style.fill.opacity > 0) { ctx.globalAlpha *= (o.style.fill.opacity / 100); ctx.fillStyle = o.style.fill.color || o.style.color; ctx.fillRect(x, 0, Math.max(w, 1), draw.canvas.height); ctx.globalAlpha = (o.style.opacity || 100) / 100; } if (o.style.showLabel) { const d1 = new Date(Math.min(o.a.t, o.b.t) * 1000); const d2 = new Date(Math.max(o.a.t, o.b.t) * 1000); const lbl = d1.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }) + ' → ' + d2.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }); ctx.fillStyle = o.style.color || COL['--text-primary']; ctx.fillText(lbl, x + w / 2, 12); } }

  function drawRenderPriceRange(ctx, o) { const a = drawPtToPixSafe(o.a), b = drawPtToPixSafe(o.b); if (!a || !b) return; const y = Math.min(a.y, b.y), h = Math.abs(a.y - b.y); ctx.setLineDash([6, 4]); ctx.strokeRect(0, y, draw.canvas.width, Math.max(h, 1)); ctx.setLineDash([]); if (o.style.fill && o.style.fill.opacity > 0) { ctx.globalAlpha *= (o.style.fill.opacity / 100); ctx.fillStyle = o.style.fill.color || o.style.color; ctx.fillRect(0, y, draw.canvas.width, Math.max(h, 1)); ctx.globalAlpha = (o.style.opacity || 100) / 100; } const c = getCoin(state.coin); if (o.style.showLabel && o.a && o.b) { const txt = fmtPrice(Math.min(o.a.p, o.b.p), c.dec) + ' → ' + fmtPrice(Math.max(o.a.p, o.b.p), c.dec); ctx.fillStyle = o.style.color || COL['--text-primary']; ctx.fillText(txt, 8, Math.min(a.y, b.y) + Math.abs(a.y - b.y) - 6); } }

  function drawRenderSel(ctx) {
  for (const o of draw.sel) {
    const pts = drawObjPts(o);
    const pix = pts.map(q => drawPtToPixSafe(q)).filter(Boolean);
    for (const p of pix) { ctx.save(); ctx.fillStyle = COL['--accent-primary']; ctx.strokeStyle = COL['--bg-card']; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.283); ctx.fill(); ctx.stroke(); ctx.restore(); }
    if (o.type === 'text' || o.type === 'callout') { const q = drawPtToPixSafe(o.pt); if (q) { ctx.fillStyle = COL['--accent-primary']; ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, 6.283); ctx.fill(); } }
  }
}

  function drawRenderMeasure(ctx) {
  const m = draw.measure; if (!m || !m.a) return;
  const a = drawPtToPixSafe(m.a), b = m.b ? drawPtToPixSafe(m.b) : null;
  if (!a || !b) return;
  ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = COL['--accent-amber']; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
  const di = timeIndex.get(m.a.t), dj = m.b ? timeIndex.get(m.b.t) : di;
  const bars = di != null && dj != null ? Math.abs(dj - di) : 0;
  const dp = m.b.p - m.a.p;
  const dt = Math.round((m.b.t - m.a.t) / (getTF(state.tf).ms / 1000));
  const dec = getCoin(state.coin).dec;
  const pct = m.a.p ? ((dp / m.a.p) * 100) : 0;
  const dir = dp >= 0 ? 'naik' : 'turun';
  const lbl = 'Δ ' + fmtPrice(Math.abs(dp), dec) + ' (' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%) · ' + bars + ' bar · ' + Math.abs(dt) + ' ' + state.tf + ' · ' + dir;
  ctx.font = '10px JetBrains Mono, monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = COL['--bg-elev']; const tw = ctx.measureText(lbl).width + 12; const ly = Math.min(a.y, b.y) - 8;
  ctx.fillRect((a.x + b.x) / 2 - tw / 2, ly - 4, tw, 18);
  ctx.strokeStyle = COL['--border-strong']; ctx.strokeRect((a.x + b.x) / 2 - tw / 2, ly - 4, tw, 18);
  ctx.fillStyle = COL['--accent-amber']; ctx.fillText(lbl, (a.x + b.x) / 2, ly + 10);
  ctx.fillStyle = COL['--accent-hot']; ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, 6.283); ctx.arc(b.x, b.y, 3, 0, 6.283); ctx.fill();
  ctx.restore();
}

  function drawBeginTextEdit(o) {
  draw.inText = true; draw.editingObj = o;
  const q = draw.ptOf(o); if (!q) return;
  drawTextInEl.hidden = false; drawTextInEl.classList.add('on');
  drawTextInEl.style.left = Math.max(4, q.x - 40) + 'px';
  drawTextInEl.style.top = (q.y - 12) + 'px';
  drawTextInEl.value = o.text || '';
  drawTextInEl.focus(); drawTextInEl.select();
}

  function drawPtToPixPt(o2) { if (o2.pt) return drawPtToPixSafe(o2.pt); const pts = drawObjPts(o2); return pts.length ? drawPtToPixSafe(pts[0]) : null; }

  function bindTextInput() {
  drawTextInEl.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { drawTextInEl.blur(); return; }
    if (ev.key === 'Escape') { draw.editingObj = null; drawTextInEl.hidden = true; drawTextInEl.classList.remove('on'); draw.inText = false; }
  });
  drawTextInEl.addEventListener('blur', function () {
    if (!draw.inText) return;
    const o = draw.editingObj; if (o) { o.text = drawTextInEl.value; drawSave(); }
    drawTextInEl.hidden = true; drawTextInEl.classList.remove('on'); draw.inText = false; draw.editingObj = null;
    draw.dirty = true;
  });
}

/* Vectorized helpers used outside module */
  function drawScreenToTime(x) { return xToTime(x); }

  function drawScreenToPrice(y) { return yToPrice(y); }

  function drawObjAll() { return draw.objs; }

/* ---------- DRAW: pointer (mouse) handlers ---------- */
  function drawOnPointerDown(ev) {
  if (draw.inText) return;
  const r = draw.canvas.getBoundingClientRect();
  const x = ev.clientX - r.left, y = ev.clientY - r.top;
  drawMouse = { x: x, y: y };
  if (draw.ctxOpen) drawCtxHide();
  if (draw.mode === 'cursor') {
    const hit = drawHitTest(x, y);
    draw.over = hit ? hit.obj : null;
    if (hit) {
      if (hit.obj.style.locked) { draw.sel = [hit.obj]; draw.dirty = true; return; }
      const i = draw.sel.indexOf(hit.obj); if (!(ev.shiftKey) && (i < 0 || hit.kind === 'pt')) { if (!ev.shiftKey) draw.sel = []; draw.sel.push(hit.obj); draw.dirty = true; }
      draw.dragMode = hit.kind === 'body' ? 'body' : 'pt';
      draw.dragObj = hit.obj; draw.dragIdx = hit.pt;
      drawHitStart = drawPack(hit.obj);
      drawDragSnap = drawPack(hit.obj);
      drawDragging = true;
      drawDragBaseP = null; drawDragBaseT = null; drawDragBaseIdx = null;
      if (hit.kind === 'body') {
        drawDragBaseP = yToPrice(y);
        drawDragBaseT = xToTime(x);
        const bt = drawDragBaseT;
        if (bt != null && timeIndex.has(bt)) drawDragBaseIdx = timeIndex.get(bt);
        else drawDragBaseIdx = drawNearestIdx(x);
      }
      ev.preventDefault();
    } else { draw.sel = []; draw.dirty = true; }
    return;
  }
  const drawingModes = {trend:1,ray:1,hline:1,vline:1,xline:1,channel:1,fib:1,fibext:1,fibfan:1,fibchan:1,fibtz:1,rect:1,ellipse:1,triangle:1,brush:1,arrow:1,text:1,callout:1,measure:1,daterange:1,pricerange:1,long:1,short:1,projection:1};
  if (!drawingModes[draw.mode]) return;
  ev.preventDefault();
  const pt = drawPointFromEvent(ev); if (!pt) return;
  if (draw.mode === 'brush') { draw.brushPts = [pt]; draw.preview = null; return; }
  if (draw.mode === 'measure') { if (!draw.measure) draw.measure = { a: pt, b: null }; else draw.measure = { a: pt, b: null }; draw.dirty = true; return; }
  const need3 = DRAW_NEED_3[draw.mode];
  if (!draw.preview) { draw.preview = drawNewObj(draw.mode); }
  const o = draw.preview;
  if (draw.mode === 'text' || draw.mode === 'callout') { o.pt = pt; drawCommit(o); drawBeginTextEdit(o); return; }
  if (draw.mode === 'hline' || draw.mode === 'vline' || draw.mode === 'fibtz') { o.pt = pt; drawCommit(o); draw.preview = null; return; }
  if (draw.mode === 'long' || draw.mode === 'short') { o.pt = pt; o.entry = pt.p; drawCommit(o); draw.preview = null; return; }
  if (!o.a) { o.a = pt; draw.dirty = true; return; }
  if (!o.b) {
    o.b = pt;
    if (!need3 || (draw.mode !== 'fibext' && draw.mode !== 'fibfan' && draw.mode !== 'fibchan' && draw.mode !== 'triangle' && draw.mode !== 'projection')) {
      draw.preview = null; drawCommit(o); return;
    }
    draw.dirty = true; return;
  }
  if (!o.c) { o.c = pt; draw.preview = null; drawCommit(o); return; }
}

  function drawOnPointerMove(ev) {
  if (draw.inText) return;
  const r = draw.canvas.getBoundingClientRect();
  const x = ev.clientX - r.left, y = ev.clientY - r.top;
  if (draw.brushPts) { draw.brushPts.push(drawPointFromEvent(ev) || { t: xToTime(x), p: yToPrice(y) }); draw.dirty = true; return; }
  if (draw.measure) { draw.measure.b = drawPointFromEvent(ev) || { t: xToTime(x), p: yToPrice(y) }; draw.dirty = true; return; }
  if (draw.preview && draw.mode !== 'text' && draw.mode !== 'callout' && draw.mode !== 'hline') {
    const pt = drawPointFromEvent(ev); if (!pt) return;
    const o = draw.preview;
    if (!o.a) { o.a = pt; }
    else if (!o.b) { o.b = pt; }
    else if (DRAW_NEED_3[draw.mode] && !o.c) { o.c = pt; }
    draw.dirty = true;
    return;
  }
  if (draw.dragMode && draw.dragObj) {
    const pt = drawPointFromEvent(ev); if (!pt) return;
    const o = draw.dragObj;
    if (draw.dragMode === 'pt') { drawSetObjPoint(o, draw.dragIdx, pt, true); draw.dirty = true; }
    else { drawTranslateBody(o, pt); draw.dirty = true; }
    return;
  }
  drawLastMove = { x: x, y: y };
  if (draw.mode === 'cursor') {
    const over = drawHitTest(x, y); draw.over = over ? over.obj : null;
    if (over) draw.canvas.style.cursor = 'pointer'; else draw.canvas.style.cursor = 'crosshair';
    draw.dirty = true;
  }
}

  function drawStartPrice() { return drawDragBaseP != null ? drawDragBaseP : 0; }

  function drawStartTime() { return drawDragBaseT != null ? drawDragBaseT : 0; }

  function drawOnPointerUp(ev) {
  if (draw.inText) return;
  if (draw.brushPts) { const o = drawNewObj('brush'); o.pts = draw.brushPts.slice(); draw.brushPts = null; drawCommit(o); draw.preview = null; return; }
  if (draw.dragMode && draw.dragObj) {
    drawPushUndo('move', draw.dragObj);
    draw.dragMode = null; draw.dragObj = null; draw.dirty = true;
  }
  draw.preview = null;
  draw.dirty = true;
}

  function drawNearestIdx(x) {
  // approximate by mapping x to time then nearest index
  const t = xToTime(x);
  if (t == null) return null;
  if (timeIndex.has(t)) return timeIndex.get(t);
  // find nearest by time
  let best = null, bestD = Infinity;
  // coarse scan around approximate location
  for (let i = 0; i < klTimes.length; i++) {
    const d = Math.abs(klTimes[i] - t);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

  function drawTranslateBody(o, pt) {
  if (!drawDragSnap || drawDragBaseP == null) return;
  const dP = pt.p - drawDragBaseP;
  const bIdx = drawDragBaseIdx != null ? drawDragBaseIdx : (drawDragBaseT != null ? timeIndex.get(drawDragBaseT) : null);
  const nIdx = pt.t != null ? (timeIndex.has(pt.t) ? timeIndex.get(pt.t) : drawNearestIdx(timeToX(pt.t))) : null;
  const nIdx2 = (nIdx == null && pt.t != null) ? (function(){ let bi=null,bd=Infinity; for(let i=0;i<klTimes.length;i++){const d=Math.abs(klTimes[i]-pt.t); if(d<bd){bd=d;bi=i;}} return bi; })() : nIdx;
  const shift = (bIdx != null && nIdx2 != null) ? (nIdx2 - bIdx) : 0;
  const snap = drawDragSnap;
  function shiftTime(t) {
    if (!shift) return t;
    const qi = timeIndex.get(t);
    if (qi == null) return t;
    const ni = qi + shift;
    const bar = state.klines[ni];
    return bar ? bar.time : t;
  }
  function applyPt(dst, src) { if (!dst || !src) return; dst.t = shiftTime(src.t); dst.p = src.p + dP; }
  if (o.type === 'text' || o.type === 'callout' || o.type === 'long' || o.type === 'short') {
    if (o.pt && snap.pt) applyPt(o.pt, snap.pt);
    if (snap.entry != null) o.entry = snap.entry + dP;
    return;
  }
  if (o.type === 'brush') {
    if (Array.isArray(o.pts) && Array.isArray(snap.pts)) {
      for (let i = 0; i < o.pts.length && i < snap.pts.length; i++) applyPt(o.pts[i], snap.pts[i]);
    }
    return;
  }
  if (o.a && snap.a) applyPt(o.a, snap.a);
  if (o.b && snap.b) applyPt(o.b, snap.b);
  if (o.c && snap.c) applyPt(o.c, snap.c);
}

/* ---------- DRAW: context menu & settings & tree & template ---------- */
  function drawCtxShow(x, y) {
  drawCtxHide();
  const menu = h('div'); menu.id = 'draw-ctx-menu';
  const items = [['Pengaturan', () => { const o = draw.sel[0]; if (o) drawOpenSettings(o); }], ['Duplikat', () => { const o = draw.sel[0]; if (o) drawDuplicate(o); }], ['Salin', () => { draw.copyBuf = drawPack(draw.sel[0]); toast('DRAW', 'Objek disalin.'); }], ['Kunci', () => { const o = draw.sel[0]; if (o) { o.style.locked = !o.style.locked; drawSave(); draw.dirty = true; drawTreeRender(); } }], ['Sembunyikan', () => { const o = draw.sel[0]; if (o) { o.style.hidden = !o.style.hidden; drawSave(); draw.dirty = true; drawTreeRender(); } }], ['Hapus', () => { drawDelete(draw.sel[0]); }]];
  for (const it of items) { const b = h('button', 'dctx-item', it[0]); b.type = 'button'; b.addEventListener('click', function () { drawCtxHide(); try { it[1](); } catch (e) { /* noop */ } }); menu.appendChild(b); }
  menu.style.position = 'fixed'; menu.style.left = x + 'px'; menu.style.top = y + 'px'; menu.style.zIndex = 125; menu.style.background = 'var(--bg-elev)'; menu.style.border = '1px solid var(--border-strong)'; menu.style.borderRadius = '4px'; menu.style.padding = '3px';
  document.body.appendChild(menu);
  draw.ctxMenuEl = menu; draw.ctxOpen = true;
}

  function drawCtxHide() { if (draw.ctxMenuEl) { draw.ctxMenuEl.remove(); draw.ctxMenuEl = null; } draw.ctxOpen = false; }

  function drawDuplicate(o) { const np = drawPack(o); np.id = draw.lastId++; np.a = drawPack(o).a; const n = drawBuildFromPack(np); draw.objs.push(n); drawPushUndo('add', n); drawSelOnly(n); drawSave(); draw.dirty = true; drawTreeRender(); }

  function drawOpenSettings(o) {
  draw.setting = o; draw.tabName = 'gaya';
  draw.panel = o; drawPanelElOn();
  drawPanelRender();
}

  function drawPanelElOn() { drawPanelEl.classList.add('on'); }

  function drawPanelClose() { drawPanelEl.classList.remove('on'); draw.setting = null; draw.panel = null; }

  function initDraw() {
  draw.canvas = drawCanvasEl;
  draw.host = lwcHostEl;
  draw.canvas.style.position = 'absolute';
  draw.canvas.style.top = '0';
  draw.canvas.style.left = '0';
  drawFitCanvas();
  drawBuildToolbar();
  drawSyncPointerMode();
  try {
    if (chart) chart.timeScale().subscribeVisibleLogicalRangeChange(function () { draw.dirty = true; });
  } catch (e) { /* noop */ }
  bindTextInput();
  draw._ctxKey = drawKey();
  drawLoad();
  bindDrawPointer();
  bindDrawKeyboard();
}

  function drawToolbarMark() { for (const id in draw.toolBtns) { const b = draw.toolBtns[id]; b.classList.toggle('active', draw.mode === id); b.classList.toggle('mag-on', id === 'magnet' && draw.magnet); } document.getElementById('dbtn-' + draw.mode + ''); }

  function drawBuildToolbar() {
  drawToolbarEl.textContent = '';
  let lastG = null;
  for (const t of DRAW_TOOLS) {
    if (t.group !== lastG) { if (lastG != null) { const sep = h('div', 'dt-sep'); drawToolbarEl.appendChild(sep); } lastG = t.group; }
    const b = h('button', 'dt-btn', t.icon); b.type = 'button'; b.style.cursor = 'pointer'; b.title = t.label;
    b.id = 'dbtn-' + t.id;
    b.addEventListener('click', function () { drawSetTool(t.id); });
    draw.toolBtns[t.id] = b;
    drawToolbarEl.appendChild(b);
  }
  drawToolbarMark();
}

  function bindDrawPointer() {
  draw.canvas.addEventListener('mousedown', drawOnPointerDown, false);
  window.addEventListener('mousemove', drawOnPointerMove, false);
  window.addEventListener('mouseup', drawOnPointerUp, false);
  draw.canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); const o = draw.over || draw.sel[0]; if (draw.sel.length) draw.sel = [o || draw.sel[0]]; draw.dirty = true; if (o) drawCtxShow(ev.clientX, ev.clientY); }, false);
}

  function bindDrawKeyboard() {
  document.addEventListener('keydown', function (ev) {
    if (draw.inText || drawTextInEl.hidden === false) return;
    const tag = (ev.target && ev.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable)) return;
    if (ev.ctrlKey || ev.metaKey) {
      const kk = (ev.key || '').toLowerCase();
      if (kk === 'z' && !ev.shiftKey) { ev.preventDefault(); drawUndo(); }
      else if (kk === 'z' && ev.shiftKey) { ev.preventDefault(); drawRedo(); }
      else if (kk === 'y') { ev.preventDefault(); drawRedo(); }
      else if (kk === 'c' && draw.sel.length) { ev.preventDefault(); draw.copyBuf = drawPack(draw.sel[0]); }
      else if (kk === 'v') { ev.preventDefault(); drawPaste(); }
      return;
    }
    const key = ev.key || '';
    const ch = key.toUpperCase();
    if (ch === 'ESCAPE') { draw.preview = null; draw.brushPts = null; draw.measure = null; drawSetTool('cursor'); return; }
    if (ch === 'T') { drawSetTool('trend'); return; }
    if (ch === 'H') { drawSetTool('hline'); return; }
    if (ch === 'V') { drawSetTool('vline'); return; }
    if (ch === 'R') { drawSetTool('rect'); return; }
    if (ch === 'F') { drawSetTool('fib'); return; }
    if (ch === 'M') { drawSetTool('measure'); return; }
    if (key === 'Delete' || key === 'Backspace') { if (draw.sel.length) { ev.preventDefault(); const sel = draw.sel.slice(); for (const o of sel) drawDelete(o); draw.dirty = true; } }
  });
}

  function drawPaste() { if (!draw.copyBuf) { toast('DRAW', 'Tidak ada objek untuk ditempel.'); return; } const np = drawCopyPack(draw.copyBuf); np.id = draw.lastId++; const o = drawBuildFromPack(np); draw.objs.push(o); drawPushUndo('add', o); drawSelOnly(o); drawSave(); draw.dirty = true; drawTreeRender(); }

  function drawCopyPack(p) { return JSON.parse(JSON.stringify(p)); }

/* ---------- DRAW: templates ---------- */
  function drawGetTemplate(type) { const all = lsGet('odyssey_draw_templates_v1', {}); if (all && all[type]) { return drawCopyStyle(all[type]); } return null; }

  function drawSaveAsTemplate(o) { const all = lsGet('odyssey_draw_templates_v1', {}); all[o.type] = drawCopyStyle(o.style); lsSet('odyssey_draw_templates_v1', all); toast('TEMPLATE', 'Gaya ' + drawTypeLabel(o.type) + ' disimpan sebagai template.'); drawTplRender(); }

  function drawTplRender() {
  drawTplEl.classList.toggle('on', draw.tplOpen);
  if (!draw.tplOpen) return;
  drawTplEl.textContent = '';
  drawTplEl.appendChild(h('div', 'dp-head', 'TEMPLATE GAYA'));
  const close = h('button', 'dp-x', '✕'); close.type = 'button'; close.style.color = 'var(--text-muted)';
  close.addEventListener('click', function () { draw.tplOpen = false; drawTplRender(); });
  drawTplEl.querySelector('.dp-head').appendChild(close);
  const all = lsGet('odyssey_draw_templates_v1', {});
  const keys = Object.keys(all);
  if (!keys.length) drawTplEl.appendChild(h('div', 'dt-empty', 'Belum ada template. Buka panel pengaturan objek lalu pilih "Simpan sebagai Template".'));
  for (const k of keys) {
    const row = h('div', 'dt-tpl-row');
    row.appendChild(h('span', 'nm', drawTypeLabel(k)));
    const use = h('button', 'dp-btn', 'Pakai'); use.type = 'button'; use.addEventListener('click', function () { draw.templateApply = k; drawPreviewStyle = all[k]; drawSetTool(k); });
    const del = h('button', 'dp-btn danger', '✕'); del.type = 'button'; del.addEventListener('click', function () { delete all[k]; lsSet('odyssey_draw_templates_v1', all); drawTplRender(); });
    row.appendChild(use); row.appendChild(del);
    drawTplEl.appendChild(row);
  }
}

/* ---------- DRAW: object tree ---------- */
  function drawTreeRender() {
  drawTreeEl.classList.toggle('on', draw.treeOpen);
  if (!draw.treeOpen) return;
  drawTreeEl.textContent = '';
  const head = h('div', 'dp-head', 'OBJECT TREE (' + draw.objs.length + ')');
  const headBar = h('div', 'dt-actions');
  const mkBtn = (t, fn) => { const b = h('button', 'dp-btn', t); b.type = 'button'; b.addEventListener('click', fn); headBar.appendChild(b); };
  mkBtn('Hapus Semua', function () { draw.objs = []; draw.sel = []; drawSave(); draw.dirty = true; drawTreeRender(); });
  mkBtn('Unlock', function () { for (const o of draw.objs) o.style.locked = false; drawSave(); draw.dirty = true; drawTreeRender(); });
  mkBtn('Show', function () { for (const o of draw.objs) o.style.hidden = false; drawSave(); draw.dirty = true; drawTreeRender(); });
  head.prepend(headBar); drawTreeEl.appendChild(head);
  const groups = {};
  for (const o of draw.objs) { const g = drawGroupOf(o.type); (groups[g] = groups[g] || []).push(o); }
  if (!draw.objs.length) drawTreeEl.appendChild(h('div', 'dt-empty', 'Belum ada objek. Pilih alat untuk menggambar di chart.'));
  for (const g in groups) { drawTreeRenderGroup(drawTreeEl, g, groups[g]); }
}

  function drawGroupOf(type) { const d = DRAW_TOOLS.find(x => x.id === type); return d ? d.group : 'gb-shape'; }

  function drawTreeRenderGroup(host, g, list) {
  const box = h('div', 'dt-grp');
  const hh = h('button', 'dt-grp-head', drawGroupLabel(g)); hh.type = 'button'; hh.dataset.open = '1';
  hh.addEventListener('click', function () { const on = hh.dataset.open === '1'; hh.dataset.open = on ? '0' : '1'; for (let i = 1; i < box.children.length; i++) box.children[i].style.display = on ? 'none' : ''; });
  box.appendChild(hh);
  for (const o of list) { const row = drawTreeRow(o); box.appendChild(row); }
  host.appendChild(box);
}

  function drawTreeRow(o) {
  const row = h('div', 'dt-row'); row.dataset.id = o.id;
  row.appendChild(h('span', 'dt-ico', drawTreeIcon(o.type)));
  row.appendChild(h('span', 'dt-nm', o.name || drawTypeLabel(o.type)));
  if (o.style.locked) { const lk = h('span', 'dt-mini', '🔒'); row.appendChild(lk); }
  const hB = h('span', 'dt-mini', '👁'); hB.title = 'Sembunyikan/Tampilkan'; if (o.style.hidden) hB.classList.add('on');
  hB.addEventListener('click', function (ev) { ev.stopPropagation(); o.style.hidden = !o.style.hidden; drawSave(); draw.dirty = true; drawTreeRender(); });
  const lkB = h('span', 'dt-mini', o.style.locked ? '🔓' : '🔒'); lkB.title = 'Kunci/Buka kunci';
  lkB.addEventListener('click', function (ev) { ev.stopPropagation(); o.style.locked = !o.style.locked; drawSave(); draw.dirty = true; drawTreeRender(); });
  const del = h('span', 'dt-mini', '🗑'); del.title = 'Hapus';
  del.addEventListener('click', function (ev) { ev.stopPropagation(); drawDelete(o); draw.dirty = true; drawTreeRender(); });
  row.appendChild(hB); row.appendChild(lkB); row.appendChild(del);
  row.addEventListener('click', function () { draw.sel = [o]; drawZoomToObj(o); draw.dirty = true; drawTreeMark(); });
  return row;
}

  function drawTreeMark() { if (!draw.treeOpen) return; const rows = drawTreeEl.querySelectorAll('.dt-row'); for (const r of rows) { const id = +r.dataset.id; r.classList.toggle('sel', draw.sel.some(o => o.id === id)); } }

  function drawTreeIcon(type) { const d = DRAW_TOOLS.find(x => x.id === type); return d ? d.icon : '·'; }

  function drawZoomToObj(o) {
  if (chartMode !== 'lwc' || !chart) return;
  try { const pts = drawObjPts(o); if (!pts.length) return; let lo = Infinity, hi = -Infinity; for (const q of pts) { const i = timeIndex.get(q.t); if (i != null) { if (i < lo) lo = i; if (i > hi) hi = i; } } if (lo < hi) { const pad = Math.max(5, Math.round((hi - lo) * 0.2)); chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, lo - pad), to: hi + pad }); } } catch (e) { /* noop */ }
}

/* Settings panel render */
  function drawPanelRender() {
  const o = draw.setting; if (!o) return;
  drawPanelEl.classList.add('on');
  drawPanelEl.textContent = '';
  const st = o.style;
  const head = h('div', 'dp-head', (o.name || drawTypeLabel(o.type)) + ' · PENGATURAN');
  const x = h('button', 'dp-x', '✕'); x.type = 'button'; x.addEventListener('click', function () { drawPanelClose(); draw.dirty = true; });
  head.appendChild(x); drawPanelEl.appendChild(head);
  const tabs = h('div', 'dp-tabs'); for (const tn of ['GAYA', 'LEVELS', 'TEKS', 'VISIBILITY', 'LAIN']) { const b = h('button', 'dp-tab', tn); b.type = 'button'; b.classList.toggle('active', draw.tabName === tn.toLowerCase()); b.addEventListener('click', function () { draw.tabName = tn.toLowerCase(); drawPanelRender(); }); tabs.appendChild(b); }
  drawPanelEl.appendChild(tabs);
  const body = h('div');
  drawPanelRenderTab(body, o);
  drawPanelEl.appendChild(body);
  const actions = h('div', 'dp-actions');
  const tpl = h('button', 'dp-btn', 'Simpan sebagai Template'); tpl.type = 'button'; tpl.addEventListener('click', function () { drawSaveAsTemplate(o); });
  const dup = h('button', 'dp-btn', 'Duplikat'); dup.type = 'button'; dup.addEventListener('click', function () { drawDuplicate(o); drawPanelRender(); });
  const del = h('button', 'dp-btn danger', 'Hapus'); del.type = 'button'; del.addEventListener('click', function () { drawDelete(o); drawPanelClose(); draw.dirty = true; });
  const done = h('button', 'dp-btn primary', 'Selesai'); done.type = 'button'; done.addEventListener('click', function () { drawPanelClose(); draw.dirty = true; });
  actions.appendChild(tpl); actions.appendChild(dup); actions.appendChild(del); actions.appendChild(done);
  drawPanelEl.appendChild(actions);
}

  function drawPanelRenderTab(body, o) {
  const st = o.style;
  if (draw.tabName === 'gaya') {
    body.appendChild(fieldColor('WARNA GARIS', st.color, COL['--accent-primary'], function (c) { st.color = c; draw.dirty = true; drawSaveSoon(); }));
    body.appendChild(fieldRange('KETEBALAN', st.width || 1, 1, 4, 1, function (v) { st.width = v; draw.dirty = true; }));
    body.appendChild(fieldSelect('STYLE GARIS', String(st.lineStyle || 0), [['0', 'Solid'], ['1', 'Dashed'], ['2', 'Dotted']], function (v) { st.lineStyle = +v; draw.dirty = true; }));
    body.appendChild(fieldRange('TRANSPARANSI', st.opacity == null ? 100 : st.opacity, 0, 100, 5, function (v) { st.opacity = v; draw.dirty = true; drawApplySave(); }));
    if (hasFill(o)) {
      body.appendChild(fieldColor('WARNA ISIAN', st.fill && st.fill.color ? st.fill.color : COL['--accent-primary'], COL['--accent-primary'], function (c) { if (!st.fill) st.fill = {}; st.fill.color = c; draw.dirty = true; drawApplySave(); }));
      body.appendChild(fieldRange('TRANS. ISIAN', st.fill && st.fill.opacity != null ? st.fill.opacity : 8, 0, 100, 1, function (v) { if (!st.fill) st.fill = {}; st.fill.opacity = v; draw.dirty = true; drawApplySave(); }));
    }
    if (o.type === 'text' || o.type === 'callout') {
      body.appendChild(fieldRange('UKURAN FONT', st.fontSize || 11, 8, 40, 1, function (v) { st.fontSize = v; draw.dirty = true; drawApplySave(); }));
      body.appendChild(fieldColor('WARNA TEKS', st.color, COL['--text-primary'], function (c) { st.color = c; draw.dirty = true; drawApplySave(); }));
    }
  } else if (draw.tabName === 'levels') {
    if (o.type.indexOf('fib') !== 0) { body.appendChild(h('div', 'dt-empty', 'Tab LEVELS khusus untuk objek Fibonacci.')); return; }
    if (!st.levels) st.levels = (o.type === 'fibext' ? FIB_EXTEND : FIB_RETRACE).slice();
    st.levels.forEach(function (lv, i) { drawLevelRow(body, o, i); });
    const add = h('button', 'dp-btn', '+ Tambah Level'); add.type = 'button'; add.addEventListener('click', function () { st.levels.push([null, null]); draw.dirty = true; drawPanelRender(); }); body.appendChild(add);
    const reset = h('button', 'dp-btn', 'Reset ke Default'); reset.type = 'button'; reset.addEventListener('click', function () { st.levels = (o.type === 'fibext' ? FIB_EXTEND : FIB_RETRACE).slice(); draw.dirty = true; drawPanelRender(); }); body.appendChild(reset);
  } else if (draw.tabName === 'teks') {
    if (o.type === 'text' || o.type === 'callout') {
      const ta = h('textarea'); ta.value = o.text || ''; ta.rows = 3; ta.addEventListener('input', function () { o.text = ta.value; draw.dirty = true; drawApplySave(); });
      const row = h('div', 'dp-row'); row.appendChild(h('span', '', 'ISI TEKS')); row.appendChild(ta); body.appendChild(row);
    }
    body.appendChild(fieldSelect('POSISI TEKS', st.textPos || 'top', [['top', 'Atas'], ['middle', 'Tengah'], ['bottom', 'Bawah']], function (v) { st.textPos = v; draw.dirty = true; drawApplySave(); }));
    body.appendChild(fieldCheck('TAMPILKAN LABEL HARGA', st.showLabel !== false, function (v) { st.showLabel = !!v; draw.dirty = true; drawApplySave(); }));
  } else if (draw.tabName === 'visibility') {
    for (const t of TFS) { const lab = t.label; const on = st.vis ? st.vis.indexOf(lab) >= 0 : true; body.appendChild(fieldCheck(lab, on, function (v) { st.vis = st.vis || []; const i = st.vis.indexOf(lab); if (v && i < 0) st.vis.push(lab); if (!v && i >= 0) st.vis.splice(i, 1); if (st.vis.length === TFS.length) st.vis.length = 0; draw.dirty = true; drawApplySave(); })); }
    body.appendChild(fieldCheck('Tampilkan hanya saat hover', !!st.shownOnHover, function (v) { st.shownOnHover = !!v; draw.dirty = true; drawApplySave(); }));
  } else if (draw.tabName === 'lain') {
    for (const pair of [['EXTEND LEFT', 'extendL'], ['EXTEND RIGHT', 'extendR']]) { const key = pair[1]; body.appendChild(fieldCheck(pair[0], !!st[key], function (v) { st[key] = !!v; draw.dirty = true; drawApplySave(); })); }
    body.appendChild(fieldCheck('LOCKED', !!st.locked, function (v) { st.locked = !!v; draw.dirty = true; drawSave(); drawTreeRender(); }));
    body.appendChild(fieldCheck('HIDDEN', !!st.hidden, function (v) { st.hidden = !!v; draw.dirty = true; drawSave(); drawTreeRender(); }));
    const nmRow = h('div', 'dp-row'); nmRow.appendChild(h('span', '', 'NAMA OBJEK')); const nmIn = h('input'); nmIn.type = 'text'; nmIn.value = o.name || ''; nmIn.addEventListener('input', function () { o.name = nmIn.value; draw.dirty = true; drawTreeRender(); }); nmRow.appendChild(nmIn); body.appendChild(nmRow);
  }
}

  function hasFill(o) { return !!(o.type === 'rect' || o.type === 'ellipse' || o.type === 'fib' || o.type === 'fibext' || o.type === 'fibfan' || o.type === 'fibchan' || o.type === 'triangle' || o.type === 'channel' || o.type === 'projection' || o.type === 'daterange' || o.type === 'pricerange'); }

  function fieldColor(label, val, def, on) { const row = h('div', 'dp-row'); const lab = h('span', '', label); const inp = h('input'); inp.type = 'color'; inp.value = normHex(val || def); inp.addEventListener('input', function () { on(inp.value); }); row.appendChild(lab); row.appendChild(inp); return row; }

  function fieldRange(label, val, min, max, step, on) { const row = h('div', 'dp-row'); row.appendChild(h('span', '', label)); const inp = h('input'); inp.type = 'range'; inp.min = String(min); inp.max = String(max); inp.step = String(step); inp.value = String(val); const out = h('span', 'dp-val', String(val)); inp.addEventListener('input', function () { out.textContent = inp.value; on(+inp.value); }); row.appendChild(inp); row.appendChild(out); return row; }

  function fieldSelect(label, val, opts, on) { const row = h('div', 'dp-row'); row.appendChild(h('span', '', label)); const sel = h('select'); for (const o of opts) { const op = h('option'); op.value = o[0]; op.textContent = o[1]; if (String(val) === String(o[0])) op.selected = true; sel.appendChild(op); } sel.addEventListener('change', function () { on(sel.value); }); row.appendChild(sel); return row; }

  function fieldCheck(label, checked, on) { const lab = h('label', 'dp-check'); const inp = h('input'); inp.type = 'checkbox'; inp.checked = !!checked; inp.addEventListener('change', function () { on(inp.checked); }); lab.appendChild(inp); lab.appendChild(h('span', '', label)); return lab; }

  function drawLevelRow(body, o, i) {
  const st = o.style; const lv = st.levels[i];
  const row = h('div', 'dp-level');
  const on = h('input'); on.type = 'checkbox'; on.checked = !(Array.isArray(lv) && lv[2] === false); on.addEventListener('change', function () { if (!Array.isArray(lv)) { st.levels[i] = [lv, null, !on.checked]; } else lv[2] = !on.checked; draw.dirty = true; drawPanelRender(); });
  const num = h('input'); num.type = 'number'; num.step = '0.001'; num.value = String(Array.isArray(lv) ? (lv[0] == null ? '' : lv[0]) : lv); num.addEventListener('input', function () { const v = parseFloat(num.value); if (Number.isFinite(v)) { if (Array.isArray(lv)) lv[0] = v; else st.levels[i] = [v, null]; } draw.dirty = true; drawApplySave(); });
  const col = h('input'); col.type = 'color'; col.value = normHex(Array.isArray(lv) && lv[1] ? lv[1] : COL['--text-muted']); col.addEventListener('input', function () { if (Array.isArray(lv)) lv[1] = col.value; else st.levels[i] = [Array.isArray(lv) ? lv[0] : lv, col.value]; draw.dirty = true; drawApplySave(); });
  const rm = h('button', 'dp-rm', '✕'); rm.type = 'button'; rm.addEventListener('click', function () { st.levels.splice(i, 1); draw.dirty = true; drawPanelRender(); });
  const valOut = h('span', 'dp-val', Array.isArray(lv) ? (lv[0] == null ? '-' : lv[0].toFixed(3)) : (+lv).toFixed(3));
  row.appendChild(on); row.appendChild(num); row.appendChild(valOut); row.appendChild(col); row.appendChild(rm);
  body.appendChild(row);
}

  function drawSaveSoon() { if (drawSaveT) clearTimeout(drawSaveT); drawSaveT = setTimeout(function () { drawSave(); }, 400); }

  function drawApplySave() { drawSaveSoon(); }

  function drawOnChartClick(param) {
  if (draw.mode !== 'cursor' && draw.mode !== 'objtree' && draw.mode !== 'template') { draw.preview = null; return; }
  if (draw.mode !== 'cursor' || !param || param.time == null) return;
  // best-effort selection in cursor mode (canvas pointer-events are off to allow chart pan)
  try {
    const t = Number(param.time);
    const price = (param.point && candleSeries) ? candleSeries.coordinateToPrice(param.point.y) : null;
    if (price == null) return;
    let best = null, bestD = Infinity;
    for (const o of draw.objs) {
      if (!o.style || o.style.hidden) continue;
      const pts = drawObjPts(o);
      for (const q of pts) {
        const dx = Math.abs((q.t - t));
        const dy = Math.abs((q.p - price));
        const d = dx * 0.001 + dy;
        if (d < bestD) { bestD = d; best = o; }
      }
      if (o.pt) { const d = Math.abs((o.pt.t - t)) * 0.001 + Math.abs((o.pt.p - price)); if (d < bestD) { bestD = d; best = o; } }
    }
    // only select when reasonably close in price terms
    if (best && bestD < (Math.abs(price) * 0.01 + 1)) { draw.sel = [best]; draw.dirty = true; drawTreeRender(); }
  } catch (e) { /* noop */ }
}

  function drawDirtySoon() { draw.dirty = true; O.bus.emit('draw-dirty'); }

  function drawOverlayGlobal() {}

  function drawOnContextMaybeChanged() {
  const k = drawKey();
  if (draw._ctxKey === k) return;
  draw._ctxKey = k;
  draw.sel = [];
  draw.preview = null;
  draw.dragMode = null;
  draw.brushPts = null;
  draw.measure = null;
  drawLoad();
  draw.dirty = true;
  drawTreeRender();
}

  function initReplay() {
  try { buildReplayBar(); } catch (e) { console.warn('replay bar', e); }
}

  function buildReplayBar() {
  replayBarEl.textContent = '';
  const bar = replayBarEl;
  const prev = h('button', 'rp-btn', '◀ Mundur'); prev.type = 'button';
  prev.addEventListener('click', function () { replayStep(-1); });
  const next = h('button', 'rp-btn', '▶ Maju'); next.type = 'button';
  next.addEventListener('click', function () { replayStep(1); });
  const play = h('button', 'rp-btn', '⏩ Auto'); play.type = 'button'; play.id = 'replay-play';
  play.addEventListener('click', function () { replay.auto = !replay.auto; if (replay.auto) replay._last = 0; replayMark(); });
  const pause = h('button', 'rp-btn', '⏸ Pause'); pause.type = 'button';
  pause.addEventListener('click', function () { replay.auto = false; replayMark(); });
  const stop = h('button', 'rp-btn', '⏹ Stop'); stop.type = 'button';
  stop.addEventListener('click', function () { exitReplay(true); });
  const date = h('input'); date.id = 'replay-date'; date.type = 'date';
  date.addEventListener('change', function () { replayJumpTo(date.value); });
  const spd = h('select'); spd.id = 'replay-speed';
  for (const s of [[0.5, '0.5x'], [1, '1x'], [2, '2x'], [5, '5x'], [10, '10x']]) { const op = h('option'); op.value = String(s[0]); op.textContent = s[1]; spd.appendChild(op); }
  spd.addEventListener('change', function () { replay.speed = parseFloat(spd.value) || 1; replay.speedMs = Math.max(60, Math.round(1000 / replay.speed)); });
  const info = h('span', 'rp', '—'); info.id = 'replay-info';
  const hint = h('span', 'rp', 'Klik candle = pilih titik mulai'); hint.id = 'replay-hint';
  bar.appendChild(prev); bar.appendChild(next); bar.appendChild(play); bar.appendChild(pause); bar.appendChild(stop); bar.appendChild(date); bar.appendChild(spd); bar.appendChild(info); bar.appendChild(hint);
}

  function toggleReplay() {
  if (!state.klines.length) { toast('REPLAY', 'Belum ada data candle untuk replay.'); return; }
  if (replay.on) { exitReplay(true); return; }
  replayStart();
}

  function replayStart() {
  replay.full = state.klines.slice();
  replay.idx = Math.max(0, replay.full.length - 2);
  replay.kind = state.chartType; replay.tfMs = getTF(state.tf).ms; replay.baseIdx = Math.floor(replay.idx);
  replay.pick = true; replay.sawTarget = false;
  replay.on = true; replay.auto = false;
  replayBarEl.classList.add('on');
  replayApply();
  try { if (worker) worker.postMessage({ type: 'fp', on: false }); } catch (e) { /* noop */ }
  updateHeaderNotice();
}

  function replayApply() {
  const full = replay.full; const idx = Math.max(0, Math.min(replay.idx, full.length - 1));
  const slice = full.slice(0, idx + 1);
  state.klines = slice;
  try { klTimes = new Array(slice.length); timeIndex.clear(); for (let i = 0; i < slice.length; i++) { klTimes[i] = slice[i].time; timeIndex.set(slice[i].time, i); } } catch (e) { /* noop */ }
  applyKlinesToChart();
  state.replayLabel = fmtDate(slice[idx] ? slice[idx].time : 0);
  try { paintHeader(); } catch (e) { /* noop */ }
  const info = document.getElementById('replay-info');
  if (info && slice[idx]) { const d = new Date(slice[idx].time * 1000); info.textContent = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ' · #' + (idx + 1) + '/' + full.length; }
  const dateIn = document.getElementById('replay-date');
  if (dateIn && slice[idx]) { dateIn.value = toDateInput(slice[idx].time); }
  draw.dirty = true;
}

  function fmtDate(t) { return new Date(t * 1000).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }); }

  function toDateInput(t) { const d = new Date(t * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function replayStep(d) { if (!replay.on) return; replay.idx = Math.max(0, Math.min(replay.idx + d, replay.full.length - 1)); replayApply(); replayMark(); }

  function replayJumpTo(ds) { if (!replay.on || !ds) return; const t = Math.floor(new Date(ds + 'T00:00:00').getTime() / 1000); let best = -1, bestD = Infinity; for (let i = 0; i < replay.full.length; i++) { const d = Math.abs(replay.full[i].time - t); if (d < bestD) { bestD = d; best = i; } } if (best >= 0) { replay.idx = best; replayApply(); replayMark(); } }

  function replayMark() {
  const play = document.getElementById('replay-play');
  if (play) play.classList.toggle('active', !!replay.auto);
}

  function replayTick(now) {
  if (!replay.on) return;
  if (replay.auto) {
    if (typeof replay._last === 'undefined') replay._last = 0;
    if (now - replay._last >= replay.speedMs) { replay._last = now; replayStep(1); }
  }
}

  function exitReplay(rewind) {
  if (!replay.on) return;
  replay.on = false; replay.auto = false; replay.pick = false;
  replayBarEl.classList.remove('on');
  if (rewind && replay.full && replay.full.length) {
    state.klines = replay.full.slice();
    try { klTimes = new Array(state.klines.length); timeIndex.clear(); for (let i = 0; i < state.klines.length; i++) { klTimes[i] = state.klines[i].time; timeIndex.set(state.klines[i].time, i); } } catch (e) { /* noop */ }
    applyKlinesToChart();
    state.replayLabel = '';
  }
  replay.full = []; replay._last = undefined;
  try { if (worker) worker.postMessage({ type: 'fp', on: state.chartType === 'footprint' }); } catch (e2) { /* noop */ }
  updateHeaderNotice(); draw.dirty = true;
}

  function replayPickTime(t) {
  if (!replay.on || !replay.pick) return;
  const target = Number(t);
  for (let i = 0; i < replay.full.length; i++) {
    if (replay.full[i].time === target) { replay.idx = i; break; }
  }
  replay.pick = false;
  replayApply();
  replayMark();
}

  function drawVector(X, Y, A, B) { const dx = B.x - A.x, dy = B.y - A.y; }

  /* publish the declarations above into the shared slot table */
  V['drawTypeLabel'] = drawTypeLabel;
  V['drawGroupLabel'] = drawGroupLabel;
  V['drawStyleDefaults'] = drawStyleDefaults;
  V['drawKey'] = drawKey;
  V['drawLoad'] = drawLoad;
  V['drawSave'] = drawSave;
  V['drawPack'] = drawPack;
  V['drawCopyStyle'] = drawCopyStyle;
  V['drawCanvasSize'] = drawCanvasSize;
  V['drawShowCanvas'] = drawShowCanvas;
  V['drawSyncPointerMode'] = drawSyncPointerMode;
  V['timeToX'] = timeToX;
  V['xToTime'] = xToTime;
  V['priceToY'] = priceToY;
  V['yToPrice'] = yToPrice;
  V['drawFitCanvas'] = drawFitCanvas;
  V['drawResize'] = drawResize;
  V['drawPointFromEvent'] = drawPointFromEvent;
  V['drawSnap'] = drawSnap;
  V['drawHitTest'] = drawHitTest;
  V['drawPtPix'] = drawPtPix;
  V['drawHitObj'] = drawHitObj;
  V['drawPtToPix'] = drawPtToPix;
  V['distToSeg'] = distToSeg;
  V['drawObjPts'] = drawObjPts;
  V['drawNewObj'] = drawNewObj;
  V['drawBegin'] = drawBegin;
  V['drawCommit'] = drawCommit;
  V['drawPushUndo'] = drawPushUndo;
  V['drawUndo'] = drawUndo;
  V['drawRedo'] = drawRedo;
  V['drawBuildFromPack'] = drawBuildFromPack;
  V['drawSelOnly'] = drawSelOnly;
  V['drawSyncSel'] = drawSyncSel;
  V['drawDelete'] = drawDelete;
  V['drawSetTool'] = drawSetTool;
  V['drawVisibleRange'] = drawVisibleRange;
  V['drawObjInRange'] = drawObjInRange;
  V['drawObjPts2'] = drawObjPts2;
  V['drawObjVisible'] = drawObjVisible;
  V['drawPtToPixSafe'] = drawPtToPixSafe;
  V['drawRenderLine'] = drawRenderLine;
  V['drawExtendToLeft'] = drawExtendToLeft;
  V['drawExtendToRight'] = drawExtendToRight;
  V['drawRenderHline'] = drawRenderHline;
  V['drawRenderVline'] = drawRenderVline;
  V['stTextColor'] = stTextColor;
  V['drawRenderRect'] = drawRenderRect;
  V['drawRenderEllipse'] = drawRenderEllipse;
  V['drawRenderTriangle'] = drawRenderTriangle;
  V['drawRenderBrush'] = drawRenderBrush;
  V['drawRenderArrow'] = drawRenderArrow;
  V['drawRenderFib'] = drawRenderFib;
  V['drawRenderText'] = drawRenderText;
  V['canLabel'] = canLabel;
  V['drawTextShort'] = drawTextShort;
  V['drawRenderPosition'] = drawRenderPosition;
  V['drawRenderDateRange'] = drawRenderDateRange;
  V['drawRenderPriceRange'] = drawRenderPriceRange;
  V['drawRenderSel'] = drawRenderSel;
  V['drawRenderMeasure'] = drawRenderMeasure;
  V['drawBeginTextEdit'] = drawBeginTextEdit;
  V['drawPtToPixPt'] = drawPtToPixPt;
  V['bindTextInput'] = bindTextInput;
  V['drawScreenToTime'] = drawScreenToTime;
  V['drawScreenToPrice'] = drawScreenToPrice;
  V['drawObjAll'] = drawObjAll;
  V['drawOnPointerDown'] = drawOnPointerDown;
  V['drawOnPointerMove'] = drawOnPointerMove;
  V['drawStartPrice'] = drawStartPrice;
  V['drawStartTime'] = drawStartTime;
  V['drawOnPointerUp'] = drawOnPointerUp;
  V['drawNearestIdx'] = drawNearestIdx;
  V['drawTranslateBody'] = drawTranslateBody;
  V['drawCtxShow'] = drawCtxShow;
  V['drawCtxHide'] = drawCtxHide;
  V['drawDuplicate'] = drawDuplicate;
  V['drawOpenSettings'] = drawOpenSettings;
  V['drawPanelElOn'] = drawPanelElOn;
  V['drawPanelClose'] = drawPanelClose;
  V['initDraw'] = initDraw;
  V['drawToolbarMark'] = drawToolbarMark;
  V['drawBuildToolbar'] = drawBuildToolbar;
  V['bindDrawPointer'] = bindDrawPointer;
  V['bindDrawKeyboard'] = bindDrawKeyboard;
  V['drawPaste'] = drawPaste;
  V['drawCopyPack'] = drawCopyPack;
  V['drawGetTemplate'] = drawGetTemplate;
  V['drawSaveAsTemplate'] = drawSaveAsTemplate;
  V['drawTplRender'] = drawTplRender;
  V['drawTreeRender'] = drawTreeRender;
  V['drawGroupOf'] = drawGroupOf;
  V['drawTreeRenderGroup'] = drawTreeRenderGroup;
  V['drawTreeRow'] = drawTreeRow;
  V['drawTreeMark'] = drawTreeMark;
  V['drawTreeIcon'] = drawTreeIcon;
  V['drawZoomToObj'] = drawZoomToObj;
  V['drawPanelRender'] = drawPanelRender;
  V['drawPanelRenderTab'] = drawPanelRenderTab;
  V['hasFill'] = hasFill;
  V['fieldColor'] = fieldColor;
  V['fieldRange'] = fieldRange;
  V['fieldSelect'] = fieldSelect;
  V['fieldCheck'] = fieldCheck;
  V['drawLevelRow'] = drawLevelRow;
  V['drawSaveSoon'] = drawSaveSoon;
  V['drawApplySave'] = drawApplySave;
  V['drawOnChartClick'] = drawOnChartClick;
  V['drawDirtySoon'] = drawDirtySoon;
  V['drawOverlayGlobal'] = drawOverlayGlobal;
  V['drawOnContextMaybeChanged'] = drawOnContextMaybeChanged;
  V['initReplay'] = initReplay;
  V['buildReplayBar'] = buildReplayBar;
  V['toggleReplay'] = toggleReplay;
  V['replayStart'] = replayStart;
  V['replayApply'] = replayApply;
  V['fmtDate'] = fmtDate;
  V['toDateInput'] = toDateInput;
  V['replayStep'] = replayStep;
  V['replayJumpTo'] = replayJumpTo;
  V['replayMark'] = replayMark;
  V['replayTick'] = replayTick;
  V['exitReplay'] = exitReplay;
  V['replayPickTime'] = replayPickTime;
  V['drawVector'] = drawVector;

  /* ------------------------------------------------------------------ */
  /* const / let + load-time statements, in the original source order   */
  /* ------------------------------------------------------------------ */
  V['drawCanvasEl'] = document.getElementById('draw-canvas');
  V['drawToolbarEl'] = document.getElementById('draw-toolbar');
  V['drawTreeEl'] = document.getElementById('draw-tree');
  V['drawTplEl'] = document.getElementById('draw-tpl');
  V['drawPanelEl'] = document.getElementById('draw-panel');
  V['drawTextInEl'] = document.getElementById('draw-text-in');
  V['replayBarEl'] = document.getElementById('replay-bar');
/* =====================================================================
     v4 — MODUL A: DRAWING SUITE (canvas overlay, koordinat via API chart)
     ===================================================================== */
  V['DRAW_TOOLS'] = [
  { id: 'cursor', icon: '↖', label: 'Kursor / Pan', group: 'gb-nav', kb: ['Escape'] },
  { id: 'crosshair', icon: '✛', label: 'Crosshair', group: 'gb-nav' },
  { id: 'zoom', icon: '🔍', label: 'Zoom', group: 'gb-nav' },
  { id: 'magnet', icon: '🧲', label: 'Magnet ke OHLC', group: 'gb-nav', toggle: true },
  { id: 'trend', icon: '╱', label: 'Trend Line (T)', group: 'gb-line', kb: ['T'] },
  { id: 'ray', icon: '◺', label: 'Ray', group: 'gb-line' },
  { id: 'hline', icon: '─', label: 'Horizontal Line (H)', group: 'gb-line', kb: ['H'] },
  { id: 'vline', icon: '│', label: 'Vertical Line (V)', group: 'gb-line', kb: ['V'] },
  { id: 'xline', icon: '⇢', label: 'Extended Line', group: 'gb-line' },
  { id: 'channel', icon: '⌇', label: 'Parallel Channel', group: 'gb-line' },
  { id: 'fib', icon: 'Φ', label: 'Fib Retracement (F)', group: 'gb-fib', kb: ['F'] },
  { id: 'fibext', icon: 'Φₑ', label: 'Fib Extension', group: 'gb-fib' },
  { id: 'fibfan', icon: 'Φf', label: 'Fib Fan', group: 'gb-fib' },
  { id: 'fibchan', icon: 'Φc', label: 'Fib Channel', group: 'gb-fib' },
  { id: 'fibtz', icon: 'Φt', label: 'Fib Time Zones', group: 'gb-fib' },
  { id: 'rect', icon: '▭', label: 'Rectangle (R)', group: 'gb-shape', kb: ['R'] },
  { id: 'ellipse', icon: '◯', label: 'Ellipse', group: 'gb-shape' },
  { id: 'triangle', icon: '△', label: 'Triangle', group: 'gb-shape' },
  { id: 'brush', icon: '✎', label: 'Brush (gambar bebas)', group: 'gb-shape' },
  { id: 'arrow', icon: '➤', label: 'Arrow', group: 'gb-shape' },
  { id: 'text', icon: 'T', label: 'Text (masukkan teks)', group: 'gb-anno' },
  { id: 'callout', icon: '💬', label: 'Callout', group: 'gb-anno' },
  { id: 'measure', icon: '📏', label: 'Measure', group: 'gb-anno' },
  { id: 'daterange', icon: '📅', label: 'Date Range', group: 'gb-anno' },
  { id: 'pricerange', icon: '⇕', label: 'Price Range', group: 'gb-anno' },
  { id: 'long', icon: '⬆', label: 'Long Position', group: 'gb-pos' },
  { id: 'short', icon: '⬇', label: 'Short Position', group: 'gb-pos' },
  { id: 'projection', icon: '▷', label: 'Projection', group: 'gb-pos' },
  { id: 'lockall', icon: '🔒', label: 'Kunci Semua', group: 'gb-mgmt' },
  { id: 'hideall', icon: '👁', label: 'Sembunyikan Semua', group: 'gb-mgmt' },
  { id: 'delsel', icon: '🗑', label: 'Hapus Terpilih', group: 'gb-mgmt' },
  { id: 'delall', icon: '⌫', label: 'Hapus Semua', group: 'gb-mgmt' },
  { id: 'objtree', icon: '🌳', label: 'Object Tree', group: 'gb-mgmt' },
  { id: 'template', icon: '⚙', label: 'Template Gaya', group: 'gb-mgmt' },
];
  V['DRAW_NEED_2'] = { trend: 1, ray: 1, hline: 1, vline: 1, xline: 1, channel: 1, fib: 1, rect: 1, ellipse: 1, arrow: 1, daterange: 1, pricerange: 1, measure: 1, long: 1, short: 1 };
  V['DRAW_NEED_3'] = { fibext: 1, triangle: 1, projection: 1, fibfan: 1, fibchan: 1, channel: 1 };
  V['FIB_RETRACE'] = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  V['FIB_EXTEND'] = [0, 0.618, 1, 1.272, 1.618, 2.0, 2.618];
  V['draw'] = {
  dirty: false, mode: 'cursor', magnet: false, sel: [], ctx: null, canvas: null, host: null,
  objs: [], lastId: 1, dragMode: null, dragObj: null, dragPoint: null, dragIdx: -1,
  preview: null, over: null, treeOpen: false, tplOpen: false, panel: null, treeSel: null,
  ctxOpen: false, undoStack: [], redoStack: [], copyBuf: null, paper: null,
  setting: null, tabName: null, inText: false, context: null,
  dragStart: null, brushPts: null, measure: null, font: '10px Inter, sans-serif',
};
  draw.$ = {};

  draw.tools = {};

  draw.toolBtns = {};

  V['drawDragging'] = false;
  V['drawHitStart'] = null;
  V['drawDragBaseP'] = null;
  V['drawDragBaseT'] = null;
  V['drawDragBaseIdx'] = null;
  V['drawDragSnap'] = null;
  V['drawPreviewStyle'] = null;
  V['drawTemplateApply'] = null;
  V['drawLastMove'] = null;
  V['drawMouse'] = null;
  V['drawOverlay'] = function () {
  if (!draw.canvas) return;
  drawCanvasSize();
  const ctx = draw.ctx; if (!ctx) return;
  ctx.clearRect(0, 0, draw.canvas.width, draw.canvas.height);
  const visible = drawVisibleRange();
  for (const o of draw.objs) {
    if (o.type === 'measure') { /* skip in normal path */ }
    if (!drawObjVisible(o)) continue;
    if (o.style.shownOnHover && o !== draw.over) continue;
    try { drawRenderObj(ctx, o); } catch (e) { /* noop */ }
  }
  if (draw.preview) { try { drawRenderObj(ctx, draw.preview); } catch (e) { /* noop */ } }
  if (draw.measure) { try { drawRenderMeasure(ctx); } catch (e) { /* noop */ } }
  draw.drawOverlay = drawOverlay;
  draw.dirty = false;
  if (draw.sel.length === 1 && draw.sel[0] === draw.over) drawRenderSel(ctx);
  else if (draw.sel.length && draw.mode === 'cursor') drawRenderSel(ctx);
  void visible;
};
  V['drawRenderObj'] = function (ctx, o) {
  const st = o.style;
  ctx.save();
  ctx.globalAlpha = (st.opacity == null ? 100 : st.opacity) / 100;
  ctx.strokeStyle = st.color || COL['--accent-primary'];
  ctx.fillStyle = st.color || COL['--accent-primary'];
  ctx.lineWidth = st.width || 1;
  if (st.lineStyle === 1) ctx.setLineDash([4, 4]);
  else if (st.lineStyle === 2) ctx.setLineDash([2, 3]);
  else ctx.setLineDash([]);
  ctx.font = (st.fontSize || 11) + "px Inter, sans-serif";
  ctx.textAlign = 'center'; ctx.textBaseline = st.textPos === 'bottom' ? 'top' : st.textPos === 'middle' ? 'middle' : 'bottom';
  if (o.type === 'trend' || o.type === 'xline' || o.type === 'ray' || o.type === 'channel' || o.type === 'projection') drawRenderLine(ctx, o);
  else if (o.type === 'hline') drawRenderHline(ctx, o);
  else if (o.type === 'vline' || o.type === 'fibtz') drawRenderVline(ctx, o);
  else if (o.type === 'rect') drawRenderRect(ctx, o);
  else if (o.type === 'ellipse') drawRenderEllipse(ctx, o);
  else if (o.type === 'triangle') drawRenderTriangle(ctx, o);
  else if (o.type === 'brush') drawRenderBrush(ctx, o);
  else if (o.type === 'arrow') drawRenderArrow(ctx, o);
  else if (o.type === 'fib' || o.type === 'fibext' || o.type === 'fibfan' || o.type === 'fibchan') drawRenderFib(ctx, o);
  else if (o.type === 'text' || o.type === 'callout') drawRenderText(ctx, o);
  else if (o.type === 'long' || o.type === 'short') drawRenderPosition(ctx, o);
  else if (o.type === 'daterange') drawRenderDateRange(ctx, o);
  else if (o.type === 'pricerange') drawRenderPriceRange(ctx, o);
  ctx.restore();
};
  draw.ptOf = function (oo) { return drawPtToPixPt(oo); };

  V['drawSetObjPoint'] = function (o, idx, pt, live) {
  if (o.type === 'text' || o.type === 'callout') { if (idx === 0) o.pt = pt; return; }
  if (o.type === 'brush') { if (o.pts) o.pts[Math.min(idx, o.pts.length - 1)] = pt; return; }
  if (o.type === 'measure') { if (idx === 0) o.a = pt; else if (idx === 1) o.b = pt; return; }
  const ap = [o.a, o.b, o.c];
  if (idx >= 0 && ap[idx]) { if (idx === 0) o.a = pt; else if (idx === 1) o.b = pt; else o.c = pt; }
  draw.dirty = true;
};
  V['drawSaveT'] = null;
/* =====================================================================
     v4 — MODUL C: BAR REPLAY
     ===================================================================== */
  V['replay'] = { on: false, pick: false, sawTarget: false, idx: 0, auto: false, speed: 1, speedMs: 1000, full: [], kind: '', tfMs: 0, baseIdx: 0 };
  V['replayBtn'] = null;
  V['drawReplayRouter'] = replay;
/* ---- draw: portable alias helpers ---- */
  V['drawPreviewTemplate'] = function (type) { return drawGetTemplate(type); };


  /* O.draw - public surface of this module */
  var __ns = O.draw = O.draw || {};
  [
        ['init', 'initDraw'],
        ['setTool', 'drawSetTool'],
        ['undo', 'drawUndo'],
        ['redo', 'drawRedo'],
        ['load', 'drawLoad'],
        ['save', 'drawSave'],
        ['openSettings', 'drawOpenSettings'],
        ['closeSettings', 'drawPanelClose'],
        ['renderTree', 'drawTreeRender'],
        ['renderTpl', 'drawTplRender'],
        ['dirtySoon', 'drawDirtySoon'],
        ['onContextChanged', 'drawOnContextMaybeChanged'],
        ['overlay', 'drawOverlay'],
        ['drawCanvasEl', 'drawCanvasEl'],
        ['drawToolbarEl', 'drawToolbarEl'],
        ['drawTreeEl', 'drawTreeEl'],
        ['drawTplEl', 'drawTplEl'],
        ['drawPanelEl', 'drawPanelEl'],
        ['drawTextInEl', 'drawTextInEl'],
        ['replayBarEl', 'replayBarEl'],
        ['DRAW_TOOLS', 'DRAW_TOOLS'],
        ['DRAW_NEED_2', 'DRAW_NEED_2'],
        ['DRAW_NEED_3', 'DRAW_NEED_3'],
        ['FIB_RETRACE', 'FIB_RETRACE'],
        ['FIB_EXTEND', 'FIB_EXTEND'],
        ['draw', 'draw'],
        ['drawDragging', 'drawDragging'],
        ['drawHitStart', 'drawHitStart'],
        ['drawDragBaseP', 'drawDragBaseP'],
        ['drawDragBaseT', 'drawDragBaseT'],
        ['drawDragBaseIdx', 'drawDragBaseIdx'],
        ['drawDragSnap', 'drawDragSnap'],
        ['drawPreviewStyle', 'drawPreviewStyle'],
        ['drawTemplateApply', 'drawTemplateApply'],
        ['drawLastMove', 'drawLastMove'],
        ['drawMouse', 'drawMouse'],
        ['drawTypeLabel', 'drawTypeLabel'],
        ['drawGroupLabel', 'drawGroupLabel'],
        ['drawStyleDefaults', 'drawStyleDefaults'],
        ['drawKey', 'drawKey'],
        ['drawLoad', 'drawLoad'],
        ['drawSave', 'drawSave'],
        ['drawPack', 'drawPack'],
        ['drawCopyStyle', 'drawCopyStyle'],
        ['drawCanvasSize', 'drawCanvasSize'],
        ['drawShowCanvas', 'drawShowCanvas'],
        ['drawSyncPointerMode', 'drawSyncPointerMode'],
        ['timeToX', 'timeToX'],
        ['xToTime', 'xToTime'],
        ['priceToY', 'priceToY'],
        ['yToPrice', 'yToPrice'],
        ['drawFitCanvas', 'drawFitCanvas'],
        ['drawResize', 'drawResize'],
        ['drawPointFromEvent', 'drawPointFromEvent'],
        ['drawSnap', 'drawSnap'],
        ['drawHitTest', 'drawHitTest'],
        ['drawPtPix', 'drawPtPix'],
        ['drawHitObj', 'drawHitObj'],
        ['drawPtToPix', 'drawPtToPix'],
        ['distToSeg', 'distToSeg'],
        ['drawObjPts', 'drawObjPts'],
        ['drawNewObj', 'drawNewObj'],
        ['drawBegin', 'drawBegin'],
        ['drawCommit', 'drawCommit'],
        ['drawPushUndo', 'drawPushUndo'],
        ['drawUndo', 'drawUndo'],
        ['drawRedo', 'drawRedo'],
        ['drawBuildFromPack', 'drawBuildFromPack'],
        ['drawSelOnly', 'drawSelOnly'],
        ['drawSyncSel', 'drawSyncSel'],
        ['drawDelete', 'drawDelete'],
        ['drawSetTool', 'drawSetTool'],
        ['drawOverlay', 'drawOverlay'],
        ['drawRenderObj', 'drawRenderObj'],
        ['drawVisibleRange', 'drawVisibleRange'],
        ['drawObjInRange', 'drawObjInRange'],
        ['drawObjPts2', 'drawObjPts2'],
        ['drawObjVisible', 'drawObjVisible'],
        ['drawPtToPixSafe', 'drawPtToPixSafe'],
        ['drawRenderLine', 'drawRenderLine'],
        ['drawExtendToLeft', 'drawExtendToLeft'],
        ['drawExtendToRight', 'drawExtendToRight'],
        ['drawRenderHline', 'drawRenderHline'],
        ['drawRenderVline', 'drawRenderVline'],
        ['stTextColor', 'stTextColor'],
        ['drawRenderRect', 'drawRenderRect'],
        ['drawRenderEllipse', 'drawRenderEllipse'],
        ['drawRenderTriangle', 'drawRenderTriangle'],
        ['drawRenderBrush', 'drawRenderBrush'],
        ['drawRenderArrow', 'drawRenderArrow'],
        ['drawRenderFib', 'drawRenderFib'],
        ['drawRenderText', 'drawRenderText'],
        ['canLabel', 'canLabel'],
        ['drawTextShort', 'drawTextShort'],
        ['drawRenderPosition', 'drawRenderPosition'],
        ['drawRenderDateRange', 'drawRenderDateRange'],
        ['drawRenderPriceRange', 'drawRenderPriceRange'],
        ['drawRenderSel', 'drawRenderSel'],
        ['drawRenderMeasure', 'drawRenderMeasure'],
        ['drawBeginTextEdit', 'drawBeginTextEdit'],
        ['drawPtToPixPt', 'drawPtToPixPt'],
        ['bindTextInput', 'bindTextInput'],
        ['drawScreenToTime', 'drawScreenToTime'],
        ['drawScreenToPrice', 'drawScreenToPrice'],
        ['drawObjAll', 'drawObjAll'],
        ['drawOnPointerDown', 'drawOnPointerDown'],
        ['drawOnPointerMove', 'drawOnPointerMove'],
        ['drawStartPrice', 'drawStartPrice'],
        ['drawStartTime', 'drawStartTime'],
        ['drawOnPointerUp', 'drawOnPointerUp'],
        ['drawSetObjPoint', 'drawSetObjPoint'],
        ['drawNearestIdx', 'drawNearestIdx'],
        ['drawTranslateBody', 'drawTranslateBody'],
        ['drawCtxShow', 'drawCtxShow'],
        ['drawCtxHide', 'drawCtxHide'],
        ['drawDuplicate', 'drawDuplicate'],
        ['drawOpenSettings', 'drawOpenSettings'],
        ['drawPanelElOn', 'drawPanelElOn'],
        ['drawPanelClose', 'drawPanelClose'],
        ['initDraw', 'initDraw'],
        ['drawToolbarMark', 'drawToolbarMark'],
        ['drawBuildToolbar', 'drawBuildToolbar'],
        ['bindDrawPointer', 'bindDrawPointer'],
        ['bindDrawKeyboard', 'bindDrawKeyboard'],
        ['drawPaste', 'drawPaste'],
        ['drawCopyPack', 'drawCopyPack'],
        ['drawGetTemplate', 'drawGetTemplate'],
        ['drawSaveAsTemplate', 'drawSaveAsTemplate'],
        ['drawTplRender', 'drawTplRender'],
        ['drawTreeRender', 'drawTreeRender'],
        ['drawGroupOf', 'drawGroupOf'],
        ['drawTreeRenderGroup', 'drawTreeRenderGroup'],
        ['drawTreeRow', 'drawTreeRow'],
        ['drawTreeMark', 'drawTreeMark'],
        ['drawTreeIcon', 'drawTreeIcon'],
        ['drawZoomToObj', 'drawZoomToObj'],
        ['drawPanelRender', 'drawPanelRender'],
        ['drawPanelRenderTab', 'drawPanelRenderTab'],
        ['hasFill', 'hasFill'],
        ['fieldColor', 'fieldColor'],
        ['fieldRange', 'fieldRange'],
        ['fieldSelect', 'fieldSelect'],
        ['fieldCheck', 'fieldCheck'],
        ['drawLevelRow', 'drawLevelRow'],
        ['drawSaveSoon', 'drawSaveSoon'],
        ['drawSaveT', 'drawSaveT'],
        ['drawApplySave', 'drawApplySave'],
        ['drawOnChartClick', 'drawOnChartClick'],
        ['drawDirtySoon', 'drawDirtySoon'],
        ['drawOverlayGlobal', 'drawOverlayGlobal'],
        ['drawOnContextMaybeChanged', 'drawOnContextMaybeChanged'],
        ['replay', 'replay'],
        ['replayBtn', 'replayBtn'],
        ['initReplay', 'initReplay'],
        ['buildReplayBar', 'buildReplayBar'],
        ['toggleReplay', 'toggleReplay'],
        ['replayStart', 'replayStart'],
        ['replayApply', 'replayApply'],
        ['fmtDate', 'fmtDate'],
        ['toDateInput', 'toDateInput'],
        ['replayStep', 'replayStep'],
        ['replayJumpTo', 'replayJumpTo'],
        ['replayMark', 'replayMark'],
        ['replayTick', 'replayTick'],
        ['exitReplay', 'exitReplay'],
        ['replayPickTime', 'replayPickTime'],
        ['drawVector', 'drawVector'],
        ['drawReplayRouter', 'drawReplayRouter'],
        ['drawPreviewTemplate', 'drawPreviewTemplate']
  ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true,
      configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
  /* ------------------------------------------------------------------ */
  /* bus listeners - overlay geometry follows the active chart context   */
  /* ------------------------------------------------------------------ */
  O.bus.on('coin-change', function () { draw.dirty = true; });
  O.bus.on('tf-change', function () { draw.dirty = true; });
  O.bus.on('charttype-change', function () { draw.dirty = true; });
  O.bus.on('tab-change', function () { draw.dirty = true; });

})();
