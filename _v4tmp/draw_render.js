/* ---------- render objek (canvas 2D, tanpa DOM per objek) ---------- */
function paintDrawObj(ctx, o, g, alphaMul, isPreview) {
  const st = o.style || {}, P = [];
  for (let i = 0; i < o.pts.length; i++) {
    const p = o.pts[i];
    if (!p) { P.push({ x: null, y: null }); continue; }
    P.push({ x: g.xOfTime(p.time), y: g.yOfPrice(p.price) });
  }
  const W = g.W, H = g.H, c = getCoin(state.coin), type = o.type;
  const op = clamp((st.opacity == null ? 100 : +st.opacity) / 100, 0, 1);
  const am = (isPreview ? 0.72 : 1) * (alphaMul == null ? 1 : alphaMul);
  const lc = withAlpha(normHex(st.color), clamp(op * am, 0, 1));
  const fc = withAlpha(normHex(st.fill || st.color), clamp(((st.fillOpacity == null ? 12 : +st.fillOpacity) / 100) * am, 0, 1));
  const lw0 = Math.max(1, +st.width || 1.5);
  const fs = Math.max(8, +st.fontSize || 11);
  const dash = st.lineStyle === 'dashed' ? [9, 5] : st.lineStyle === 'dotted' ? [2, 4] : [];
  const mono = "'JetBrains Mono', monospace";
  const seg = function (x1, y1, x2, y2, col, w, dsh) {
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) return;
    ctx.strokeStyle = col || lc; ctx.lineWidth = w || lw0; ctx.setLineDash(dsh || dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  const pill = function (txt, x, y, col, align) {
    if (!txt) return;
    ctx.font = '600 ' + fs + 'px ' + mono;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(txt).width, padX = 4, hh = fs + 6;
    let bx = x;
    if (ctx.textAlign === 'right') bx = x - w - padX * 2;
    else if (ctx.textAlign === 'center') bx = x - w / 2 - padX;
    ctx.fillStyle = withAlpha(COL['--bg-main'], 0.82 * am);
    ctx.fillRect(bx, y - hh / 2, w + padX * 2, hh);
    ctx.fillStyle = col || lc; ctx.fillText(txt, x, y);
  };
  const arrowHead = function (x1, y1, x2, y2, col, size) {
    const ang = Math.atan2(y2 - y1, x2 - x1), hl = size || 11;
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hl * Math.cos(ang - 0.42), y2 - hl * Math.sin(ang - 0.42));
    ctx.lineTo(x2 - hl * Math.cos(ang + 0.42), y2 - hl * Math.sin(ang + 0.42));
    ctx.closePath(); ctx.fill();
  };
  const levelsOf = function () {
    if (Array.isArray(st.levels)) return st.levels;
    return (DRAW_DEFAULT_LEVELS[type] || []).map(function (v) { return { v: v, on: true, color: '' }; });
  };
  const lvCol = function (l) { return withAlpha(normHex(l.color || st.color), clamp(op * am, 0, 1)); };
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  try {
    if (type === 'hline') {
      const y = P[0] ? P[0].y : null; if (y == null) return;
      const ax = P[0].x;
      const x1 = st.extendLeft ? 0 : (ax == null ? 0 : Math.min(ax, W)), x2 = st.extendRight ? W : (ax == null ? W : Math.min(ax, W));
      seg(x1, y, x2, y);
      if (ax != null) { ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(ax, y, 2.6, 0, Math.PI * 2); ctx.fill(); }
      if (st.showPrice) pill(drawFmtP(o.pts[0].price, c), st.extendRight ? W - 4 : x2 + 4, y - 9, lc, st.extendRight ? 'right' : 'left');
    } else if (type === 'vline') {
      const x = P[0] ? P[0].x : null; if (x == null) return;
      seg(x, 0, x, H);
      if (st.showPrice) pill(drawFmtDate(o.pts[0].time, true), clamp(x + 4, 4, W - 120), H - 12, lc, 'left');
    } else if (type === 'trend' || type === 'ray' || type === 'extended' || type === 'arrow') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null || a.y == null || b.y == null) return;
      let e = b;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (type === 'ray' || type === 'extended' || type === 'arrow') e = len > 0.5 ? drawRayEdge(a.x, a.y, b.x, b.y, W, H) : b;
      if (type === 'extended') { const bk = len > 0.5 ? drawRayEdge(b.x, b.y, a.x, a.y, W, H) : a; seg(bk.x, bk.y, e.x, e.y); }
      else seg(a.x, a.y, e.x, e.y);
      if (type === 'arrow') arrowHead(a.x, a.y, e.x, e.y, lc, 11);
      if (type === 'trend' || type === 'ray') {
        ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.fill();
        if (type === 'trend') { ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill(); }
      }
      if (st.showPrice && type !== 'arrow') pill(drawFmtP(o.pts[1].price, c), clamp(b.x + 6, 4, W - 80), b.y - 9, lc, 'left');
      if (st.text) pill(st.text, clamp(a.x + 6, 4, W - 80), a.y + 12, withAlpha(normHex(st.textColor), am), 'left');
    } else if (type === 'channel') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return;
      const off = Math.abs(b.y - a.y) * 0.618;
      ctx.fillStyle = fc; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x, b.y - off); ctx.lineTo(a.x, a.y - off); ctx.closePath(); ctx.fill();
      seg(a.x, a.y, b.x, b.y); seg(a.x, a.y - off, b.x, b.y - off);
      seg(a.x, (a.y + b.y) / 2, b.x, (a.y + b.y) / 2 - off / 2, withAlpha(normHex(st.color), 0.5 * op * am), 1, [4, 4]);
      if (st.showPrice) {
        pill(drawFmtP(o.pts[0].price, c), Math.max(a.x - 4, 60), a.y - 9, lc, 'right');
        pill(drawFmtP(o.pts[1].price, c), Math.min(b.x + 6, W - 80), b.y - 9, lc, 'left');
      }
    } else if (type === 'rect') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return;
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), hh = Math.abs(b.y - a.y);
      if (w > 0.5 && hh > 0.5) { ctx.fillStyle = fc; ctx.fillRect(x, y, w, hh); }
      ctx.strokeStyle = lc; ctx.lineWidth = lw0; ctx.setLineDash(dash); ctx.strokeRect(x, y, w, hh); ctx.setLineDash([]);
      if (st.text) pill(st.text, clamp(x + 5, 4, W - 80), clamp(y + 8 + fs / 2, 10, H - 10), withAlpha(normHex(st.textColor), am), 'left');
      if (st.showPrice) {
        const hiP = Math.max(o.pts[0].price, o.pts[1].price), loP = Math.min(o.pts[0].price, o.pts[1].price);
        pill(drawFmtP(hiP, c) + ' / ' + drawFmtP(loP, c), clamp(x + 5, 4, W - 150), clamp(y + hh - 9, 10, H - 10), lc, 'left');
      }
    } else if (type === 'ellipse') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return;
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, rx = Math.abs(b.x - a.x) / 2, ry = Math.abs(b.y - a.y) / 2;
      if (rx < 0.5 || ry < 0.5) return;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = fc; ctx.fill(); ctx.strokeStyle = lc; ctx.lineWidth = lw0; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
      if (st.text) pill(st.text, clamp(a.x + 5, 4, W - 80), clamp(Math.min(a.y, b.y) - 10, 10, H - 10), withAlpha(normHex(st.textColor), am), 'left');
      if (st.showPrice) {
        const hiP = Math.max(o.pts[0].price, o.pts[1].price), loP = Math.min(o.pts[0].price, o.pts[1].price);
        pill(drawFmtP(hiP, c) + ' / ' + drawFmtP(loP, c), clamp(a.x, 4, W - 150), clamp(Math.max(a.y, b.y) + 10, 10, H - 10), lc, 'left');
      }
    } else if (type === 'triangle') {
      if (!P[0] || !P[1] || !P[2] || P[0].x == null || P[1].x == null || P[2].x == null) return;
      ctx.beginPath(); ctx.moveTo(P[0].x, P[0].y); ctx.lineTo(P[1].x, P[1].y); ctx.lineTo(P[2].x, P[2].y); ctx.closePath();
      ctx.fillStyle = fc; ctx.fill(); ctx.strokeStyle = lc; ctx.lineWidth = lw0; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
      if (st.showPrice) for (let i = 0; i < 3; i++) pill((i + 1) + ': ' + drawFmtP(o.pts[i].price, c), clamp(P[i].x + 6, 4, W - 110), clamp(P[i].y - 9, 10, H - 10), lc, 'left');
    } else if (type === 'brush') {
      if (P.length < 2) return;
      ctx.strokeStyle = lc; ctx.lineWidth = lw0; ctx.setLineDash(dash); ctx.beginPath();
      let started = false;
      for (let i = 0; i < P.length; i++) { const q = P[i]; if (!q || q.x == null || q.y == null) continue; if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y); }
      ctx.stroke(); ctx.setLineDash([]);
    } else if (type === 'fib') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return;
      let x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x); if (x2 - x1 < 4) x2 = x1 + 4;
      const xa = st.extendLeft ? 0 : x1, xb = st.extendRight ? W : x2;
      const p0 = o.pts[0].price, p1 = o.pts[1].price, lv = levelsOf();
      const yAt = function (v) { return g.yOfPrice(p0 + (p1 - p0) * v); };
      let y382 = null, y618 = null;
      for (let i = 0; i < lv.length; i++) {
        if (lv[i].on === false) continue;
        if (Math.abs(lv[i].v - 0.382) < 1e-6) y382 = yAt(lv[i].v);
        if (Math.abs(lv[i].v - 0.618) < 1e-6) y618 = yAt(lv[i].v);
      }
      if (y382 != null && y618 != null) { ctx.fillStyle = withAlpha(normHex(st.fill), 0.06 * am); ctx.fillRect(xa, Math.min(y382, y618), xb - xa, Math.abs(y618 - y382)); }
      for (let i = 0; i < lv.length; i++) {
        const l = lv[i]; if (l.on === false) continue;
        const y = yAt(l.v); if (y == null || !Number.isFinite(y)) continue;
        const col = lvCol(l), av = Math.abs(l.v);
        const w = Math.abs(av - 0.5) < 1e-6 ? lw0 + 2.2 : (av < 1e-6 || Math.abs(av - 1) < 1e-6) ? lw0 + 1.2 : lw0;
        seg(xa, y, xb, y, col, w);
        pill(drawLvTxt(l.v) + ' (' + drawFmtP(p0 + (p1 - p0) * l.v, c) + ')', st.extendRight ? xb - 6 : xb + 5, y, col, st.extendRight ? 'right' : 'left');
      }
    } else if (type === 'fibext') {
      if (!P[0] || !P[1] || !P[2] || P[0].x == null || P[1].x == null || P[2].x == null) return;
      const p0 = o.pts[0].price, p1 = o.pts[1].price, p2 = o.pts[2].price, delta = p1 - p0, lv = levelsOf();
      seg(P[0].x, P[0].y, P[1].x, P[1].y, withAlpha(normHex(st.color), 0.5 * op * am), 1, [5, 4]);
      seg(P[1].x, P[1].y, P[2].x, P[2].y, withAlpha(normHex(st.color), 0.5 * op * am), 1, [5, 4]);
      const xa = P[2].x, xb = Math.min(W - 8, Math.max(xa + 60, xa + Math.abs(P[2].x - P[0].x) * 0.6));
      const labRight = xb > W - 120;
      for (let i = 0; i < lv.length; i++) {
        const l = lv[i]; if (l.on === false) continue;
        const pr = p2 + delta * l.v, y = g.yOfPrice(pr); if (y == null || !Number.isFinite(y)) continue;
        const col = lvCol(l), w = (Math.abs(l.v - 0.618) < 1e-6 || Math.abs(l.v - 1.618) < 1e-6) ? lw0 + 1.5 : lw0;
        seg(xa, y, xb, y, col, w);
        const tx = drawLvTxt(l.v) + ' (' + drawFmtP(pr, c) + ')';
        if (labRight) pill(tx, xb - 4, y, col, 'right'); else pill(tx, xb + 4, y, col, 'left');
      }
    } else if (type === 'fibfan') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return;
      const p0 = o.pts[0].price, p1 = o.pts[1].price, lv = levelsOf();
      for (let i = 0; i < lv.length; i++) {
        const l = lv[i]; if (l.on === false) continue;
        const pv = p1 + (p0 - p1) * l.v, qy = g.yOfPrice(pv); if (qy == null) continue;
        const e = drawRayEdge(a.x, a.y, b.x, qy, W, H);
        const col = lvCol(l), w = Math.abs(l.v - 0.5) < 1e-6 ? lw0 + 2.2 : lw0;
        seg(a.x, a.y, e.x, e.y, col, w);
        const rightSide = e.x < W - 130;
        pill(drawLvTxt(l.v) + ' (' + drawFmtP(pv, c) + ')', clamp(rightSide ? e.x + 5 : e.x - 5, 4, W - 4), clamp(e.y - 8, 12, H - 12), col, rightSide ? 'left' : 'right');
      }
      ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'fibchan') {
      if (!P[0] || !P[1] || !P[2] || P[0].x == null || P[1].x == null || P[2].x == null) return;
      const offP = o.pts[2].price - o.pts[1].price, lv = levelsOf(), xa = Math.min(P[0].x, P[1].x), xb = Math.max(P[0].x, P[1].x);
      const p0 = o.pts[0].price, p1 = o.pts[1].price;
      for (let i = 0; i < lv.length; i++) {
        const l = lv[i]; if (l.on === false) continue;
        const pa = p0 + offP * l.v, pb = p1 + offP * l.v;
        const ya = g.yOfPrice(pa), yb = g.yOfPrice(pb); if (ya == null || yb == null) continue;
        const col = lvCol(l), w = Math.abs(l.v - 0.5) < 1e-6 ? lw0 + 2.2 : (Math.abs(l.v) < 1e-6 || Math.abs(l.v - 1) < 1e-6) ? lw0 + 1.2 : lw0;
        seg(xa, ya, xb, yb, col, w);
        const rightSide = xb < W - 130;
        pill(drawLvTxt(l.v) + ' (' + drawFmtP(pb, c) + ')', clamp(rightSide ? xb + 5 : xb - 5, 4, W - 4), clamp(yb - 8, 12, H - 12), col, rightSide ? 'left' : 'right');
      }
    } else if (type === 'fibtime') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return;
      const lv = levelsOf(), t0 = o.pts[0].time, t1 = o.pts[1].time;
      for (let i = 0; i < lv.length; i++) {
        const l = lv[i]; if (l.on === false) continue;
        const x = a.x + (b.x - a.x) * l.v;
        if (x < -40 || x > W + 40) continue;
        const col = lvCol(l);
        seg(x, 0, x, H, col, lw0, dash.length ? dash : [5, 4]);
        const tt = t0 + (t1 - t0) * l.v;
        pill(drawLvTxt(l.v) + ' · ' + drawFmtDate(tt, false), clamp(x + 4, 4, W - 130), 13 + (i % 2) * 16, col, 'left');
      }
      ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'measure') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return;
      const p0 = o.pts[0].price, p1 = o.pts[1].price, up = p1 >= p0;
      const dirCol = up ? withAlpha(COL['--data-up'], op * am) : withAlpha(COL['--data-down'], op * am);
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), hh = Math.abs(b.y - a.y);
      ctx.fillStyle = withAlpha(up ? COL['--data-up'] : COL['--data-down'], 0.1 * am); ctx.fillRect(x, y, Math.max(1, w), Math.max(1, hh));
      ctx.strokeStyle = dirCol; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.strokeRect(x, y, Math.max(1, w), Math.max(1, hh)); ctx.setLineDash([]);
      seg(a.x, a.y, b.x, b.y, dirCol, 1.5, []);
      arrowHead(a.x, a.y, b.x, b.y, dirCol, 10);
      const dP = p1 - p0, pct = p0 ? dP / p0 * 100 : 0;
      const iA = timeIndex.has(o.pts[0].time) ? timeIndex.get(o.pts[0].time) : -1, iB = timeIndex.has(o.pts[1].time) ? timeIndex.get(o.pts[1].time) : -1;
      const tfMs = getTF(state.tf).ms / 1000;
      const nBars = (iA >= 0 && iB >= 0) ? Math.abs(iB - iA) : Math.max(1, Math.round(Math.abs(o.pts[1].time - o.pts[0].time) / tfMs));
      const dur = drawFmtDur(Math.abs(o.pts[1].time - o.pts[0].time));
      const txt1 = 'Δ Harga: ' + (dP >= 0 ? '+' : '') + drawFmtP(dP, c) + ' (' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%)';
      const txt2 = 'Δ Waktu: ' + nBars + ' candle · ' + dur;
      const txt3 = 'Arah: ' + (up ? 'NAIK ▲' : 'TURUN ▼') + ' · ' + drawFmtP(p0, c) + ' → ' + drawFmtP(p1, c);
      ctx.font = '600 ' + fs + 'px ' + mono;
      let mw = 0; const arrT = [txt1, txt2, txt3];
      for (let i = 0; i < 3; i++) mw = Math.max(mw, ctx.measureText(arrT[i]).width);
      const bh = 3 * (fs + 5) + 8, bw = mw + 14;
      const bx = clamp(Math.max(a.x, b.x) + 8, 6, Math.max(6, W - bw - 6)), by = clamp(Math.min(a.y, b.y) - 8, 6, Math.max(6, H - bh - 6));
      ctx.fillStyle = withAlpha(COL['--bg-main'], 0.9 * am); ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = dirCol; ctx.lineWidth = 1; ctx.setLineDash([]); ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = dirCol; ctx.fillText(txt1, bx + 7, by + 4 + (fs + 5) / 2);
      ctx.fillStyle = withAlpha(normHex(st.textColor), am); ctx.fillText(txt2, bx + 7, by + 4 + (fs + 5) * 1.5);
      ctx.fillStyle = up ? withAlpha(COL['--data-up'], am) : withAlpha(COL['--data-down'], am); ctx.fillText(txt3, bx + 7, by + 4 + (fs + 5) * 2.5);
    } else if (type === 'daterange') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return;
      const x = Math.min(a.x, b.x), w = Math.abs(b.x - a.x);
      ctx.fillStyle = fc; ctx.fillRect(x, 0, Math.max(1, w), H);
      seg(x, 0, x, H, lc, lw0, dash.length ? dash : [4, 3]);
      seg(x + w, 0, x + w, H, lc, lw0, dash.length ? dash : [4, 3]);
      const tA = Math.min(o.pts[0].time, o.pts[1].time), tB = Math.max(o.pts[0].time, o.pts[1].time);
      const iA = timeIndex.has(o.pts[0].time) ? timeIndex.get(o.pts[0].time) : -1, iB = timeIndex.has(o.pts[1].time) ? timeIndex.get(o.pts[1].time) : -1;
      const nBars = (iA >= 0 && iB >= 0) ? Math.abs(iB - iA) : Math.max(1, Math.round((tB - tA) / (getTF(state.tf).ms / 1000)));
      const txt = drawFmtDate(tA, true) + ' → ' + drawFmtDate(tB, true) + ' · ' + nBars + ' candle · ' + drawFmtDur(tB - tA);
      pill(txt, clamp(x + w / 2, 150, W - 6), 18, lc, 'center');
    } else if (type === 'pricerange') {
      const y0 = P[0] ? P[0].y : null, y1 = P[1] ? P[1].y : null; if (y0 == null || y1 == null) return;
      const p0 = o.pts[0].price, p1 = o.pts[1].price, up = p1 >= p0;
      const y = Math.min(y0, y1), hh = Math.abs(y1 - y0);
      ctx.fillStyle = withAlpha(up ? COL['--data-up'] : COL['--data-down'], 0.1 * am); ctx.fillRect(0, y, W, Math.max(1, hh));
      const zc = up ? withAlpha(COL['--data-up'], op * am) : withAlpha(COL['--data-down'], op * am);
      seg(0, y0, W, y0, zc, lw0, dash); seg(0, y1, W, y1, zc, lw0, dash);
      const dP = p1 - p0, pct = p0 ? dP / p0 * 100 : 0;
      pill((dP >= 0 ? '+' : '') + drawFmtP(dP, c) + ' (' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%) · ' + drawFmtP(p0, c) + ' → ' + drawFmtP(p1, c), W - 8, clamp(y - 10, 12, H - 12), zc, 'right');
    } else if (type === 'long' || type === 'short') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return;
      const entry = o.pts[0].price, target = o.pts[1].price;
      if (!(target !== entry)) { pill('TARGET = ENTRY', clamp(a.x + 6, 4, W - 100), a.y - 10, lc, 'left'); return; }
      const stop = entry - (target - entry);
      let x0 = Math.min(a.x, b.x), x1 = Math.max(Math.max(a.x, b.x), a.x + 60); if (x1 - x0 < 40) x1 = x0 + 40; x1 = Math.min(x1, W);
      const yE = a.y, yT = g.yOfPrice(target), yS = g.yOfPrice(stop); if (yT == null || yS == null) return;
      const upC = COL['--data-up'], dnC = COL['--data-down'];
      ctx.fillStyle = withAlpha(upC, 0.16 * am); ctx.fillRect(x0, Math.min(yE, yT), Math.max(1, x1 - x0), Math.abs(yT - yE));
      ctx.fillStyle = withAlpha(dnC, 0.16 * am); ctx.fillRect(x0, Math.min(yE, yS), Math.max(1, x1 - x0), Math.abs(yS - yE));
      seg(x0, yE, x1, yE, withAlpha(COL['--text-primary'], 0.85 * am), 1.2, [5, 4]);
      seg(x0, yT, x1, yT, withAlpha(upC, am), 1.2, []);
      seg(x0, yS, x1, yS, withAlpha(dnC, am), 1.2, []);
      const pctT = entry ? (target - entry) / entry * 100 : 0, pctS = entry ? (stop - entry) / entry * 100 : 0;
      pill('TARGET ' + drawFmtP(target, c) + ' (' + (pctT >= 0 ? '+' : '') + pctT.toFixed(2) + '%)', x1 - 4, yT - 9, withAlpha(upC, am), 'right');
      pill('ENTRY ' + drawFmtP(entry, c), x1 - 4, yE, withAlpha(COL['--text-primary'], am), 'right');
      pill('STOP ' + drawFmtP(stop, c) + ' (' + (pctS >= 0 ? '+' : '') + pctS.toFixed(2) + '%)', x1 - 4, yS + 9, withAlpha(dnC, am), 'right');
      pill(type === 'long' ? 'LONG' : 'SHORT', x0 + 4, Math.min(yE, yT, yS) - 10, lc, 'left');
    } else if (type === 'projection') {
      if (!P[0] || !P[1] || !P[2] || P[0].x == null || P[1].x == null || P[2].x == null) return;
      seg(P[0].x, P[0].y, P[1].x, P[1].y, lc, lw0);
      const x0 = Math.min(P[1].x, P[2].x), x1 = Math.max(P[1].x, P[2].x), yT = Math.min(P[1].y, P[2].y), yB = Math.max(P[1].y, P[2].y);
      ctx.fillStyle = fc; ctx.fillRect(x0, yT, Math.max(1, x1 - x0), Math.max(1, yB - yT));
      ctx.strokeStyle = withAlpha(normHex(st.color), 0.7 * op * am); ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.strokeRect(x0 + 0.5, yT + 0.5, Math.max(1, x1 - x0), Math.max(1, yB - yT)); ctx.setLineDash([]);
      seg(P[1].x, P[1].y, P[2].x, P[2].y, lc, lw0, [6, 4]);
      const pe = o.pts[1].price, pt = o.pts[2].price, pct = pe ? (pt - pe) / pe * 100 : 0;
      const rightSide = P[2].x < W - 140;
      pill(drawFmtP(pt, c) + ' (' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%)', clamp(rightSide ? P[2].x + 6 : P[2].x - 6, 4, W - 4), clamp(P[2].y - 9, 12, H - 12), lc, rightSide ? 'left' : 'right');
      ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(P[0].x, P[0].y, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'text') {
      const a = P[0]; if (!a || a.x == null || a.y == null) return;
      const txt = String(st.text || '').split('\n');
      ctx.font = '600 ' + fs + "px 'Inter', sans-serif";
      const tcol = withAlpha(normHex(st.textColor), am), lh = fs + 4;
      let ty = a.y;
      if (st.textPos === 'top') ty = a.y - 8 - (txt.length - 1) * lh;
      else if (st.textPos === 'bottom') ty = a.y + 10 + fs / 2;
      else ty = a.y - ((txt.length - 1) * lh) / 2;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      let mw = 0; for (let i = 0; i < txt.length; i++) mw = Math.max(mw, ctx.measureText(txt[i]).width);
      ctx.fillStyle = withAlpha(COL['--bg-main'], 0.55 * am); ctx.fillRect(a.x + 2, ty - lh / 2, mw + 10, txt.length * lh);
      ctx.fillStyle = tcol;
      for (let i = 0; i < txt.length; i++) ctx.fillText(txt[i], a.x + 6, ty + i * lh);
      ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(a.x, a.y, 2.4, 0, Math.PI * 2); ctx.fill();
      if (st.showPrice) pill(drawFmtP(o.pts[0].price, c), a.x + 6, ty + txt.length * lh + 2, lc, 'left');
    } else if (type === 'callout') {
      const a = P[0]; if (!a || a.x == null || a.y == null) return;
      const txt = String(st.text || '').split('\n');
      ctx.font = '600 ' + fs + "px 'Inter', sans-serif";
      let mw = 0; for (let i = 0; i < txt.length; i++) mw = Math.max(mw, ctx.measureText(txt[i]).width);
      const lh = fs + 4, bw = mw + 14, bh = txt.length * lh + 8, gap = 10;
      let bx = a.x + 8, by = a.y - gap - bh;
      if (st.textPos === 'middle') { bx = a.x + gap; by = a.y - bh / 2; }
      else if (st.textPos === 'bottom') { bx = a.x + 8; by = a.y + gap; }
      bx = clamp(bx, 4, Math.max(4, W - bw - 4)); by = clamp(by, 4, Math.max(4, H - bh - 4));
      ctx.fillStyle = withAlpha(COL['--bg-elev'], 0.94 * am); ctx.strokeStyle = lc; ctx.lineWidth = lw0; ctx.setLineDash(dash);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 4); else ctx.rect(bx, by, bw, bh);
      ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      const tx = clamp(a.x, bx + 8, bx + bw - 8);
      ctx.fillStyle = withAlpha(COL['--bg-elev'], 0.94 * am); ctx.beginPath();
      if (st.textPos === 'bottom') { ctx.moveTo(tx - 5, by + 1); ctx.lineTo(tx + 5, by + 1); ctx.lineTo(a.x, a.y); }
      else { ctx.moveTo(tx - 5, by + bh - 1); ctx.lineTo(tx + 5, by + bh - 1); ctx.lineTo(a.x, a.y); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = lc; ctx.lineWidth = 1; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(tx - 5, st.textPos === 'bottom' ? by + 1 : by + bh - 1); ctx.lineTo(a.x, a.y); ctx.lineTo(tx + 5, st.textPos === 'bottom' ? by + 1 : by + bh - 1); ctx.stroke();
      ctx.fillStyle = withAlpha(normHex(st.textColor), am); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      for (let i = 0; i < txt.length; i++) ctx.fillText(txt[i], bx + 7, by + 4 + lh / 2 + i * lh);
      ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(a.x, a.y, 2.4, 0, Math.PI * 2); ctx.fill();
      if (st.showPrice) pill(drawFmtP(o.pts[0].price, c), a.x + 6, (st.textPos === 'bottom' ? by + bh + 11 : a.y + 10), lc, 'left');
    }
  } finally {
    ctx.restore();
    ctx.setLineDash([]);
  }
}

function drawHandles(ctx, o, g, W, H) {
  ctx.setLineDash([]);
  for (let i = 0; i < o.pts.length; i++) {
    const q = { x: g.xOfTime(o.pts[i].time), y: g.yOfPrice(o.pts[i].price) };
    if (q.x == null || q.y == null) continue;
    if (q.x < -20 || q.x > W + 20 || q.y < -20 || q.y > H + 20) continue;
    ctx.fillStyle = COL['--bg-main']; ctx.strokeStyle = COL['--accent-primary']; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(q.x - 4, q.y - 4, 8, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COL['--accent-primary']; ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
  }
}

function drawCull(o, g, W, H) {
  const t = o.type, M = 70;
  if (t === 'hline' || t === 'pricerange') {
    const y = g.yOfPrice(o.pts[0].price);
    return y == null ? false : (y >= -M && y <= H + M);
  }
  if (t === 'ray' || t === 'extended') return true;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, any = false;
  for (let i = 0; i < o.pts.length; i++) {
    const p = o.pts[i]; if (!p) continue;
    const x = g.xOfTime(p.time), y = g.yOfPrice(p.price);
    if (y != null) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
    if (x != null) { if (x < minX) minX = x; if (x > maxX) maxX = x; any = true; }
  }
  if (t === 'vline') return any && minX >= -M && minX <= W + M;
  if (t === 'fibtime') return any && maxX >= -M && minX <= W + M;
  if (!any) return false;
  if (maxX < -M || minX > W + M) return false;
  if (maxY < -M || minY > H + M) return false;
  return true;
}

/* ---------- hit test (objek + handle) ---------- */
function d2seg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0; t = clamp(t, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}
function hitTestObject(o, g, mx, my, tol) {
  tol = tol || 6;
  const st = o.style || {}, type = o.type, W = g.W, H = g.H;
  const P = [];
  for (let i = 0; i < o.pts.length; i++) { const p = o.pts[i]; P.push(p ? { x: g.xOfTime(p.time), y: g.yOfPrice(p.price) } : { x: null, y: null }); }
  const near = function (x1, y1, x2, y2, t) { return d2seg(mx, my, x1, y1, x2, y2) <= (t || tol); };
  const inBox = function (x, y, w, h, t) { t = t == null ? tol : t; return mx >= Math.min(x, x + w) - t && mx <= Math.max(x, x + w) + t && my >= Math.min(y, y + h) - t && my <= Math.max(y, y + h) + t; };
  const levelsOf = function () { return Array.isArray(st.levels) ? st.levels : (DRAW_DEFAULT_LEVELS[type] || []).map(function (v) { return { v: v, on: true, color: '' }; }); };
  try {
    if (type === 'hline') {
      const y = P[0].y; if (y == null) return false;
      const ax = P[0].x;
      const x1 = st.extendLeft ? 0 : (ax == null ? 0 : ax), x2 = st.extendRight ? W : (ax == null ? W : ax);
      return mx >= Math.min(x1, x2) - tol && mx <= Math.max(x1, x2) + tol && Math.abs(my - y) <= tol;
    }
    if (type === 'vline') { const x = P[0].x; return x != null && Math.abs(mx - x) <= tol; }
    if (type === 'trend' || type === 'arrow') { const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return false; return near(a.x, a.y, b.x, b.y); }
    if (type === 'ray' || type === 'extended') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return false;
      const e = drawRayEdge(a.x, a.y, b.x, b.y, W, H);
      if (type === 'ray') return near(a.x, a.y, e.x, e.y);
      const bk = drawRayEdge(b.x, b.y, a.x, a.y, W, H);
      return near(bk.x, bk.y, e.x, e.y);
    }
    if (type === 'channel') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return false;
      const off = Math.abs(b.y - a.y) * 0.618;
      return near(a.x, a.y, b.x, b.y) || near(a.x, a.y - off, b.x, b.y - off) || inBox(Math.min(a.x, b.x), Math.min(a.y, b.y - off), Math.abs(b.x - a.x), Math.abs(b.y - a.y) + off, 0);
    }
    if (type === 'fib') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return false;
      let x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x); if (x2 - x1 < 4) x2 = x1 + 4;
      const xa = st.extendLeft ? 0 : x1, xb = st.extendRight ? W : x2;
      if (mx < xa - tol || mx > xb + tol + (st.extendRight ? 0 : 0)) return false;
      if (mx > xb + 90) return false;
      const lv = levelsOf(), p0 = o.pts[0].price, p1 = o.pts[1].price;
      for (let i = 0; i < lv.length; i++) {
        if (lv[i].on === false) continue;
        const y = g.yOfPrice(p0 + (p1 - p0) * lv[i].v); if (y == null) continue;
        if (mx >= xa - tol && mx <= Math.max(xb, xb + 84) + tol && Math.abs(my - y) <= tol) return true;
      }
      return false;
    }
    if (type === 'fibext') {
      if (!P[0] || !P[1] || !P[2] || P[2].x == null) return false;
      const xa = P[2].x, xb = Math.min(W - 8, Math.max(xa + 60, xa + Math.abs(P[2].x - P[0].x) * 0.6));
      if (mx < xa - 90 || mx > xb + 90) return false;
      const lv = levelsOf(), delta = o.pts[1].price - o.pts[0].price;
      for (let i = 0; i < lv.length; i++) {
        if (lv[i].on === false) continue;
        const y = g.yOfPrice(o.pts[2].price + delta * lv[i].v); if (y == null) continue;
        if (Math.abs(my - y) <= tol) return true;
      }
      return near(P[0].x, P[0].y, P[1].x, P[1].y, tol + 1) || near(P[1].x, P[1].y, P[2].x, P[2].y, tol + 1);
    }
    if (type === 'fibfan') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return false;
      const lv = levelsOf(), p0 = o.pts[0].price, p1 = o.pts[1].price;
      for (let i = 0; i < lv.length; i++) {
        if (lv[i].on === false) continue;
        const qy = g.yOfPrice(p1 + (p0 - p1) * lv[i].v); if (qy == null) continue;
        const e = drawRayEdge(a.x, a.y, b.x, qy, W, H);
        if (near(a.x, a.y, e.x, e.y)) return true;
      }
      return false;
    }
    if (type === 'fibchan') {
      if (!P[0] || !P[1] || !P[2] || P[0].x == null || P[1].x == null) return false;
      const offP = o.pts[2].price - o.pts[1].price, lv = levelsOf();
      for (let i = 0; i < lv.length; i++) {
        if (lv[i].on === false) continue;
        const ya = g.yOfPrice(o.pts[0].price + offP * lv[i].v), yb = g.yOfPrice(o.pts[1].price + offP * lv[i].v);
        if (ya == null || yb == null) continue;
        if (near(P[0].x, ya, P[1].x, yb)) return true;
      }
      return false;
    }
    if (type === 'fibtime') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return false;
      const lv = levelsOf();
      for (let i = 0; i < lv.length; i++) { if (lv[i].on === false) continue; const x = a.x + (b.x - a.x) * lv[i].v; if (Math.abs(mx - x) <= tol) return true; }
      return false;
    }
    if (type === 'rect') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return false;
      return inBox(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y), 2);
    }
    if (type === 'ellipse') {
      const a = P[0], b = P[1]; if (!a || !b || a.x == null || b.x == null) return false;
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, rx = Math.max(1, Math.abs(b.x - a.x) / 2 + tol), ry = Math.max(1, Math.abs(b.y - a.y) / 2 + tol);
      const nx = (mx - cx) / rx, ny = (my - cy) / ry; return nx * nx + ny * ny <= 1;
    }
    if (type === 'triangle') {
      if (!P[0] || !P[1] || !P[2] || P[0].x == null || P[1].x == null || P[2].x == null) return false;
      if (near(P[0].x, P[0].y, P[1].x, P[1].y) || near(P[1].x, P[1].y, P[2].x, P[2].y) || near(P[2].x, P[2].y, P[0].x, P[0].y)) return true;
      const x0 = P[0].x, y0 = P[0].y, x1 = P[1].x, y1 = P[1].y, x2 = P[2].x, y2 = P[2].y;
      const d1 = (mx - x1) * (y0 - y1) - (x0 - x1) * (my - y1), d2 = (mx - x2) * (y1 - y2) - (x1 - x2) * (my - y2), d3 = (mx - x0) * (y2 - y0) - (x2 - x0) * (my - y0);
      const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
      return !(neg && pos);
    }
    if (type === 'brush') {
      if (!P.length) return false;
      for (let i = 1; i < P.length; i++) if (P[i - 1].x != null && P[i].x != null && near(P[i - 1].x, P[i - 1].y, P[i].x, P[i].y, tol + 1)) return true;
      return false;
    }
    if (type === 'measure' || type === 'daterange' || type === 'pricerange' || type === 'projection' || type === 'long' || type === 'short') {
      const a = P[0], b = P[1]; if (!a || !b) return false;
      if (type === 'pricerange') { const y0 = P[0].y, y1 = P[1].y; return y0 != null && y1 != null && my >= Math.min(y0, y1) - tol && my <= Math.max(y0, y1) + tol; }
      if (type === 'daterange') { return a.x != null && b.x != null && mx >= Math.min(a.x, b.x) - tol && mx <= Math.max(a.x, b.x) + tol; }
      if (type === 'projection') {
        if (!P[2] || P[2].x == null) return false;
        return inBox(Math.min(P[0].x, P[1].x, P[2].x), Math.min(P[0].y, P[1].y, P[2].y), Math.max(P[0].x, P[1].x, P[2].x) - Math.min(P[0].x, P[1].x, P[2].x), Math.max(P[0].y, P[1].y, P[2].y) - Math.min(P[0].y, P[1].y, P[2].y), 0);
      }
      if (a.x == null || b.x == null) return false;
      if (type === 'measure') return near(a.x, a.y, b.x, b.y, tol + 1) || inBox(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y), 0);
      // long/short: zona entry..stop, x0..x1
      const entry = o.pts[0].price, target = o.pts[1].price, stop = entry - (target - entry);
      const yT = g.yOfPrice(target), yS = g.yOfPrice(stop); if (yT == null || yS == null) return false;
      const x0 = Math.min(a.x, b.x), x1 = Math.max(Math.max(a.x, b.x), a.x + 60);
      return mx >= x0 - tol && mx <= x1 + tol && my >= Math.min(a.y, yT, yS) - tol && my <= Math.max(a.y, yT, yS) + tol;
    }
    if (type === 'text') {
      const a = P[0]; if (!a || a.x == null || a.y == null) return false;
      const fs = Math.max(8, +st.fontSize || 11), lh = fs + 4, lines = String(st.text || '').split('\n');
      let mw = 0; for (let i = 0; i < lines.length; i++) mw = Math.max(mw, lines[i].length * fs * 0.62);
      let ty = a.y;
      if (st.textPos === 'top') ty = a.y - 8 - (lines.length - 1) * lh; else if (st.textPos === 'bottom') ty = a.y + 10 + fs / 2;
      return inBox(a.x, ty - lh / 2, mw + 14, lines.length * lh + (st.showPrice ? lh : 0), tol);
    }
    if (type === 'callout') {
      const a = P[0]; if (!a || a.x == null || a.y == null) return false;
      const fs = Math.max(8, +st.fontSize || 11), lh = fs + 4, lines = String(st.text || '').split('\n');
      let mw = 0; for (let i = 0; i < lines.length; i++) mw = Math.max(mw, lines[i].length * fs * 0.62);
      const bw = mw + 14, bh = lines.length * lh + 8;
      const bx = st.textPos === 'middle' ? a.x + 10 : a.x + 8;
      const by = st.textPos === 'bottom' ? a.y + 10 : st.textPos === 'middle' ? a.y - bh / 2 : a.y - 10 - bh;
      return inBox(bx, by, bw, bh, tol) || Math.hypot(mx - a.x, my - a.y) <= tol + 2;
    }
  } catch (e) { return false; }
  return false;
}
/* __DRAW_PART3__ */
