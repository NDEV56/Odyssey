/* =====================================================================
   ODYSSEY - chart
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
  function buildChartControls() {
  tfGroupEl.textContent = '';
  for (const t of TFS) {
    const b = h('button', 'tf-chip', t.label);
    b.type = 'button';
    b.addEventListener('click', () => setTF(t.label));
    tfGroupEl.appendChild(b);
    tfBtns[t.label] = b;
  }
  allBtn = h('button', 'tf-chip', 'ALL');
  allBtn.type = 'button'; allBtn.id = 'tf-all';
  allBtn.title = 'Muat seluruh riwayat harga (maks 20.000 candle)';
  allBtn.addEventListener('click', function () { loadAllHistory(); });
  tfGroupEl.appendChild(allBtn);
  indGroupEl.textContent = '';
  for (const k of IND_KEYS) {
    const b = h('button', 'ind-chip', k);
    b.type = 'button';
    b.title = IND_TITLES[k];
    b.addEventListener('click', () => toggleIndicator(k));
    indGroupEl.appendChild(b);
    indBtns[k] = b;
  }
  syncChartControls();
}

  function syncChartControls() {
  for (const t of TFS) tfBtns[t.label].classList.toggle('active', t.label === state.tf);
  for (const k of IND_KEYS) indBtns[k].classList.toggle('active', !!state.ind[k]);
  if (allBtn) allBtn.classList.toggle('active', !!state.loadAllBusy || !!state.klinesCap);
}

  function setTF(label) {
  const t = getTF(label);
  if (t.label === state.tf && state.klines.length) return;
  if (replay.on) exitReplay(true);
  state.tf = t.label;
  lsSet('odyssey.tf', t.label);
  lastVisibleRange = null;
  fpResetMain();
  try { if (worker) worker.postMessage({ type: 'tf', tfMs: t.ms }); } catch (e) { /* noop */ }
  syncChartControls();
  try { paintHeader(); } catch (e) { /* noop */ }
  O.bus.emit('tf-change', { tf: t.label, ms: t.ms });
  loadKlines();
}

  function toggleIndicator(k) {
  if (IND_KEYS.indexOf(k) < 0) return;
  state.ind[k] = !state.ind[k];
  saveInd();
  syncChartControls();
  rebuildIndicators();
}

  function ensureChartMsg() {
  if (chartMsgEl) return;
  chartMsgEl = h('div', 'chart-msg');
  chartMsgEl.style.gap = '10px';
  chartMsgEl.hidden = true;
  chartMsgText = h('span');
  chartMsgBtn = h('button', 'btn', 'Coba lagi');
  chartMsgBtn.type = 'button';
  chartMsgBtn.addEventListener('click', () => { loadKlines(); });
  chartMsgEl.appendChild(chartMsgText);
  chartMsgEl.appendChild(chartMsgBtn);
  chartContainerEl.appendChild(chartMsgEl);
}

  function showChartMsg(text, retry) {
  ensureChartMsg();
  chartMsgText.textContent = text;
  chartMsgBtn.style.display = retry ? '' : 'none';
  chartMsgEl.hidden = false;
}

  function hideChartMsg() { if (chartMsgEl) chartMsgEl.hidden = true; }

  function resizeChart() {
  if (chartMode !== 'lwc' || !chart) return;
  try {
    const w = Math.max(50, lwcHostEl.clientWidth), hh = Math.max(50, lwcHostEl.clientHeight);
    if (w !== lastChartW || hh !== lastChartH) {
      lastChartW = w; lastChartH = hh;
      chart.applyOptions({ width: w, height: hh });
      sizePanes();
    }
  } catch (e) { /* noop */ }
}

  async function initChart() {
  let mod = null;
  try {
    mod = await import('https://esm.sh/lightweight-charts');
  } catch (e) {
    console.warn('lightweight-charts gagal dimuat, memakai canvas fallback', e);
  }
  if (!mod || typeof mod.createChart !== 'function') {
    chartMode = 'canvas';
    chartReady = true;
    lwcHostEl.style.display = 'none';
    fbMainEl.hidden = false;
    syncFallbackPanes();
    fbDirty = true;
    if (state.klines.length) applyKlinesToChart();
    rebuildIndicators();
    try { syncChartVisibility(); } catch (e) { /* noop */ }
    state.pendingApply = false;
    return;
  }
  try {
    lwc = mod;
    const w = Math.max(120, lwcHostEl.clientWidth || 600), hh = Math.max(100, lwcHostEl.clientHeight || 300);
    chart = lwc.createChart(lwcHostEl, {
      width: w, height: hh,
      layout: {
        background: { type: lwc.ColorType ? lwc.ColorType.Solid : 'solid', color: COL['--bg-card'] },
        textColor: COL['--text-muted'], fontFamily: "'JetBrains Mono', monospace", fontSize: 10, attributionLogo: false,
      },
      grid: { vertLines: { color: withAlpha(COL['--border-subtle'], 0.3) }, horzLines: { color: withAlpha(COL['--border-subtle'], 0.3) } },
      rightPriceScale: { borderColor: COL['--border-strong'], scaleMargins: { top: 0.08, bottom: 0.25 } },
      timeScale: { borderColor: COL['--border-strong'], timeVisible: true, secondsVisible: false, rightOffset: 5, barSpacing: 7, minBarSpacing: 2 },
      crosshair: {
        mode: 0,
        vertLine: { color: COL['--border-strong'], labelBackgroundColor: COL['--accent-primary'] },
        horzLine: { color: COL['--border-strong'], labelBackgroundColor: COL['--accent-primary'] },
      },
      localization: { locale: 'id-ID' },
    });
    lastChartW = w; lastChartH = hh;
    v5Mode = !!(lwc.CandlestickSeries && typeof chart.addSeries === 'function');
    paneMode = false;
    // chartMode harus 'lwc' SEBELUM createMainSeries(), jika tidak series utama
    // tidak pernah dibuat dan chart kosong sampai chip tipe chart diklik.
    chartMode = 'lwc';
    createMainSeries(baseChartType(state.chartType));
    const volOpts = { priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false };
    if (v5Mode) volSeries = chart.addSeries(lwc.HistogramSeries, volOpts, 0);
    else volSeries = chart.addHistogramSeries(volOpts);
    try { volSeries.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } }); } catch (e) { /* noop */ }
    chart.subscribeCrosshairMove(function (param) {
      try {
        if (!param || param.time == null || !param.point || param.point.x < 0 || param.point.y < 0 || param.point.x > lwcHostEl.clientWidth || param.point.y > lwcHostEl.clientHeight) {
          chartTipEl.style.display = 'none';
          dataWindowEl.classList.remove('on');
          return;
        }
        const idx = timeIndex.get(param.time);
        let bar = idx != null ? state.klines[idx] : null;
        if (!bar) {
          const sd = param.seriesData && param.seriesData.get(mainSeries);
          if (sd && sd.open != null) bar = sd;
          else if (sd && sd.value != null) bar = { open: sd.value, high: sd.value, low: sd.value, close: sd.value, volume: 0 };
        }
        if (!bar) { chartTipEl.style.display = 'none'; dataWindowEl.classList.remove('on'); return; }
        const c = getCoin(state.coin);
        let txt = 'O ' + fmtPrice(bar.open, c.dec) + '   H ' + fmtPrice(bar.high, c.dec) + '\nL ' + fmtPrice(bar.low, c.dec) + '   C ' + fmtPrice(bar.close, c.dec);
        const d = indCache;
        if (idx != null && d && d.len === state.klines.length) {
          const g = (arr, dec) => arr && arr[idx] != null ? fmtPrice(arr[idx], dec) : '—';
          const I = state.ind;
          if (I.MA) txt += '\nMA20 ' + g(d.MA20, c.dec) + '   MA50 ' + g(d.MA50, c.dec);
          if (I.EMA) txt += '\nEMA12 ' + g(d.EMA12, c.dec) + '   EMA26 ' + g(d.EMA26, c.dec);
          if (I.BB && d.BB) txt += '\nBB ' + g(d.BB.upper, c.dec) + ' / ' + g(d.BB.mid, c.dec) + ' / ' + g(d.BB.lower, c.dec);
          if (I.VWAP) txt += '\nVWAP ' + g(d.VWAP, c.dec);
          if (I.RSI) txt += '\nRSI ' + (d.RSI && d.RSI[idx] != null ? d.RSI[idx].toFixed(1) : '—');
          if (I.MACD && d.MACD) txt += '\nMACD ' + O.ind.fmtInd(d.MACD.macd[idx]) + '  SIG ' + O.ind.fmtInd(d.MACD.signal[idx]) + '  HIST ' + O.ind.fmtInd(d.MACD.hist[idx]);
        }
        chartTipEl.textContent = txt;
        chartTipEl.style.display = 'block';
        dwShow(idx, bar);
      } catch (e) { chartTipEl.style.display = 'none'; }
    });
    try {
      chart.timeScale().subscribeVisibleLogicalRangeChange(function (r) {
        try {
          if (!r) return;
          lastVisibleRange = { from: r.from, to: r.to };
          if (r.from < 100 && state.klines.length) scheduleOlderLoad();
          if (vpOn) vpDirty = true;
          if (replay.on) replay.sawTarget = true;
          draw.dirty = true;
        } catch (e2) { /* noop */ }
      });
    } catch (e) { /* noop */ }
    try {
      chart.subscribeClick(function (param) {
        try { if (replay.on && replay.pick && param && param.time != null) replayPickTime(param.time); } catch (e) { /* noop */ }
        try { if (typeof drawOnChartClick === 'function') drawOnChartClick(param); } catch (e) { /* noop */ }
      });
    } catch (e) { /* noop */ }
    chartMode = 'lwc';
    chartReady = true;
    state.pendingApply = false;
    draw.dirty = true;
    fbMainEl.hidden = true;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(function () { chartResizeDirty = true; });
      resizeObs.observe(lwcHostEl);
    }
    if (state.klines.length) {
      applyKlinesToChart();
      rebuildIndicators();
      syncChartVisibility();
    }
  } catch (e) {
    console.warn('lightweight-charts gagal inisialisasi, memakai canvas fallback', e);
    try { if (chart) chart.remove(); } catch (e2) { /* noop */ }
    chart = null; candleSeries = null; volSeries = null; indSeries = {};
    chartMode = 'canvas';
    chartReady = true;
    lwcHostEl.style.display = 'none';
    fbMainEl.hidden = false;
    syncFallbackPanes();
    fbDirty = true;
    draw.dirty = true;
    if (state.klines.length) applyKlinesToChart();
    rebuildIndicators();
    try { syncChartVisibility(); } catch (e3) { /* noop */ }
    state.pendingApply = false;
  }
}

/* ---------- manajemen seri indikator ---------- */
  function addLine(opts, paneIdx) {
  if (chartMode !== 'lwc' || !chart) return null;
  try {
    if (v5Mode) return chart.addSeries(lwc.LineSeries, opts, paneIdx || 0);
    return (paneIdx || 0) === 0 ? chart.addLineSeries(opts) : null;
  } catch (e) { console.warn('addLine', e); return null; }
}

  function addHist(opts, paneIdx) {
  if (chartMode !== 'lwc' || !chart) return null;
  try {
    if (v5Mode) return chart.addSeries(lwc.HistogramSeries, opts, paneIdx || 0);
    return (paneIdx || 0) === 0 ? chart.addHistogramSeries(opts) : null;
  } catch (e) { console.warn('addHist', e); return null; }
}

  function removeIndicators() {
  if (chart && chartMode === 'lwc') {
    for (const k in indSeries) {
      const s = indSeries[k];
      if (!s) continue;
      try { chart.removeSeries(s); } catch (e) { /* noop */ }
    }
  }
  indSeries = {};
}

  function lineData(times, arr) {
  const out = [];
  if (!arr) return out;
  const n = Math.min(times.length, arr.length);
  for (let i = 0; i < n; i++) { const v = arr[i]; if (v != null && Number.isFinite(v)) out.push({ time: times[i], value: v }); }
  return out;
}

  function histData(times, arr) {
  const out = [];
  if (!arr) return out;
  const up = withAlpha(COL['--data-up'], 0.8), dn = withAlpha(COL['--data-down'], 0.8);
  const n = Math.min(times.length, arr.length);
  for (let i = 0; i < n; i++) { const v = arr[i]; if (v != null && Number.isFinite(v)) out.push({ time: times[i], value: v, color: v >= 0 ? up : dn }); }
  return out;
}

  function sizePanes() {
  if (!paneMode || !chart) return;
  try {
    const panes = chart.panes();
    if (!panes || panes.length < 2) return;
    const hostH = lwcHostEl.clientHeight || 0;
    if (hostH < 80) return;
    const ph = Math.round(clamp(hostH * 0.18, 48, hostH * 0.36));
    for (let i = 1; i < panes.length; i++) {
      try { panes[i].setHeight(ph); } catch (e) { /* noop */ }
    }
  } catch (e) { /* noop */ }
}

  function syncFallbackPanes() {
  const fp = state.chartType === 'footprint';
  const needRsi = !!state.ind.RSI && !paneMode;
  const needMacd = !!state.ind.MACD && !paneMode;
  fbRsiEl.hidden = !needRsi;
  fbMacdEl.hidden = !needMacd;
  for (let i = 0; i < cindPaneEls.length; i++) { if (cindPaneEls[i]) cindPaneEls[i].hidden = true; }
  let cnt = (needRsi ? 1 : 0) + (needMacd ? 1 : 0);
  if (!fp) {
    for (let i = 0; i < cindPanes.length; i++) {
      const p = cindPanes[i];
      const el = cindPaneEls[p.slot];
      if (el) { el.hidden = false; cnt++; }
    }
  }
  fallbackPanesEl.hidden = fp || cnt === 0;
  if (!fp && cnt > 0) fallbackPanesEl.style.height = Math.round(clamp(cnt * 18, 16, 56)) + '%';
  fbDirty = true;
  paneDirty = true;
}

  function rebuildIndicators() {
  removeIndicators();
  if (chartMode === 'lwc' && chart && indCache && indCache.len === state.klines.length) {
    const times = klTimes, d = indCache, I = state.ind, S = indSeries;
    const lb = { lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false };
    if (I.MA) {
      S.MA20 = addLine(Object.assign({}, lb, { color: COL['--accent-amber'], title: 'MA20' }), 0);
      if (S.MA20) S.MA20.setData(lineData(times, d.MA20));
      S.MA50 = addLine(Object.assign({}, lb, { color: COL['--accent-hot'], title: 'MA50' }), 0);
      if (S.MA50) S.MA50.setData(lineData(times, d.MA50));
    }
    if (I.EMA) {
      S.EMA12 = addLine(Object.assign({}, lb, { color: COL['--data-up'], title: 'EMA12' }), 0);
      if (S.EMA12) S.EMA12.setData(lineData(times, d.EMA12));
      S.EMA26 = addLine(Object.assign({}, lb, { color: COL['--data-down'], title: 'EMA26' }), 0);
      if (S.EMA26) S.EMA26.setData(lineData(times, d.EMA26));
    }
    if (I.BB && d.BB) {
      const bc = COL['--data-neutral'];
      S.BBup = addLine(Object.assign({}, lb, { color: bc, lineStyle: 2, title: 'BB' }), 0);
      if (S.BBup) S.BBup.setData(lineData(times, d.BB.upper));
      S.BBmid = addLine(Object.assign({}, lb, { color: bc, title: 'BB MID' }), 0);
      if (S.BBmid) S.BBmid.setData(lineData(times, d.BB.mid));
      S.BBlow = addLine(Object.assign({}, lb, { color: bc, lineStyle: 2, title: 'BB' }), 0);
      if (S.BBlow) S.BBlow.setData(lineData(times, d.BB.lower));
    }
    if (I.VWAP) {
      S.VWAP = addLine(Object.assign({}, lb, { color: COL['--accent-primary'], lineWidth: 2, title: 'VWAP' }), 0);
      if (S.VWAP) S.VWAP.setData(lineData(times, d.VWAP));
    }
    let pane = 1;
    if (I.RSI && paneMode) {
      S.RSI = addLine({
        color: COL['--accent-primary'], lineWidth: 1, lastValueVisible: true, priceLineVisible: false, crosshairMarkerVisible: false, title: 'RSI',
        priceFormat: { type: 'price', precision: 1, minMove: 0.1 },
        autoscaleInfoProvider: function () { return { priceRange: { minValue: 0, maxValue: 100 } }; },
      }, pane);
      if (S.RSI) {
        S.RSI.setData(lineData(times, d.RSI));
        try {
          S.RSI.createPriceLine({ price: 70, color: COL['--border-strong'], lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: '' });
          S.RSI.createPriceLine({ price: 30, color: COL['--border-strong'], lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: '' });
        } catch (e) { /* noop */ }
      }
      pane++;
    }
    if (I.MACD && paneMode) {
      S.MACDhist = addHist({ lastValueVisible: false, priceLineVisible: false, title: 'MACD' }, pane);
      if (S.MACDhist) S.MACDhist.setData(histData(times, d.MACD ? d.MACD.hist : null));
      S.MACD = addLine({ color: COL['--accent-primary'], lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, title: 'MACD' }, pane);
      if (S.MACD) S.MACD.setData(lineData(times, d.MACD ? d.MACD.macd : null));
      S.MACDsig = addLine({ color: COL['--accent-amber'], lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, title: 'SIG' }, pane);
      if (S.MACDsig) S.MACDsig.setData(lineData(times, d.MACD ? d.MACD.signal : null));
      pane++;
    }
    if (paneMode) sizePanes();
    // posisi pane bisa mengubah tinggi host efektif
    chartResizeDirty = true;
  }
  syncFallbackPanes();
  updateIndInfo();
  fbDirty = true;
}

  function updateIndicatorsLive() {
  if (chartMode !== 'lwc' || !chart || !indCache) return;
  if (indCache.len !== state.klines.length) { rebuildIndicators(); return; }
  const times = klTimes, d = indCache, S = indSeries, I = state.ind;
  const updLine = function (s, arr) {
    if (!s || !arr) return;
    for (let i = arr.length - 1; i >= 0; i--) {
      const v = arr[i];
      if (v != null && Number.isFinite(v)) { try { s.update({ time: times[i], value: v }); } catch (e) { /* noop */ } return; }
    }
  };
  if (I.MA) { updLine(S.MA20, d.MA20); updLine(S.MA50, d.MA50); }
  if (I.EMA) { updLine(S.EMA12, d.EMA12); updLine(S.EMA26, d.EMA26); }
  if (I.BB && d.BB) { updLine(S.BBup, d.BB.upper); updLine(S.BBmid, d.BB.mid); updLine(S.BBlow, d.BB.lower); }
  if (I.VWAP) updLine(S.VWAP, d.VWAP);
  if (I.RSI) updLine(S.RSI, d.RSI);
  if (I.MACD && d.MACD) {
    updLine(S.MACD, d.MACD.macd);
    updLine(S.MACDsig, d.MACD.signal);
    if (S.MACDhist && d.MACD.hist) {
      const a = d.MACD.hist;
      for (let i = a.length - 1; i >= 0; i--) {
        const v = a[i];
        if (v != null && Number.isFinite(v)) {
          try { S.MACDhist.update({ time: times[i], value: v, color: v >= 0 ? withAlpha(COL['--data-up'], 0.8) : withAlpha(COL['--data-down'], 0.8) }); } catch (e) { /* noop */ }
          break;
        }
      }
    }
  }
  updateIndInfo();
}

  function updateIndInfo() {
  const d = indCache;
  if (!d || !state.klines.length) { indInfoEl.textContent = state.klines.length ? cindSummary() : ''; return; }
  const c = getCoin(state.coin), I = state.ind, parts = [];
  const p = (v) => v == null ? '—' : fmtPrice(v, c.dec);
  if (I.MA) parts.push('MA20 ' + p(O.ind.lastValid(d.MA20)) + ' · MA50 ' + p(O.ind.lastValid(d.MA50)));
  if (I.EMA) parts.push('EMA12 ' + p(O.ind.lastValid(d.EMA12)) + ' · EMA26 ' + p(O.ind.lastValid(d.EMA26)));
  if (I.BB && d.BB) parts.push('BB ' + p(O.ind.lastValid(d.BB.lower)) + ' / ' + p(O.ind.lastValid(d.BB.mid)) + ' / ' + p(O.ind.lastValid(d.BB.upper)));
  if (I.VWAP) parts.push('VWAP ' + p(O.ind.lastValid(d.VWAP)));
  if (I.RSI) { const r = O.ind.lastValid(d.RSI); parts.push('RSI ' + (r == null ? '—' : r.toFixed(1))); }
  if (I.MACD && d.MACD) parts.push('MACD ' + O.ind.fmtInd(O.ind.lastValid(d.MACD.macd)) + ' · SIG ' + O.ind.fmtInd(O.ind.lastValid(d.MACD.signal)) + ' · HIST ' + O.ind.fmtInd(O.ind.lastValid(d.MACD.hist)));
  const cs = cindSummary();
  if (cs) parts.push(cs);
  indInfoEl.textContent = parts.join('   ');
}

/* ---------- FALLBACK CANVAS: chart utama + pane RSI/MACD ---------- */
  function fitCanvas(cv) {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(cv.clientWidth), hh = Math.round(cv.clientHeight);
  if (w < 2 || hh < 2) return null;
  const pw = Math.round(w * dpr), ph = Math.round(hh * dpr);
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, hh);
  return { ctx: ctx, w: w, h: hh };
}

  function fbWindow(w, padR, targetBar, arr) {
  const kl = arr || state.klines;
  const plotW = Math.max(10, w - padR);
  let n = Math.max(20, Math.floor(plotW / (targetBar || 7)));
  n = Math.min(n, kl.length);
  return { start: kl.length - n, n: Math.max(1, n), cw: plotW / Math.max(1, n) };
}

  function drawFbMain() {
  if (fbMainEl.hidden) return;
  const f = fitCanvas(fbMainEl);
  if (!f) return;
  const ctx = f.ctx, W = f.w, H = f.h;
  const kl = state.klines, d = indCache, I = state.ind, c = getCoin(state.coin);
  const ctype = state.chartType === 'footprint' ? 'candle' : state.chartType;
  const bars = chartBars(ctype);
  const overlayOK = isOverlayType(ctype);
  ctx.font = "9px 'JetBrains Mono', monospace";
  ctx.textBaseline = 'middle';
  if (!kl.length || !bars.length) {
    ctx.fillStyle = COL['--text-muted']; ctx.textAlign = 'center';
    ctx.fillText(state.klinesLoading ? 'Memuat data candle…' : 'Belum ada data candle', W / 2, H / 2);
    return;
  }
  const padR = 62, padT = 14, padB = 14;
  const win = fbWindow(W, padR, 7, bars);
  const start = win.start, cw = win.cw;
  const volH = Math.round((H - padT - padB) * 0.18);
  const priceTop = padT, priceBot = Math.max(priceTop + 20, H - padB - volH - 4);
  let lo = Infinity, hi = -Infinity;
  for (let i = start; i < bars.length; i++) { if (bars[i].low < lo) lo = bars[i].low; if (bars[i].high > hi) hi = bars[i].high; }
  const consider = function (arr) {
    if (!arr) return;
    for (let i = start; i < Math.min(bars.length, arr.length); i++) { const v = arr[i]; if (v != null && Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }
  };
  if (overlayOK) {
    if (I.MA) { consider(d && d.MA20); consider(d && d.MA50); }
    if (I.EMA) { consider(d && d.EMA12); consider(d && d.EMA26); }
    if (I.BB && d && d.BB) { consider(d.BB.upper); consider(d.BB.lower); }
    if (I.VWAP) consider(d && d.VWAP);
    const cvv = cindOverlayArrays();
    for (let i = 0; i < cvv.length; i++) consider(cvv[i]);
  }
  if (!(hi > lo)) hi = lo + 1;
  const padP = (hi - lo) * 0.06; lo -= padP; hi += padP;
  const yOf = function (p) { return priceTop + (hi - p) / (hi - lo) * (priceBot - priceTop); };
  const xOf = function (i) { return (i - start + 0.5) * cw; };
  ctx.textAlign = 'right';
  for (let g = 0; g <= 4; g++) {
    const p = hi - (hi - lo) * g / 4;
    const y = Math.round(yOf(p)) + 0.5;
    ctx.strokeStyle = withAlpha(COL['--border-subtle'], 0.35); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillStyle = COL['--text-muted'];
    ctx.fillText(fmtPrice(p, c.dec), W - 4, y);
  }
  ctx.strokeStyle = COL['--border-strong']; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(W - padR + 0.5, 0); ctx.lineTo(W - padR + 0.5, H); ctx.stroke();
  if (overlayOK && I.BB && d && d.BB) {
    const up = d.BB.upper, low = d.BB.lower;
    let first = -1, last = -1;
    for (let i = start; i < bars.length; i++) if (up[i] != null && low[i] != null) { if (first < 0) first = i; last = i; }
    if (first >= 0 && last > first) {
      ctx.beginPath();
      for (let i = first; i <= last; i++) { const x = xOf(i), y = yOf(up[i]); if (i === first) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      for (let i = last; i >= first; i--) ctx.lineTo(xOf(i), yOf(low[i]));
      ctx.closePath();
      ctx.fillStyle = withAlpha(COL['--data-neutral'], 0.12);
      ctx.fill();
    }
  }
  let vmax = 0;
  for (let i = start; i < bars.length; i++) if (bars[i].volume > vmax) vmax = bars[i].volume;
  const volTop = priceBot + 4, volBot = H - padB;
  if (vmax > 0) {
    const vbw = Math.max(1, cw * 0.62);
    for (let i = start; i < bars.length; i++) {
      const k = bars[i];
      const bh = Math.max(1, (k.volume / vmax) * (volBot - volTop));
      ctx.fillStyle = withAlpha(k.close >= k.open ? COL['--data-up'] : COL['--data-down'], 0.45);
      ctx.fillRect(xOf(i) - vbw / 2, volBot - bh, vbw, bh);
    }
  }
  const bw = Math.max(1, Math.min(13, cw * 0.66));
  if (ctype === 'line' || ctype === 'area') {
    ctx.beginPath();
    let st = false;
    for (let i = start; i < bars.length; i++) { const x = xOf(i), y = yOf(bars[i].close); if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y); }
    if (ctype === 'area' && st) {
      const gr = ctx.createLinearGradient(0, priceTop, 0, priceBot);
      gr.addColorStop(0, withAlpha(COL['--accent-primary'], 0.34));
      gr.addColorStop(1, withAlpha(COL['--accent-primary'], 0.03));
      ctx.save(); ctx.lineTo(xOf(bars.length - 1), priceBot); ctx.lineTo(xOf(start), priceBot); ctx.closePath();
      ctx.fillStyle = gr; ctx.fill(); ctx.restore();
      ctx.beginPath(); st = false;
      for (let i = start; i < bars.length; i++) { const x = xOf(i), y = yOf(bars[i].close); if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y); }
    }
    ctx.strokeStyle = COL['--accent-primary']; ctx.lineWidth = 2; ctx.stroke();
  } else if (ctype === 'bar') {
    for (let i = start; i < bars.length; i++) {
      const k = bars[i];
      const col = k.close >= k.open ? COL['--data-up'] : COL['--data-down'];
      const xi = Math.round(xOf(i)) + 0.5;
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xi, yOf(k.high)); ctx.lineTo(xi, yOf(k.low)); ctx.stroke();
      const yo = Math.round(yOf(k.open)) + 0.5, yc = Math.round(yOf(k.close)) + 0.5;
      const tl = xi - Math.max(1.5, bw * 0.42), tr = xi + Math.max(1.5, bw * 0.42);
      ctx.beginPath(); ctx.moveTo(tl, yo); ctx.lineTo(xi, yo); ctx.moveTo(xi, yc); ctx.lineTo(tr, yc); ctx.stroke();
    }
  } else {
    for (let i = start; i < bars.length; i++) {
      const k = bars[i];
      const col = k.close >= k.open ? COL['--data-up'] : COL['--data-down'];
      const x = xOf(i), xi = Math.round(x) + 0.5;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xi, yOf(k.high)); ctx.lineTo(xi, yOf(k.low)); ctx.stroke();
      const yo = yOf(k.open), yc = yOf(k.close);
      const top = Math.min(yo, yc), hgt = Math.max(1, Math.abs(yc - yo));
      ctx.fillRect(xi - bw / 2, top, bw, hgt);
    }
  }
  const strokeArr = function (arr, color, lw, dash) {
    if (!arr) return;
    ctx.strokeStyle = color; ctx.lineWidth = lw || 1; ctx.setLineDash(dash || []);
    ctx.beginPath();
    let started = false;
    for (let i = start; i < Math.min(bars.length, arr.length); i++) {
      const v = arr[i];
      if (v == null || !Number.isFinite(v)) { started = false; continue; }
      const x = xOf(i), y = yOf(v);
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.setLineDash([]);
  };
  if (overlayOK) {
    if (I.MA) { strokeArr(d && d.MA20, COL['--accent-amber'], 1.3); strokeArr(d && d.MA50, COL['--accent-hot'], 1.3); }
    if (I.EMA) { strokeArr(d && d.EMA12, COL['--data-up'], 1.3); strokeArr(d && d.EMA26, COL['--data-down'], 1.3); }
    if (I.BB && d && d.BB) { strokeArr(d.BB.upper, COL['--data-neutral'], 1, [4, 3]); strokeArr(d.BB.mid, COL['--data-neutral'], 1); strokeArr(d.BB.lower, COL['--data-neutral'], 1, [4, 3]); }
    if (I.VWAP) strokeArr(d && d.VWAP, COL['--accent-primary'], 2);
    drawCindOverlays(ctx, start, bars.length, xOf, yOf);
  }
  const lastK = bars[bars.length - 1];
  const lp = Number.isFinite(state.livePrice) ? state.livePrice : lastK.close;
  const lpy = Math.round(yOf(lp)) + 0.5;
  if (lpy > priceTop && lpy < priceBot) {
    const lc = lp >= lastK.open ? COL['--data-up'] : COL['--data-down'];
    ctx.strokeStyle = lc; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(0, lpy); ctx.lineTo(W - padR, lpy); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = lc; ctx.fillRect(W - padR, lpy - 8, padR, 16);
    ctx.fillStyle = COL['--bg-main']; ctx.textAlign = 'center';
    ctx.fillText(fmtPrice(lp, c.dec), W - padR / 2, lpy + 0.5);
  }
  ctx.textAlign = 'left'; ctx.fillStyle = COL['--text-muted'];
  ctx.fillText(c.sym + '/USDT · ' + state.tf + ' · ' + (state.klinesSource || '—') + ' · ' + kl.length + ' candle' + (ctype === 'renko' && renkoBrick > 0 ? ' · RENKO brick ' + fmtPrice(renkoBrick, c.dec) : ''), 6, 8);
}

  function drawFbPane(cv, kind) {
  if (cv.hidden) return;
  const f = fitCanvas(cv);
  if (!f) return;
  const ctx = f.ctx, W = f.w, H = f.h;
  const kl = state.klines, d = indCache;
  ctx.font = "9px 'JetBrains Mono', monospace"; ctx.textBaseline = 'middle';
  if (!kl.length || !d) {
    ctx.fillStyle = COL['--text-muted']; ctx.textAlign = 'center';
    ctx.fillText(kind.toUpperCase() + ' menunggu data candle…', W / 2, H / 2);
    return;
  }
  const padR = 62, padT = 12, padB = 6;
  const win = fbWindow(W, padR, 7);
  const start = win.start, cw = win.cw;
  const plotW = W - padR;
  const xOf = function (i) { return (i - start + 0.5) * cw; };
  ctx.strokeStyle = COL['--border-strong']; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(plotW + 0.5, 0); ctx.lineTo(plotW + 0.5, H); ctx.stroke();
  if (kind === 'rsi') {
    const top = padT, bot = H - padB;
    const yOf = function (v) { return top + (100 - v) / 100 * (bot - top); };
    ctx.fillStyle = withAlpha(COL['--data-neutral'], 0.1);
    ctx.fillRect(0, yOf(70), plotW, yOf(30) - yOf(70));
    ctx.setLineDash([4, 3]); ctx.strokeStyle = COL['--border-strong']; ctx.lineWidth = 1;
    for (const lv of [70, 30]) { const y = Math.round(yOf(lv)) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(plotW, y); ctx.stroke(); }
    ctx.setLineDash([]);
    const arr = d.RSI;
    ctx.strokeStyle = COL['--accent-primary']; ctx.lineWidth = 1.5;
    ctx.beginPath(); let st = false;
    for (let i = start; i < kl.length; i++) {
      const v = arr[i];
      if (v == null) { st = false; continue; }
      const x = xOf(i), y = yOf(v);
      if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.textAlign = 'right'; ctx.fillStyle = COL['--text-muted'];
    ctx.fillText('70', W - 4, yOf(70)); ctx.fillText('30', W - 4, yOf(30));
    const lv = O.ind.lastValid(arr);
    ctx.textAlign = 'left'; ctx.fillStyle = COL['--accent-primary']; ctx.font = "bold 9px 'JetBrains Mono', monospace";
    ctx.fillText('RSI 14', 6, 8);
    ctx.font = "9px 'JetBrains Mono', monospace";
    if (lv != null) { ctx.fillStyle = COL['--bg-elev']; ctx.fillRect(plotW, yOf(lv) - 7, padR, 14); ctx.fillStyle = COL['--accent-primary']; ctx.textAlign = 'right'; ctx.fillText(lv.toFixed(1), W - 4, yOf(lv)); }
  } else {
    const top = padT + 2, bot = H - padB;
    const mid = (top + bot) / 2;
    const m = d.MACD || {};
    let mx = 0;
    for (let i = start; i < kl.length; i++) {
      const a = Math.abs((m.hist && m.hist[i]) || 0), b = Math.abs((m.macd && m.macd[i]) || 0), c2 = Math.abs((m.signal && m.signal[i]) || 0);
      if (a > mx) mx = a; if (b > mx) mx = b; if (c2 > mx) mx = c2;
    }
    if (!(mx > 0)) mx = 1;
    const yOf = function (v) { return mid - (v / mx) * ((bot - top) / 2); };
    ctx.strokeStyle = COL['--border-strong']; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, Math.round(mid) + 0.5); ctx.lineTo(plotW, Math.round(mid) + 0.5); ctx.stroke();
    const hist = m.hist || [];
    const bw = Math.max(1, cw * 0.6);
    for (let i = start; i < kl.length; i++) {
      const v = hist[i];
      if (v == null) continue;
      const y = yOf(v);
      ctx.fillStyle = withAlpha(v >= 0 ? COL['--data-up'] : COL['--data-down'], 0.8);
      if (v >= 0) ctx.fillRect(xOf(i) - bw / 2, y, bw, Math.max(1, mid - y));
      else ctx.fillRect(xOf(i) - bw / 2, mid, bw, Math.max(1, y - mid));
    }
    const strokeArr = function (arr, color) {
      if (!arr) return;
      ctx.strokeStyle = color; ctx.lineWidth = 1.3; ctx.beginPath(); let st = false;
      for (let i = start; i < kl.length; i++) {
        const v = arr[i];
        if (v == null) { st = false; continue; }
        const x = xOf(i), y = yOf(v);
        if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    strokeArr(m.macd, COL['--accent-primary']);
    strokeArr(m.signal, COL['--accent-amber']);
    ctx.textAlign = 'left'; ctx.font = "bold 9px 'JetBrains Mono', monospace";
    ctx.fillStyle = COL['--accent-primary']; ctx.fillText('MACD 12,26,9', 6, 8);
    ctx.font = "9px 'JetBrains Mono', monospace"; ctx.fillStyle = COL['--text-muted'];
    ctx.fillText('HIST ' + O.ind.fmtInd(O.ind.lastValid(m.hist)), 92, 8);
    const lm = O.ind.lastValid(m.macd), ls = O.ind.lastValid(m.signal);
    ctx.textAlign = 'right';
    ctx.fillStyle = COL['--accent-primary']; ctx.fillText(O.ind.fmtInd(lm), W - 4, Math.max(top + 4, Math.min(bot - 4, yOf(lm || 0))));
    ctx.fillStyle = COL['--accent-amber']; ctx.fillText(O.ind.fmtInd(ls), W - 4, Math.max(top + 4, Math.min(bot - 4, yOf(ls || 0))) + 11);
  }
}

  function drawFallback() {
  if (fbMainEl.hidden && fallbackPanesEl.hidden) return;
  fbDirty = false;
  if (!fbMainEl.hidden) drawFbMain();
  if (!fbRsiEl.hidden) drawFbPane(fbRsiEl, 'rsi');
  if (!fbMacdEl.hidden) drawFbPane(fbMacdEl, 'macd');
  if (paneDirty) { paneDirty = false; try { drawCindPanes(); } catch (e) { /* noop */ } }
}

/* ---------- pemuatan klines: Binance → Bybit → OKX ---------- */
  function dedupeK(out) {
  out.sort((a, b) => a.time - b.time);
  const res = [];
  for (let i = 0; i < out.length; i++) {
    const k = out[i];
    if (res.length && res[res.length - 1].time === k.time) res[res.length - 1] = k; else res.push(k);
  }
  return res;
}

  function goodBar(k) { return k && Number.isFinite(k.time) && Number.isFinite(k.open) && Number.isFinite(k.high) && Number.isFinite(k.low) && Number.isFinite(k.close) && k.close > 0; }

  function parseBinanceKlines(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const k = arr[i];
    if (!Array.isArray(k) || k.length < 6) continue;
    const b = { time: Math.floor(+k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] || 0 };
    if (k.length > 9 && Number.isFinite(+k[9])) { b.takerBuy = Math.max(0, +k[9]); b.takerSell = Math.max(0, (+k[5] || 0) - (+k[9])); }
    if (goodBar(b)) out.push(b);
  }
  return dedupeK(out);
}

  function parseBybitKlines(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const k = list[i];
    if (!Array.isArray(k) || k.length < 6) continue;
    const b = { time: Math.floor(+k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] || 0 };
    if (goodBar(b)) out.push(b);
  }
  return dedupeK(out);
}

  function parseOkxKlines(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const k = arr[i];
    if (!Array.isArray(k) || k.length < 6) continue;
    const b = { time: Math.floor(+k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] || 0 };
    if (goodBar(b)) out.push(b);
  }
  return dedupeK(out);
}

  async function loadKlines() {
  const coin = getCoin(state.coin), tf = getTF(state.tf);
  const req = ++state.klinesReq;
  state.klinesLoading = true; state.klinesErr = '';
  state.klinesExhausted = false; state.klinesCap = false; state.klinesOlderLoading = false; state.klinesOlderAt = 0;
  if (state.loadAllBusy) state.loadAllBusy = false;
  state.loadAllMsg = ''; state.loadingOlderText = '';
  showChartMsg('Memuat candle ' + coin.sym + '/USDT ' + tf.label + '…', false);
  let data = [], src = '';
  try {
    const j = await fetchJSON('https://api.binance.com/api/v3/klines?symbol=' + coin.pair + '&interval=' + tf.binance + '&limit=1000', { timeout: 6000 });
    data = parseBinanceKlines(j);
    if (data.length) src = 'BINANCE';
  } catch (e) { data = []; }
  if (req !== state.klinesReq) return;
  if (!data.length) {
    try {
      const j = await fetchJSON('https://api.bybit.com/v5/market/kline?category=spot&symbol=' + coin.pair + '&interval=' + tf.bybit + '&limit=1000', { timeout: 6000 });
      data = parseBybitKlines(j && j.result && j.result.list);
      if (data.length) src = 'BYBIT';
    } catch (e) { data = []; }
  }
  if (req !== state.klinesReq) return;
  if (!data.length) {
    try {
      const j = await fetchJSON('https://www.okx.com/api/v5/market/candles?instId=' + coin.base + '-USDT&bar=' + tf.okx + '&limit=300', { timeout: 6000 });
      data = parseOkxKlines(j && j.data);
      if (data.length) src = 'OKX';
    } catch (e) { data = []; }
  }
  if (req !== state.klinesReq) return;
  state.klinesLoading = false;
  if (!data.length) {
    state.klinesErr = 'Data candle ' + coin.sym + '/USDT (' + tf.label + ') tidak tersedia dari Binance, Bybit, maupun OKX.';
    showChartMsg(state.klinesErr, true);
    fbDirty = true;
    try { paintHeader(); } catch (e) { /* noop */ }
    return;
  }
  state.klines = data; state.klinesSource = src; state.klinesProvider = src; state.klinesErr = '';
  hideChartMsg();
  applyKlinesToChart();
  if (state.pendingApply === true && chartReady === true) applyKlinesToChart();
  try { O.bus.emit('klines', { sym: state.coin, tf: state.tf, count: state.klines.length, source: state.klinesSource }); } catch (e) { /* noop */ }
  try { paintHeader(); } catch (e) { /* noop */ }
}

  function applyKlinesToChart() {
  const kl = state.klines, c = getCoin(state.coin);
  klTimes = new Array(kl.length);
  timeIndex.clear();
  for (let i = 0; i < kl.length; i++) { klTimes[i] = kl[i].time; timeIndex.set(kl[i].time, i); }
  let applied = false;
  if (chartMode === 'lwc' && chart && candleSeries) {
    try {
      setMainSeriesData();
      if (volSeries) volSeries.setData(kl.map(k => ({ time: k.time, value: k.volume, color: withAlpha(k.close >= k.open ? COL['--data-up'] : COL['--data-down'], 0.45) })));
      const saved = lastVisibleRange;
      if (saved && Number.isFinite(saved.from) && Number.isFinite(saved.to)) {
        try { chart.timeScale().setVisibleLogicalRange({ from: saved.from, to: saved.to }); } catch (e2) { chart.timeScale().fitContent(); lastVisibleRange = null; }
      } else {
        chart.timeScale().fitContent();
      }
      applied = true;
    } catch (e) { console.warn('applyKlinesToChart', e); }
  } else if (chartMode === 'canvas' && chartReady) {
    fbDirty = true;
    applied = true;
  }
  state.pendingApply = !applied;
  indCache = O.ind.computeIndicators(kl);
  indDirty = false; indLastCalc = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  rebuildIndicators();
  renderCinds();
  vpDirty = true;
  fbDirty = true;
  draw.dirty = true;
  try { if (typeof drawOnContextMaybeChanged === 'function') drawOnContextMaybeChanged(); } catch (e) { /* noop */ }
}

  function applyLivePrice() {
  if (replay.on) return;
  const kl = state.klines;
  if (!kl.length) return;
  const price = state.livePrice;
  const tf = getTF(state.tf);
  const last = kl[kl.length - 1];
  const nowSec = Math.floor(Date.now() / 1000);
  let newBar = false;
  if (nowSec >= last.time + tf.ms / 1000 && Math.abs(price - last.close) > 0) {
    const t = last.time + tf.ms / 1000;
    const nb = { time: t, open: last.close, high: Math.max(last.close, price), low: Math.min(last.close, price), close: price, volume: 0 };
    kl.push(nb); klTimes.push(t); timeIndex.set(t, kl.length - 1);
    newBar = true;
    if (kl.length > 800) {
      kl.shift(); klTimes.shift(); timeIndex.clear();
      for (let i = 0; i < kl.length; i++) timeIndex.set(kl[i].time, i);
    }
  } else {
    last.close = price;
    if (price > last.high) last.high = price;
    if (price < last.low) last.low = price;
  }
  if (chartMode === 'lwc' && chart && candleSeries) {
    try {
      updateMainSeriesLive(last);
      if (newBar && volSeries) volSeries.update({ time: last.time, value: last.volume, color: withAlpha(last.close >= last.open ? COL['--data-up'] : COL['--data-down'], 0.45) });
    } catch (e) { /* noop */ }
  }
  indDirty = true;
  cindDirty = true;
  vpDirty = true;
  fbDirty = true;
}

  function recomputeIndicators() {
  const kl = state.klines;
  if (!kl.length) return;
  indCache = O.ind.computeIndicators(kl);
  indDirty = false;
  indLastCalc = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (chartMode === 'lwc') updateIndicatorsLive();
  fbDirty = true;
}

  function flashPrice(dir) {
  chartPriceEl.classList.remove('flash-up', 'flash-down');
  void chartPriceEl.offsetWidth;
  priceFlashCls = dir > 0 ? 'flash-up' : 'flash-down';
  chartPriceEl.classList.add(priceFlashCls);
  if (priceFlashTimer) clearTimeout(priceFlashTimer);
  priceFlashTimer = setTimeout(function () { try { chartPriceEl.classList.remove('flash-up', 'flash-down'); } catch (e) { /* noop */ } priceFlashCls = ''; priceFlashTimer = 0; }, 320);
}

  function paintHeader() {
  const c = getCoin(state.coin);
  const symTxt = c.sym + '/USDT';
  if (chartSymbolEl.textContent !== symTxt) chartSymbolEl.textContent = symTxt;
  let price = state.livePrice, chg = state.change24;
  if (replay.on && state.klines.length) {
    const rkl = state.klines, rlast = rkl[rkl.length - 1];
    price = rlast.close; chg = rkl.length > 1 ? (rlast.close / rkl[0].open - 1) * 100 : 0;
  }
  let priceTxt = '', pCls = 'flat';
  if (Number.isFinite(price)) {
    priceTxt = fmtPrice(price, c.dec);
    pCls = dirClass(chg);
    if (lastPriceCoin === c.sym && Number.isFinite(lastShownPrice) && price !== lastShownPrice) flashPrice(price > lastShownPrice ? 1 : -1);
    lastPriceCoin = c.sym; lastShownPrice = price;
  } else if (lastPriceCoin !== c.sym) {
    priceTxt = '—'; pCls = 'flat';
  } else {
    priceTxt = chartPriceEl.textContent;
    pCls = chartPriceEl.style.color === COL['--data-up'] ? 'up' : chartPriceEl.style.color === COL['--data-down'] ? 'down' : 'flat';
  }
  if (chartPriceEl.textContent !== priceTxt) chartPriceEl.textContent = priceTxt;
  const col = pCls === 'up' ? COL['--data-up'] : pCls === 'down' ? COL['--data-down'] : COL['--text-primary'];
  if (chartPriceEl.style.color !== col) chartPriceEl.style.color = pCls === 'flat' ? COL['--text-primary'] : col;
  let chTxt = '', chCls = 'flat';
  if (Number.isFinite(chg) && Number.isFinite(price)) {
    chTxt = (chg > 0 ? '▲ ' : chg < 0 ? '▼ ' : '') + fmtPct(chg);
    chCls = dirClass(chg);
  }
  if (chartChangeEl.textContent !== chTxt) chartChangeEl.textContent = chTxt;
  const chWant = 'num ' + chCls;
  if (chartChangeEl.className !== chWant) chartChangeEl.className = chWant;
  let meta = (state.klinesSource || '—') + ' · ' + state.tf + ' · ' + state.klines.length.toLocaleString('id-ID') + ' candle';
  if (state.chartType === 'renko' && renkoBrick > 0) meta += ' · RENKO brick ' + fmtPrice(renkoBrick, c.dec);
  else if (state.chartType && state.chartType !== 'candle' && TYPE_LABEL[state.chartType]) meta += ' · ' + TYPE_LABEL[state.chartType];
  if (replay.on) meta = 'REPLAY' + (state.replayLabel ? ' · ' + state.replayLabel : '') + ' · ' + state.tf + ' · ' + state.klines.length.toLocaleString('id-ID') + ' candle';
  else if (state.loadAllBusy && state.loadAllMsg) meta = state.loadAllMsg + ' · ' + state.tf;
  else if (state.loadingOlderText) meta += ' · ' + state.loadingOlderText;
  else if (state.klinesCap) meta += ' · Batas data tercapai';
  else if (state.klinesExhausted) meta += ' · Data historis habis';
  if (chartMetaEl.textContent !== meta) chartMetaEl.textContent = meta;
}

  function switchCoin(sym) {
  const c = getCoin(sym);
  if (c.sym === state.coin) return;
  if (replay.on) exitReplay(true);
  state.coin = c.sym;
  lastVisibleRange = null;
  state.livePrice = NaN; state.prevPrice = NaN; state.change24 = NaN; state.high24 = 0; state.low24 = 0; state.vol24 = 0;
  lastShownPrice = NaN; lastPriceCoin = '';
  state.klines = []; klTimes = []; timeIndex.clear(); indCache = null; indDirty = false; state.klinesSource = '';
  state.klinesOlderLoading = false; state.klinesExhausted = false; state.klinesCap = false;
  state.loadAllBusy = false; state.loadAllMsg = ''; state.loadingOlderText = '';
  if (chartMode === 'lwc' && chart) {
    removeIndicators();
    removeCindSeries();
    try { if (candleSeries) candleSeries.setData([]); if (volSeries) volSeries.setData([]); } catch (e) { /* noop */ }
  }
  fpResetMain();
  vpDirty = true; cindDirty = true;
  chartTipEl.style.display = 'none';
  lastDrawnSeq = -1; depthCopiedSeq = -1; bookDirty = true; state.depthView = null;
  providerShown = ''; state.provider = ''; providerEl.textContent = '—'; state.lastMsgAt = 0; lastConnMs = -1;
  try { if (worker) worker.postMessage({ type: 'coin', coin: c.sym }); } catch (e) { /* noop */ }
  try { syncChartVisibility(); updateChartNotice(); } catch (e) { /* noop */ }
  paintHeader(); updateIndInfo();
  try { loadKlines(); } catch (e) { console.warn(e); }
  try { loadFundamental(); } catch (e) { console.warn(e); }
  try { loadFunding(); } catch (e) { console.warn(e); }
  O.bus.emit('coin-change', { sym: c.sym });
}

  function isOverlayType(t) { return t === 'candle' || t === 'bar' || t === 'line' || t === 'area' || t === 'ha'; }

  function baseChartType(t) { return t === 'line' ? 'line' : t === 'area' ? 'area' : t === 'bar' ? 'bar' : 'candle'; }

  function seriesOptsFor(bt) {
  const c = getCoin(state.coin);
  const pf = { type: 'price', precision: c.dec, minMove: 1 / Math.pow(10, c.dec) };
  const common = { priceFormat: pf, lastValueVisible: true, priceLineVisible: true, crosshairMarkerVisible: bt === 'line' || bt === 'area' };
  if (bt === 'line') return Object.assign({ color: COL['--accent-primary'], lineWidth: 2 }, common);
  if (bt === 'area') return Object.assign({ lineColor: COL['--accent-primary'], topColor: withAlpha(COL['--accent-primary'], 0.34), bottomColor: withAlpha(COL['--accent-primary'], 0.03), lineWidth: 2 }, common);
  if (bt === 'bar') return Object.assign({ upColor: COL['--data-up'], downColor: COL['--data-down'], thinBars: false }, common);
  return Object.assign({ upColor: COL['--data-up'], downColor: COL['--data-down'], wickUpColor: COL['--data-up'], wickDownColor: COL['--data-down'], borderVisible: false }, common);
}

  function createMainSeries(bt) {
  if (chartMode !== 'lwc' || !chart || !lwc) { mainSeries = null; candleSeries = null; return null; }
  try {
    let s = null;
    if (v5Mode) {
      const cls = bt === 'line' ? lwc.LineSeries : bt === 'area' ? lwc.AreaSeries : bt === 'bar' ? lwc.BarSeries : lwc.CandlestickSeries;
      s = chart.addSeries(cls, seriesOptsFor(bt), 0);
    } else if (bt === 'line') s = chart.addLineSeries(seriesOptsFor(bt));
    else if (bt === 'area') s = chart.addAreaSeries(seriesOptsFor(bt));
    else if (bt === 'bar') s = chart.addBarSeries(seriesOptsFor(bt));
    else s = chart.addCandlestickSeries(seriesOptsFor(bt));
    mainSeries = s; candleSeries = s; curSeriesBase = bt;
    return s;
  } catch (e) { console.warn('createMainSeries', e); mainSeries = null; candleSeries = null; return null; }
}

  function replaceMainSeries(bt) {
  if (chartMode !== 'lwc' || !chart) return;
  const r = getVisibleRangeSafe();
  try { if (mainSeries) chart.removeSeries(mainSeries); } catch (e) { /* noop */ }
  mainSeries = null; candleSeries = null;
  createMainSeries(bt);
  setMainSeriesData();
  if (r) { try { chart.timeScale().setVisibleLogicalRange(r); lastVisibleRange = r; } catch (e) { /* noop */ } }
}

  function setMainSeriesData() {
  if (!mainSeries || !chart) return;
  const c = getCoin(state.coin);
  try { mainSeries.applyOptions({ priceFormat: { type: 'price', precision: c.dec, minMove: 1 / Math.pow(10, c.dec) } }); } catch (e) { /* noop */ }
  const t = state.chartType === 'footprint' ? 'candle' : state.chartType;
  const bars = chartBars(t);
  if (curSeriesBase === 'line' || curSeriesBase === 'area') mainSeries.setData(bars.map(k => ({ time: k.time, value: k.close })));
  else mainSeries.setData(bars.map(k => ({ time: k.time, open: k.open, high: k.high, low: k.low, close: k.close })));
}

  function chartBars(type) {
  if (type === 'ha') return haBars();
  if (type === 'renko') return renkoBars();
  return state.klines;
}

  function haBars() {
  const kl = state.klines, out = new Array(kl.length);
  let po = null, pc = null;
  for (let i = 0; i < kl.length; i++) {
    const k = kl[i];
    const hc = (k.open + k.high + k.low + k.close) / 4;
    const ho = po == null ? k.open : (po + pc) / 2;
    out[i] = { time: k.time, open: ho, high: Math.max(k.high, ho, hc), low: Math.min(k.low, ho, hc), close: hc, volume: k.volume };
    po = ho; pc = hc;
  }
  return out;
}

  function renkoBars() {
  const kl = state.klines; renkoBrick = 0;
  if (kl.length < 2) return kl;
  const atr = O.ind.calcATR(kl, 14);
  const from = Math.max(0, kl.length - 100);
  let s = 0, cnt = 0;
  for (let i = from; i < kl.length; i++) if (atr[i] != null && Number.isFinite(atr[i])) { s += atr[i]; cnt++; }
  const raw = cnt ? s / cnt : (kl[kl.length - 1].high - kl[kl.length - 1].low);
  const c = getCoin(state.coin);
  const tick = 1 / Math.pow(10, c.dec);
  let bs = Math.round(raw / tick) * tick;
  if (!(bs > 0)) bs = Math.max(tick * 10, raw || tick * 10);
  renkoBrick = bs;
  const out = [];
  let prev = kl[0].close, lastT = kl[0].time - 1;
  const pushBrick = function (open, close, k) {
    const t = Math.max(lastT + 1, k.time); lastT = t;
    out.push({ time: t, open: open, high: Math.max(open, close), low: Math.min(open, close), close: close, volume: 0 });
  };
  for (let i = 1; i < kl.length; i++) {
    const k = kl[i];
    let guard = 0;
    while (guard++ < 240) {
      if (k.high >= prev + bs) { const o = prev; prev = o + bs; pushBrick(o, prev, k); }
      else if (k.low <= prev - bs) { const o = prev; prev = o - bs; pushBrick(o, prev, k); }
      else break;
    }
  }
  return out.length ? out : kl;
}

  function updateMainSeriesLive(last) {
  if (!mainSeries || !chart) return;
  const t = state.chartType;
  if (t === 'renko' || t === 'ha') return;
  if (t === 'line' || t === 'area') mainSeries.update({ time: last.time, value: last.close });
  else mainSeries.update({ time: last.time, open: last.open, high: last.high, low: last.low, close: last.close });
}

  function getVisibleRangeSafe() {
  if (chartMode === 'lwc' && chart) {
    try { const r = chart.timeScale().getVisibleLogicalRange(); if (r) return { from: r.from, to: r.to }; } catch (e) { /* noop */ }
  }
  return lastVisibleRange ? { from: lastVisibleRange.from, to: lastVisibleRange.to } : null;
}

  function buildTypeControls() {
  typeGroupEl.textContent = '';
  for (const td of TYPE_DEFS) {
    const b = h('button', 'type-chip', td.label);
    b.type = 'button';
    b.title = 'Tipe chart: ' + td.label;
    (function (key) { b.addEventListener('click', function () { setChartType(key); }); })(td.key);
    typeGroupEl.appendChild(b);
    typeBtns[td.key] = b;
  }
  chartActionsEl.textContent = '';
  const mk = function (id, label, title, fn) {
    const b = h('button', 'act-btn', label);
    b.type = 'button'; b.id = id; b.title = title;
    b.addEventListener('click', fn);
    chartActionsEl.appendChild(b);
    return b;
  };
  mk('btn-cind', 'INDIKATOR ▾', 'Kelola indikator & pengaturan', function () { openIndicatorManager(); });
  dwBtn = mk('btn-dw', 'DATA WINDOW', 'Tampilkan/sembunyikan data window di chart', function () { toggleDataWindow(); });
  const al = mk('btn-alert', 'ALERT', 'Buat & kelola alert harga (hanya saat tab terbuka)', function () { openAlertModal(); });
  al.classList.add('pro-only');
  const pp = mk('btn-paper', 'PAPER', 'Panel paper trading — SIMULASI, bukan order nyata', function () { togglePaper(); });
  pp.classList.add('pro-only');
  replayBtn = mk('btn-replay', 'REPLAY', 'Bar Replay — putar ulang candle historis satu per satu', function () { toggleReplay(); });
  replayBtn.classList.add('pro-only');
  dwBtn.classList.toggle('active', dwOn);
  syncTypeChips();
}

  function syncTypeChips() {
  for (const td of TYPE_DEFS) {
    const b = typeBtns[td.key]; if (!b) continue;
    const on = td.key === 'vp' ? vpOn : td.key === state.chartType;
    b.classList.toggle('active', on);
  }
  if (dwBtn) dwBtn.classList.toggle('active', dwOn);
  const pb = document.getElementById('btn-paper');
  if (pb) pb.classList.toggle('active', state.paperOpen);
}

  function anyOverlayActive() {
  if (state.ind.MA || state.ind.EMA || state.ind.BB || state.ind.VWAP) return true;
  for (const c of cinds) if (cindIsOverlay(c.type) && cindVisible(c)) return true;
  return false;
}

  function updateChartNotice() {
  let msg = '';
  const t = state.chartType;
  if ((t === 'renko' || t === 'footprint') && anyOverlayActive()) msg = 'Indikator overlay tidak tersedia untuk tipe ini.';
  if (t === 'renko' && renkoBrick > 0) msg = (msg ? msg + ' ' : '') + 'RENKO brick = ' + fmtPrice(renkoBrick, getCoin(state.coin).dec) + ' (ATR14, rata-rata 100 candle).';
  if (msg !== chartNoticeEl.textContent) chartNoticeEl.textContent = msg;
  chartNoticeEl.hidden = !msg;
}

  function syncChartVisibility() {
  const fp = state.chartType === 'footprint';
  fpWrapEl.classList.toggle('on', fp);
  vpCanvasEl.classList.toggle('on', vpOn && !fp);
  vpBadgeEl.classList.toggle('on', vpOn && !fp);
  if (fp) {
    lwcHostEl.style.display = 'none';
    fbMainEl.hidden = true;
    fallbackPanesEl.hidden = true;
    if (worker) { try { worker.postMessage({ type: 'fp', on: true, tfMs: getTF(state.tf).ms }); } catch (e) { /* noop */ } }
    if (!fpEnteredAt) fpEnteredAt = Date.now();
    fpDirty = true;
  } else {
    lwcHostEl.style.display = chartMode === 'lwc' ? '' : 'none';
    fbMainEl.hidden = chartMode === 'lwc';
    if (worker) { try { worker.postMessage({ type: 'fp', on: false }); } catch (e) { /* noop */ } }
    fpEnteredAt = 0;
    syncFallbackPanes();
  }
  lastChartW = 0; lastChartH = 0; chartResizeDirty = true; fbDirty = true; vpResizeDirty = true;
  draw.dirty = true; drawDirtySoon();
}

  function setChartType(type) {
  if (type === 'vp') { toggleVolumeProfile(); return; }
  if (CHART_TYPE_KEYS.indexOf(type) < 0 || type === state.chartType) return;
  const prev = state.chartType;
  state.chartType = type;
  lsSet('odyssey.chartType', type);
  if (chartMode === 'lwc' && chart) {
    if (type === 'footprint') {
      if (curSeriesBase !== 'candle') replaceMainSeries('candle');
      setMainSeriesData();
    } else {
      const bt = baseChartType(type);
      if (bt !== curSeriesBase) replaceMainSeries(bt);
      else setMainSeriesData();
    }
  }
  if (prev === 'footprint' && type !== 'footprint') { fpDirty = false; }
  syncTypeChips();
  syncChartVisibility();
  updateChartNotice();
  renderCinds();
  vpDirty = true; fbDirty = true;
  draw.dirty = true; drawDirtySoon();
  O.bus.emit('charttype-change', { type: type });
  try { paintHeader(); } catch (e) { /* noop */ }
}

  function toggleVolumeProfile(force) {
  vpOn = force == null ? !vpOn : !!force;
  lsSet('odyssey.vp', vpOn);
  const show = vpOn && state.chartType !== 'footprint';
  vpCanvasEl.classList.toggle('on', show);
  vpBadgeEl.classList.toggle('on', show);
  syncTypeChips();
  vpDirty = true; vpResizeDirty = true;
  if (vpOn) setBanner('Volume Profile aktif — POC, VAH, dan VAL dihitung dari candle yang terlihat.');
}

  function computeVolumeProfile() {
  const kl = state.klines; if (kl.length < 2) return null;
  let from = Math.max(0, kl.length - 300), to = kl.length;
  if (chartMode === 'lwc' && chart && chart.timeScale().getVisibleRange) {
    try {
      const vr = chart.timeScale().getVisibleRange();
      if (vr && vr.from != null && vr.to != null) {
        const a = timeIndex.get(vr.from), b = timeIndex.get(vr.to);
        if (a != null && b != null && b > a) { from = a; to = b + 1; }
      }
    } catch (e) { /* noop */ }
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = from; i < to; i++) { const k = kl[i]; if (k.low < lo) lo = k.low; if (k.high > hi) hi = k.high; }
  if (!(hi > lo)) return null;
  const nb = 48, step = (hi - lo) / nb;
  const vol = new Float64Array(nb);
  for (let i = from; i < to; i++) {
    const k = kl[i];
    const tp = (k.high + k.low + k.close) / 3;
    let bi = Math.floor((tp - lo) / step); if (bi < 0) bi = 0; if (bi >= nb) bi = nb - 1;
    vol[bi] += k.volume || 0;
  }
  let tot = 0, poc = 0;
  for (let i = 0; i < nb; i++) { tot += vol[i]; if (vol[i] > vol[poc]) poc = i; }
  if (!(tot > 0)) return null;
  let acc = vol[poc], up = poc, dn = poc;
  while (acc < tot * 0.7 && (up < nb - 1 || dn > 0)) {
    const vu = up < nb - 1 ? vol[up + 1] : -1, vd = dn > 0 ? vol[dn - 1] : -1;
    if (vu >= vd) { up++; acc += Math.max(0, vu); } else { dn--; acc += Math.max(0, vd); }
  }
  return { lo: lo, hi: hi, nb: nb, step: step, vol: vol, poc: poc, vah: up, val: dn, tot: tot, from: from, to: to };
}

  function drawVolumeProfile() {
  vpDirty = false; vpResizeDirty = false;
  if (!vpOn || state.chartType === 'footprint') return;
  const dpr = window.devicePixelRatio || 1;
  const W = chartContainerEl.clientWidth, H = chartContainerEl.clientHeight;
  if (W < 10 || H < 10) return;
  const panesH = (!fallbackPanesEl.hidden && state.chartType !== 'footprint') ? fallbackPanesEl.offsetHeight : 0;
  const plotH = Math.max(40, H - panesH);
  const pw = Math.round(W * dpr), ph = Math.round(plotH * dpr);
  if (vpCanvasEl.width !== pw || vpCanvasEl.height !== ph) { vpCanvasEl.width = pw; vpCanvasEl.height = ph; }
  if (vpCanvasEl.style.height !== plotH + 'px') vpCanvasEl.style.height = plotH + 'px';
  const ctx = vpCanvasEl.getContext('2d'); if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, plotH);
  const vp = computeVolumeProfile();
  if (!vp) return;
  const c = getCoin(state.coin);
  const padT = 16, padB = 14, axisW = 62;
  const xRight = W - axisW - 4;
  const profW = Math.max(40, Math.min(W * 0.18, 150));
  const plotTop = padT, plotBot = plotH - padB;
  const yOf = function (p) { return plotTop + (vp.hi - p) / (vp.hi - vp.lo) * (plotBot - plotTop); };
  let vmax = 0; for (let i = 0; i < vp.nb; i++) if (vp.vol[i] > vmax) vmax = vp.vol[i];
  if (!(vmax > 0)) return;
  const rowH = (plotBot - plotTop) / vp.nb;
  for (let i = 0; i < vp.nb; i++) {
    const v = vp.vol[i]; if (v <= 0) continue;
    const w = Math.max(1, (v / vmax) * profW);
    const y = plotBot - (i + 1) * rowH;
    const inVA = i >= vp.val && i <= vp.vah;
    ctx.fillStyle = i === vp.poc ? withAlpha(COL['--accent-primary'], 0.45) : withAlpha(COL['--accent-amber'], inVA ? 0.24 : 0.12);
    ctx.fillRect(xRight - w, y + 0.5, w, Math.max(1, rowH - 1));
  }
  const yPoc = yOf(vp.lo + (vp.poc + 0.5) * vp.step);
  const yVah = yOf(vp.lo + (vp.vah + 1) * vp.step);
  const yVal = yOf(vp.lo + vp.val * vp.step);
  ctx.lineWidth = 1;
  ctx.strokeStyle = COL['--accent-primary']; ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(0, Math.round(yPoc) + 0.5); ctx.lineTo(xRight, Math.round(yPoc) + 0.5); ctx.stroke();
  ctx.font = "700 9px 'JetBrains Mono', monospace"; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL['--accent-primary']; ctx.textAlign = 'left';
  ctx.fillText('POC ' + fmtPrice(vp.lo + (vp.poc + 0.5) * vp.step, c.dec), 4, yPoc - 7);
  ctx.strokeStyle = COL['--accent-amber']; ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(0, Math.round(yVah) + 0.5); ctx.lineTo(xRight, Math.round(yVah) + 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, Math.round(yVal) + 0.5); ctx.lineTo(xRight, Math.round(yVal) + 0.5); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COL['--accent-amber']; ctx.textAlign = 'left';
  ctx.fillText('VAH ' + fmtPrice(vp.lo + (vp.vah + 1) * vp.step, c.dec), 4, yVah - 4);
  ctx.fillText('VAL ' + fmtPrice(vp.lo + vp.val * vp.step, c.dec), 4, yVal + 8);
}

  function toggleDataWindow(force) {
  dwOn = force == null ? !dwOn : !!force;
  lsSet('odyssey.dataWindow', dwOn);
  dataWindowEl.classList.toggle('on', dwOn);
  if (dwBtn) dwBtn.classList.toggle('active', dwOn);
  if (dwOn && lastDwIdx != null) dwShow(lastDwIdx, null);
}

  function dwShow(idx, bar) {
  if (!dwOn) return;
  if (idx == null && !bar) return;
  lastDwIdx = idx;
  const c = getCoin(state.coin);
  const k = bar || (idx != null ? state.klines[idx] : null);
  dataWindowEl.textContent = '';
  dataWindowEl.appendChild(h('div', 'dw-title', c.sym + '/USDT · ' + state.tf + (idx != null ? ' · #' + idx : '')));
  if (!k) { dataWindowEl.appendChild(h('div', 'dw-row', '—')); return; }
  const add = function (label, val, cls) {
    const row = h('div', 'dw-row');
    row.appendChild(h('span', '', label));
    row.appendChild(h('b', cls || '', val));
    dataWindowEl.appendChild(row);
  };
  add('O', fmtPrice(k.open, c.dec));
  add('H', fmtPrice(k.high, c.dec));
  add('L', fmtPrice(k.low, c.dec));
  add('C', fmtPrice(k.close, c.dec));
  add('V', k.volume != null ? fmtAmt(k.volume) : '—');
  const d = indCache, I = state.ind;
  if (idx != null && d && d.len === state.klines.length) {
    const g = function (arr) { return arr && arr[idx] != null && Number.isFinite(arr[idx]) ? fmtPrice(arr[idx], c.dec) : '—'; };
    if (I.MA) { add('MA(20)', g(d.MA20)); add('MA(50)', g(d.MA50)); }
    if (I.EMA) { add('EMA(12)', g(d.EMA12)); add('EMA(26)', g(d.EMA26)); }
    if (I.BB && d.BB) { add('BB UP', g(d.BB.upper)); add('BB MID', g(d.BB.mid)); add('BB LOW', g(d.BB.lower)); }
    if (I.VWAP) add('VWAP', g(d.VWAP));
    if (I.RSI) add('RSI(14)', d.RSI && d.RSI[idx] != null ? d.RSI[idx].toFixed(2) : '—');
    if (I.MACD && d.MACD) add('MACD', O.ind.fmtInd(d.MACD.macd[idx]) + ' / ' + O.ind.fmtInd(d.MACD.signal[idx]) + ' / ' + O.ind.fmtInd(d.MACD.hist[idx]));
  }
  if (idx != null) addCindDwRows(add, idx, c.dec);
}

  function updateHeaderNotice() {
  try { paintHeader(); } catch (e) { /* noop */ }
  try { if (allBtn) allBtn.classList.toggle('active', !!state.loadAllBusy || !!state.klinesCap); } catch (e2) { /* noop */ }
}

  function scheduleOlderLoad() {
  if (replay.on) return;
  if (state.loadAllBusy || state.klinesOlderLoading || state.klinesExhausted || state.klinesCap) return;
  if (state.klines.length >= MAX_KLINES) { state.klinesCap = true; updateHeaderNotice(); return; }
  if (olderThrottleTimer) return;
  const wait = Math.max(0, 800 - (Date.now() - (state.klinesOlderAt || 0)));
  olderThrottleTimer = setTimeout(function () { olderThrottleTimer = null; try { loadOlder(); } catch (e) { /* noop */ } }, wait);
}

  async function fetchOlderKlines(prov, coin, tf, oldest) {
  let data = [];
  if (prov === 'BINANCE') {
    const j = await fetchJSON('https://api.binance.com/api/v3/klines?symbol=' + coin.pair + '&interval=' + tf.binance + '&limit=1000&endTime=' + ((oldest - 1) * 1000), { timeout: 7000 });
    data = parseBinanceKlines(j);
  } else if (prov === 'BYBIT') {
    const j = await fetchJSON('https://api.bybit.com/v5/market/kline?category=spot&symbol=' + coin.pair + '&interval=' + tf.bybit + '&limit=1000&end=' + ((oldest - 1) * 1000), { timeout: 7000 });
    data = parseBybitKlines(j && j.result && j.result.list);
  } else {
    let j = await fetchJSON('https://www.okx.com/api/v5/market/candles?instId=' + coin.base + '-USDT&bar=' + tf.okx + '&limit=300&after=' + (oldest * 1000), { timeout: 7000 });
    data = parseOkxKlines(j && j.data);
    data = data.filter(function (k) { return k && k.time < oldest; });
    if (!data.length) {
      // jendela /market/candles OKX terbatas (~12 hari utk 15m) -> lanjut ke history-candles (maks 100/req)
      j = await fetchJSON('https://www.okx.com/api/v5/market/history-candles?instId=' + coin.base + '-USDT&bar=' + tf.okx + '&limit=100&after=' + (oldest * 1000), { timeout: 7000 });
      data = parseOkxKlines(j && j.data);
    }
  }
  const out = [];
  for (let i = 0; i < data.length; i++) if (data[i] && data[i].time < oldest) out.push(data[i]);
  return out;
}

  async function loadOlder() {
  if (state.klinesOlderLoading || state.klinesLoading) return 0;
  const kl = state.klines; if (!kl.length) return 0;
  if (kl.length >= MAX_KLINES) { state.klinesCap = true; updateHeaderNotice(); return 0; }
  const coin = getCoin(state.coin), tf = getTF(state.tf);
  const oldest = kl[0].time;
  const req = state.klinesReq;
  state.klinesOlderLoading = true; state.klinesOlderAt = Date.now();
  state.loadingOlderText = 'Memuat data lama…';
  updateHeaderNotice();
  let added = 0;
  try {
    const pref = state.klinesProvider || 'OKX';
    const order = [pref, 'BINANCE', 'BYBIT', 'OKX'];
    const tried = {};
    let data = [];
    for (let oi = 0; oi < order.length; oi++) {
      const prov = order[oi];
      if (tried[prov]) continue;
      tried[prov] = true;
      try { data = await fetchOlderKlines(prov, coin, tf, oldest); } catch (e) { data = []; }
      if (req !== state.klinesReq) return 0;
      if (data.length) { state.klinesProvider = prov; break; }
    }
    if (data.length) {
      const cur = state.klines;
      const curFirst = cur[0].time;
      const older = data.filter(function (k) { return k.time < curFirst; });
      if (older.length) {
        const before = getVisibleRangeSafe();
        const merged = older.concat(cur);
        const overflow = Math.max(0, merged.length - MAX_KLINES);
        const trimmed = overflow ? merged.slice(overflow) : merged;
        if (overflow) state.klinesCap = true;
        const shift = trimmed.length - cur.length;
        state.klines = trimmed;
        klTimes = new Array(trimmed.length);
        timeIndex.clear();
        for (let i = 0; i < trimmed.length; i++) { klTimes[i] = trimmed[i].time; timeIndex.set(trimmed[i].time, i); }
        if (chartMode === 'lwc' && chart && mainSeries) {
          try {
            setMainSeriesData();
            if (volSeries) volSeries.setData(trimmed.map(function (k) { return { time: k.time, value: k.volume, color: withAlpha(k.close >= k.open ? COL['--data-up'] : COL['--data-down'], 0.45) }; }));
            if (before && shift > 0) {
              const nr = { from: before.from + shift, to: before.to + shift };
              chart.timeScale().setVisibleLogicalRange(nr);
              lastVisibleRange = nr;
            }
          } catch (e) { console.warn('prepend chart', e); }
        }
        added = shift;
        indCache = O.ind.computeIndicators(trimmed);
        indDirty = false; indLastCalc = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        rebuildIndicators();
        renderCinds();
        vpDirty = true; fbDirty = true;
      } else {
        state.klinesExhausted = true;
      }
    } else {
      state.klinesExhausted = true;
    }
  } catch (e) { /* pertahankan data yang ada */ }
  state.klinesOlderLoading = false;
  state.loadingOlderText = '';
  updateHeaderNotice();
  return added;
}

  async function loadAllHistory() {
  if (state.loadAllBusy) return;
  if (!state.klines.length) { loadKlines(); return; }
  state.loadAllBusy = true;
  state.klinesExhausted = false; state.klinesCap = false;
  if (state.fullscreen) setFullscreen(false);
  let guard = 0;
  try {
    state.loadAllMsg = 'Memuat ' + state.klines.length.toLocaleString('id-ID') + ' candle…';
    updateHeaderNotice();
    while (guard++ < 300 && !state.klinesExhausted && !state.klinesCap && state.klines.length < MAX_KLINES) {
      const added = await loadOlder();
      state.loadAllMsg = 'Memuat ' + state.klines.length.toLocaleString('id-ID') + ' candle…';
      updateHeaderNotice();
      if (added <= 0) break;
      await new Promise(function (res) { setTimeout(res, 800); });
      state.loadAllMsg = 'Memuat ' + state.klines.length.toLocaleString('id-ID') + ' candle…';
      updateHeaderNotice();
    }
  } finally {
    state.loadAllBusy = false;
    state.loadAllMsg = '';
    updateHeaderNotice();
    try { if (chartMode === 'lwc' && chart) chart.timeScale().fitContent(); } catch (e) { /* noop */ }
    fbDirty = true; vpDirty = true;
    if (state.klinesCap) setBanner('Batas data tercapai: ' + state.klines.length.toLocaleString('id-ID') + ' candle (maks ' + MAX_KLINES.toLocaleString('id-ID') + ').', false);
    else if (state.klinesExhausted) setBanner('Data historis habis — ' + state.klines.length.toLocaleString('id-ID') + ' candle dimuat.', false);
  }
}

  function cindDefaults(type) {
  const A = COL['--accent-primary'], AM = COL['--accent-amber'], U = COL['--data-up'], D = COL['--data-down'], N = COL['--data-neutral'], M = COL['--text-muted'];
  if (type === 'MA') return { inputs: { source: 'close', length: 20, type: 'SMA', offset: 0, tf: 'chart' }, style: { color: AM, width: 1, lineStyle: 'solid', opacity: 100, priceLine: false } };
  if (type === 'BB') return { inputs: { source: 'close', length: 20, mult: 2, offset: 0, tf: 'chart' }, style: { color: N, upper: N, mid: N, lower: N, width: 1, lineStyle: 'solid', opacity: 100, priceLine: false } };
  if (type === 'RSI') return { inputs: { source: 'close', length: 14, offset: 0, tf: 'chart' }, style: { color: A, width: 1, lineStyle: 'solid', opacity: 100, priceLine: true } };
  if (type === 'MACD') return { inputs: { fast: 12, slow: 26, signal: 9, offset: 0, tf: 'chart' }, style: { macd: A, signal: AM, up: U, down: D, width: 1, opacity: 100, priceLine: false } };
  if (type === 'STOCH') return { inputs: { k: 14, d: 3, smooth: 3, offset: 0, tf: 'chart' }, style: { kLine: A, dLine: AM, width: 1, opacity: 100, priceLine: false } };
  if (type === 'ATR') return { inputs: { length: 14, offset: 0, tf: 'chart' }, style: { color: AM, width: 1, opacity: 100, priceLine: true } };
  if (type === 'VWAP') return { inputs: { offset: 0, tf: 'chart' }, style: { color: A, width: 2, lineStyle: 'solid', opacity: 100, priceLine: true } };
  if (type === 'VOLUME') return { inputs: { offset: 0, tf: 'chart' }, style: { up: U, down: D, opacity: 60, priceLine: false } };
  if (type === 'ICHIMOKU') return { inputs: { tenkan: 9, kijun: 26, senkou: 52, disp: 26, offset: 0, tf: 'chart' }, style: { tenkan: A, kijun: AM, senkouA: U, senkouB: D, chikou: M, width: 1, lineStyle: 'solid', opacity: 100, priceLine: false } };
  return null;
}

  function cindIsOverlay(t) { return t === 'MA' || t === 'BB' || t === 'VWAP' || t === 'ICHIMOKU'; }

  function cindIsPane(t) { return !cindIsOverlay(t); }

  function cindVisible(inst) { return !(inst.visibility && inst.visibility.length) || inst.visibility.indexOf(state.tf) >= 0; }

  function cindTitle(inst) {
  const i = inst.inputs;
  switch (inst.type) {
    case 'MA': return String(i.type || 'SMA').toUpperCase() + '(' + (i.length || 20) + ')';
    case 'BB': return 'BB(' + (i.length || 20) + ',' + (i.mult || 2) + ')';
    case 'RSI': return 'RSI(' + (i.length || 14) + ')';
    case 'MACD': return 'MACD(' + (i.fast || 12) + ',' + (i.slow || 26) + ',' + (i.signal || 9) + ')';
    case 'STOCH': return 'STOCH(' + (i.k || 14) + ',' + (i.d || 3) + ',' + (i.smooth || 3) + ')';
    case 'ATR': return 'ATR(' + (i.length || 14) + ')';
    case 'VWAP': return 'VWAP';
    case 'VOLUME': return 'VOLUME';
    case 'ICHIMOKU': return 'ICHIMOKU(' + (i.tenkan || 9) + ',' + (i.kijun || 26) + ',' + (i.senkou || 52) + ')';
  }
  return String(inst.type || '');
}

  function loadCinds() {
  cinds = [];
  try {
    const raw = lsGet(CIND_KEY, null);
    if (!Array.isArray(raw)) return;
    for (let i = 0; i < raw.length && cinds.length < CIND_MAX; i++) {
      const it = raw[i];
      if (!it || !CIND_LABEL[it.type]) continue;
      const d = cindDefaults(it.type);
      cinds.push({
        id: it.id || ('c' + (++cindSeq)), type: it.type,
        inputs: Object.assign({}, d.inputs, it.inputs || {}),
        style: Object.assign({}, d.style, it.style || {}),
        visibility: Array.isArray(it.visibility) ? it.visibility.slice() : [],
      });
      if (it.id && String(it.id).indexOf('c') === 0) { const n = parseInt(String(it.id).slice(1), 10); if (n > cindSeq) cindSeq = n; }
    }
  } catch (e) { cinds = []; }
}

  function saveCinds() {
  lsSet(CIND_KEY, cinds.map(function (c) { return { id: c.id, type: c.type, inputs: c.inputs, style: c.style, visibility: c.visibility }; }));
}

  function cindLineOpts(color, inst, title) {
  const w = clamp(Math.round(+inst.style.width || 1), 1, 4);
  const ls = inst.style.lineStyle === 'dashed' ? 2 : inst.style.lineStyle === 'dotted' ? 1 : 0;
  const op = clamp((inst.style.opacity == null ? 100 : +inst.style.opacity) / 100, 0, 1);
  const c = getCoin(state.coin);
  return {
    color: withAlpha(color, op), lineWidth: w, lineStyle: ls, title: title,
    lastValueVisible: !!inst.style.priceLine, priceLineVisible: !!inst.style.priceLine, crosshairMarkerVisible: false,
    priceFormat: { type: 'price', precision: c.dec, minMove: 1 / Math.pow(10, c.dec) },
  };
}

  function removeCindSeries() {
  if (chart && chartMode === 'lwc') {
    for (const k in cindSeriesMap) { try { chart.removeSeries(cindSeriesMap[k]); } catch (e) { /* noop */ } }
  }
  cindSeriesMap = {};
}

  function renderCinds() {
  removeCindSeries();
  cindPanes = [];
  const kl = state.klines;
  const lwcOK = chartMode === 'lwc' && chart && mainSeries;
  const overlayOK = isOverlayType(state.chartType) && lwcOK;
  let slot = 0;
  for (let i = 0; i < cinds.length; i++) {
    const inst = cinds[i];
    if (!cindVisible(inst) || !kl.length) { inst._c = null; continue; }
    let raw;
    try { raw = O.ind.cindCompute(inst, state.klines, getTF(state.tf).ms); } catch (e) { raw = {}; }
    inst._c = raw;
    if (cindIsOverlay(inst.type)) {
      if (overlayOK) {
        const S = cindSeriesMap;
        const add = function (key, color, title) {
          const s = addLine(cindLineOpts(color, inst, title), 0);
          if (s) { try { s.setData(lineData(klTimes, raw[key])); } catch (e) { /* noop */ } S[inst.id + '_' + key] = s; }
        };
        if (inst.type === 'MA') add('main', inst.style.color || COL['--accent-amber'], cindTitle(inst));
        else if (inst.type === 'BB') {
          add('upper', inst.style.upper || inst.style.color || COL['--data-neutral'], 'BB UP');
          add('mid', inst.style.mid || inst.style.color || COL['--data-neutral'], 'BB MID');
          add('lower', inst.style.lower || inst.style.color || COL['--data-neutral'], 'BB LOW');
        } else if (inst.type === 'VWAP') add('main', inst.style.color || COL['--accent-primary'], 'VWAP');
        else if (inst.type === 'ICHIMOKU') {
          add('tenkan', inst.style.tenkan || COL['--accent-primary'], 'TENKAN');
          add('kijun', inst.style.kijun || COL['--accent-amber'], 'KIJUN');
          add('senkouA', inst.style.senkouA || COL['--data-up'], 'SENKOU A');
          add('senkouB', inst.style.senkouB || COL['--data-down'], 'SENKOU B');
          add('chikou', inst.style.chikou || COL['--text-muted'], 'CHIKOU');
        }
      }
    } else if (slot < cindPaneEls.length) {
      cindPanes.push({ slot: slot, inst: inst });
      inst._slot = slot;
      slot++;
    }
  }
  syncFallbackPanes();
  paneDirty = true; fbDirty = true;
  cindDirty = false; cindLastCalc = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  updateIndInfo();
  updateChartNotice();
}

  function recomputeCinds() {
  cindDirty = false;
  cindLastCalc = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (!state.klines.length) return;
  for (let i = 0; i < cinds.length; i++) {
    const inst = cinds[i];
    if (!cindVisible(inst)) { inst._c = null; continue; }
    try { inst._c = O.ind.cindCompute(inst, state.klines, getTF(state.tf).ms); } catch (e) { /* noop */ }
  }
  if (chartMode === 'lwc' && chart && isOverlayType(state.chartType)) {
    for (let i = 0; i < cinds.length; i++) {
      const inst = cinds[i];
      if (!cindIsOverlay(inst.type) || !inst._c) continue;
      for (const key in inst._c) {
        const s = cindSeriesMap[inst.id + '_' + key];
        if (s) { try { s.setData(lineData(klTimes, inst._c[key])); } catch (e) { /* noop */ } }
      }
    }
  }
  paneDirty = true; fbDirty = true;
  updateIndInfo();
}

  function cindOverlayArrays() {
  const out = [];
  if (!isOverlayType(state.chartType)) return out;
  for (let i = 0; i < cinds.length; i++) {
    const inst = cinds[i];
    if (!cindIsOverlay(inst.type) || !inst._c || !cindVisible(inst)) continue;
    for (const k in inst._c) if (Array.isArray(inst._c[k])) out.push(inst._c[k]);
  }
  return out;
}

  function drawCindOverlays(ctx, start, count, xOf, yOf) {
  for (let ci = 0; ci < cinds.length; ci++) {
    const inst = cinds[ci];
    if (!cindIsOverlay(inst.type) || !inst._c || !cindVisible(inst)) continue;
    const st = inst.style, raw = inst._c;
    const lw = clamp(+st.width || 1, 1, 4);
    const dash = st.lineStyle === 'dashed' ? [5, 3] : st.lineStyle === 'dotted' ? [1.5, 2.5] : [];
    const op = clamp((st.opacity == null ? 100 : +st.opacity) / 100, 0, 1);
    const stroke = function (arr, color) {
      if (!arr) return;
      ctx.strokeStyle = withAlpha(color, op); ctx.lineWidth = lw; ctx.setLineDash(dash);
      ctx.beginPath(); let started = false;
      for (let i = start; i < Math.min(count, arr.length); i++) {
        const v = arr[i]; if (v == null || !Number.isFinite(v)) { started = false; continue; }
        const x = xOf(i), y = yOf(v); if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
    };
    if (inst.type === 'MA' || inst.type === 'VWAP') stroke(raw.main, st.color || COL['--accent-amber']);
    else if (inst.type === 'BB') { stroke(raw.upper, st.upper || COL['--data-neutral']); stroke(raw.mid, st.mid || COL['--data-neutral']); stroke(raw.lower, st.lower || COL['--data-neutral']); }
    else if (inst.type === 'ICHIMOKU') {
      stroke(raw.tenkan, st.tenkan || COL['--accent-primary']); stroke(raw.kijun, st.kijun || COL['--accent-amber']);
      stroke(raw.senkouA, st.senkouA || COL['--data-up']); stroke(raw.senkouB, st.senkouB || COL['--data-down']); stroke(raw.chikou, st.chikou || COL['--text-muted']);
    }
  }
}

  function drawCindPanes() {
  for (let i = 0; i < cindPanes.length; i++) {
    const p = cindPanes[i], cv = cindPaneEls[p.slot];
    if (!cv || cv.hidden) continue;
    try { drawCindPane(cv, p.inst); } catch (e) { /* noop */ }
  }
}

  function drawCindPane(cv, inst) {
  const f = fitCanvas(cv); if (!f) return;
  const ctx = f.ctx, W = f.w, H = f.h;
  const kl = state.klines, raw = inst._c;
  ctx.font = "9px 'JetBrains Mono', monospace"; ctx.textBaseline = 'middle';
  const title = cindTitle(inst) + (inst.inputs.tf && inst.inputs.tf !== 'chart' ? ' · TF ' + inst.inputs.tf : '');
  if (!kl.length || !raw) { ctx.fillStyle = COL['--text-muted']; ctx.textAlign = 'center'; ctx.fillText(title + ' — menunggu data candle…', W / 2, H / 2); return; }
  const padR = 62, padT = 12, padB = 6;
  const win = fbWindow(W, padR, 7);
  const start = win.start, cw = win.cw, plotW = W - padR;
  const xOf = function (i) { return (i - start + 0.5) * cw; };
  ctx.strokeStyle = COL['--border-strong']; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(plotW + 0.5, 0); ctx.lineTo(plotW + 0.5, H); ctx.stroke();
  const st = inst.style, op = clamp((st.opacity == null ? 100 : +st.opacity) / 100, 0, 1), lw = clamp(+st.width || 1, 1, 4);
  const top = padT + 2, bot = H - padB;
  let yOf = null;
  const stroke = function (arr, color, dash) {
    if (!arr || !yOf) return;
    ctx.strokeStyle = withAlpha(color, op); ctx.lineWidth = lw; ctx.setLineDash(dash || []);
    ctx.beginPath(); let started = false;
    for (let i = start; i < Math.min(kl.length, arr.length); i++) {
      const v = arr[i]; if (v == null || !Number.isFinite(v)) { started = false; continue; }
      const x = xOf(i), y = yOf(v); if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.setLineDash([]);
  };
  ctx.textAlign = 'left'; ctx.fillStyle = COL['--accent-primary']; ctx.font = "bold 9px 'JetBrains Mono', monospace";
  const t = inst.type;
  if (t === 'RSI') {
    yOf = function (v) { return top + (100 - v) / 100 * (bot - top); };
    ctx.fillStyle = withAlpha(COL['--data-neutral'], 0.1); ctx.fillRect(0, yOf(70), plotW, yOf(30) - yOf(70));
    ctx.setLineDash([4, 3]); ctx.strokeStyle = COL['--border-strong']; ctx.lineWidth = 1;
    for (const lv of [70, 30]) { const y = Math.round(yOf(lv)) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(plotW, y); ctx.stroke(); }
    ctx.setLineDash([]);
    stroke(raw.main, st.color || COL['--accent-primary']);
    ctx.fillStyle = COL['--accent-primary']; ctx.font = "bold 9px 'JetBrains Mono', monospace"; ctx.textAlign = 'left';
    ctx.fillText(title, 6, 8);
    ctx.font = "9px 'JetBrains Mono', monospace"; ctx.textAlign = 'right'; ctx.fillStyle = COL['--text-muted'];
    ctx.fillText('70', W - 4, yOf(70)); ctx.fillText('30', W - 4, yOf(30));
    const lv = O.ind.lastValid(raw.main);
    if (lv != null) { ctx.fillStyle = COL['--bg-elev']; ctx.fillRect(plotW, yOf(lv) - 7, padR, 14); ctx.fillStyle = st.color || COL['--accent-primary']; ctx.fillText(lv.toFixed(1), W - 4, yOf(lv)); }
  } else if (t === 'MACD') {
    const mid = (top + bot) / 2; let mx = 0;
    for (let i = start; i < kl.length; i++) {
      const a = Math.abs((raw.hist && raw.hist[i]) || 0), b = Math.abs((raw.macd && raw.macd[i]) || 0), c2 = Math.abs((raw.signal && raw.signal[i]) || 0);
      if (a > mx) mx = a; if (b > mx) mx = b; if (c2 > mx) mx = c2;
    }
    if (!(mx > 0)) mx = 1;
    yOf = function (v) { return mid - (v / mx) * ((bot - top) / 2); };
    ctx.strokeStyle = COL['--border-strong']; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, Math.round(mid) + 0.5); ctx.lineTo(plotW, Math.round(mid) + 0.5); ctx.stroke();
    const bw = Math.max(1, cw * 0.6), hist = raw.hist || [];
    for (let i = start; i < kl.length; i++) {
      const v = hist[i]; if (v == null) continue;
      const y = yOf(v);
      ctx.fillStyle = withAlpha(v >= 0 ? (st.up || COL['--data-up']) : (st.down || COL['--data-down']), op);
      if (v >= 0) ctx.fillRect(xOf(i) - bw / 2, y, bw, Math.max(1, mid - y)); else ctx.fillRect(xOf(i) - bw / 2, mid, bw, Math.max(1, y - mid));
    }
    stroke(raw.macd, st.macd || COL['--accent-primary']);
    stroke(raw.signal, st.signal || COL['--accent-amber']);
    ctx.fillStyle = COL['--accent-primary']; ctx.font = "bold 9px 'JetBrains Mono', monospace"; ctx.textAlign = 'left';
    ctx.fillText(title, 6, 8);
    ctx.font = "9px 'JetBrains Mono', monospace"; ctx.fillStyle = COL['--text-muted'];
    ctx.fillText('HIST ' + O.ind.fmtInd(O.ind.lastValid(raw.hist)), 96, 8);
    const lm = O.ind.lastValid(raw.macd), lsg = O.ind.lastValid(raw.signal);
    ctx.textAlign = 'right'; ctx.fillStyle = st.macd || COL['--accent-primary'];
    if (lm != null) ctx.fillText(O.ind.fmtInd(lm), W - 4, clamp(yOf(lm), top + 4, bot - 4));
    ctx.fillStyle = st.signal || COL['--accent-amber'];
    if (lsg != null) ctx.fillText(O.ind.fmtInd(lsg), W - 4, clamp(yOf(lsg), top + 4, bot - 4) + 11);
  } else if (t === 'STOCH') {
    yOf = function (v) { return top + (100 - v) / 100 * (bot - top); };
    ctx.setLineDash([4, 3]); ctx.strokeStyle = COL['--border-strong']; ctx.lineWidth = 1;
    for (const lv of [80, 20]) { const y = Math.round(yOf(lv)) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(plotW, y); ctx.stroke(); }
    ctx.setLineDash([]);
    stroke(raw.k, st.kLine || COL['--accent-primary']);
    stroke(raw.d, st.dLine || COL['--accent-amber']);
    ctx.fillStyle = COL['--accent-primary']; ctx.font = "bold 9px 'JetBrains Mono', monospace"; ctx.textAlign = 'left';
    ctx.fillText(title, 6, 8);
    ctx.font = "9px 'JetBrains Mono', monospace"; ctx.textAlign = 'right'; ctx.fillStyle = COL['--text-muted'];
    ctx.fillText('80', W - 4, yOf(80)); ctx.fillText('20', W - 4, yOf(20));
    const lk = O.ind.lastValid(raw.k), ld = O.ind.lastValid(raw.d);
    ctx.fillStyle = st.kLine || COL['--accent-primary'];
    if (lk != null) ctx.fillText(lk.toFixed(1), W - 4, clamp(yOf(lk), top + 4, bot - 4));
    ctx.fillStyle = st.dLine || COL['--accent-amber'];
    if (ld != null) ctx.fillText(ld.toFixed(1), W - 4, clamp(yOf(ld), top + 4, bot - 4) + 10);
  } else if (t === 'ATR') {
    let mx = 0, mn = Infinity;
    for (let i = start; i < kl.length; i++) { const v = raw.main[i]; if (v != null && Number.isFinite(v)) { if (v > mx) mx = v; if (v < mn) mn = v; } }
    if (!(mx > 0)) { ctx.fillStyle = COL['--text-muted']; ctx.fillText(title + ' — butuh lebih banyak candle', 6, 8); return; }
    if (!(mn < mx)) mn = 0;
    yOf = function (v) { return bot - ((v - mn) / (mx - mn)) * (bot - top); };
    stroke(raw.main, st.color || COL['--accent-amber']);
    ctx.fillStyle = COL['--accent-primary']; ctx.font = "bold 9px 'JetBrains Mono', monospace"; ctx.textAlign = 'left';
    ctx.fillText(title, 6, 8);
    ctx.font = "9px 'JetBrains Mono', monospace"; ctx.textAlign = 'right'; ctx.fillStyle = st.color || COL['--accent-amber'];
    const lv = O.ind.lastValid(raw.main); if (lv != null) ctx.fillText(fmtPrice(lv, getCoin(state.coin).dec), W - 4, clamp(yOf(lv), top + 4, bot - 4));
  } else if (t === 'VOLUME') {
    let vmax = 0; for (let i = start; i < kl.length; i++) { const v = (raw.vol && raw.vol[i]) || 0; if (v > vmax) vmax = v; }
    if (!(vmax > 0)) vmax = 1;
    const bw = Math.max(1, cw * 0.62);
    for (let i = start; i < kl.length; i++) {
      const v = (raw.vol && raw.vol[i]) || 0; if (!v) continue;
      const hgt = Math.max(1, (v / vmax) * (bot - top));
      const up = raw.dir && raw.dir[i] >= 0;
      ctx.fillStyle = withAlpha(up ? (st.up || COL['--data-up']) : (st.down || COL['--data-down']), op);
      ctx.fillRect(xOf(i) - bw / 2, bot - hgt, bw, hgt);
    }
    ctx.fillStyle = COL['--accent-primary']; ctx.font = "bold 9px 'JetBrains Mono', monospace"; ctx.textAlign = 'left';
    ctx.fillText(title, 6, 8);
    ctx.font = "9px 'JetBrains Mono', monospace"; ctx.textAlign = 'right'; ctx.fillStyle = COL['--text-muted'];
    ctx.fillText(fmtAmt(O.ind.lastValid(raw.vol)), W - 4, 8);
  }
}

  function cindSummary() {
  const parts = [];
  const c = getCoin(state.coin);
  for (let i = 0; i < cinds.length; i++) {
    const inst = cinds[i], r = inst._c;
    if (!r || !cindVisible(inst)) continue;
    const name = cindTitle(inst);
    if (inst.type === 'RSI') { const v = O.ind.lastValid(r.main); parts.push(name + ' ' + (v == null ? '—' : v.toFixed(1))); }
    else if (inst.type === 'MACD') parts.push(name + ' ' + O.ind.fmtInd(O.ind.lastValid(r.macd)) + '/' + O.ind.fmtInd(O.ind.lastValid(r.signal)));
    else if (inst.type === 'MA' || inst.type === 'VWAP' || inst.type === 'ATR') { const v = O.ind.lastValid(r.main); parts.push(name + ' ' + (v == null ? '—' : fmtPrice(v, c.dec))); }
    else if (inst.type === 'VOLUME') parts.push(name + ' ' + fmtAmt(O.ind.lastValid(r.vol)));
    else if (inst.type === 'STOCH') { const k = O.ind.lastValid(r.k), d = O.ind.lastValid(r.d); parts.push(name + ' ' + (k == null ? '—' : k.toFixed(1)) + '/' + (d == null ? '—' : d.toFixed(1))); }
    else if (inst.type === 'BB') { const u = O.ind.lastValid(r.upper), m = O.ind.lastValid(r.mid), l = O.ind.lastValid(r.lower); parts.push(name + ' ' + (m == null ? '-' : fmtPrice(l, c.dec) + '/' + fmtPrice(m, c.dec) + '/' + fmtPrice(u, c.dec))); }
    else if (inst.type === 'ICHIMOKU') { const tn = O.ind.lastValid(r.tenkan), kj = O.ind.lastValid(r.kijun), sa = O.ind.lastValid(r.senkouA), sb = O.ind.lastValid(r.senkouB); parts.push(name + ' ' + [tn, kj, sa, sb].map(function (v) { return v == null ? '-' : fmtPrice(v, c.dec); }).join('/')); }
  }
  return parts.join('   ');
}

  function addCindDwRows(add, idx, dec) {
  const fp = function (v) { return v == null || !Number.isFinite(v) ? '—' : fmtPrice(v, dec); };
  for (let i = 0; i < cinds.length; i++) {
    const inst = cinds[i], r = inst._c;
    if (!r || !cindVisible(inst)) continue;
    const t = inst.type, name = cindTitle(inst);
    if (t === 'MA' || t === 'VWAP') add(name, fp(r.main ? r.main[idx] : null));
    else if (t === 'BB') add(name, fp(r.upper ? r.upper[idx] : null) + ' / ' + fp(r.mid ? r.mid[idx] : null) + ' / ' + fp(r.lower ? r.lower[idx] : null));
    else if (t === 'RSI') add(name, r.main && r.main[idx] != null ? r.main[idx].toFixed(2) : '—');
    else if (t === 'MACD') add(name, O.ind.fmtInd(r.macd ? r.macd[idx] : null) + ' / ' + O.ind.fmtInd(r.signal ? r.signal[idx] : null) + ' / ' + O.ind.fmtInd(r.hist ? r.hist[idx] : null));
    else if (t === 'STOCH') add(name, (r.k && r.k[idx] != null ? r.k[idx].toFixed(1) : '—') + ' / ' + (r.d && r.d[idx] != null ? r.d[idx].toFixed(1) : '—'));
    else if (t === 'ATR') add(name, fp(r.main ? r.main[idx] : null));
    else if (t === 'VOLUME') add(name, r.vol && r.vol[idx] != null ? fmtAmt(r.vol[idx]) : '—');
    else if (t === 'ICHIMOKU') add(name, fp(r.tenkan ? r.tenkan[idx] : null) + ' / ' + fp(r.kijun ? r.kijun[idx] : null) + ' / ' + fp(r.senkouA ? r.senkouA[idx] : null) + ' / ' + fp(r.senkouB ? r.senkouB[idx] : null));
  }
}

/* ---------- modal indikator: manager + settings (INPUTS/STYLE/VISIBILITY) ---------- */
  function normHex(c) {
  let s = String(c || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
  if (/^#[0-9a-fA-F]{3}$/.test(s)) return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  const d = COL['--accent-primary'] || '';
  return /^#[0-9a-fA-F]{6}$/.test(d) ? d : s;
}

  function mkField(label, input, extra) {
  const w = h('label', 'field');
  w.appendChild(h('span', '', label));
  w.appendChild(input);
  if (extra) w.appendChild(extra);
  return w;
}

  function mkNumInput(val, min, max, step, on) {
  const el = document.createElement('input');
  el.type = 'number'; el.value = (val == null ? '' : val);
  if (min != null) el.min = String(min);
  if (max != null) el.max = String(max);
  if (step != null) el.step = String(step);
  el.addEventListener('input', function () { on(+el.value); });
  return el;
}

  function mkSelInput(val, opts, on) {
  const el = document.createElement('select');
  for (let i = 0; i < opts.length; i++) {
    const op = document.createElement('option'); op.value = opts[i][0]; op.textContent = opts[i][1];
    if (String(val) === String(opts[i][0])) op.selected = true;
    el.appendChild(op);
  }
  el.addEventListener('change', function () { on(el.value); });
  return el;
}

  function mkColorField(label, val, on) {
  const inp = document.createElement('input'); inp.type = 'color'; inp.value = normHex(val);
  inp.addEventListener('input', function () { on(inp.value); });
  const sw = h('div', 'swatches');
  const presets = [COL['--accent-primary'], COL['--accent-hot'], COL['--accent-amber'], COL['--data-up'], COL['--data-down'], COL['--data-neutral'], COL['--text-primary']];
  for (let i = 0; i < presets.length; i++) {
    const s = h('button', 'sw'); s.type = 'button'; s.style.background = presets[i]; s.title = 'Preset ' + presets[i];
    (function (hex, input) { s.addEventListener('click', function () { input.value = normHex(hex); on(input.value); }); })(presets[i], inp);
    sw.appendChild(s);
  }
  return mkField(label, inp, sw);
}

  function mkRangeField(label, val, min, max, step, fmt, on) {
  const inp = document.createElement('input'); inp.type = 'range'; inp.min = String(min); inp.max = String(max); inp.step = String(step); inp.value = String(val);
  const out = h('span', 'mono', fmt(val));
  inp.addEventListener('input', function () { const v = +inp.value; out.textContent = fmt(v); on(v); });
  return mkField(label, inp, out);
}

  function mkCheck(label, checked, on) {
  const w = h('label', 'chk');
  const inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = !!checked;
  inp.addEventListener('change', function () { on(inp.checked); });
  w.appendChild(inp);
  w.appendChild(document.createTextNode(label));
  return w;
}

  function openIndicatorManager() {
  cindEditing = null; cindEditTab = 'inputs';
  renderIndModal();
  indModalEl.hidden = false;
}

  function closeIndModal() {
  indModalEl.hidden = true; cindEditing = null;
  saveCinds();
  renderCinds();
}

  function renderIndModal() {
  if (cindEditing) renderIndSettings(); else renderIndManager();
}

  function renderIndManager() {
  indTitleEl.textContent = 'INDIKATOR';
  indSubEl.textContent = cinds.length + '/' + CIND_MAX + ' aktif';
  indBodyEl.textContent = '';
  indBodyEl.appendChild(h('p', 'note-line', 'Klik indikator untuk membuka pengaturan (INPUTS · STYLE · VISIBILITY). Perubahan langsung tampil di chart (live preview). Maksimal ' + CIND_MAX + ' indikator aktif; pengaturan disimpan di localStorage.'));
  const list = h('div'); list.id = 'cind-list';
  if (!cinds.length) list.appendChild(h('div', 'cind-empty', 'Belum ada indikator kustom. Pilih salah satu di bawah untuk menambah.'));
  for (let i = 0; i < cinds.length; i++) {
    const inst = cinds[i];
    const row = h('div', 'cind-row');
    row.appendChild(h('span', 'cr-name', cindTitle(inst) + ' — ' + CIND_LABEL[inst.type]));
    row.appendChild(h('span', 'cr-desc', (cindIsOverlay(inst.type) ? 'OVERLAY' : 'PANE') + (inst.inputs.tf && inst.inputs.tf !== 'chart' ? ' · TF ' + inst.inputs.tf : '')));
    const del = h('button', 'cr-del', '✕'); del.type = 'button'; del.title = 'Hapus indikator';
    (function (id) { del.addEventListener('click', function (ev) { ev.stopPropagation(); cindRemove(id); }); })(inst.id);
    row.appendChild(del);
    (function (it) { row.addEventListener('click', function () { cindEditing = it; cindEditTab = 'inputs'; renderIndModal(); }); })(inst);
    list.appendChild(row);
  }
  indBodyEl.appendChild(list);
  indBodyEl.appendChild(h('div', 'fund-sec', 'TAMBAH INDIKATOR'));
  const grid = h('div', 'field-grid');
  const types = ['MA', 'BB', 'RSI', 'MACD', 'STOCH', 'ATR', 'VWAP', 'VOLUME', 'ICHIMOKU'];
  for (let i = 0; i < types.length; i++) {
    const t = types[i];
    const b = h('button', 'btn', '+ ' + CIND_LABEL[t]); b.type = 'button';
    b.title = t === 'MA' ? 'SMA / EMA / WMA / RMA / HMA' : CIND_LABEL[t];
    (function (ty) { b.addEventListener('click', function () { cindAdd(ty); }); })(t);
    grid.appendChild(b);
  }
  indBodyEl.appendChild(grid);
  indFootEl.textContent = '';
  const spacer = h('span', 'spacer');
  const close = h('button', 'btn', 'Tutup'); close.type = 'button'; close.addEventListener('click', closeIndModal);
  indFootEl.appendChild(spacer); indFootEl.appendChild(close);
}

  function cindAdd(type) {
  if (cinds.length >= CIND_MAX) {
    setBanner('Maksimal ' + CIND_MAX + ' indikator aktif. Hapus salah satu terlebih dahulu.');
    toast('BATAS INDIKATOR', 'Maksimal ' + CIND_MAX + ' indikator aktif. Hapus salah satu dulu.', true);
    return;
  }
  const d = cindDefaults(type); if (!d) return;
  const inst = { id: 'c' + (++cindSeq), type: type, inputs: d.inputs, style: d.style, visibility: [] };
  cinds.push(inst);
  saveCinds();
  cindEditing = inst; cindEditTab = 'inputs';
  renderCinds();
  renderIndModal();
}

  function cindRemove(id) {
  cinds = cinds.filter(function (c) { return c.id !== id; });
  if (cindEditing && cindEditing.id === id) cindEditing = null;
  saveCinds();
  renderCinds();
  renderIndModal();
}

  function renderIndSettings() {
  const inst = cindEditing;
  if (!inst) { renderIndManager(); return; }
  indTitleEl.textContent = 'PENGATURAN · ' + CIND_LABEL[inst.type];
  indSubEl.textContent = (cindIsOverlay(inst.type) ? 'OVERLAY' : 'PANE') + ' · live preview';
  indBodyEl.textContent = '';
  const tabs = h('div', 'mtabs');
  const tabDefs = [['inputs', 'INPUTS'], ['style', 'STYLE'], ['visibility', 'VISIBILITY']];
  for (let i = 0; i < tabDefs.length; i++) {
    const b = h('button', 'mtab' + (cindEditTab === tabDefs[i][0] ? ' active' : ''), tabDefs[i][1]);
    b.type = 'button';
    (function (k) { b.addEventListener('click', function () { cindEditTab = k; renderIndModal(); }); })(tabDefs[i][0]);
    tabs.appendChild(b);
  }
  indBodyEl.appendChild(tabs);
  const grid = h('div', 'field-grid');
  const apply = function () { saveCinds(); renderCinds(); };
  const I = inst.inputs, S = inst.style, T = inst.type;
  const tfOpts = [['chart', 'Chart (' + state.tf + ')']];
  for (let i = 0; i < TFS.length; i++) tfOpts.push([TFS[i].label, TFS[i].label]);
  const addTf = function () {
    grid.appendChild(mkField('TIMEFRAME OVERRIDE', mkSelInput(I.tf || 'chart', tfOpts, function (v) { I.tf = v; apply(); })));
  };
  const addOff = function () {
    grid.appendChild(mkField('OFFSET', mkNumInput(I.offset || 0, -500, 500, 1, function (v) { if (!Number.isFinite(v)) return; I.offset = Math.round(v); apply(); })));
  };
  if (cindEditTab === 'inputs') {
    const srcOpts = [['close', 'close'], ['open', 'open'], ['high', 'high'], ['low', 'low'], ['hl2', 'hl2'], ['hlc3', 'hlc3'], ['ohlc4', 'ohlc4']];
    const numField = function (label, key, def, min, max, step) {
      grid.appendChild(mkField(label, mkNumInput(I[key] != null ? I[key] : def, min, max, step, function (v) { if (!Number.isFinite(v)) return; I[key] = Math.max(min, Math.min(max, v)); apply(); })));
    };
    if (T === 'MA') {
      grid.appendChild(mkField('SOURCE', mkSelInput(I.source || 'close', srcOpts, function (v) { I.source = v; apply(); })));
      numField('LENGTH', 'length', 20, 1, 1000, 1);
      grid.appendChild(mkField('TYPE', mkSelInput(String(I.type || 'SMA').toUpperCase(), [['SMA', 'SMA'], ['EMA', 'EMA'], ['WMA', 'WMA'], ['RMA', 'RMA'], ['HMA', 'HMA']], function (v) { I.type = v; apply(); })));
      addOff(); addTf();
    } else if (T === 'BB') {
      grid.appendChild(mkField('SOURCE', mkSelInput(I.source || 'close', srcOpts, function (v) { I.source = v; apply(); })));
      numField('LENGTH', 'length', 20, 2, 1000, 1);
      numField('STDDEV MULTIPLIER', 'mult', 2, 0.1, 10, 0.1);
      addOff(); addTf();
    } else if (T === 'RSI') {
      grid.appendChild(mkField('SOURCE', mkSelInput(I.source || 'close', srcOpts, function (v) { I.source = v; apply(); })));
      numField('LENGTH', 'length', 14, 2, 500, 1);
      addOff(); addTf();
    } else if (T === 'MACD') {
      numField('FAST LENGTH', 'fast', 12, 1, 200, 1);
      numField('SLOW LENGTH', 'slow', 26, 2, 400, 1);
      numField('SIGNAL LENGTH', 'signal', 9, 1, 200, 1);
      addOff(); addTf();
    } else if (T === 'STOCH') {
      numField('%K LENGTH', 'k', 14, 1, 300, 1);
      numField('%D SMOOTHING', 'd', 3, 1, 50, 1);
      numField('SMOOTHING', 'smooth', 3, 1, 50, 1);
      addOff(); addTf();
    } else if (T === 'ATR') {
      numField('LENGTH', 'length', 14, 1, 300, 1);
      addOff(); addTf();
    } else if (T === 'VWAP') {
      grid.appendChild(h('p', 'note-line', 'VWAP dihitung dari typical price (H+L+C)/3 dikali volume, kumulatif dari awal data yang dimuat.'));
      addOff(); addTf();
    } else if (T === 'VOLUME') {
      grid.appendChild(h('p', 'note-line', 'Volume ditampilkan sebagai histogram pada pane terpisah (hijau = close naik, merah = close turun).'));
      addOff(); addTf();
    } else if (T === 'ICHIMOKU') {
      numField('TENKAN-SEN', 'tenkan', 9, 1, 300, 1);
      numField('KIJUN-SEN', 'kijun', 26, 1, 300, 1);
      numField('SENKOU SPAN B', 'senkou', 52, 1, 400, 1);
      numField('DISPLACEMENT', 'disp', 26, 1, 200, 1);
      addOff(); addTf();
    }
    indBodyEl.appendChild(grid);
  } else if (cindEditTab === 'style') {
    const applyStyle = function () { apply(); };
    const colorComp = function (label, key, def) {
      grid.appendChild(mkColorField(label, S[key] || def, function (v) { S[key] = v; applyStyle(); }));
    };
    const widthField = function () {
      grid.appendChild(mkRangeField('KETEBALAN', S.width != null ? S.width : 1, 1, 4, 1, function (v) { return v + 'px'; }, function (v) { S.width = v; applyStyle(); }));
    };
    const opacityField = function () {
      grid.appendChild(mkRangeField('TRANSPARANSI', S.opacity != null ? S.opacity : 100, 0, 100, 1, function (v) { return v + '%'; }, function (v) { S.opacity = v; applyStyle(); }));
    };
    const lineStyleField = function () {
      grid.appendChild(mkField('STYLE GARIS', mkSelInput(S.lineStyle || 'solid', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']], function (v) { S.lineStyle = v; applyStyle(); })));
    };
    if (T === 'MA' || T === 'VWAP' || T === 'RSI' || T === 'ATR') {
      colorComp('WARNA', 'color', T === 'RSI' || T === 'VWAP' ? COL['--accent-primary'] : COL['--accent-amber']);
      widthField(); lineStyleField(); opacityField();
    } else if (T === 'BB') {
      colorComp('WARNA UPPER', 'upper', COL['--data-neutral']);
      colorComp('WARNA MIDDLE', 'mid', COL['--data-neutral']);
      colorComp('WARNA LOWER', 'lower', COL['--data-neutral']);
      widthField(); lineStyleField(); opacityField();
    } else if (T === 'ICHIMOKU') {
      colorComp('WARNA TENKAN', 'tenkan', COL['--accent-primary']);
      colorComp('WARNA KIJUN', 'kijun', COL['--accent-amber']);
      colorComp('WARNA SENKOU A', 'senkouA', COL['--data-up']);
      colorComp('WARNA SENKOU B', 'senkouB', COL['--data-down']);
      colorComp('WARNA CHIKOU', 'chikou', COL['--text-muted']);
      widthField(); lineStyleField(); opacityField();
    } else if (T === 'MACD') {
      colorComp('WARNA MACD', 'macd', COL['--accent-primary']);
      colorComp('WARNA SIGNAL', 'signal', COL['--accent-amber']);
      colorComp('WARNA HISTOGRAM NAIK', 'up', COL['--data-up']);
      colorComp('WARNA HISTOGRAM TURUN', 'down', COL['--data-down']);
      widthField(); opacityField();
      grid.appendChild(h('p', 'note-line', 'Histogram memakai warna naik/turun; garis MACD & signal memakai warna masing-masing.'));
    } else if (T === 'STOCH') {
      colorComp('WARNA %K', 'kLine', COL['--accent-primary']);
      colorComp('WARNA %D', 'dLine', COL['--accent-amber']);
      widthField(); opacityField();
    } else if (T === 'VOLUME') {
      colorComp('WARNA VOLUME NAIK', 'up', COL['--data-up']);
      colorComp('WARNA VOLUME TURUN', 'down', COL['--data-down']);
      opacityField();
    }
    indBodyEl.appendChild(grid);
  } else {
    const wrap = h('div');
    wrap.appendChild(h('div', 'fund-sec', 'TAMPILKAN DI TIMEFRAME'));
    const chks = h('div', 'chk-row');
    const cur = inst.visibility || [];
    for (let i = 0; i < TFS.length; i++) {
      const label = TFS[i].label;
      const checked = cur.length === 0 ? true : cur.indexOf(label) >= 0;
      chks.appendChild(mkCheck(label, checked, function () {
        // baca ulang semua checkbox setelah event
        const boxes = chks.querySelectorAll('input');
        const sel = [];
        for (let k = 0; k < boxes.length; k++) if (boxes[k].checked) sel.push(TFS[k].label);
        inst.visibility = sel.length === TFS.length ? [] : (sel.length ? sel : ['__none__']);
        apply();
      }));
    }
    wrap.appendChild(chks);
    wrap.appendChild(h('p', 'note-line', 'Jika semua timeframe dicentang, indikator tampil di semua timeframe. Jika tidak ada yang dicentang, indikator disembunyikan.'));
    wrap.appendChild(h('div', 'fund-sec', 'LABEL HARGA'));
    const pl = mkCheck('Tampilkan nilai di label harga (price line)', !!S.priceLine, function (v) { S.priceLine = !!v; apply(); });
    wrap.appendChild(pl);
    wrap.appendChild(h('p', 'note-line', 'Berlaku untuk indikator overlay (MA, BB, VWAP, Ichimoku) di lightweight-charts.'));
    indBodyEl.appendChild(wrap);
  }
  indFootEl.textContent = '';
  const reset = h('button', 'btn', 'Reset ke Default'); reset.type = 'button';
  reset.addEventListener('click', function () {
    const d = cindDefaults(inst.type);
    inst.inputs = d.inputs; inst.style = d.style;
    saveCinds(); renderCinds(); renderIndModal();
  });
  const del = h('button', 'btn btn-danger', 'Hapus Indikator'); del.type = 'button';
  del.addEventListener('click', function () { cindRemove(inst.id); });
  const spacer = h('span', 'spacer');
  const ok = h('button', 'btn btn-primary', 'Terapkan'); ok.type = 'button';
  ok.addEventListener('click', function () { saveCinds(); renderCinds(); cindEditing = null; renderIndModal(); });
  indFootEl.appendChild(reset); indFootEl.appendChild(del); indFootEl.appendChild(spacer); indFootEl.appendChild(ok);
}

  function fpResetMain() {
  fpHistArr = []; fpCur = null; fpProvider = ''; fpLastTradeAt = 0; fpPan = 0; fpDrag = null; fpHover = null; fpDirty = true;
  if (state.chartType !== 'footprint') fpEnteredAt = 0;
}

  function fpFmt(v) {
  if (v == null || !Number.isFinite(+v)) return '0';
  const n = +v, a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  if (a >= 100) return n.toFixed(0);
  if (a >= 1) return n.toFixed(1);
  if (a >= 0.01) return n.toFixed(3);
  if (a === 0) return '0';
  return n.toFixed(5);
}

  function fpSigned(v) { const n = +v || 0; return (n >= 0 ? '+' : '-') + fpFmt(Math.abs(n)); }

  function fpTimeLabel(tSec, tfMs) {
  const d = new Date(tSec * 1000);
  if (isNaN(d.getTime())) return '--';
  if (tfMs >= 86400000) return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1);
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

  function fpImb(b, a) {
  if (b <= 0 && a <= 0) return 0;
  if (b <= 0) return 1;
  if (a <= 0) return -1;
  if (a >= b * 3) return 1;
  if (b >= a * 3) return -1;
  return 0;
}

  function fpRowsFor(levels) {
  if (!Array.isArray(levels) || !levels.length) return [];
  const arr = [];
  for (let i = 0; i < levels.length; i++) {
    const l = levels[i]; if (!l) continue;
    const p = +l[0], b = +l[1] || 0, a = +l[2] || 0;
    if (p > 0 && (b > 0 || a > 0)) arr.push({ p: p, b: b, a: a, bc: l[3] | 0, ac: l[4] | 0 });
  }
  if (!arr.length) return [];
  arr.sort(function (x, y) { return y.p - x.p; });
  if (arr.length <= fpLevelsN) return arr;
  const lo = arr[arr.length - 1].p, hi = arr[0].p, step = (hi - lo) / fpLevelsN;
  if (!(step > 0)) return arr.slice(0, fpLevelsN);
  const rows = new Array(fpLevelsN);
  for (let i = 0; i < arr.length; i++) {
    const l = arr[i];
    let idx = fpLevelsN - 1 - Math.floor((l.p - lo) / step);
    if (idx < 0) idx = 0; if (idx >= fpLevelsN) idx = fpLevelsN - 1;
    let r = rows[idx];
    if (!r) { r = { p: l.p, b: 0, a: 0, bc: 0, ac: 0, _w: 0 }; rows[idx] = r; }
    const tv = l.b + l.a;
    r.p = (r.p * r._w + l.p * tv) / Math.max(1e-12, r._w + tv);
    r._w += tv; r.b += l.b; r.a += l.a; r.bc += l.bc; r.ac += l.ac;
  }
  const out = [];
  for (let i = 0; i < rows.length; i++) if (rows[i] && (rows[i].b + rows[i].a) > 0) out.push(rows[i]);
  return out;
}

  function fpActiveCandles() {
  const arr = fpHistArr.slice();
  if (fpCur && fpCur.t) {
    const last = arr[arr.length - 1];
    if (!last || last.t < fpCur.t) arr.push(fpCur);
    else if (last.t === fpCur.t) arr[arr.length - 1] = fpCur;
  }
  return arr;
}

  function fpBindControls() {
  if (fpControlsReady || !fpCanvasEl) return;
  fpControlsReady = true;
  fpLevelsN = clamp(Math.round(+fpLevelsEl.value || 30), 10, 60);
  fpLevelsValEl.textContent = String(fpLevelsN);
  fpLevelsEl.addEventListener('input', function () {
    fpLevelsN = clamp(Math.round(+fpLevelsEl.value || 30), 10, 60);
    fpLevelsValEl.textContent = String(fpLevelsN);
    fpDirty = true;
  });
  fpDeltaEl.addEventListener('click', function () { fpShowDelta = !fpShowDelta; fpDeltaEl.classList.toggle('active', fpShowDelta); fpDirty = true; });
  fpImbalanceEl.addEventListener('click', function () { fpShowImb = !fpShowImb; fpImbalanceEl.classList.toggle('active', fpShowImb); fpDirty = true; });
  fpCountsEl.addEventListener('click', function () { fpShowCounts = !fpShowCounts; fpCountsEl.classList.toggle('active', fpShowCounts); fpDirty = true; });
  fpCanvasEl.addEventListener('mousemove', function (ev) {
    const rect = fpCanvasEl.getBoundingClientRect();
    const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
    if (fpDrag) {
      const dx = x - fpDrag.x;
      const total = fpActiveCandles().length;
      const nVis = clamp(Math.round(fpZoom), 4, 200);
      const colW = Math.max(8, Math.max(20, rect.width - 70) / nVis);
      fpPan = clamp(fpDrag.pan + Math.round(dx / colW), 0, Math.max(0, total - 4));
      fpHover = null; fpDirty = true;
      return;
    }
    fpHover = { x: x, y: y }; fpDirty = true;
  });
  fpCanvasEl.addEventListener('mouseleave', function () { if (fpDrag) return; fpHover = null; fpDirty = true; });
  fpCanvasEl.addEventListener('mousedown', function (ev) {
    if (ev.button !== 0) return;
    const rect = fpCanvasEl.getBoundingClientRect();
    fpDrag = { x: ev.clientX - rect.left, pan: fpPan };
    fpHover = null; fpDirty = true;
    ev.preventDefault();
  });
  window.addEventListener('mouseup', function () { if (fpDrag) { fpDrag = null; fpDirty = true; } });
  fpCanvasEl.addEventListener('wheel', function (ev) {
    ev.preventDefault();
    const factor = ev.deltaY > 0 ? 1.18 : 1 / 1.18;
    fpZoom = clamp(Math.round(fpZoom * factor), 6, 160);
    const total = fpActiveCandles().length;
    fpPan = clamp(fpPan, 0, Math.max(0, total - 4));
    fpDirty = true;
  }, { passive: false });
  fpCanvasEl.addEventListener('dblclick', function () { fpZoom = 36; fpPan = 0; fpDirty = true; });
}

  function drawFootprint() {
  if (!fpCanvasEl) return;
  const f = fitCanvas(fpCanvasEl); if (!f) return;
  const ctx = f.ctx, W = f.w, H = f.h;
  const c = getCoin(state.coin), dec = c.dec, tf = getTF(state.tf);
  ctx.textBaseline = 'middle';
  const arr = fpActiveCandles();
  if (!arr.length) {
    const provTxt = fpProvider || String(state.provider || '').toUpperCase();
    const live = !!state.wsLive;
    const now = Date.now();
    if (!fpEnteredAt) fpEnteredAt = now;
    let msg;
    if (live && now - fpEnteredAt < 10000) msg = 'Menghubungkan stream trade provider ' + (provTxt || state.provider || '—') + '…';
    else msg = 'Stream trade tidak tersedia dari provider ' + (provTxt || state.provider || '—') + '. Coba provider lain.';
    if (fpMsgEl.textContent !== msg) fpMsgEl.textContent = msg;
    fpMsgEl.hidden = false;
    ctx.font = "10px 'JetBrains Mono', monospace"; ctx.fillStyle = COL['--text-muted']; ctx.textAlign = 'center';
    ctx.fillText('FOOTPRINT ' + c.sym + '/USDT · ' + tf.label + ' — belum ada trade', W / 2, 22);
    if (fpInfoEl.textContent !== '') fpInfoEl.textContent = '';
    return;
  }
  fpMsgEl.hidden = true;
  const padL = 6, padR = 64, padT = 8, padB = 30;
  const plotW = Math.max(20, W - padL - padR), plotH = Math.max(20, H - padT - padB);
  const nVis = clamp(Math.round(fpZoom), 4, 200);
  let end = arr.length - Math.round(fpPan);
  if (end > arr.length) end = arr.length;
  if (end < 1) end = 1;
  const start = Math.max(0, end - nVis);
  const vis = [];
  let gHi = -Infinity, gLo = Infinity;
  const tickGuess = Math.pow(10, -dec);
  for (let i = start; i < end; i++) {
    const rows = fpRowsFor(arr[i].levels);
    if (!rows.length) { vis.push({ t: arr[i].t, rows: rows, step: 0 }); continue; }
    const hi = rows[0].p, lo = rows[rows.length - 1].p;
    let step;
    if (rows.length > 1) { step = (hi - lo) / (rows.length - 1); if (step > hi * 0.01) step = Math.max(hi * 0.01, tickGuess); }
    else step = Math.max(tickGuess * 10, hi * 0.0006);
    if (!(step > 0)) step = tickGuess;
    const half = step / 2;
    if (hi + half > gHi) gHi = hi + half;
    if (lo - half < gLo) gLo = lo - half;
    vis.push({ t: arr[i].t, rows: rows, step: step, hi: hi + half, lo: lo - half });
  }
  if (!(gHi > gLo)) { const padP = Math.max(tickGuess * 10, Math.abs(gHi) * 0.001 || tickGuess * 10); gHi += padP; gLo -= padP; }
  if (!Number.isFinite(gHi) || !Number.isFinite(gLo)) { fpDirty = false; return; }
  const yOf = function (p) { return padT + (gHi - p) / (gHi - gLo) * plotH; };
  const colW = plotW / nVis;
  const x0 = padL + (nVis - Math.max(1, vis.length)) * colW;
  const plotBot = padT + plotH;
  const hitRects = [];
  let totVol = 0, totDelta = 0;
  for (let k = 0; k < vis.length; k++) {
    const cd = vis[k];
    const cx = x0 + k * colW;
    const colX = cx + Math.max(1, colW * 0.06), colWUse = Math.max(4, colW * 0.88);
    if (!cd.rows.length) continue;
    // baris dominan (volume terbesar)
    let domIdx = -1, domV = -1, totB = 0, totA = 0;
    for (let r = 0; r < cd.rows.length; r++) {
      const rw = cd.rows[r];
      totB += rw.b; totA += rw.a;
      const tv = rw.b + rw.a;
      if (tv > domV) { domV = tv; domIdx = r; }
    }
    const delta = totA - totB, tot = totA + totB;
    totVol += tot; totDelta += delta;
    for (let r = 0; r < cd.rows.length; r++) {
      const rw = cd.rows[r];
      let y1 = yOf(rw.p + cd.step / 2), y2 = yOf(rw.p - cd.step / 2);
      if (y2 < y1) { const ty = y1; y1 = y2; y2 = ty; }
      let rh = y2 - y1;
      const midY = (y1 + y2) / 2;
      if (rh < 8) { rh = 8; y1 = midY - 4; }
      if (rh > 24) { rh = 24; y1 = midY - 12; }
      const imb = fpShowImb ? fpImb(rw.b, rw.a) : 0;
      ctx.fillStyle = withAlpha(COL['--data-down'], 0.05); ctx.fillRect(colX, y1, colWUse / 2, rh - 0.5);
      ctx.fillStyle = withAlpha(COL['--data-up'], 0.05); ctx.fillRect(colX + colWUse / 2, y1, colWUse / 2, rh - 0.5);
      if (imb !== 0) { ctx.fillStyle = withAlpha(imb > 0 ? COL['--data-up'] : COL['--data-down'], 0.22); ctx.fillRect(colX, y1, colWUse, rh - 0.5); }
      ctx.fillStyle = withAlpha(COL['--border-subtle'], 0.55); ctx.fillRect(colX + colWUse / 2 - 0.5, y1, 1, rh - 0.5);
      if (r === domIdx) { ctx.fillStyle = COL['--accent-primary']; ctx.fillRect(colX - 1.5, y1, 2, rh - 0.5); }
      if (colWUse >= 30) {
        ctx.font = "8px 'JetBrains Mono', monospace";
        const ym = y1 + rh / 2;
        const bTxt = fpShowCounts ? String(rw.bc) : fpFmt(rw.b);
        const aTxt = fpShowCounts ? String(rw.ac) : fpFmt(rw.a);
        ctx.textAlign = 'right'; ctx.fillStyle = imb < 0 ? COL['--data-down'] : COL['--text-primary'];
        ctx.fillText(bTxt, colX + colWUse / 2 - 2, ym);
        ctx.textAlign = 'left'; ctx.fillStyle = imb > 0 ? COL['--data-up'] : COL['--text-primary'];
        ctx.fillText(aTxt, colX + colWUse / 2 + 2, ym);
      }
      hitRects.push({ k: k, x: colX, y: y1, w: colWUse, h: rh, row: rw, cd: cd, tot: tot, delta: delta, totB: totB, totA: totA });
    }
    // footer per kolom: volume total & delta
    ctx.font = "700 8px 'JetBrains Mono', monospace";
    ctx.textAlign = 'center';
    if (colW >= 26) {
      ctx.fillStyle = COL['--text-primary'];
      ctx.fillText(fpFmt(tot), cx + colW / 2, plotBot + 21);
      if (fpShowDelta) {
        ctx.fillStyle = delta >= 0 ? COL['--data-up'] : COL['--data-down'];
        ctx.fillText(fpSigned(delta), cx + colW / 2, plotBot + 11);
      }
    }
    // garis kolom bawah sebagai batas candle
    ctx.fillStyle = withAlpha(COL['--border-subtle'], 0.5);
    ctx.fillRect(cx, padT, 1, plotH);
  }
  // sumbu waktu
  ctx.strokeStyle = COL['--border-strong']; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(padL + plotW + 0.5, 0); ctx.lineTo(padL + plotW + 0.5, H); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, plotBot + 0.5); ctx.lineTo(W, plotBot + 0.5); ctx.stroke();
  ctx.font = "8.5px 'JetBrains Mono', monospace"; ctx.fillStyle = COL['--text-muted']; ctx.textAlign = 'center';
  const stepK = Math.max(1, Math.ceil(58 / Math.max(10, colW)));
  for (let k = 0; k < vis.length; k++) {
    if (k % stepK !== 0) continue;
    ctx.fillText(fpTimeLabel(vis[k].t, tf.ms), x0 + (k + 0.5) * colW, H - 6);
  }
  // sumbu harga
  ctx.textAlign = 'left'; ctx.font = "8.5px 'JetBrains Mono', monospace";
  const axX = padL + plotW + 6;
  for (let i = 0; i <= 6; i++) {
    const p = gLo + (gHi - gLo) * (i / 6);
    const y = yOf(p);
    ctx.fillStyle = COL['--text-muted'];
    ctx.fillText(fmtPrice(p, dec), axX, clamp(y, 8, H - 8));
    ctx.strokeStyle = withAlpha(COL['--border-strong'], 0.6);
    ctx.beginPath(); ctx.moveTo(padL + plotW, Math.round(y) + 0.5); ctx.lineTo(padL + plotW + 4, Math.round(y) + 0.5); ctx.stroke();
  }
  // info footer panel
  const info = vis.length + ' candle · Vol ' + fpFmt(totVol) + ' · Delta ' + fpSigned(totDelta) + ' · ' + (fpProvider || String(state.provider || '').toUpperCase() || '—');
  if (fpInfoEl.textContent !== info) fpInfoEl.textContent = info;
  // crosshair + tooltip
  if (fpHover) {
    const mx = fpHover.x, my = fpHover.y;
    if (mx >= padL && mx <= padL + plotW && my >= padT && my <= plotBot) {
      ctx.strokeStyle = withAlpha(COL['--text-muted'], 0.5); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(Math.round(mx) + 0.5, padT); ctx.lineTo(Math.round(mx) + 0.5, plotBot); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(padL, Math.round(my) + 0.5); ctx.lineTo(padL + plotW, Math.round(my) + 0.5); ctx.stroke();
      ctx.setLineDash([]);
    }
    const kHover = Math.floor((mx - x0) / colW);
    let hit = null;
    for (let i = 0; i < hitRects.length; i++) {
      const hr = hitRects[i];
      if (hr.k === kHover && my >= hr.y && my <= hr.y + hr.h) { hit = hr; break; }
    }
    const lines = [];
    if (hit) {
      lines.push(fpTimeLabel(hit.cd.t, tf.ms) + ' · ' + fmtPrice(hit.row.p, dec));
      lines.push('BID ' + fpFmt(hit.row.b) + ' × ASK ' + fpFmt(hit.row.a) + '  (' + hit.row.bc + '×' + hit.row.ac + ')');
      lines.push('Candle Vol ' + fpFmt(hit.tot) + ' · Delta ' + fpSigned(hit.delta));
    } else {
      const cd = kHover >= 0 && kHover < vis.length ? vis[kHover] : null;
      if (cd && cd.rows.length) {
        let tb = 0, ta = 0;
        for (let r = 0; r < cd.rows.length; r++) { tb += cd.rows[r].b; ta += cd.rows[r].a; }
        lines.push(fpTimeLabel(cd.t, tf.ms) + ' · ' + fmtPrice(cd.rows[cd.rows.length - 1].p, dec) + ' – ' + fmtPrice(cd.rows[0].p, dec));
        lines.push('Vol ' + fpFmt(tb + ta) + ' · Delta ' + fpSigned(ta - tb) + ' · Bid ' + fpFmt(tb) + ' × Ask ' + fpFmt(ta));
      }
    }
    if (lines.length) {
      ctx.font = "9px 'JetBrains Mono', monospace";
      let tw = 0;
      for (let i = 0; i < lines.length; i++) { const wl = ctx.measureText(lines[i]).width; if (wl > tw) tw = wl; }
      const bw = tw + 14, bh = lines.length * 13 + 8;
      let tx = mx + 14, ty = my + 14;
      if (tx + bw > W - 4) tx = mx - bw - 14;
      if (tx < 4) tx = 4;
      if (ty + bh > H - 4) ty = my - bh - 14;
      if (ty < 4) ty = 4;
      ctx.fillStyle = withAlpha(COL['--bg-elev'], 0.96); ctx.strokeStyle = COL['--accent-primary']; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.rect(Math.round(tx) + 0.5, Math.round(ty) + 0.5, Math.round(bw), Math.round(bh)); ctx.fill(); ctx.stroke();
      ctx.textAlign = 'left';
      for (let i = 0; i < lines.length; i++) {
        ctx.fillStyle = i === 0 ? COL['--accent-primary'] : COL['--text-primary'];
        ctx.fillText(lines[i], tx + 7, ty + 10 + i * 13);
      }
    }
  }
  fpDirty = false;
}

    function frameExtras(now) {
    // Loop render chart. Dipanggil core.js frame() setiap frame.
    // 1) Resize chart LWC — self-healing, tidak bergantung flag.
    if (chartMode === 'lwc' && chart && lwcHostEl) {
      var w = lwcHostEl.clientWidth, hh = lwcHostEl.clientHeight;
      if (w > 8 && hh > 8 && (w !== lastChartW || hh !== lastChartH)) {
        try { chart.applyOptions({ width: w, height: hh }); } catch (e) { /* noop */ }
        lastChartW = w; lastChartH = hh;
        try { sizePanes(); } catch (e2) { /* noop */ }
      }
    }
    // 2) Canvas fallback (chart utama + pane RSI/MACD/indikator kustom)
    if (fbDirty) { try { drawFallback(); } catch (e3) { /* noop */ } }
    // 3) Volume profile
    if (vpDirty) { try { drawVolumeProfile(); } catch (e4) { /* noop */ } }
    // 4) Footprint
    if (fpDirty) { try { drawFootprint(); } catch (e5) { /* noop */ } }
    // 5) Bar replay auto
    try { replayTick(now); } catch (e6) { /* noop */ }
    // 6) Update indikator live — throttle 1500ms supaya tidak berat di ALL
    if (indDirty && (now - indLastCalc) > 1500) {
      indDirty = false;
      try { recomputeIndicators(); } catch (e7) { /* noop */ }
      try { recomputeCinds(); } catch (e8) { /* noop */ }
    }
  }

    function onFpHist(m) {
    if (!m) return;
    fpHistArr = Array.isArray(m.candles) ? m.candles : [];
    if (m.provider) fpProvider = String(m.provider).toUpperCase();
    fpLastTradeAt = Date.now();
    fpCur = null;
    if (m.reset) fpPan = 0;
    fpDirty = true;
  }

    function onFpCur(m) {
    if (!m || !m.candle) return;
    fpCur = m.candle;
    fpLastTradeAt = Date.now();
    if (m.provider) fpProvider = String(m.provider).toUpperCase();
    fpDirty = true;
  }

  /* publish the declarations above into the shared slot table */
  V['buildChartControls'] = buildChartControls;
  V['syncChartControls'] = syncChartControls;
  V['setTF'] = setTF;
  V['toggleIndicator'] = toggleIndicator;
  V['ensureChartMsg'] = ensureChartMsg;
  V['showChartMsg'] = showChartMsg;
  V['hideChartMsg'] = hideChartMsg;
  V['resizeChart'] = resizeChart;
  V['initChart'] = initChart;
  V['addLine'] = addLine;
  V['addHist'] = addHist;
  V['removeIndicators'] = removeIndicators;
  V['lineData'] = lineData;
  V['histData'] = histData;
  V['sizePanes'] = sizePanes;
  V['syncFallbackPanes'] = syncFallbackPanes;
  V['rebuildIndicators'] = rebuildIndicators;
  V['updateIndicatorsLive'] = updateIndicatorsLive;
  V['updateIndInfo'] = updateIndInfo;
  V['fitCanvas'] = fitCanvas;
  V['fbWindow'] = fbWindow;
  V['drawFbMain'] = drawFbMain;
  V['drawFbPane'] = drawFbPane;
  V['drawFallback'] = drawFallback;
  V['dedupeK'] = dedupeK;
  V['goodBar'] = goodBar;
  V['parseBinanceKlines'] = parseBinanceKlines;
  V['parseBybitKlines'] = parseBybitKlines;
  V['parseOkxKlines'] = parseOkxKlines;
  V['loadKlines'] = loadKlines;
  V['applyKlinesToChart'] = applyKlinesToChart;
  V['applyLivePrice'] = applyLivePrice;
  V['recomputeIndicators'] = recomputeIndicators;
  V['flashPrice'] = flashPrice;
  V['paintHeader'] = paintHeader;
  V['switchCoin'] = switchCoin;
  V['isOverlayType'] = isOverlayType;
  V['baseChartType'] = baseChartType;
  V['seriesOptsFor'] = seriesOptsFor;
  V['createMainSeries'] = createMainSeries;
  V['replaceMainSeries'] = replaceMainSeries;
  V['setMainSeriesData'] = setMainSeriesData;
  V['chartBars'] = chartBars;
  V['haBars'] = haBars;
  V['renkoBars'] = renkoBars;
  V['updateMainSeriesLive'] = updateMainSeriesLive;
  V['getVisibleRangeSafe'] = getVisibleRangeSafe;
  V['buildTypeControls'] = buildTypeControls;
  V['syncTypeChips'] = syncTypeChips;
  V['anyOverlayActive'] = anyOverlayActive;
  V['updateChartNotice'] = updateChartNotice;
  V['syncChartVisibility'] = syncChartVisibility;
  V['setChartType'] = setChartType;
  V['toggleVolumeProfile'] = toggleVolumeProfile;
  V['computeVolumeProfile'] = computeVolumeProfile;
  V['drawVolumeProfile'] = drawVolumeProfile;
  V['toggleDataWindow'] = toggleDataWindow;
  V['dwShow'] = dwShow;
  V['updateHeaderNotice'] = updateHeaderNotice;
  V['scheduleOlderLoad'] = scheduleOlderLoad;
  V['fetchOlderKlines'] = fetchOlderKlines;
  V['loadOlder'] = loadOlder;
  V['loadAllHistory'] = loadAllHistory;
  V['cindDefaults'] = cindDefaults;
  V['cindIsOverlay'] = cindIsOverlay;
  V['cindIsPane'] = cindIsPane;
  V['cindVisible'] = cindVisible;
  V['cindTitle'] = cindTitle;
  V['loadCinds'] = loadCinds;
  V['saveCinds'] = saveCinds;
  V['cindLineOpts'] = cindLineOpts;
  V['removeCindSeries'] = removeCindSeries;
  V['renderCinds'] = renderCinds;
  V['recomputeCinds'] = recomputeCinds;
  V['cindOverlayArrays'] = cindOverlayArrays;
  V['drawCindOverlays'] = drawCindOverlays;
  V['drawCindPanes'] = drawCindPanes;
  V['drawCindPane'] = drawCindPane;
  V['cindSummary'] = cindSummary;
  V['addCindDwRows'] = addCindDwRows;
  V['normHex'] = normHex;
  V['mkField'] = mkField;
  V['mkNumInput'] = mkNumInput;
  V['mkSelInput'] = mkSelInput;
  V['mkColorField'] = mkColorField;
  V['mkRangeField'] = mkRangeField;
  V['mkCheck'] = mkCheck;
  V['openIndicatorManager'] = openIndicatorManager;
  V['closeIndModal'] = closeIndModal;
  V['renderIndModal'] = renderIndModal;
  V['renderIndManager'] = renderIndManager;
  V['cindAdd'] = cindAdd;
  V['cindRemove'] = cindRemove;
  V['renderIndSettings'] = renderIndSettings;
  V['fpResetMain'] = fpResetMain;
  V['fpFmt'] = fpFmt;
  V['fpSigned'] = fpSigned;
  V['fpTimeLabel'] = fpTimeLabel;
  V['fpImb'] = fpImb;
  V['fpRowsFor'] = fpRowsFor;
  V['fpActiveCandles'] = fpActiveCandles;
  V['fpBindControls'] = fpBindControls;
  V['drawFootprint'] = drawFootprint;
  V['frameExtras'] = frameExtras;
  V['onFpHist'] = onFpHist;
  V['onFpCur'] = onFpCur;

  /* ------------------------------------------------------------------ */
  /* const / let + load-time statements, in the original source order   */
  /* ------------------------------------------------------------------ */
  V['chartTipEl'] = document.getElementById('chart-tip');
  V['fpWrapEl'] = document.getElementById('fp-wrap');
  V['fpCanvasEl'] = document.getElementById('fp-canvas');
  V['fpLevelsEl'] = document.getElementById('fp-levels');
  V['fpLevelsValEl'] = document.getElementById('fp-levels-val');
  V['fpDeltaEl'] = document.getElementById('fp-delta');
  V['fpImbalanceEl'] = document.getElementById('fp-imbalance');
  V['fpCountsEl'] = document.getElementById('fp-counts');
  V['fpInfoEl'] = document.getElementById('fp-info');
  V['fpMsgEl'] = document.getElementById('fp-msg');
  V['vpCanvasEl'] = document.getElementById('vp-canvas');
  V['vpBadgeEl'] = document.getElementById('vp-badge');
/* =====================================================================
     CHART — lightweight-charts (CDN ESM) + fallback canvas
     ===================================================================== */
  V['IND_TITLES'] = { MA: 'MA20 (amber) + MA50 (hot)', EMA: 'EMA12 (up) + EMA26 (down)', BB: 'Bollinger Bands 20, 2σ', RSI: 'RSI 14 — pane terpisah', MACD: 'MACD 12,26,9 — pane terpisah', VWAP: 'VWAP kumulatif' };
  V['tfBtns'] = {};
  V['indBtns'] = {};
  V['chartMode'] = 'pending';
 // 'pending' | 'lwc' | 'canvas'
  V['lwc'] = null;
  V['chart'] = null;
  V['v5Mode'] = false;
  V['paneMode'] = false;
  V['candleSeries'] = null;
  V['volSeries'] = null;
  V['indSeries'] = {};
  V['indCache'] = null;
  V['indDirty'] = false;
  V['indLastCalc'] = 0;
  V['klTimes'] = [];
  V['timeIndex'] = new Map();
  V['fbDirty'] = true;
  V['resizeObs'] = null;
  V['lastChartW'] = 0;
  V['lastChartH'] = 0;
  V['chartResizeDirty'] = false;
  V['chartMsgEl'] = null;
  V['chartMsgBtn'] = null;
  V['chartMsgText'] = null;
  V['chartReady'] = false;
/* ---------- header chart (harga besar, %, flash) ---------- */
  V['lastShownPrice'] = NaN;
  V['lastPriceCoin'] = '';
  V['priceFlashCls'] = '';
  V['priceFlashTimer'] = 0;
  V['mainSeries'] = null;
  V['curSeriesBase'] = 'candle';
  V['renkoBrick'] = 0;
  V['lastVisibleRange'] = null;
  V['vpOn'] = !!lsGet('odyssey.vp', false);
  V['vpDirty'] = true;
  V['vpResizeDirty'] = false;
  V['dwOn'] = !!lsGet('odyssey.dataWindow', false);
  V['dwBtn'] = null;
  V['lastDwIdx'] = null;
  V['fpHistArr'] = [];
  V['fpCur'] = null;
  V['fpProvider'] = '';
  V['fpLastTradeAt'] = 0;
  V['fpDirty'] = false;
  V['fpZoom'] = 36;
  V['fpPan'] = 0;
  V['fpHover'] = null;
  V['fpLevelsN'] = 30;
  V['fpShowDelta'] = true;
  V['fpShowImb'] = true;
  V['fpShowCounts'] = false;
  V['cindDirty'] = false;
  V['cindLastCalc'] = 0;
  V['paneDirty'] = false;
  V['cindPanes'] = [];
  V['allBtn'] = null;
/* =====================================================================
     v3 — ALL-TIME DATA: LAZY LOAD KE BELAKANG + CHIP ALL
     ===================================================================== */
  V['olderThrottleTimer'] = null;
/* =====================================================================
     v3 — INDIKATOR KUSTOM: 9 JENIS, HITUNG SENDIRI, PERSISTENSI
     ===================================================================== */
  V['CIND_LABEL'] = { MA: 'Moving Average', BB: 'Bollinger Bands', RSI: 'RSI', MACD: 'MACD', STOCH: 'Stochastic', ATR: 'ATR', VWAP: 'VWAP', VOLUME: 'Volume', ICHIMOKU: 'Ichimoku Cloud' };
  V['CIND_KEY'] = 'odyssey_indicators_v1';
  V['CIND_MAX'] = 8;
  V['cinds'] = [];
  V['cindEditing'] = null;
  V['cindEditTab'] = 'inputs';
  V['cindSeq'] = 1;
  V['cindSeriesMap'] = {};
/* ---------- FOOTPRINT: render canvas 2D dari agregasi trade worker ---------- */
  V['fpEnteredAt'] = 0;
  V['fpDrag'] = null;
  V['fpControlsReady'] = false;


  /* O.chart - public surface of this module */
  var __ns = O.chart = O.chart || {};
  [
        ['init', 'initChart'],
        ['frameExtras', 'frameExtras'],
        ['onFpHist', 'onFpHist'],
        ['onFpCur', 'onFpCur'],
        ['resize', 'resizeChart'],
        ['setType', 'setChartType'],
        ['applyKlines', 'applyKlinesToChart'],
        ['applyLive', 'applyLivePrice'],
        ['chartTipEl', 'chartTipEl'],
        ['fpWrapEl', 'fpWrapEl'],
        ['fpCanvasEl', 'fpCanvasEl'],
        ['fpLevelsEl', 'fpLevelsEl'],
        ['fpLevelsValEl', 'fpLevelsValEl'],
        ['fpDeltaEl', 'fpDeltaEl'],
        ['fpImbalanceEl', 'fpImbalanceEl'],
        ['fpCountsEl', 'fpCountsEl'],
        ['fpInfoEl', 'fpInfoEl'],
        ['fpMsgEl', 'fpMsgEl'],
        ['vpCanvasEl', 'vpCanvasEl'],
        ['vpBadgeEl', 'vpBadgeEl'],
        ['IND_TITLES', 'IND_TITLES'],
        ['tfBtns', 'tfBtns'],
        ['indBtns', 'indBtns'],
        ['chartMode', 'chartMode'],
        ['lwc', 'lwc'],
        ['chart', 'chart'],
        ['v5Mode', 'v5Mode'],
        ['paneMode', 'paneMode'],
        ['candleSeries', 'candleSeries'],
        ['volSeries', 'volSeries'],
        ['indSeries', 'indSeries'],
        ['indCache', 'indCache'],
        ['indDirty', 'indDirty'],
        ['indLastCalc', 'indLastCalc'],
        ['klTimes', 'klTimes'],
        ['timeIndex', 'timeIndex'],
        ['fbDirty', 'fbDirty'],
        ['resizeObs', 'resizeObs'],
        ['lastChartW', 'lastChartW'],
        ['lastChartH', 'lastChartH'],
        ['chartResizeDirty', 'chartResizeDirty'],
        ['buildChartControls', 'buildChartControls'],
        ['syncChartControls', 'syncChartControls'],
        ['setTF', 'setTF'],
        ['toggleIndicator', 'toggleIndicator'],
        ['chartMsgEl', 'chartMsgEl'],
        ['chartMsgBtn', 'chartMsgBtn'],
        ['chartMsgText', 'chartMsgText'],
        ['ensureChartMsg', 'ensureChartMsg'],
        ['showChartMsg', 'showChartMsg'],
        ['hideChartMsg', 'hideChartMsg'],
        ['resizeChart', 'resizeChart'],
        ['initChart', 'initChart'],
        ['chartReady', 'chartReady'],
        ['addLine', 'addLine'],
        ['addHist', 'addHist'],
        ['removeIndicators', 'removeIndicators'],
        ['lineData', 'lineData'],
        ['histData', 'histData'],
        ['sizePanes', 'sizePanes'],
        ['syncFallbackPanes', 'syncFallbackPanes'],
        ['rebuildIndicators', 'rebuildIndicators'],
        ['updateIndicatorsLive', 'updateIndicatorsLive'],
        ['updateIndInfo', 'updateIndInfo'],
        ['fitCanvas', 'fitCanvas'],
        ['fbWindow', 'fbWindow'],
        ['drawFbMain', 'drawFbMain'],
        ['drawFbPane', 'drawFbPane'],
        ['drawFallback', 'drawFallback'],
        ['dedupeK', 'dedupeK'],
        ['goodBar', 'goodBar'],
        ['parseBinanceKlines', 'parseBinanceKlines'],
        ['parseBybitKlines', 'parseBybitKlines'],
        ['parseOkxKlines', 'parseOkxKlines'],
        ['loadKlines', 'loadKlines'],
        ['applyKlinesToChart', 'applyKlinesToChart'],
        ['applyLivePrice', 'applyLivePrice'],
        ['recomputeIndicators', 'recomputeIndicators'],
        ['lastShownPrice', 'lastShownPrice'],
        ['lastPriceCoin', 'lastPriceCoin'],
        ['priceFlashCls', 'priceFlashCls'],
        ['priceFlashTimer', 'priceFlashTimer'],
        ['flashPrice', 'flashPrice'],
        ['paintHeader', 'paintHeader'],
        ['switchCoin', 'switchCoin'],
        ['mainSeries', 'mainSeries'],
        ['curSeriesBase', 'curSeriesBase'],
        ['renkoBrick', 'renkoBrick'],
        ['lastVisibleRange', 'lastVisibleRange'],
        ['vpOn', 'vpOn'],
        ['vpDirty', 'vpDirty'],
        ['vpResizeDirty', 'vpResizeDirty'],
        ['dwOn', 'dwOn'],
        ['dwBtn', 'dwBtn'],
        ['lastDwIdx', 'lastDwIdx'],
        ['fpHistArr', 'fpHistArr'],
        ['fpCur', 'fpCur'],
        ['fpProvider', 'fpProvider'],
        ['fpLastTradeAt', 'fpLastTradeAt'],
        ['fpDirty', 'fpDirty'],
        ['fpZoom', 'fpZoom'],
        ['fpPan', 'fpPan'],
        ['fpHover', 'fpHover'],
        ['fpLevelsN', 'fpLevelsN'],
        ['fpShowDelta', 'fpShowDelta'],
        ['fpShowImb', 'fpShowImb'],
        ['fpShowCounts', 'fpShowCounts'],
        ['cindDirty', 'cindDirty'],
        ['cindLastCalc', 'cindLastCalc'],
        ['paneDirty', 'paneDirty'],
        ['cindPanes', 'cindPanes'],
        ['allBtn', 'allBtn'],
        ['isOverlayType', 'isOverlayType'],
        ['baseChartType', 'baseChartType'],
        ['seriesOptsFor', 'seriesOptsFor'],
        ['createMainSeries', 'createMainSeries'],
        ['replaceMainSeries', 'replaceMainSeries'],
        ['setMainSeriesData', 'setMainSeriesData'],
        ['chartBars', 'chartBars'],
        ['haBars', 'haBars'],
        ['renkoBars', 'renkoBars'],
        ['updateMainSeriesLive', 'updateMainSeriesLive'],
        ['getVisibleRangeSafe', 'getVisibleRangeSafe'],
        ['buildTypeControls', 'buildTypeControls'],
        ['syncTypeChips', 'syncTypeChips'],
        ['anyOverlayActive', 'anyOverlayActive'],
        ['updateChartNotice', 'updateChartNotice'],
        ['syncChartVisibility', 'syncChartVisibility'],
        ['setChartType', 'setChartType'],
        ['toggleVolumeProfile', 'toggleVolumeProfile'],
        ['computeVolumeProfile', 'computeVolumeProfile'],
        ['drawVolumeProfile', 'drawVolumeProfile'],
        ['toggleDataWindow', 'toggleDataWindow'],
        ['dwShow', 'dwShow'],
        ['olderThrottleTimer', 'olderThrottleTimer'],
        ['updateHeaderNotice', 'updateHeaderNotice'],
        ['scheduleOlderLoad', 'scheduleOlderLoad'],
        ['fetchOlderKlines', 'fetchOlderKlines'],
        ['loadOlder', 'loadOlder'],
        ['loadAllHistory', 'loadAllHistory'],
        ['CIND_LABEL', 'CIND_LABEL'],
        ['CIND_KEY', 'CIND_KEY'],
        ['CIND_MAX', 'CIND_MAX'],
        ['cinds', 'cinds'],
        ['cindEditing', 'cindEditing'],
        ['cindEditTab', 'cindEditTab'],
        ['cindSeq', 'cindSeq'],
        ['cindSeriesMap', 'cindSeriesMap'],
        ['cindDefaults', 'cindDefaults'],
        ['cindIsOverlay', 'cindIsOverlay'],
        ['cindIsPane', 'cindIsPane'],
        ['cindVisible', 'cindVisible'],
        ['cindTitle', 'cindTitle'],
        ['loadCinds', 'loadCinds'],
        ['saveCinds', 'saveCinds'],
        ['cindLineOpts', 'cindLineOpts'],
        ['removeCindSeries', 'removeCindSeries'],
        ['renderCinds', 'renderCinds'],
        ['recomputeCinds', 'recomputeCinds'],
        ['cindOverlayArrays', 'cindOverlayArrays'],
        ['drawCindOverlays', 'drawCindOverlays'],
        ['drawCindPanes', 'drawCindPanes'],
        ['drawCindPane', 'drawCindPane'],
        ['cindSummary', 'cindSummary'],
        ['addCindDwRows', 'addCindDwRows'],
        ['normHex', 'normHex'],
        ['mkField', 'mkField'],
        ['mkNumInput', 'mkNumInput'],
        ['mkSelInput', 'mkSelInput'],
        ['mkColorField', 'mkColorField'],
        ['mkRangeField', 'mkRangeField'],
        ['mkCheck', 'mkCheck'],
        ['openIndicatorManager', 'openIndicatorManager'],
        ['closeIndModal', 'closeIndModal'],
        ['renderIndModal', 'renderIndModal'],
        ['renderIndManager', 'renderIndManager'],
        ['cindAdd', 'cindAdd'],
        ['cindRemove', 'cindRemove'],
        ['renderIndSettings', 'renderIndSettings'],
        ['fpEnteredAt', 'fpEnteredAt'],
        ['fpDrag', 'fpDrag'],
        ['fpControlsReady', 'fpControlsReady'],
        ['fpResetMain', 'fpResetMain'],
        ['fpFmt', 'fpFmt'],
        ['fpSigned', 'fpSigned'],
        ['fpTimeLabel', 'fpTimeLabel'],
        ['fpImb', 'fpImb'],
        ['fpRowsFor', 'fpRowsFor'],
        ['fpActiveCandles', 'fpActiveCandles'],
        ['fpBindControls', 'fpBindControls'],
        ['drawFootprint', 'drawFootprint']
  ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true,
      configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
  /* ------------------------------------------------------------------ */
  /* bus listeners - chart reactions that used to be wired inline        */
  /* ------------------------------------------------------------------ */
  O.bus.on('ticker', function () { if (!replay.on) liveDirty = true; });
  O.bus.on('tab-change', function (d) { if (d && d.tab === 'chart') draw.dirty = true; });

})();
