/* ---------- event overlay: gambar, seleksi, drag, zoom, context menu ---------- */
function drawSelObj() { if (!draw.selId) return null; return draw.layer.find(function (o) { return o.id === draw.selId; }) || null; }
function drawOverlay() {
  draw.dirty = false;
  if (!drawCanvasEl) return;
  const showOv = state.tab === 'chart' && state.chartType !== 'footprint';
  const disp = showOv ? 'block' : 'none';
  if (drawCanvasEl.style.display !== disp) drawCanvasEl.style.display = disp;
  if (drawToolbarEl) drawToolbarEl.style.display = state.tab === 'chart' ? '' : 'none';
  const showSet = showOv && draw.settingsOpen && !!drawSelObj();
  if (drawPanelEl) drawPanelEl.classList.toggle('on', showSet);
  if (!showOv) return;
  const sz = drawSizeCanvas();
  const ctx = drawCanvasEl.getContext('2d'); if (!ctx) return;
  const W = sz.w, H = sz.hh;
  ctx.setTransform(sz.dpr, 0, 0, sz.dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!state.klines.length) return;
  const g = makeDrawGeom(W, H);
  let sel = null;
  for (let i = 0; i < draw.layer.length; i++) {
    const o = draw.layer[i];
    if (!drawObjVisible(o, false)) continue;
    if (o.id === draw.selId) { sel = o; continue; }
    if (!drawCull(o, g, W, H)) continue;
    try { paintDrawObj(ctx, o, g, 1, false); } catch (e) { /* objek rusak tidak menghentikan render */ }
  }
  if (draw.drawing && draw.preview) { try { paintDrawObj(ctx, draw.preview, g, 1, true); } catch (e) { /* noop */ } }
  if (draw.zoomDrag) {
    const zx = Math.min(draw.zoomDrag.x0, draw.zoomDrag.x1), zw = Math.abs(draw.zoomDrag.x1 - draw.zoomDrag.x0);
    ctx.fillStyle = withAlpha(COL['--accent-primary'], 0.12); ctx.fillRect(zx, 0, zw, H);
    ctx.strokeStyle = COL['--accent-primary']; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.strokeRect(zx + 0.5, 0.5, zw, H - 1); ctx.setLineDash([]);
  }
  if (sel) {
    try { paintDrawObj(ctx, sel, g, 1, false); } catch (e) { /* noop */ }
    if (!sel.style.locked && drawObjVisible(sel, false)) drawHandles(ctx, sel, g, W, H);
  }
  ctx.setLineDash([]);
}
function drawHitAt(x, y, handles) {
  if (!state.klines.length) return null;
  const W = Math.max(10, drawCanvasEl.clientWidth || chartContainerEl.clientWidth), H = Math.max(10, drawCanvasEl.clientHeight || 200);
  const g = makeDrawGeom(W, H);
  if (handles && draw.selId) {
    const sel = drawSelObj();
    if (sel && drawObjVisible(sel, true) && !sel.style.locked) {
      for (let i = 0; i < sel.pts.length; i++) {
        const hx = g.xOfTime(sel.pts[i].time), hy = g.yOfPrice(sel.pts[i].price);
        if (hx == null || hy == null) continue;
        if (Math.hypot(hx - x, hy - y) <= 8) return { obj: sel, part: 'handle', idx: i };
      }
    }
  }
  for (let i = draw.layer.length - 1; i >= 0; i--) {
    const o = draw.layer[i];
    if (!drawObjVisible(o, true)) continue;
    if (hitTestObject(o, g, x, y, 6)) return { obj: o, part: 'body', idx: -1 };
  }
  return null;
}
function drawPreviewObj(x, y) {
  const d = draw.drawing; if (!d) return null;
  const pt = drawPtFromXY(x, y); if (!pt) return null;
  const pts = d.pts.slice(); pts.push(pt);
  const need = DRAW_POINTS[d.type] || 2;
  const o = { id: '__prev', type: d.type, pts: d.type === 'brush' ? pts : pts.slice(0, Math.min(pts.length, need)), style: drawDefaultStyle(d.type) };
  return o;
}
function finishDrawObject() {
  const d = draw.drawing;
  draw.drawing = null; draw.preview = null;
  if (!d || !d.pts || !d.pts.length) { draw.dirty = true; return; }
  if (d.type === 'brush' && d.pts.length < 2) { draw.dirty = true; return; }
  if (draw.layer.length >= 300) {
    toast('BATAS GAMBAR', 'Maksimal 300 objek per simbol + timeframe. Hapus objek lain terlebih dahulu.', true);
    draw.dirty = true; return;
  }
  drawPushUndo();
  const o = drawNewObj(d.type, d.pts.map(function (p) { return { time: p.time, price: p.price }; }));
  draw.layer.push(o);
  draw.selId = o.id;
  drawSaveLayer(); renderDrawTree();
  setDrawTool('cursor', true);
  draw.dirty = true;
}
function drawCanvasXY(ev) {
  const r = drawCanvasEl.getBoundingClientRect();
  return { x: ev.clientX - r.left, y: ev.clientY - r.top };
}
function drawOverlayDown(ev) {
  if (ev.button === 2) return;
  if (state.tab !== 'chart' || state.chartType === 'footprint') return;
  const p = drawCanvasXY(ev), tool = draw.tool;
  closeDrawCtx();
  if (tool === 'cursor' || tool === 'crosshair') {
    const hit = drawHitAt(p.x, p.y, true);
    if (!hit) { drawSelect(null); return; }
    ev.preventDefault();
    drawSelect(hit.obj.id);
    const o = hit.obj;
    if (o.style.locked) { draw.dirty = true; return; }
    drawPushUndo();
    if (hit.part === 'handle') {
      draw.drag = { mode: 'handle', idx: hit.idx, id: o.id };
    } else {
      const snap = JSON.parse(JSON.stringify(o.pts));
      draw.drag = { mode: 'body', id: o.id, x0: p.x, y0: p.y, snap: snap };
    }
    try { drawCanvasEl.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    draw.dirty = true;
    return;
  }
  ev.preventDefault();
  if (tool === 'zoom') {
    draw.zoomDrag = { x0: p.x, x1: p.x };
    try { drawCanvasEl.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    draw.dirty = true; return;
  }
  if (tool === 'brush') {
    const pt = drawPtFromXY(p.x, p.y); if (!pt) return;
    draw.drawing = { type: 'brush', pts: [pt] };
    draw.preview = null;
    try { drawCanvasEl.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    draw.dirty = true; return;
  }
  if (tool === 'text' || tool === 'callout') {
    const pt = drawPtFromXY(p.x, p.y); if (!pt) return;
    if (draw.layer.length >= 300) { toast('BATAS GAMBAR', 'Maksimal 300 objek per simbol + timeframe.', true); return; }
    drawPushUndo();
    const o = drawNewObj(tool, [pt]);
    draw.layer.push(o);
    draw.selId = o.id; draw.drawing = null; draw.preview = null;
    setDrawTool('cursor', true);
    drawStyleLive(); drawStyleCommit();
    openDrawText(o, true, p.x, p.y);
    return;
  }
  const pt = drawPtFromXY(p.x, p.y); if (!pt) return;
  if (!draw.drawing) draw.drawing = { type: tool, pts: [pt] };
  else draw.drawing.pts.push(pt);
  const need = DRAW_POINTS[draw.drawing.type] || 2;
  if (draw.drawing.pts.length >= need) { finishDrawObject(); return; }
  draw.dirty = true;
}
function drawOverlayMove(ev) {
  if (state.tab !== 'chart' || state.chartType === 'footprint') return;
  const p = drawCanvasXY(ev);
  if (draw.zoomDrag) { draw.zoomDrag.x1 = p.x; draw.dirty = true; return; }
  if (draw.drag) { if (draw.drag.mode === 'body' || draw.drag.mode === 'handle') drawDragMove(p.x, p.y); return; }
  if (draw.drawing) {
    if (draw.drawing.type === 'brush' && ev.buttons) {
      const pt = drawPtFromXY(p.x, p.y);
      const lastP = draw.drawing.pts[draw.drawing.pts.length - 1];
      if (pt && lastP) {
        const g = makeDrawGeom(Math.max(10, drawCanvasEl.clientWidth), Math.max(10, drawCanvasEl.clientHeight));
        const lx = g.xOfTime(lastP.time), ly = g.yOfPrice(lastP.price);
        if (lx == null || ly == null || Math.hypot(p.x - lx, p.y - ly) >= 3) draw.drawing.pts.push(pt);
      }
    }
    draw.preview = drawPreviewObj(p.x, p.y);
    draw.dirty = true; return;
  }
  if (draw.tool === 'cursor') {
    const hit = drawHitAt(p.x, p.y, true);
    const cur = hit ? (hit.part === 'handle' ? 'pointer' : 'move') : 'default';
    if (drawCanvasEl.style.cursor !== cur) drawCanvasEl.style.cursor = cur;
  }
}
function drawOverlayUp(ev) {
  try { drawCanvasEl.releasePointerCapture(ev.pointerId); } catch (e) { /* noop */ }
  if (state.tab !== 'chart') return;
  if (draw.zoomDrag) {
    const z = draw.zoomDrag; draw.zoomDrag = null; draw.dirty = true;
    if (chartMode === 'lwc' && chart) {
      try {
        const ts = chart.timeScale();
        const a = ts.coordinateToLogical(Math.min(z.x0, z.x1)), b = ts.coordinateToLogical(Math.max(z.x0, z.x1));
        if (Math.abs(z.x1 - z.x0) > 14) { if (a != null && b != null && b > a) ts.setVisibleLogicalRange({ from: a, to: b }); }
        else { const r = ts.getVisibleLogicalRange(); const c = ts.coordinateToLogical(z.x0); if (r && c != null) { const half = Math.max(5, (r.to - r.from) * 0.32); ts.setVisibleLogicalRange({ from: c - half, to: c + half }); } }
      } catch (e) { /* noop */ }
    } else { fbDirty = true; }
    return;
  }
  if (draw.drawing && draw.drawing.type === 'brush') { draw.drag = null; finishDrawObject(); return; }
  if (draw.drag) { draw.drag = null; drawSaveLayer(); renderDrawTree(); draw.dirty = true; }
}
function drawDragMove(x, y) {
  const dr = draw.drag; if (!dr || !dr.id) return;
  const o = draw.layer.find(function (q) { return q.id === dr.id; });
  if (!o || o.style.locked) return;
  const kl = state.klines; if (!kl.length) return;
  if (dr.mode === 'handle') {
    const pt = drawPtFromXY(x, y); if (!pt) return;
    if (o.type === 'hline') o.pts[dr.idx].price = pt.price;
    else if (o.type === 'vline') o.pts[dr.idx].time = pt.time;
    else o.pts[dr.idx] = { time: pt.time, price: pt.price };
  } else if (dr.mode === 'body') {
    const nb0 = drawNearestBar(dr.x0), nb1 = drawNearestBar(x);
    const dIdx = (nb0 && nb1) ? nb1.i - nb0.i : 0;
    const g = makeDrawGeom(Math.max(10, drawCanvasEl.clientWidth), Math.max(10, drawCanvasEl.clientHeight));
    const pNow = g.priceOfY(y), pThen = g.priceOfY(dr.y0);
    const dP = (pNow != null && pThen != null) ? pNow - pThen : 0;
    o.pts = dr.snap.map(function (q) {
      if (o.type === 'hline') return { time: q.time, price: q.price + dP };
      const oi = timeIndex.has(q.time) ? timeIndex.get(q.time) : 0;
      const ni = clamp(oi + dIdx, 0, kl.length - 1);
      if (o.type === 'vline') return { time: kl[ni].time, price: q.price };
      return { time: kl[ni].time, price: q.price + dP };
    });
  }
  draw.dirty = true; drawSaveDebounced();
}
function drawOverlayCtx(ev) {
  ev.preventDefault();
  if (state.tab !== 'chart' || state.chartType === 'footprint') return;
  const p = drawCanvasXY(ev);
  const hit = drawHitAt(p.x, p.y, false);
  if (!hit) { closeDrawCtx(); return; }
  drawSelect(hit.obj.id);
  openDrawCtx(ev.clientX, ev.clientY, hit.obj);
}
function drawOverlayDblClick(ev) {
  if (state.tab !== 'chart' || state.chartType === 'footprint') return;
  const p = drawCanvasXY(ev);
  const hit = drawHitAt(p.x, p.y, false);
  if (!hit) return;
  const o = hit.obj;
  if (o.style.locked) return;
  if (o.type !== 'text' && o.type !== 'callout') return;
  ev.preventDefault();
  drawSelect(o.id);
  openDrawText(o, false, p.x, p.y);
}
function drawContainerMove(ev) {
  if (state.tab !== 'chart' || state.chartType === 'footprint') return;
  if (!chartContainerEl.contains(ev.target)) return;
  if (drawTextEl && ev.target === drawTextEl) return;
  if (!draw.hoverOn) { draw.hoverOn = true; if (drawHasHoverOnly()) draw.dirty = true; }
  if (draw.tool !== 'cursor' || draw.drag || draw.zoomDrag) return;
  const r = drawCanvasEl.getBoundingClientRect();
  const x = ev.clientX - r.left, y = ev.clientY - r.top;
  if (x < 0 || y < 0 || x > r.width || y > r.height) {
    if (drawCanvasEl.style.pointerEvents !== 'none') drawCanvasEl.style.pointerEvents = 'none';
    return;
  }
  const hit = drawHitAt(x, y, true);
  const pe = hit ? 'auto' : 'none';
  if (drawCanvasEl.style.pointerEvents !== pe) drawCanvasEl.style.pointerEvents = pe;
  const cur = hit ? (hit.part === 'handle' ? 'pointer' : 'move') : 'default';
  if (drawCanvasEl.style.cursor !== cur) drawCanvasEl.style.cursor = cur;
}
function updateDrawPointer() {
  if (!drawCanvasEl) return;
  const drawingTool = draw.tool !== 'cursor' && draw.tool !== 'crosshair';
  const pe = drawingTool ? 'auto' : 'none';
  if (drawCanvasEl.style.pointerEvents !== pe) drawCanvasEl.style.pointerEvents = pe;
  const cur = draw.tool === 'zoom' ? 'zoom-in' : drawingTool ? 'crosshair' : 'default';
  if (drawCanvasEl.style.cursor !== cur) drawCanvasEl.style.cursor = cur;
}
const DRAW_ACTIONS = {
  lockAll: function () {
    if (!draw.layer.length) { toast('LOCK ALL', 'Belum ada objek gambar.'); return; }
    drawPushUndo();
    const all = draw.layer.every(function (o) { return o.style.locked; });
    draw.layer.forEach(function (o) { o.style.locked = !all; });
    draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings();
    toast('LOCK ALL', all ? 'Semua objek dibuka kuncinya.' : 'Semua objek dikunci.');
  },
  hideAll: function () {
    if (!draw.layer.length) { toast('HIDE ALL', 'Belum ada objek gambar.'); return; }
    drawPushUndo();
    const anyVis = draw.layer.some(function (o) { return !o.style.hidden; });
    draw.layer.forEach(function (o) { o.style.hidden = anyVis; });
    draw.dirty = true; drawSaveLayer(); renderDrawTree(); renderDrawSettings();
  },
  delSel: function () { drawDeleteSel(); },
  delAll: function () { drawDeleteAll(); },
  tree: function () { draw.treeOpen = !draw.treeOpen; syncDrawToolbar(); renderDrawTree(); },
  tpl: function () { draw.tplOpen = !draw.tplOpen; syncDrawToolbar(); renderDrawTpl(); },
};
function setDrawTool(id, silent) {
  if (id === 'magnet') {
    draw.magnet = !draw.magnet; syncDrawToolbar(); draw.dirty = true;
    if (!silent) toast('MAGNET ' + (draw.magnet ? 'ON' : 'OFF'), draw.magnet ? 'Titik gambar menempel ke harga OHLC terdekat.' : 'Magnet dimatikan.');
    return;
  }
  if (DRAW_ACTIONS[id]) { DRAW_ACTIONS[id](); return; }
  draw.tool = id; draw.drawing = null; draw.preview = null; draw.drag = null; draw.zoomDrag = null;
  closeDrawCtx();
  syncDrawToolbar(); updateDrawPointer();
  draw.dirty = true;
}
function drawKeydown(ev) {
  const t = ev.target, tag = t && t.tagName ? String(t.tagName).toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return false;
  const key = ev.key, k = key.length === 1 ? key.toLowerCase() : key;
  if (draw.ctxId && key === 'Escape') { closeDrawCtx(); ev.preventDefault(); return true; }
  if (state.tab !== 'chart') return false;
  const ctrl = ev.ctrlKey || ev.metaKey;
  if (ctrl && k === 'z' && !ev.shiftKey) { ev.preventDefault(); drawUndo(); return true; }
  if (ctrl && (k === 'y' || (k === 'z' && ev.shiftKey))) { ev.preventDefault(); drawRedo(); return true; }
  if (ctrl && k === 'c') { if (drawSelObj()) { ev.preventDefault(); drawCopy(); return true; } return false; }
  if (ctrl && k === 'v') { if (draw.clip) { ev.preventDefault(); drawPaste(); return true; } return false; }
  if (ctrl || ev.altKey) return false;
  if (key === 'Escape') {
    if (draw.drawing) { draw.drawing = null; draw.preview = null; draw.dirty = true; ev.preventDefault(); return true; }
    if (draw.tool !== 'cursor') { setDrawTool('cursor'); ev.preventDefault(); return true; }
    if (draw.settingsOpen) { closeDrawSettings(); return true; }
    return false;
  }
  if (key === 'Delete' || key === 'Backspace') {
    const o = drawSelObj();
    if (o) { ev.preventDefault(); drawDeleteObj(o.id); return true; }
    return false;
  }
  if (draw.textEdit) return false;
  const map = { t: 'trend', h: 'hline', v: 'vline', r: 'rect', f: 'fib', m: 'measure' };
  if (map[k]) { ev.preventDefault(); setDrawTool(map[k]); return true; }
  return false;
}
function drawOnChartClick() { /* hook cadangan; seleksi objek ditangani overlay canvas */ }
/* __DRAW_UI__ */
