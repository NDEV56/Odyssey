/* =====================================================================
   ODYSSEY - ind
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
/* =====================================================================
   INDIKATOR — fungsi matematika murni (input: array close / klines)
   ===================================================================== */
  function calcSMA(vals, n) {
  const len = vals.length, out = new Array(len).fill(null);
  if (n <= 0 || len < n) return out;
  let sum = 0;
  for (let i = 0; i < len; i++) {
    sum += vals[i];
    if (i >= n) sum -= vals[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

  function calcEMA(vals, n) {
  const len = vals.length, out = new Array(len).fill(null);
  if (n <= 0 || len < n) return out;
  const k = 2 / (n + 1);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += vals[i];
  let prev = sum / n;
  out[n - 1] = prev;
  for (let i = n; i < len; i++) { prev = vals[i] * k + prev * (1 - k); out[i] = prev; }
  return out;
}

  function calcEMAof(arr, n) {
  const len = arr.length, out = new Array(len).fill(null);
  if (n <= 0) return out;
  let start = 0;
  while (start < len && (arr[start] == null || !Number.isFinite(arr[start]))) start++;
  if (len - start < n) return out;
  const k = 2 / (n + 1);
  let sum = 0;
  for (let i = start; i < start + n; i++) sum += arr[i];
  let prev = sum / n;
  out[start + n - 1] = prev;
  for (let i = start + n; i < len; i++) { prev = arr[i] * k + prev * (1 - k); out[i] = prev; }
  return out;
}

  function calcBB(closes, n, mult) {
  const len = closes.length;
  const mid = calcSMA(closes, n);
  const upper = new Array(len).fill(null), lower = new Array(len).fill(null);
  if (len < n) return { mid, upper, lower };
  for (let i = n - 1; i < len; i++) {
    const m = mid[i];
    let s = 0;
    for (let j = i - n + 1; j <= i; j++) { const d = closes[j] - m; s += d * d; }
    const sd = Math.sqrt(s / n);
    upper[i] = m + mult * sd;
    lower[i] = m - mult * sd;
  }
  return { mid, upper, lower };
}

  function calcRSI(closes, n) {
  const len = closes.length, out = new Array(len).fill(null);
  if (len <= n) return out;
  let gain = 0, loss = 0;
  for (let i = 1; i <= n; i++) { const d = closes[i] - closes[i - 1]; if (d >= 0) gain += d; else loss -= d; }
  let avgG = gain / n, avgL = loss / n;
  out[n] = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
  for (let i = n + 1; i < len; i++) {
    const d = closes[i] - closes[i - 1];
    const g = d > 0 ? d : 0, l = d < 0 ? -d : 0;
    avgG = (avgG * (n - 1) + g) / n;
    avgL = (avgL * (n - 1) + l) / n;
    out[i] = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
  }
  return out;
}

  function calcMACD(closes, fast, slow, sig) {
  const ef = calcEMA(closes, fast), es = calcEMA(closes, slow);
  const len = closes.length;
  const macd = new Array(len).fill(null);
  for (let i = 0; i < len; i++) if (ef[i] != null && es[i] != null) macd[i] = ef[i] - es[i];
  const signal = calcEMAof(macd, sig);
  const hist = new Array(len).fill(null);
  for (let i = 0; i < len; i++) if (macd[i] != null && signal[i] != null) hist[i] = macd[i] - signal[i];
  return { macd, signal, hist };
}

  function calcVWAP(kl) {
  const len = kl.length, out = new Array(len).fill(null);
  let pv = 0, vv = 0;
  for (let i = 0; i < len; i++) {
    const k = kl[i];
    const tp = (k.high + k.low + k.close) / 3;
    const v = k.volume > 0 ? k.volume : 0;
    pv += tp * v; vv += v;
    out[i] = vv > 0 ? pv / vv : tp;
  }
  return out;
}

  function computeIndicators(kl) {
  const closes = new Array(kl.length);
  for (let i = 0; i < kl.length; i++) closes[i] = kl[i].close;
  const res = { len: kl.length, MA20: null, MA50: null, EMA12: null, EMA26: null, BB: null, RSI: null, MACD: null, VWAP: null, closes };
  if (!closes.length) return res;
  res.MA20 = calcSMA(closes, 20);
  res.MA50 = calcSMA(closes, 50);
  res.EMA12 = calcEMA(closes, 12);
  res.EMA26 = calcEMA(closes, 26);
  res.BB = calcBB(closes, 20, 2);
  res.RSI = calcRSI(closes, 14);
  res.MACD = calcMACD(closes, 12, 26, 9);
  res.VWAP = calcVWAP(kl);
  return res;
}

  function fmtInd(v) {
  if (v == null || !Number.isFinite(+v)) return '—';
  const n = +v, a = Math.abs(n);
  return (n >= 0 ? '+' : '') + n.toFixed(a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 4 : 6);
}

  function lastValid(arr) {
  if (!arr) return null;
  for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null && Number.isFinite(arr[i])) return arr[i];
  return null;
}

/* ---------- perhitungan indikator (murni, tanpa library) ---------- */
  function srcVals(kl, src) {
  const n = kl.length, out = new Array(n);
  for (let i = 0; i < n; i++) {
    const k = kl[i];
    if (src === 'open') out[i] = k.open;
    else if (src === 'high') out[i] = k.high;
    else if (src === 'low') out[i] = k.low;
    else if (src === 'hl2') out[i] = (k.high + k.low) / 2;
    else if (src === 'hlc3') out[i] = (k.high + k.low + k.close) / 3;
    else if (src === 'ohlc4') out[i] = (k.open + k.high + k.low + k.close) / 4;
    else out[i] = k.close;
  }
  return out;
}

  function calcSMAof(arr, n) {
  const len = arr.length, out = new Array(len).fill(null);
  let st = 0; while (st < len && (arr[st] == null || !Number.isFinite(arr[st]))) st++;
  if (n <= 0 || len - st < n) return out;
  let sum = 0;
  for (let i = st; i < len; i++) {
    sum += arr[i] == null ? 0 : arr[i];
    if (i >= st + n) sum -= arr[i - n] == null ? 0 : arr[i - n];
    if (i >= st + n - 1) out[i] = sum / n;
  }
  return out;
}

  function calcWMAof(arr, n) {
  const len = arr.length, out = new Array(len).fill(null);
  let st = 0; while (st < len && (arr[st] == null || !Number.isFinite(arr[st]))) st++;
  if (n <= 0 || len - st < n) return out;
  const denom = n * (n + 1) / 2;
  for (let i = st + n - 1; i < len; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) { const v = arr[i - n + 1 + j]; s += (v == null ? 0 : v) * (j + 1); }
    out[i] = s / denom;
  }
  return out;
}

  function calcWMA(vals, n) {
  const len = vals.length, out = new Array(len).fill(null);
  if (n <= 0 || len < n) return out;
  const denom = n * (n + 1) / 2;
  for (let i = n - 1; i < len; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) s += vals[i - n + 1 + j] * (j + 1);
    out[i] = s / denom;
  }
  return out;
}

  function calcRMA(vals, n) {
  const len = vals.length, out = new Array(len).fill(null);
  if (n <= 0 || len < n) return out;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += vals[i];
  let prev = sum / n;
  out[n - 1] = prev;
  for (let i = n; i < len; i++) { prev = (prev * (n - 1) + vals[i]) / n; out[i] = prev; }
  return out;
}

  function calcHMA(vals, n) {
  const len = vals.length, out = new Array(len).fill(null);
  const half = Math.max(1, Math.round(n / 2)), sq = Math.max(1, Math.round(Math.sqrt(n)));
  const w1 = calcWMA(vals, half), w2 = calcWMA(vals, n);
  const diff = new Array(len).fill(null);
  for (let i = 0; i < len; i++) if (w1[i] != null && w2[i] != null) diff[i] = 2 * w1[i] - w2[i];
  return calcWMAof(diff, sq);
}

  function calcATR(kl, n) {
  const len = kl.length, out = new Array(len).fill(null);
  if (n <= 0 || len <= n) return out;
  const tr = new Array(len);
  tr[0] = kl[0].high - kl[0].low;
  for (let i = 1; i < len; i++) tr[i] = Math.max(kl[i].high - kl[i].low, Math.abs(kl[i].high - kl[i - 1].close), Math.abs(kl[i].low - kl[i - 1].close));
  let sum = 0;
  for (let i = 1; i <= n; i++) sum += tr[i];
  let prev = sum / n;
  out[n] = prev;
  for (let i = n + 1; i < len; i++) { prev = (prev * (n - 1) + tr[i]) / n; out[i] = prev; }
  return out;
}

  function calcStoch(kl, kLen, dLen, smooth) {
  const len = kl.length, rawK = new Array(len).fill(null);
  for (let i = kLen - 1; i < len; i++) {
    let hh = -Infinity, ll = Infinity;
    for (let j = i - kLen + 1; j <= i; j++) { if (kl[j].high > hh) hh = kl[j].high; if (kl[j].low < ll) ll = kl[j].low; }
    rawK[i] = hh === ll ? 50 : (kl[i].close - ll) / (hh - ll) * 100;
  }
  const k = calcSMAof(rawK, smooth);
  const d = calcSMAof(k, dLen);
  return { k: k, d: d, rawK: rawK };
}

  function calcIchimoku(kl, tenkanN, kijunN, senkouN, disp) {
  const len = kl.length;
  const mid = function (n) {
    const out = new Array(len).fill(null);
    for (let i = n - 1; i < len; i++) {
      let hh = -Infinity, ll = Infinity;
      for (let j = i - n + 1; j <= i; j++) { if (kl[j].high > hh) hh = kl[j].high; if (kl[j].low < ll) ll = kl[j].low; }
      out[i] = (hh + ll) / 2;
    }
    return out;
  };
  const tenkan = mid(tenkanN), kijun = mid(kijunN), sbRaw = mid(senkouN);
  const senkouA = new Array(len).fill(null), senkouB = new Array(len).fill(null), chikou = new Array(len).fill(null);
  for (let i = 0; i < len; i++) {
    const to = i + disp;
    if (to < len) {
      if (tenkan[i] != null && kijun[i] != null) senkouA[to] = (tenkan[i] + kijun[i]) / 2;
      if (sbRaw[i] != null) senkouB[to] = sbRaw[i];
    }
    const back = i - disp;
    if (back >= 0 && back < len) chikou[back] = kl[i].close;
  }
  return { tenkan: tenkan, kijun: kijun, senkouA: senkouA, senkouB: senkouB, chikou: chikou };
}

  function computeCindRaw(type, kl, inp) {
  const n = kl.length;
  if (type === 'MA') {
    const src = srcVals(kl, inp.source || 'close'), len = Math.max(1, Math.round(+inp.length || 20));
    const t = String(inp.type || 'SMA').toUpperCase();
    let arr;
    if (t === 'EMA') arr = calcEMA(src, len);
    else if (t === 'WMA') arr = calcWMA(src, len);
    else if (t === 'RMA') arr = calcRMA(src, len);
    else if (t === 'HMA') arr = calcHMA(src, len);
    else arr = calcSMA(src, len);
    return { main: arr };
  }
  if (type === 'BB') {
    const src = srcVals(kl, inp.source || 'close');
    const len = Math.max(2, Math.round(+inp.length || 20)), mult = +inp.mult > 0 ? +inp.mult : 2;
    const b = calcBB(src, len, mult);
    return { mid: b.mid, upper: b.upper, lower: b.lower };
  }
  if (type === 'RSI') return { main: calcRSI(srcVals(kl, inp.source || 'close'), Math.max(2, Math.round(+inp.length || 14))) };
  if (type === 'MACD') return calcMACD(srcVals(kl, 'close'), Math.max(1, Math.round(+inp.fast || 12)), Math.max(2, Math.round(+inp.slow || 26)), Math.max(1, Math.round(+inp.signal || 9)));
  if (type === 'STOCH') return calcStoch(kl, Math.max(1, Math.round(+inp.k || 14)), Math.max(1, Math.round(+inp.d || 3)), Math.max(1, Math.round(+inp.smooth || 3)));
  if (type === 'ATR') return { main: calcATR(kl, Math.max(1, Math.round(+inp.length || 14))) };
  if (type === 'VWAP') return { main: calcVWAP(kl) };
  if (type === 'VOLUME') {
    const v = new Array(n), dir = new Array(n);
    for (let i = 0; i < n; i++) { v[i] = kl[i].volume || 0; dir[i] = i ? (kl[i].close >= kl[i - 1].close ? 1 : -1) : 1; }
    return { vol: v, dir: dir };
  }
  if (type === 'ICHIMOKU') return calcIchimoku(kl, Math.max(1, Math.round(+inp.tenkan || 9)), Math.max(1, Math.round(+inp.kijun || 26)), Math.max(1, Math.round(+inp.senkou || 52)), Math.max(1, Math.round(+inp.disp || 26)));
  return {};
}

  function applyOffsetArr(arr, off) {
  const n = arr.length; off = Math.round(+off || 0);
  if (!off) return arr;
  const out = new Array(n).fill(null);
  for (let i = 0; i < n; i++) { const j = i - off; if (j >= 0 && j < n) out[i] = arr[j]; }
  return out;
}

  function resampleKlines(kl, msFrom, msTo) {
  if (!(msTo > msFrom)) return null;
  const out = [];
  let cur = null;
  for (let i = 0; i < kl.length; i++) {
    const k = kl[i];
    const b = Math.floor(k.time * 1000 / msTo) * msTo / 1000;
    if (!cur || cur.time !== b) { cur = { time: b, open: k.open, high: k.high, low: k.low, close: k.close, volume: k.volume || 0 }; out.push(cur); }
    else { if (k.high > cur.high) cur.high = k.high; if (k.low < cur.low) cur.low = k.low; cur.close = k.close; cur.volume += k.volume || 0; }
  }
  return out;
}

  function mapResampledToChart(raw, rkl, ckl) {
  const out = {};
  for (const key in raw) {
    const arr = raw[key];
    if (!Array.isArray(arr)) continue;
    const m = new Array(ckl.length).fill(null);
    let j = 0;
    for (let i = 0; i < ckl.length; i++) {
      while (j + 1 < rkl.length && rkl[j + 1].time <= ckl[i].time) j++;
      if (rkl[j] && rkl[j].time <= ckl[i].time) m[i] = arr[j];
    }
    out[key] = m;
  }
  return out;
}

  function cindCompute(inst, klines, tfMs) {
  /* pure: klines + tfMs are passed in by the caller (chart.js) */
  const kl = Array.isArray(klines) ? klines : [];
  if (!kl.length) return {};
  const tf = inst.inputs.tf || 'chart';
  let raw;
  if (tf !== 'chart') {
    const toMs = getTF(tf).ms;
    const r = resampleKlines(kl, +tfMs || getTF('15m').ms, toMs);
    if (r && r.length) raw = mapResampledToChart(computeCindRaw(inst.type, r, inst.inputs), r, kl);
    else raw = computeCindRaw(inst.type, kl, inst.inputs);
  } else raw = computeCindRaw(inst.type, kl, inst.inputs);
  const off = Math.round(+inst.inputs.offset || 0);
  if (off) { for (const k in raw) if (Array.isArray(raw[k])) raw[k] = applyOffsetArr(raw[k], off); }
  return raw;
}

  /* publish the declarations above into the shared slot table */
  V['calcSMA'] = calcSMA;
  V['calcEMA'] = calcEMA;
  V['calcEMAof'] = calcEMAof;
  V['calcBB'] = calcBB;
  V['calcRSI'] = calcRSI;
  V['calcMACD'] = calcMACD;
  V['calcVWAP'] = calcVWAP;
  V['computeIndicators'] = computeIndicators;
  V['fmtInd'] = fmtInd;
  V['lastValid'] = lastValid;
  V['srcVals'] = srcVals;
  V['calcSMAof'] = calcSMAof;
  V['calcWMAof'] = calcWMAof;
  V['calcWMA'] = calcWMA;
  V['calcRMA'] = calcRMA;
  V['calcHMA'] = calcHMA;
  V['calcATR'] = calcATR;
  V['calcStoch'] = calcStoch;
  V['calcIchimoku'] = calcIchimoku;
  V['computeCindRaw'] = computeCindRaw;
  V['applyOffsetArr'] = applyOffsetArr;
  V['resampleKlines'] = resampleKlines;
  V['mapResampledToChart'] = mapResampledToChart;
  V['cindCompute'] = cindCompute;


  /* O.ind - public surface of this module */
  var __ns = O.ind = O.ind || {};
  [
        ['calcSMA', 'calcSMA'],
        ['calcEMA', 'calcEMA'],
        ['calcEMAof', 'calcEMAof'],
        ['calcBB', 'calcBB'],
        ['calcRSI', 'calcRSI'],
        ['calcMACD', 'calcMACD'],
        ['calcVWAP', 'calcVWAP'],
        ['computeIndicators', 'computeIndicators'],
        ['fmtInd', 'fmtInd'],
        ['lastValid', 'lastValid'],
        ['srcVals', 'srcVals'],
        ['calcSMAof', 'calcSMAof'],
        ['calcWMAof', 'calcWMAof'],
        ['calcWMA', 'calcWMA'],
        ['calcRMA', 'calcRMA'],
        ['calcHMA', 'calcHMA'],
        ['calcATR', 'calcATR'],
        ['calcStoch', 'calcStoch'],
        ['calcIchimoku', 'calcIchimoku'],
        ['computeCindRaw', 'computeCindRaw'],
        ['applyOffsetArr', 'applyOffsetArr'],
        ['resampleKlines', 'resampleKlines'],
        ['mapResampledToChart', 'mapResampledToChart'],
        ['cindCompute', 'cindCompute']
  ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true,
      configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
})();
