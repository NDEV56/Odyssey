/* =====================================================================
   ODYSSEY - macro
   Halaman MACRO lengkap: FRED (langsung / proxy server.py) + World Bank.
   Classic script (no modules / no build step). Registers onto
   window.ODYSSEY. Load order: core, indicators, chart, drawing,
   panels, season, macro, app.
   ===================================================================== */
(function () {
  'use strict';

  var O = window.ODYSSEY = window.ODYSSEY || {};
  var V = O._v || (O._v = {});

  /* ------------------------------------------------------------------ */
  /* constants + module state                                           */
  /* ------------------------------------------------------------------ */
  var FRED_LS = 'odyssey_fred_key';
  var FRED_DIRECT = 'https://api.stlouisfed.org/fred/series/observations';
  var FRED_MAX_CONC = 8;
  var FRED_TTL_FAST = 60 * 60 * 1000;
  var FRED_TTL_SLOW = 6 * 60 * 60 * 1000;
  var MACRO_STALE_MS = 5 * 60 * 1000;
  var MACRO_AUTO_MS = 30 * 60 * 1000;

  var FRED_SERIES = {
    DGS1MO: { freq: 'daily', limit: 400 },
    DGS3MO: { freq: 'daily', limit: 400 },
    DGS6MO: { freq: 'daily', limit: 400 },
    DGS1: { freq: 'daily', limit: 400 },
    DGS2: { freq: 'daily', limit: 400 },
    DGS3: { freq: 'daily', limit: 400 },
    DGS5: { freq: 'daily', limit: 400 },
    DGS7: { freq: 'daily', limit: 400 },
    DGS10: { freq: 'daily', limit: 400 },
    DGS20: { freq: 'daily', limit: 400 },
    DGS30: { freq: 'daily', limit: 400 },
    FEDFUNDS: { freq: 'monthly', limit: 120 },
    DFF: { freq: 'daily', limit: 400 },
    EFFR: { freq: 'daily', limit: 400 },
    CPIAUCSL: { freq: 'monthly', limit: 120 },
    CPILFESL: { freq: 'monthly', limit: 120 },
    PCEPI: { freq: 'monthly', limit: 120 },
    PCEPILFE: { freq: 'monthly', limit: 120 },
    PAYEMS: { freq: 'monthly', limit: 120 },
    UNRATE: { freq: 'monthly', limit: 120 },
    ICSA: { freq: 'weekly', limit: 200 },
    M2SL: { freq: 'monthly', limit: 120 },
    M1SL: { freq: 'monthly', limit: 120 },
    T10Y2Y: { freq: 'daily', limit: 400 },
    T10Y3M: { freq: 'daily', limit: 400 },
    RSAFS: { freq: 'monthly', limit: 120 },
    INDPRO: { freq: 'monthly', limit: 120 },
    HOUST: { freq: 'monthly', limit: 120 },
    UMCSENT: { freq: 'monthly', limit: 120 },
    GDPC1: { freq: 'quarterly', limit: 40 },
    DTWEXBGS: { freq: 'daily', limit: 400 },
    DCOILWTICO: { freq: 'daily', limit: 400 }
  };

  var YC_TENORS = [
    ['DGS1MO', '1M'], ['DGS3MO', '3M'], ['DGS6MO', '6M'], ['DGS1', '1Y'],
    ['DGS2', '2Y'], ['DGS3', '3Y'], ['DGS5', '5Y'], ['DGS7', '7Y'],
    ['DGS10', '10Y'], ['DGS20', '20Y'], ['DGS30', '30Y']
  ];

  var FLAGS = {
    USA: '🇺🇸', EMU: '🇪🇺', CHN: '🇨🇳', JPN: '🇯🇵',
    GBR: '🇬🇧', IDN: '🇮🇩', IND: '🇮🇳', KOR: '🇰🇷'
  };

  var CB_BANKS = [
    { bank: 'The Fed', code: 'USA', series: 'DFF', rate: 4.33 },
    { bank: 'ECB', code: 'EMU', series: '', rate: 2.15 },
    { bank: 'PBoC', code: 'CHN', series: '', rate: 3.00 },
    { bank: 'BOJ', code: 'JPN', series: '', rate: 0.50 },
    { bank: 'BOE', code: 'GBR', series: '', rate: 4.00 },
    { bank: 'Bank Indonesia', code: 'IDN', series: '', rate: 4.75 },
    { bank: 'RBI', code: 'IND', series: '', rate: 5.50 },
    { bank: 'BOK', code: 'KOR', series: '', rate: 2.50 }
  ];

  var MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  var fredCache = {};
  var fredInflight = {};
  var fredQueue = [];
  var fredActive = 0;

  var mState = {
    inited: false,
    loading: false,
    loadedAt: 0,
    ok: false,
    keyMissing: false,
    src: {},
    errs: {},
    run: 0,
    fredErr: ''
  };

  var wbInfl = null;
  var snapOpenCode = null;
  var snapTimer = 0;
  var snapTries = 0;
  var tipEl = null;
  var hoverBound = false;
  var chartRegistry = {};
  var chartHover = {};
  var redrawRaf = 0;
  var resizeObs = null;
  var modalKeyHandler = null;

  /* ------------------------------------------------------------------ */
  /* FRED key + low level fetch                                         */
  /* ------------------------------------------------------------------ */
  function fredKey() {
    try {
      var k = localStorage.getItem(FRED_LS);
      return k ? String(k).trim() : '';
    } catch (e) { return ''; }
  }

  function setFredKey(k) {
    try {
      if (k) localStorage.setItem(FRED_LS, k);
      else localStorage.removeItem(FRED_LS);
    } catch (e) { /* storage diblokir */ }
  }

  function fredIsNetErr(e) {
    if (!e) return false;
    return e.name === 'TypeError' || e.name === 'AbortError';
  }

  function fredDirectUrl(id, limit, order, key) {
    return FRED_DIRECT + '?series_id=' + encodeURIComponent(id) +
      '&api_key=' + encodeURIComponent(key) +
      '&file_type=json&sort_order=' + order + '&limit=' + limit;
  }

  function fredProxyUrl(id, limit, order) {
    return API_BASE + '/api/fred?series=' + encodeURIComponent(id) +
      '&limit=' + limit + '&order=' + order;
  }

  function fredRawGet(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var ctrl = new AbortController();
      var done = false;
      var to = setTimeout(function () { try { ctrl.abort(); } catch (e) { /* noop */ } }, timeoutMs || 10000);
      fetch(url, { signal: ctrl.signal, cache: 'no-store' }).then(function (r) {
        if (!r.ok) {
          var err = new Error('HTTP ' + r.status);
          err.status = r.status;
          return r.text().then(function (t) {
            try {
              var j = JSON.parse(t);
              if (j && (j.error || j.error_message)) err.detail = String(j.error || j.error_message);
            } catch (e2) { /* body bukan JSON */ }
            throw err;
          });
        }
        return r.json();
      }).then(function (j) {
        if (done) return;
        done = true;
        clearTimeout(to);
        resolve(j);
      }, function (e) {
        if (done) return;
        done = true;
        clearTimeout(to);
        reject(e);
      });
    });
  }

  function fredParse(j) {
    var out = [];
    var obs = j && j.observations;
    if (!Array.isArray(obs)) return out;
    for (var i = 0; i < obs.length; i++) {
      var o = obs[i] || {};
      var raw = o.value;
      if (raw == null) continue;
      var s = String(raw).trim();
      if (!s || s === '.') continue;
      var v = parseFloat(s);
      if (!isFinite(v)) continue;
      out.push({ date: String(o.date || ''), value: v });
    }
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return out;
  }

  function fredPump() {
    while (fredActive < FRED_MAX_CONC && fredQueue.length) {
      var job = fredQueue.shift();
      fredActive++;
      Promise.resolve().then(job.fn).then(job.res, job.rej).then(function () {
        fredActive--;
        fredPump();
      });
    }
  }

  function fredSlot(fn) {
    return new Promise(function (resolve, reject) {
      fredQueue.push({ fn: fn, res: resolve, rej: reject });
      fredPump();
    });
  }

  function fredDoFetch(id, meta) {
    var limit = meta.limit;
    var order = 'asc';
    var ttl = (meta.freq === 'daily' || meta.freq === 'weekly') ? FRED_TTL_FAST : FRED_TTL_SLOW;
    var key = fredKey();
    var attempts = [];
    if (key) attempts.push({ src: 'direct', url: fredDirectUrl(id, limit, order, key) });
    attempts.push({ src: 'proxy', url: fredProxyUrl(id, limit, order) });
    var idx = 0;
    var lastErr = null;

    function next() {
      if (idx >= attempts.length) return Promise.reject(lastErr || new Error('Gagal memuat ' + id));
      var at = attempts[idx++];
      return fredRawGet(at.url, 11000).then(function (j) {
        if (!j || !Array.isArray(j.observations)) throw new Error('Respons FRED tidak valid');
        var hist = fredParse(j);
        var entry = {
          ts: Date.now(),
          latest: hist.length ? hist[hist.length - 1] : null,
          history: hist,
          ttl: ttl,
          src: at.src
        };
        fredCache[id] = entry;
        return { id: id, latest: entry.latest, history: hist, src: at.src, cached: false };
      }, function (e) {
        lastErr = e;
        if (at.src === 'direct' && fredIsNetErr(e)) return next();
        throw e;
      });
    }
    return next();
  }

  function fredFetch(id) {
    var meta = FRED_SERIES[id];
    if (!meta) return Promise.reject(new Error('Series tidak dikenal: ' + id));
    var now = Date.now();
    var c = fredCache[id];
    if (c && (now - c.ts) < c.ttl) {
      return Promise.resolve({ id: id, latest: c.latest, history: c.history, src: c.src, cached: true });
    }
    if (fredInflight[id]) return fredInflight[id];
    var p = fredSlot(function () { return fredDoFetch(id, meta); }).then(function (res) {
      delete fredInflight[id];
      return res;
    }, function (err) {
      delete fredInflight[id];
      throw err;
    });
    fredInflight[id] = p;
    return p;
  }

  function fredHist(id) {
    var c = fredCache[id];
    return c && c.history ? c.history : null;
  }

  function fredLatest(id) {
    var c = fredCache[id];
    return c && c.latest ? c.latest : null;
  }

  function fredVal(id) {
    var l = fredLatest(id);
    return l && isFinite(l.value) ? l.value : null;
  }

  /* ------------------------------------------------------------------ */
  /* error + status helpers                                             */
  /* ------------------------------------------------------------------ */
  function mErrText(e) {
    if (!e) return 'Gagal';
    var s;
    if (e.status) s = 'HTTP ' + e.status + (e.detail ? ' · ' + e.detail : '');
    else if (e.name === 'AbortError') s = 'Waktu habis';
    else if (e.name === 'TypeError') s = 'Jaringan/CORS gagal';
    else s = String(e.message || e);
    return s.length > 140 ? s.slice(0, 137) + '…' : s;
  }

  function mErrTextFromErrs() {
    var ids = Object.keys(mState.errs);
    if (!ids.length) return '';
    return mState.errs[ids[0]];
  }

  function mFmt(v, dec) {
    if (v == null || !isFinite(v)) return '—';
    return Number(v).toFixed(dec == null ? 2 : dec);
  }

  function mSigned(v, dec, suffix) {
    if (v == null || !isFinite(v)) return '—';
    var n = Number(v);
    return (n > 0 ? '+' : '') + n.toFixed(dec == null ? 2 : dec) + (suffix || '');
  }

  function mClass(v) {
    if (v == null || !isFinite(v) || Math.abs(v) < 1e-9) return 'flat';
    return v > 0 ? 'up' : 'down';
  }

  function mDateId(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return String(iso || '—');
    return (+m[3]) + ' ' + (MONTHS_ID[(+m[2]) - 1] || m[2]) + ' ' + m[1];
  }

  function mMonthId(ym) {
    var m = /^(\d{4})-(\d{2})/.exec(String(ym || ''));
    if (!m) return String(ym || '—');
    return (MONTHS_ID[(+m[2]) - 1] || m[2]) + ' ' + m[1];
  }

  function mWibClock() {
    var d = new Date(Date.now() + 7 * 3600 * 1000);
    return pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds());
  }

  function mYoY(hist, back) {
    if (!hist || hist.length <= back) return null;
    var a = hist[hist.length - 1 - back].value;
    var b = hist[hist.length - 1].value;
    if (!isFinite(a) || !isFinite(b) || a === 0) return null;
    return (b / a - 1) * 100;
  }

  function monthMap(hist) {
    var out = {};
    if (!hist) return out;
    for (var i = 0; i < hist.length; i++) {
      var k = String(hist[i].date || '').slice(0, 7);
      if (k) out[k] = hist[i];
    }
    return out;
  }

  function setBadge(text, warn) {
    var el = document.getElementById('macro-src-badge');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('warn', !!warn);
  }

  function setUpdated() {
    var el = document.getElementById('macro-updated');
    if (!el) return;
    el.textContent = 'Diperbarui ' + mWibClock() + ' WIB';
  }

  function setToolbarBusy(on) {
    var b = document.getElementById('macro-refresh');
    if (!b) return;
    b.disabled = !!on;
    b.textContent = on ? 'Memuat…' : 'Muat ulang';
  }

  function setStatus(el, text, colorVar) {
    if (!el) return;
    el.textContent = text;
    el.style.color = colorVar ? (COL[colorVar] || '') : '';
  }

  function updateSourceBadge(okCount, total) {
    var el = document.getElementById('macro-src-badge');
    var fails = total - okCount;
    if (!okCount) {
      setBadge('GAGAL MEMUAT FRED', true);
      if (el) el.title = mErrTextFromErrs();
      return;
    }
    var txt = (mState.src.direct && mState.src.proxy) ? 'SUMBER: FRED LANGSUNG + PROXY SERVER' :
      (mState.src.direct ? 'SUMBER: FRED LANGSUNG' : 'SUMBER: PROXY SERVER');
    if (fails) txt += ' · ' + fails + ' SERI GAGAL';
    setBadge(txt, false);
    if (el) {
      var ids = Object.keys(mState.errs);
      el.title = ids.length ? ('Gagal: ' + ids.join(', ')) : '';
    }
  }

  /* ------------------------------------------------------------------ */
  /* backend health + orchestrator                                      */
  /* ------------------------------------------------------------------ */
  function checkMacroBackend() {
    return new Promise(function (resolve) {
      var ctrl = new AbortController();
      var done = false;
      var to = setTimeout(function () { try { ctrl.abort(); } catch (e) { /* noop */ } }, 2500);
      fetch(API_BASE + '/health', { signal: ctrl.signal, cache: 'no-store' }).then(function (r) {
        if (done) return;
        done = true;
        clearTimeout(to);
        resolve(!!r.ok);
      }, function () {
        if (done) return;
        done = true;
        clearTimeout(to);
        resolve(false);
      });
    });
  }

  function loadWbInflYears() {
    return new Promise(function (resolve) {
      try {
        var fn = V['wbFetch'];
        if (typeof fn !== 'function') { wbInfl = null; resolve(null); return; }
        var p = fn('FP.CPI.TOTL.ZG');
        if (p && typeof p.then === 'function') {
          p.then(function (map) { wbInfl = map || null; resolve(wbInfl); }, function () { wbInfl = null; resolve(null); });
        } else {
          wbInfl = p || null;
          resolve(wbInfl);
        }
      } catch (e) { wbInfl = null; resolve(null); }
    });
  }

  function finishMacroLoad() {
    mState.loading = false;
    setToolbarBusy(false);
  }

  function macroLoadAll(force) {
    if (mState.loading) return;
    mState.loading = true;
    var run = ++mState.run;
    if (force) { fredCache = {}; fredInflight = {}; }
    mState.errs = {};
    mState.src = {};
    mState.fredErr = '';
    setToolbarBusy(true);
    setBadge('MEMUAT…', false);
    try { hideTip(); } catch (e) { /* noop */ }
    renderCalendar();
    renderSnapshot();
    ensureCompactMacroButton();
    var wbP = loadWbInflYears();
    var key = fredKey();
    var availP = key ? Promise.resolve(true) : checkMacroBackend();

    availP.then(function (fredAvailable) {
      if (run !== mState.run) return null;
      if (!fredAvailable) {
        return wbP.then(function () {
          if (run !== mState.run) return;
          mState.loadedAt = Date.now();
          mState.keyMissing = true;
          mState.ok = false;
          mState.fredErr = '';
          setBadge('FRED BELUM AKTIF', true);
          setUpdated();
          renderNoFred();
          finishMacroLoad();
        });
      }
      mState.keyMissing = false;
      setBadge('MEMUAT FRED…', false);
      var ids = Object.keys(FRED_SERIES);
      var jobs = ids.map(function (id) {
        return fredFetch(id).then(function (res) {
          if (res && res.src) mState.src[res.src] = true;
          return true;
        }, function (e) {
          mState.errs[id] = mErrText(e);
          return false;
        });
      });
      return Promise.all(jobs).then(function (oks) {
        if (run !== mState.run) return null;
        var okCount = 0;
        for (var i = 0; i < oks.length; i++) if (oks[i]) okCount++;
        mState.loadedAt = Date.now();
        mState.ok = okCount > 0;
        mState.fredErr = okCount ? '' : (mErrTextFromErrs() || 'Gagal memuat data FRED');
        updateSourceBadge(okCount, ids.length);
        setUpdated();
        return wbP.then(function () {
          if (run !== mState.run) return;
          renderAllFred();
          renderSnapshot();
          finishMacroLoad();
        });
      });
    }).catch(function (e) {
      if (run !== mState.run) return;
      mState.loadedAt = Date.now();
      mState.ok = false;
      mState.fredErr = mErrText(e);
      setBadge('GAGAL MEMUAT', true);
      setUpdated();
      try { renderAllFred(); } catch (e2) { /* noop */ }
      finishMacroLoad();
    });
  }

  /* ------------------------------------------------------------------ */
  /* no-key placeholders + compact right-panel button                   */
  /* ------------------------------------------------------------------ */
  function buildNoKeyPlaceholder() {
    var ph = h('div', 'ms-placeholder');
    ph.appendChild(h('div', 'mp-title', 'DATA FRED BELUM AKTIF'));
    ph.appendChild(h('p', '', 'Masukkan FRED API Key untuk membuka:'));
    var ul = document.createElement('ul');
    [
      'US Yield Curve (11 tenor)',
      'Fed Funds vs CPI',
      '10Y-2Y Spread (indikator resesi)',
      'NFP & Unemployment',
      'M2 / M1 money supply',
      'Retail Sales, Housing, Sentiment'
    ].forEach(function (t) { ul.appendChild(h('li', '', t)); });
    ph.appendChild(ul);
    var btn = h('button', 'btn btn-primary', 'Masukkan FRED API Key');
    btn.type = 'button';
    btn.addEventListener('click', openFredModal);
    ph.appendChild(btn);
    return ph;
  }

  function setNoKey(secId, on) {
    var body = document.getElementById(secId);
    if (!body) return;
    body.classList.toggle('nokey', !!on);
    var ph = null;
    for (var i = 0; i < body.children.length; i++) {
      if (body.children[i].classList && body.children[i].classList.contains('ms-nokey')) { ph = body.children[i]; break; }
    }
    if (on) {
      if (!ph) {
        ph = buildNoKeyPlaceholder();
        ph.classList.add('ms-nokey');
        body.appendChild(ph);
      }
      ph.hidden = false;
    } else if (ph) {
      ph.hidden = true;
    }
  }

  function setNoKeyAll(on) {
    setNoKey('macro-yc-body', on);
    setNoKey('macro-spread-body', on);
    setNoKey('macro-labor-body', on);
    setNoKey('macro-us-detail', on);
  }

  function ensureCompactMacroButton() {
    var host = document.getElementById('macro-panel');
    if (!host) return;
    if (host.querySelector('.macro-open-full')) return;
    var note = host.querySelector('.macro-note');
    if (!note) return;
    var btn = h('button', 'macro-open-full', 'Buka Halaman Lengkap →');
    btn.type = 'button';
    btn.addEventListener('click', function () {
      try { setCenterTab('macro'); } catch (e) { /* noop */ }
    });
    var ref = note.children.length > 1 ? note.children[1] : null;
    note.insertBefore(btn, ref);
  }

  function observeCompactMacro() {
    var host = document.getElementById('macro-panel');
    if (!host || typeof MutationObserver !== 'function') return;
    try {
      var obs = new MutationObserver(function () { ensureCompactMacroButton(); });
      obs.observe(host, { childList: true, subtree: true });
    } catch (e) { /* noop */ }
  }

  function scheduleSnapRetry() {
    if (snapTimer || snapTries >= 20) return;
    snapTimer = setTimeout(function () {
      snapTimer = 0;
      snapTries++;
      if (state.tab === 'macro') {
        try { renderSnapshot(); } catch (e) { /* noop */ }
      }
    }, 1000);
  }

  /* ------------------------------------------------------------------ */
  /* canvas chart helpers + tooltip                                     */
  /* ------------------------------------------------------------------ */
  function cvar(name) { return COL[name] || ''; }

  function tipElGet() {
    if (!tipEl) {
      tipEl = document.getElementById('macro-tip');
      if (!tipEl) {
        tipEl = document.createElement('div');
        tipEl.id = 'macro-tip';
        tipEl.hidden = true;
        document.body.appendChild(tipEl);
      }
    }
    return tipEl;
  }

  function hideTip() {
    var el = tipElGet();
    if (el) el.hidden = true;
  }

  function showTip(evt, title, rows) {
    var el = tipElGet();
    if (!el) return;
    el.textContent = '';
    el.appendChild(h('div', 'mt-date', title || ''));
    for (var i = 0; i < rows.length; i++) {
      var row = h('div', 'mt-row');
      row.appendChild(h('span', '', rows[i][0]));
      var b = h('b', '', rows[i][1]);
      if (rows[i][2]) b.style.color = rows[i][2];
      row.appendChild(b);
      el.appendChild(row);
    }
    el.hidden = false;
    var x = evt.clientX + 14;
    var y = evt.clientY + 14;
    var r = el.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 8) x = evt.clientX - r.width - 14;
    if (y + r.height > window.innerHeight - 8) y = evt.clientY - r.height - 14;
    el.style.left = Math.max(4, x) + 'px';
    el.style.top = Math.max(4, y) + 'px';
  }

  function chartCtx(canvasId) {
    var cv = document.getElementById(canvasId);
    if (!cv) return null;
    var rect = cv.getBoundingClientRect();
    var w = Math.floor(rect.width || 0);
    var h = Math.floor(rect.height || 0);
    if (w < 20 || h < 20) return null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var pw = Math.round(w * dpr);
    var ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    var ctx = cv.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { cv: cv, ctx: ctx, W: w, H: h };
  }

  function mRange(vals, opts) {
    opts = opts || {};
    var has = false, mn = Infinity, mx = -Infinity;
    for (var i = 0; i < vals.length; i++) {
      var v = vals[i];
      if (v == null || !isFinite(v)) continue;
      has = true;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    if (!has) return null;
    if (opts.zero) {
      if (mn > 0) mn = 0;
      if (mx < 0) mx = 0;
    }
    var span = mx - mn;
    if (span <= 0) span = Math.abs(mx) > 0 ? Math.abs(mx) * 0.1 : 1;
    var pad = span * (opts.pad == null ? 0.06 : opts.pad);
    return { lo: mn - pad, hi: mx + pad };
  }

  function mScale(lo, hi, yTop, yBot) {
    var span = hi - lo || 1;
    return function (v) { return yBot - ((v - lo) / span) * (yBot - yTop); };
  }

  function drawEmpty(c, text) {
    if (!c) return;
    c.ctx.save();
    c.ctx.fillStyle = cvar('--text-muted');
    c.ctx.font = '500 11px Inter, system-ui, sans-serif';
    c.ctx.textAlign = 'center';
    c.ctx.textBaseline = 'middle';
    c.ctx.fillText(text || 'Data belum tersedia', c.W / 2, c.H / 2);
    c.ctx.restore();
  }

  function drawLegend(c, items, x, y) {
    var ctx = c.ctx;
    ctx.save();
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var cur = x == null ? 10 : x;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      ctx.strokeStyle = it.color;
      ctx.fillStyle = it.color;
      ctx.lineWidth = 2;
      if (it.bar) {
        ctx.fillRect(cur, y - 4, 8, 8);
        cur += 12;
      } else {
        ctx.save();
        if (it.dash) ctx.setLineDash(it.dash);
        ctx.beginPath();
        ctx.moveTo(cur, y);
        ctx.lineTo(cur + 14, y);
        ctx.stroke();
        ctx.restore();
        cur += 18;
      }
      ctx.fillStyle = cvar('--text-muted');
      ctx.fillText(it.name, cur, y);
      cur += ctx.measureText(it.name).width + 14;
    }
    ctx.restore();
  }

  function drawYGrid(c, plot, lo, hi, leftFmt, opts) {
    opts = opts || {};
    var ctx = c.ctx;
    var n = opts.ticks || 4;
    ctx.save();
    ctx.font = '500 8.5px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    for (var i = 0; i <= n; i++) {
      var f = i / n;
      var yy = plot.y1 - (plot.y1 - plot.y0) * f;
      if (opts.grid !== false) {
        ctx.strokeStyle = withAlpha(cvar('--border-subtle'), 0.3);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plot.x0, Math.round(yy) + 0.5);
        ctx.lineTo(plot.x1, Math.round(yy) + 0.5);
        ctx.stroke();
      }
      if (leftFmt) {
        ctx.fillStyle = opts.leftColor || cvar('--text-muted');
        ctx.textAlign = 'right';
        ctx.fillText(leftFmt(lo + (hi - lo) * f), plot.x0 - 6, yy);
      }
      if (opts.rightFmt) {
        ctx.fillStyle = opts.rightColor || cvar('--accent-amber');
        ctx.textAlign = 'left';
        ctx.fillText(opts.rightFmt(f), plot.x1 + 6, yy);
      }
    }
    ctx.restore();
  }

  function strokeSeries(ctx, vals, xOf, yOf, color, width, dash) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    var started = false;
    ctx.beginPath();
    for (var i = 0; i < vals.length; i++) {
      var v = vals[i];
      if (v == null || !isFinite(v)) { started = false; continue; }
      var px = xOf(i), py = yOf(v);
      if (!started) { ctx.moveTo(px, py); started = true; }
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawVLine(ctx, x, y0, y1, color, dash) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(Math.round(x) + 0.5, y0);
    ctx.lineTo(Math.round(x) + 0.5, y1);
    ctx.stroke();
    ctx.restore();
  }

  function drawDot(ctx, x, y, color, r) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r == null ? 3 : r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawXLabels(c, xOf, indices, labels, plot) {
    var ctx = c.ctx;
    ctx.save();
    ctx.font = '500 8.5px "JetBrains Mono", monospace';
    ctx.fillStyle = cvar('--text-muted');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var i = 0; i < indices.length; i++) {
      var idx = indices[i];
      ctx.fillText(labels[idx], xOf(idx), plot.y1 + 6);
    }
    ctx.restore();
  }

  function unregChart(id) {
    delete chartRegistry[id];
    chartHover[id] = -1;
    hideTip();
  }

  function msMsg(key, title, text, retry) {
    var el = document.getElementById('macro-' + key + '-msg');
    if (!el) return;
    if (!title && !text) {
      el.hidden = true;
      el.textContent = '';
      return;
    }
    el.textContent = '';
    if (title) el.appendChild(h('b', '', title));
    if (text) el.appendChild(h('div', '', text));
    if (retry) {
      var b = h('button', 'btn', 'Coba lagi');
      b.type = 'button';
      b.addEventListener('click', function () { macroLoadAll(true); });
      el.appendChild(b);
    }
    el.hidden = false;
  }

  function evenly(n, maxCount) {
    if (n <= 0) return [];
    if (n <= maxCount) {
      var all = [];
      for (var i = 0; i < n; i++) all.push(i);
      return all;
    }
    var out = [];
    for (var k = 0; k < maxCount; k++) out.push(Math.round(k * (n - 1) / (maxCount - 1)));
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* 3a. US YIELD CURVE (11 tenor, 3 garis)                             */
  /* ------------------------------------------------------------------ */
  function renderYieldCurve() {
    var cvId = 'macro-yc-canvas';
    var st = document.getElementById('macro-yc-status');
    var cur = [], m1 = [], y1 = [], dates = {};
    var any = false;
    for (var i = 0; i < YC_TENORS.length; i++) {
      var id = YC_TENORS[i][0];
      var hist = fredHist(id);
      var c = null, a = null, b = null;
      if (hist && hist.length) {
        c = hist[hist.length - 1].value;
        if (hist.length > 21) a = hist[hist.length - 1 - 21].value;
        if (hist.length > 252) b = hist[hist.length - 1 - 252].value;
        dates[id] = hist[hist.length - 1].date;
      } else {
        dates[id] = '';
      }
      cur.push(c);
      m1.push(a);
      y1.push(b);
      if (c != null) any = true;
    }
    var d2 = fredVal('DGS2'), d10 = fredVal('DGS10'), d3m = fredVal('DGS3MO');
    if (d2 != null && d10 != null && d2 > d10) setStatus(st, 'INVERTED (2s10s)', '--accent-amber');
    else if (d3m != null && d10 != null && d3m > d10) setStatus(st, 'INVERTED (3m10s)', '--accent-amber');
    else if (d2 != null && d10 != null) setStatus(st, 'NORMAL', '--data-up');
    else setStatus(st, '—', '--text-muted');

    if (!any) {
      unregChart(cvId);
      msMsg('yc', 'GAGAL MEMUAT YIELD CURVE', mState.errs.DGS10 || mState.errs.DGS2 || mState.fredErr || 'Data FRED belum tersedia.', true);
      return;
    }
    msMsg('yc', '', '', false);
    var labels = YC_TENORS.map(function (t) { return t[1]; });
    var range = mRange(cur.concat(m1, y1), { pad: 0.1 });
    if (!range) {
      unregChart(cvId);
      msMsg('yc', 'GAGAL MEMUAT YIELD CURVE', 'Data yield tidak valid.', true);
      return;
    }
    var plot = { x0: 34, x1: 0, y0: 28, y1: 0 };
    var geom = null;

    function draw(hover) {
      var c = chartCtx(cvId);
      if (!c) return;
      plot.x1 = c.W - 14;
      plot.y1 = c.H - 22;
      var yOf = mScale(range.lo, range.hi, plot.y0, plot.y1);
      var n = labels.length;
      var step = (plot.x1 - plot.x0) / (n - 1);
      var xOf = function (i) { return plot.x0 + step * i; };
      geom = { x0: plot.x0, step: step, n: n };
      drawLegend(c, [
        { name: 'Sekarang', color: cvar('--accent-primary') },
        { name: '1 bln lalu', color: cvar('--text-muted'), dash: [4, 3] },
        { name: '1 thn lalu', color: cvar('--border-strong'), dash: [2, 3] }
      ], 10, 13);
      drawYGrid(c, plot, range.lo, range.hi, function (v) { return v.toFixed(2) + '%'; }, { ticks: 4 });
      strokeSeries(c.ctx, y1, xOf, yOf, cvar('--border-strong'), 1, [2, 3]);
      strokeSeries(c.ctx, m1, xOf, yOf, cvar('--text-muted'), 1, [4, 3]);
      strokeSeries(c.ctx, cur, xOf, yOf, cvar('--accent-primary'), 2, null);
      var ctx = c.ctx;
      ctx.save();
      ctx.font = '600 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      for (var k = 0; k < n; k++) {
        var v = cur[k];
        if (v == null) continue;
        var px = xOf(k), py = yOf(v);
        drawDot(ctx, px, py, cvar('--accent-primary'), hover === k ? 3.6 : 2.4);
        ctx.fillStyle = hover === k ? cvar('--text-primary') : cvar('--text-muted');
        var ly = py - 7;
        if (ly < plot.y0 + 7) ly = py + 13;
        ctx.fillText(v.toFixed(2), px, ly);
      }
      ctx.font = '600 8.5px "JetBrains Mono", monospace';
      ctx.fillStyle = cvar('--text-muted');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (var j = 0; j < n; j++) ctx.fillText(labels[j], xOf(j), plot.y1 + 6);
      ctx.restore();
      if (hover != null && hover >= 0) drawVLine(ctx, xOf(hover), plot.y0, plot.y1, cvar('--border-strong'), [3, 3]);
    }

    chartRegistry[cvId] = {
      draw: draw,
      pick: function (px) {
        if (!geom) return -1;
        var k = Math.round((px - geom.x0) / geom.step);
        if (k < 0) k = 0;
        if (k > geom.n - 1) k = geom.n - 1;
        return k;
      },
      tip: function (idx) {
        var id = YC_TENORS[idx][0];
        return {
          title: YC_TENORS[idx][1] + ' · ' + mDateId(dates[id]),
          rows: [
            ['Sekarang', cur[idx] == null ? '—' : cur[idx].toFixed(2) + '%', cvar('--accent-primary')],
            ['1 bln lalu', m1[idx] == null ? '—' : m1[idx].toFixed(2) + '%'],
            ['1 thn lalu', y1[idx] == null ? '—' : y1[idx].toFixed(2) + '%']
          ]
        };
      }
    };
    chartHover[cvId] = -1;
    draw(-1);
  }

  /* ------------------------------------------------------------------ */
  /* 3b. FED FUNDS vs CPI YoY (dual axis, 5 tahun)                      */
  /* ------------------------------------------------------------------ */
  function renderFedCpi() {
    var cvId = 'macro-fedcpi-canvas';
    var ff = fredHist('FEDFUNDS');
    var cpiH = fredHist('CPIAUCSL');
    var cpiMap = {};
    if (cpiH && cpiH.length > 12) {
      for (var i = 12; i < cpiH.length; i++) {
        var a = cpiH[i - 12].value, b = cpiH[i].value;
        if (isFinite(a) && a > 0 && isFinite(b)) {
          var key = String(cpiH[i].date || '').slice(0, 7);
          if (key) cpiMap[key] = { date: cpiH[i].date, value: (b / a - 1) * 100 };
        }
      }
    }
    var rows = [];
    if (ff && ff.length) {
      var start = Math.max(0, ff.length - 60);
      for (var j = start; j < ff.length; j++) {
        var mk = String(ff[j].date || '').slice(0, 7);
        var cy = cpiMap[mk] || null;
        rows.push({ key: mk, date: cy ? cy.date : ff[j].date, fed: ff[j].value, cpi: cy ? cy.value : null });
      }
    } else {
      var keys = Object.keys(cpiMap).sort().slice(-60);
      for (var q = 0; q < keys.length; q++) {
        rows.push({ key: keys[q], date: cpiMap[keys[q]].date, fed: null, cpi: cpiMap[keys[q]].value });
      }
    }
    var fedVals = rows.map(function (r) { return r.fed; });
    var cpiVals = rows.map(function (r) { return r.cpi; });
    var hasFed = fedVals.some(function (v) { return v != null && isFinite(v); });
    var hasCpi = cpiVals.some(function (v) { return v != null && isFinite(v); });
    if (!rows.length || (!hasFed && !hasCpi)) {
      unregChart(cvId);
      msMsg('fedcpi', 'GAGAL MEMUAT FED FUNDS vs CPI', mState.errs.FEDFUNDS || mState.errs.CPIAUCSL || mState.fredErr || 'Data FRED belum tersedia.', true);
      return;
    }
    msMsg('fedcpi', '', '', false);
    var rFed = hasFed ? mRange(fedVals, { pad: 0.07 }) : null;
    var rCpi = hasCpi ? mRange(cpiVals, { pad: 0.07 }) : null;
    var n = rows.length;
    var plot = { x0: 36, x1: 0, y0: 28, y1: 0 };
    var geom = null;

    function draw(hover) {
      var c = chartCtx(cvId);
      if (!c) return;
      var ctx = c.ctx;
      plot.x1 = c.W - (hasFed && hasCpi ? 42 : 12);
      plot.y1 = c.H - 22;
      var xOf = function (i) { return n > 1 ? plot.x0 + (plot.x1 - plot.x0) * i / (n - 1) : (plot.x0 + plot.x1) / 2; };
      var yFed = rFed ? mScale(rFed.lo, rFed.hi, plot.y0, plot.y1) : null;
      var yCpi = rCpi ? mScale(rCpi.lo, rCpi.hi, plot.y0, plot.y1) : null;
      geom = { x0: plot.x0, x1: plot.x1, n: n };
      var leg = [];
      if (hasFed) leg.push({ name: 'Fed Funds', color: cvar('--accent-primary') });
      if (hasCpi) leg.push({ name: 'CPI YoY', color: cvar('--accent-amber') });
      drawLegend(c, leg, 10, 13);
      if (hasFed && hasCpi) {
        var gLo = rFed.lo, gHi = rFed.hi;
        var grid = { x0: plot.x0, x1: plot.x1, y0: plot.y0, y1: plot.y1 };
        drawYGrid(c, grid, gLo, gHi, function (v) { return v.toFixed(1) + '%'; }, {
          ticks: 4,
          leftColor: cvar('--text-muted'),
          rightColor: cvar('--accent-amber'),
          rightFmt: function (f) { return (rCpi.lo + (rCpi.hi - rCpi.lo) * f).toFixed(1) + '%'; }
        });
      } else {
        var solo = rFed || rCpi;
        drawYGrid(c, plot, solo.lo, solo.hi, function (v) { return v.toFixed(1) + '%'; }, { ticks: 4 });
      }
      // shade between lines (alpha 0.08): CPI > Fed = data-down (inflasi panas), Fed > CPI = data-up
      if (hasFed && hasCpi) {
        for (var i = 0; i < n - 1; i++) {
          var f0 = rows[i].fed, c0 = rows[i].cpi, f1 = rows[i + 1].fed, c1 = rows[i + 1].cpi;
          if (f0 == null || c0 == null || f1 == null || c1 == null) continue;
          var mid = ((f0 + f1) / 2) - ((c0 + c1) / 2);
          ctx.save();
          ctx.fillStyle = mid < 0 ? withAlpha(cvar('--data-down'), 0.08) : withAlpha(cvar('--data-up'), 0.08);
          ctx.beginPath();
          ctx.moveTo(xOf(i), yFed(f0));
          ctx.lineTo(xOf(i), yCpi(c0));
          ctx.lineTo(xOf(i + 1), yCpi(c1));
          ctx.lineTo(xOf(i + 1), yFed(f1));
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      if (hasCpi && yCpi) strokeSeries(ctx, cpiVals, xOf, yCpi, cvar('--accent-amber'), 2, null);
      if (hasFed && yFed) strokeSeries(ctx, fedVals, xOf, yFed, cvar('--accent-primary'), 2, null);
      var xi = evenly(n, 5);
      var xl = rows.map(function (r) { return mMonthId(r.key); });
      drawXLabels(c, xOf, xi, xl, plot);
      if (hover != null && hover >= 0) {
        var hx = xOf(hover);
        drawVLine(ctx, hx, plot.y0, plot.y1, cvar('--border-strong'), [3, 3]);
        if (rows[hover].fed != null && yFed) drawDot(ctx, hx, yFed(rows[hover].fed), cvar('--accent-primary'), 3.2);
        if (rows[hover].cpi != null && yCpi) drawDot(ctx, hx, yCpi(rows[hover].cpi), cvar('--accent-amber'), 3.2);
      }
    }

    chartRegistry[cvId] = {
      draw: draw,
      pick: function (px) {
        if (!geom || geom.n < 1) return -1;
        var frac = (px - geom.x0) / Math.max(1, geom.x1 - geom.x0);
        var k = Math.round(frac * (geom.n - 1));
        if (k < 0) k = 0;
        if (k > geom.n - 1) k = geom.n - 1;
        return k;
      },
      tip: function (idx) {
        var r = rows[idx];
        return {
          title: mMonthId(r.key) + ' · ' + mDateId(r.date),
          rows: [
            ['Fed Funds', r.fed == null ? '—' : r.fed.toFixed(2) + '%', cvar('--accent-primary')],
            ['CPI YoY', r.cpi == null ? '—' : mSigned(r.cpi, 2, '%'), cvar('--accent-amber')]
          ]
        };
      }
    };
    chartHover[cvId] = -1;
    draw(-1);
  }

  /* ------------------------------------------------------------------ */
  /* 4. 10Y-2Y SPREAD (area chart + status resesi)                      */
  /* ------------------------------------------------------------------ */
  function fmtSpread(v) {
    if (v == null || !isFinite(v)) return '—';
    return (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(v).toFixed(2);
  }

  function fillPoly(ctx, pts, fill) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function renderSpread() {
    var cvId = 'macro-spread-canvas';
    var st = document.getElementById('macro-spread-status');
    var hist = fredHist('T10Y2Y');
    var pts = [];
    if (hist) {
      for (var i = 0; i < hist.length; i++) {
        if (hist[i].value != null && isFinite(hist[i].value)) pts.push({ date: hist[i].date, value: hist[i].value });
      }
    }
    pts = pts.slice(-400);
    var last = pts.length ? pts[pts.length - 1].value : null;
    if (last != null) {
      if (last > 0) setStatus(st, 'NORMAL (' + fmtSpread(last) + ')', '--data-up');
      else if (last > -0.5) setStatus(st, 'INVERTED (' + fmtSpread(last) + ')', '--accent-amber');
      else setStatus(st, 'DEEP INVERSION (' + fmtSpread(last) + ')', '--data-down');
    } else {
      setStatus(st, '—', '--text-muted');
    }
    if (!pts.length) {
      unregChart(cvId);
      msMsg('spread', 'GAGAL MEMUAT 10Y-2Y SPREAD', mState.errs.T10Y2Y || mState.fredErr || 'Data FRED belum tersedia.', true);
      return;
    }
    msMsg('spread', '', '', false);
    var vals = pts.map(function (p) { return p.value; });
    var range = mRange(vals, { zero: true, pad: 0.1 });
    if (!range) { unregChart(cvId); return; }
    var plot = { x0: 40, x1: 0, y0: 14, y1: 0 };
    var geom = null;

    function draw(hover) {
      var c = chartCtx(cvId);
      if (!c) return;
      var ctx = c.ctx;
      plot.x1 = c.W - 54;
      plot.y1 = c.H - 22;
      var yOf = mScale(range.lo, range.hi, plot.y0, plot.y1);
      var n = pts.length;
      var xOf = function (i) { return n > 1 ? plot.x0 + (plot.x1 - plot.x0) * i / (n - 1) : (plot.x0 + plot.x1) / 2; };
      geom = { x0: plot.x0, x1: plot.x1, n: n };
      drawYGrid(c, plot, range.lo, range.hi, function (v) { return (v > 0 ? '+' : '') + v.toFixed(2); }, { ticks: 4 });
      var zeroY = yOf(0);
      var upFill = withAlpha(cvar('--data-up'), 0.25);
      var dnFill = withAlpha(cvar('--data-down'), 0.35);
      for (var i = 0; i < n - 1; i++) {
        var v0 = vals[i], v1 = vals[i + 1];
        var x0 = xOf(i), x1 = xOf(i + 1), y0 = yOf(v0), y1 = yOf(v1);
        if (v0 >= 0 && v1 >= 0) {
          fillPoly(ctx, [[x0, y0], [x1, y1], [x1, zeroY], [x0, zeroY]], upFill);
        } else if (v0 <= 0 && v1 <= 0) {
          fillPoly(ctx, [[x0, y0], [x1, y1], [x1, zeroY], [x0, zeroY]], dnFill);
        } else {
          var t = v0 / (v0 - v1);
          var xc = x0 + (x1 - x0) * t;
          if (v0 > 0) {
            fillPoly(ctx, [[x0, y0], [xc, zeroY], [x0, zeroY]], upFill);
            fillPoly(ctx, [[xc, zeroY], [x1, y1], [x1, zeroY]], dnFill);
          } else {
            fillPoly(ctx, [[x0, y0], [xc, zeroY], [x0, zeroY]], dnFill);
            fillPoly(ctx, [[xc, zeroY], [x1, y1], [x1, zeroY]], upFill);
          }
        }
      }
      ctx.save();
      ctx.strokeStyle = cvar('--border-strong');
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(plot.x0, Math.round(zeroY) + 0.5);
      ctx.lineTo(plot.x1, Math.round(zeroY) + 0.5);
      ctx.stroke();
      ctx.restore();
      strokeSeries(ctx, vals, xOf, yOf, cvar('--accent-primary'), 1.6, null);
      var xi = evenly(n, 5);
      var xl = pts.map(function (p) { return mMonthId(String(p.date || '').slice(0, 7)); });
      drawXLabels(c, xOf, xi, xl, plot);
      var lx = xOf(n - 1), ly = yOf(last);
      var labCol = last > 0 ? cvar('--data-up') : last <= -0.5 ? cvar('--data-down') : last <= 0 ? cvar('--accent-amber') : cvar('--text-muted');
      drawDot(ctx, lx, ly, labCol, 3);
      ctx.save();
      ctx.fillStyle = labCol;
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmtSpread(last), plot.x1 + 7, Math.max(plot.y0 + 7, Math.min(plot.y1 - 7, ly)));
      ctx.restore();
      if (hover != null && hover >= 0) {
        var hx = xOf(hover);
        drawVLine(ctx, hx, plot.y0, plot.y1, cvar('--border-strong'), [3, 3]);
        drawDot(ctx, hx, yOf(vals[hover]), cvar('--accent-primary'), 3.4);
      }
    }

    chartRegistry[cvId] = {
      draw: draw,
      pick: function (px) {
        if (!geom) return -1;
        var k = Math.round((px - geom.x0) / Math.max(1, geom.x1 - geom.x0) * (geom.n - 1));
        if (k < 0) k = 0;
        if (k > geom.n - 1) k = geom.n - 1;
        return k;
      },
      tip: function (idx) {
        var v = vals[idx];
        var col = v > 0 ? cvar('--data-up') : v <= -0.5 ? cvar('--data-down') : v <= 0 ? cvar('--accent-amber') : cvar('--text-muted');
        return {
          title: mDateId(pts[idx].date),
          rows: [['10Y-2Y Spread', fmtSpread(v) + ' pp', col]]
        };
      }
    };
    chartHover[cvId] = -1;
    draw(-1);
  }

  /* ------------------------------------------------------------------ */
  /* 5a. PASAR TENAGA KERJA (NFP bars + Unemployment line)              */
  /* ------------------------------------------------------------------ */
  function renderLabor() {
    var cvId = 'macro-labor-canvas';
    var un = fredHist('UNRATE');
    var pay = fredHist('PAYEMS');
    var nfpMap = {};
    if (pay && pay.length > 1) {
      for (var i = 1; i < pay.length; i++) {
        var k = String(pay[i].date || '').slice(0, 7);
        var d = pay[i].value - pay[i - 1].value;
        if (k && isFinite(d)) nfpMap[k] = { date: pay[i].date, value: d };
      }
    }
    var rows = [];
    if (un && un.length) {
      var start = Math.max(0, un.length - 60);
      for (var j = start; j < un.length; j++) {
        var mk = String(un[j].date || '').slice(0, 7);
        rows.push({ key: mk, date: un[j].date, unemp: un[j].value, nfp: nfpMap[mk] ? nfpMap[mk].value : null });
      }
    } else if (pay && pay.length > 1) {
      var keys = Object.keys(nfpMap).sort().slice(-60);
      for (var q = 0; q < keys.length; q++) {
        rows.push({ key: keys[q], date: nfpMap[keys[q]].date, unemp: null, nfp: nfpMap[keys[q]].value });
      }
    }
    var nfpVals = rows.map(function (r) { return r.nfp; });
    var unVals = rows.map(function (r) { return r.unemp; });
    var hasNfp = nfpVals.some(function (v) { return v != null && isFinite(v); });
    var hasUn = unVals.some(function (v) { return v != null && isFinite(v); });
    if (!rows.length || (!hasNfp && !hasUn)) {
      unregChart(cvId);
      msMsg('labor', 'GAGAL MEMUAT PASAR TENAGA KERJA', mState.errs.PAYEMS || mState.errs.UNRATE || mState.fredErr || 'Data FRED belum tersedia.', true);
      return;
    }
    msMsg('labor', '', '', false);
    var rNfp = hasNfp ? mRange(nfpVals, { zero: true, pad: 0.1 }) : null;
    var rUn = hasUn ? mRange(unVals, { pad: 0.12 }) : null;
    var plot = { x0: 48, x1: 0, y0: 28, y1: 0 };
    var geom = null;

    function draw(hover) {
      var c = chartCtx(cvId);
      if (!c) return;
      var ctx = c.ctx;
      plot.x1 = c.W - (hasNfp && hasUn ? 36 : 12);
      plot.y1 = c.H - 22;
      var n = rows.length;
      var band = (plot.x1 - plot.x0) / n;
      var xC = function (i) { return plot.x0 + band * (i + 0.5); };
      geom = { x0: plot.x0, band: band, n: n };
      var yNfp = rNfp ? mScale(rNfp.lo, rNfp.hi, plot.y0, plot.y1) : null;
      var yUn = rUn ? mScale(rUn.lo, rUn.hi, plot.y0, plot.y1) : null;
      var leg = [];
      if (hasNfp) leg.push({ name: 'NFP Δ (ribu)', color: cvar('--data-up'), bar: true });
      if (hasUn) leg.push({ name: 'Pengangguran %', color: cvar('--accent-primary') });
      drawLegend(c, leg, 10, 13);
      if (hasNfp && hasUn) {
        drawYGrid(c, plot, rNfp.lo, rNfp.hi, function (v) { return Math.round(v) + 'K'; }, {
          ticks: 4,
          leftColor: cvar('--text-muted'),
          rightColor: cvar('--accent-primary'),
          rightFmt: function (f) { return (rUn.lo + (rUn.hi - rUn.lo) * f).toFixed(1) + '%'; }
        });
      } else {
        var solo = rNfp || rUn;
        drawYGrid(c, plot, solo.lo, solo.hi, function (v) { return rNfp ? Math.round(v) + 'K' : v.toFixed(1) + '%'; }, { ticks: 4 });
      }
      if (hasNfp && yNfp) {
        var zeroY = Math.max(plot.y0, Math.min(plot.y1, yNfp(0)));
        var bw = Math.max(2, band * 0.6);
        ctx.save();
        ctx.strokeStyle = withAlpha(cvar('--border-strong'), 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plot.x0, Math.round(zeroY) + 0.5);
        ctx.lineTo(plot.x1, Math.round(zeroY) + 0.5);
        ctx.stroke();
        ctx.restore();
        for (var i = 0; i < n; i++) {
          var v = rows[i].nfp;
          if (v == null || !isFinite(v)) continue;
          var py = yNfp(v);
          var top = Math.min(py, zeroY);
          var hgt = Math.abs(zeroY - py);
          ctx.save();
          ctx.fillStyle = v >= 0 ? withAlpha(cvar('--data-up'), 0.7) : withAlpha(cvar('--data-down'), 0.7);
          if (hover === i) ctx.fillStyle = v >= 0 ? cvar('--data-up') : cvar('--data-down');
          ctx.fillRect(xC(i) - bw / 2, top, bw, Math.max(1, hgt));
          ctx.restore();
        }
      }
      if (hasUn && yUn) strokeSeries(ctx, unVals, xC, yUn, cvar('--accent-primary'), 2, null);
      var xi = evenly(n, 6);
      var xl = rows.map(function (r) { return mMonthId(r.key); });
      drawXLabels(c, xC, xi, xl, plot);
      if (hover != null && hover >= 0) {
        var hx = xC(hover);
        drawVLine(ctx, hx, plot.y0, plot.y1, cvar('--border-strong'), [3, 3]);
        if (rows[hover].nfp != null && yNfp) drawDot(ctx, hx, yNfp(rows[hover].nfp), rows[hover].nfp >= 0 ? cvar('--data-up') : cvar('--data-down'), 3);
        if (rows[hover].unemp != null && yUn) drawDot(ctx, hx, yUn(rows[hover].unemp), cvar('--accent-primary'), 3.2);
      }
    }

    chartRegistry[cvId] = {
      draw: draw,
      pick: function (px) {
        if (!geom) return -1;
        var k = Math.floor((px - geom.x0) / geom.band);
        if (k < 0) k = 0;
        if (k > geom.n - 1) k = geom.n - 1;
        return k;
      },
      tip: function (idx) {
        var r = rows[idx];
        var nv = r.nfp;
        return {
          title: mMonthId(r.key) + ' · ' + mDateId(r.date),
          rows: [
            ['NFP Δ (ribu)', nv == null ? '—' : mSigned(nv, 0, 'K'), nv == null ? '' : (nv >= 0 ? cvar('--data-up') : cvar('--data-down'))],
            ['Pengangguran', r.unemp == null ? '—' : r.unemp.toFixed(1) + '%', cvar('--accent-primary')]
          ]
        };
      }
    };
    chartHover[cvId] = -1;
    draw(-1);
  }

  /* ------------------------------------------------------------------ */
  /* 5b. MONEY SUPPLY (M2 + M1) + panel kecil M2 YoY                     */
  /* ------------------------------------------------------------------ */
  function renderMoney() {
    var cvId = 'macro-m2-canvas';
    var yoyId = 'macro-m2yoy-canvas';
    var m2 = fredHist('M2SL');
    var m1 = fredHist('M1SL');
    var m1Map = monthMap(m1);
    var rows = [];
    if (m2 && m2.length) {
      for (var i = 0; i < m2.length; i++) {
        var k = String(m2[i].date || '').slice(0, 7);
        rows.push({ key: k, date: m2[i].date, m2: m2[i].value, m1: m1Map[k] ? m1Map[k].value : null });
      }
    } else if (m1 && m1.length) {
      for (var j = 0; j < m1.length; j++) {
        var k1 = String(m1[j].date || '').slice(0, 7);
        rows.push({ key: k1, date: m1[j].date, m2: null, m1: m1[j].value });
      }
    }
    rows = rows.slice(-120);
    var m2Vals = rows.map(function (r) { return r.m2; });
    var m1Vals = rows.map(function (r) { return r.m1; });
    var hasM2 = m2Vals.some(function (v) { return v != null && isFinite(v); });
    var hasM1 = m1Vals.some(function (v) { return v != null && isFinite(v); });
    if (!rows.length || (!hasM2 && !hasM1)) {
      unregChart(cvId);
      unregChart(yoyId);
      msMsg('m2', 'GAGAL MEMUAT UANG BEREDAR', mState.errs.M2SL || mState.errs.M1SL || mState.fredErr || 'Data FRED belum tersedia.', true);
      return;
    }
    msMsg('m2', '', '', false);
    var range = mRange(m2Vals.concat(m1Vals), { pad: 0.07 });
    var plot = { x0: 58, x1: 0, y0: 28, y1: 0 };
    var geom = null;
    var n = rows.length;

    function fmtB(v) {
      if (v == null || !isFinite(v)) return '—';
      return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + 'B';
    }

    function draw(hover) {
      var c = chartCtx(cvId);
      if (!c) return;
      var ctx = c.ctx;
      plot.x1 = c.W - 12;
      plot.y1 = c.H - 22;
      var yOf = mScale(range.lo, range.hi, plot.y0, plot.y1);
      var xOf = function (i) { return n > 1 ? plot.x0 + (plot.x1 - plot.x0) * i / (n - 1) : (plot.x0 + plot.x1) / 2; };
      geom = { x0: plot.x0, x1: plot.x1, n: n };
      var leg = [];
      if (hasM2) leg.push({ name: 'M2 (miliar $)', color: cvar('--accent-primary') });
      if (hasM1) leg.push({ name: 'M1 (miliar $)', color: cvar('--accent-amber') });
      drawLegend(c, leg, 10, 13);
      drawYGrid(c, plot, range.lo, range.hi, function (v) { return '$' + Math.round(v).toLocaleString('en-US') + 'B'; }, { ticks: 4 });
      if (hasM1) strokeSeries(ctx, m1Vals, xOf, yOf, cvar('--accent-amber'), 1.5, null);
      if (hasM2) strokeSeries(ctx, m2Vals, xOf, yOf, cvar('--accent-primary'), 2, null);
      var xi = evenly(n, 5);
      var xl = rows.map(function (r) { return mMonthId(r.key); });
      drawXLabels(c, xOf, xi, xl, plot);
      if (hover != null && hover >= 0) {
        var hx = xOf(hover);
        drawVLine(ctx, hx, plot.y0, plot.y1, cvar('--border-strong'), [3, 3]);
        if (rows[hover].m2 != null) drawDot(ctx, hx, yOf(rows[hover].m2), cvar('--accent-primary'), 3.2);
        if (rows[hover].m1 != null) drawDot(ctx, hx, yOf(rows[hover].m1), cvar('--accent-amber'), 3);
      }
    }

    chartRegistry[cvId] = {
      draw: draw,
      pick: function (px) {
        if (!geom) return -1;
        var k = Math.round((px - geom.x0) / Math.max(1, geom.x1 - geom.x0) * (geom.n - 1));
        if (k < 0) k = 0;
        if (k > geom.n - 1) k = geom.n - 1;
        return k;
      },
      tip: function (idx) {
        var r = rows[idx];
        return {
          title: mMonthId(r.key) + ' · ' + mDateId(r.date),
          rows: [
            ['M2', fmtB(r.m2), cvar('--accent-primary')],
            ['M1', fmtB(r.m1), cvar('--accent-amber')]
          ]
        };
      }
    };
    chartHover[cvId] = -1;
    draw(-1);

    // --- panel kecil: M2 YoY % (12 bulan) ---
    var yoy = rows.map(function (r, idx) {
      if (idx < 12) return null;
      var a = rows[idx - 12].m2, b = r.m2;
      if (a == null || b == null || !isFinite(a) || !isFinite(b) || a === 0) return null;
      return (b / a - 1) * 100;
    });
    var hasYoy = yoy.some(function (v) { return v != null && isFinite(v); });
    if (!hasYoy) {
      unregChart(yoyId);
      var emptyC = chartCtx(yoyId);
      if (emptyC) drawEmpty(emptyC, 'M2 YoY belum tersedia (butuh 12 bulan riwayat)');
      return;
    }
    var yRange = mRange(yoy, { zero: true, pad: 0.18 });
    var yGeom = null;
    var yPlot = { x0: 46, x1: 0, y0: 10, y1: 0 };

    function drawYoy(hover) {
      var c = chartCtx(yoyId);
      if (!c) return;
      var ctx = c.ctx;
      yPlot.x1 = c.W - 10;
      yPlot.y1 = c.H - 16;
      var nY = rows.length;
      var yOf = mScale(yRange.lo, yRange.hi, yPlot.y0, yPlot.y1);
      var xOf = function (i) { return nY > 1 ? yPlot.x0 + (yPlot.x1 - yPlot.x0) * i / (nY - 1) : (yPlot.x0 + yPlot.x1) / 2; };
      yGeom = { x0: yPlot.x0, x1: yPlot.x1, n: nY };
      drawYGrid(c, yPlot, yRange.lo, yRange.hi, function (v) { return v.toFixed(1) + '%'; }, { ticks: 2 });
      var zeroY = yOf(0);
      ctx.save();
      ctx.strokeStyle = cvar('--border-strong');
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(yPlot.x0, Math.round(zeroY) + 0.5);
      ctx.lineTo(yPlot.x1, Math.round(zeroY) + 0.5);
      ctx.stroke();
      ctx.restore();
      var upFill = withAlpha(cvar('--data-up'), 0.18);
      var dnFill = withAlpha(cvar('--data-down'), 0.22);
      for (var i = 0; i < nY - 1; i++) {
        var v0 = yoy[i], v1 = yoy[i + 1];
        if (v0 == null || v1 == null) continue;
        var x0 = xOf(i), x1 = xOf(i + 1), yy0 = yOf(v0), yy1 = yOf(v1);
        if (v0 >= 0 && v1 >= 0) fillPoly(ctx, [[x0, yy0], [x1, yy1], [x1, zeroY], [x0, zeroY]], upFill);
        else if (v0 <= 0 && v1 <= 0) fillPoly(ctx, [[x0, yy0], [x1, yy1], [x1, zeroY], [x0, zeroY]], dnFill);
        else {
          var t = v0 / (v0 - v1);
          var xc = x0 + (x1 - x0) * t;
          if (v0 > 0) {
            fillPoly(ctx, [[x0, yy0], [xc, zeroY], [x0, zeroY]], upFill);
            fillPoly(ctx, [[xc, zeroY], [x1, yy1], [x1, zeroY]], dnFill);
          } else {
            fillPoly(ctx, [[x0, yy0], [xc, zeroY], [x0, zeroY]], dnFill);
            fillPoly(ctx, [[xc, zeroY], [x1, yy1], [x1, zeroY]], upFill);
          }
        }
      }
      var posVals = yoy.map(function (v) { return v != null && v >= 0 ? v : null; });
      var negVals = yoy.map(function (v) { return v != null && v < 0 ? v : null; });
      strokeSeries(ctx, posVals, xOf, yOf, cvar('--data-up'), 1.6, null);
      strokeSeries(ctx, negVals, xOf, yOf, cvar('--data-down'), 1.6, null);
      var xi = evenly(nY, 3);
      var xl = rows.map(function (r) { return mMonthId(r.key); });
      ctx.save();
      ctx.font = '500 8px "JetBrains Mono", monospace';
      ctx.fillStyle = cvar('--text-muted');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (var q = 0; q < xi.length; q++) ctx.fillText(xl[xi[q]], xOf(xi[q]), yPlot.y1 + 4);
      ctx.restore();
      if (hover != null && hover >= 0) {
        var hx = xOf(hover);
        drawVLine(ctx, hx, yPlot.y0, yPlot.y1, cvar('--border-strong'), [3, 3]);
        if (yoy[hover] != null) drawDot(ctx, hx, yOf(yoy[hover]), yoy[hover] >= 0 ? cvar('--data-up') : cvar('--data-down'), 3);
      }
    }

    chartRegistry[yoyId] = {
      draw: drawYoy,
      pick: function (px) {
        if (!yGeom) return -1;
        var k = Math.round((px - yGeom.x0) / Math.max(1, yGeom.x1 - yGeom.x0) * (yGeom.n - 1));
        if (k < 0) k = 0;
        if (k > yGeom.n - 1) k = yGeom.n - 1;
        return k;
      },
      tip: function (idx) {
        var v = yoy[idx];
        var col = v == null ? '' : v >= 0 ? cvar('--data-up') : cvar('--data-down');
        return {
          title: mMonthId(rows[idx].key) + ' · ' + mDateId(rows[idx].date),
          rows: [['M2 YoY', v == null ? '—' : mSigned(v, 2, '%'), col]]
        };
      }
    };
    chartHover[yoyId] = -1;
    drawYoy(-1);
  }

  /* ------------------------------------------------------------------ */
  /* 6. INFLATION TRACKER (tabel + grafik batang)                        */
  /* ------------------------------------------------------------------ */
  function countryByCode(code) {
    for (var i = 0; i < MACRO_COUNTRIES.length; i++) if (MACRO_COUNTRIES[i].code === code) return MACRO_COUNTRIES[i];
    return null;
  }

  function rowByCode(code) {
    var rows = state.macroRows || [];
    for (var i = 0; i < rows.length; i++) if (rows[i] && rows[i].code === code) return rows[i];
    return null;
  }

  function wbInflYear(code) {
    if (wbInfl && wbInfl[code] && wbInfl[code].year) return wbInfl[code].year;
    return null;
  }

  function fredOn() { return !mState.keyMissing; }

  function fmtSignedSpan(td, v) {
    var s = document.createElement('span');
    s.className = mClass(v);
    s.textContent = mSigned(v, 2, '%');
    td.appendChild(s);
  }

  function renderInflation() {
    var host = document.getElementById('macro-inflation');
    if (!host) return;
    host.textContent = '';
    if (!fredOn()) {
      var nt = h('div', 'ms-note', 'Data AS (CPI YoY, Core CPI YoY, PCE YoY, tren 6 bulan) memerlukan FRED API Key. Negara lain memakai World Bank (tahunan).');
      nt.style.margin = '0 0 8px';
      host.appendChild(nt);
    }
    var cpiH = fredHist('CPIAUCSL');
    var cpi = mYoY(cpiH, 12);
    var core = mYoY(fredHist('CPILFESL'), 12);
    var pce = mYoY(fredHist('PCEPI'), 12);
    var trendTxt = '—', trendCls = 'flat';
    if (cpiH && cpiH.length >= 18) {
      var ys = [];
      for (var t = cpiH.length - 6; t < cpiH.length; t++) {
        var a = cpiH[t - 12].value, b = cpiH[t].value;
        if (!isFinite(a) || a <= 0 || !isFinite(b)) { ys = null; break; }
        ys.push((b / a - 1) * 100);
      }
      if (ys) {
        var last3 = (ys[3] + ys[4] + ys[5]) / 3;
        var prev3 = (ys[0] + ys[1] + ys[2]) / 3;
        var dd = last3 - prev3;
        if (Math.abs(dd) < 0.02) { trendTxt = '▬'; trendCls = 'flat'; }
        else if (dd > 0) { trendTxt = '▲'; trendCls = 'up'; }
        else { trendTxt = '▼'; trendCls = 'down'; }
      }
    }
    var wrap = h('div', 'ms-table-wrap');
    var table = h('table', 'ms-table');
    var thead = document.createElement('thead');
    var trh = document.createElement('tr');
    ['Negara', 'CPI YoY', 'Core CPI YoY', 'PCE YoY', 'Tren 6 bln'].forEach(function (t) { trh.appendChild(h('th', '', t)); });
    thead.appendChild(trh);
    table.appendChild(thead);
    var tb = document.createElement('tbody');
    for (var i = 0; i < MACRO_COUNTRIES.length; i++) {
      var mc = MACRO_COUNTRIES[i];
      var tr = document.createElement('tr');
      var tdN = h('td', 'name', (FLAGS[mc.code] || '') + ' ' + mc.name + ' (' + mc.code + ')');
      tr.appendChild(tdN);
      if (mc.code === 'USA') {
        var td1 = document.createElement('td'); fmtSignedSpan(td1, cpi); tr.appendChild(td1);
        var td2 = document.createElement('td'); fmtSignedSpan(td2, core); tr.appendChild(td2);
        var td3 = document.createElement('td'); fmtSignedSpan(td3, pce); tr.appendChild(td3);
        var td4 = document.createElement('td');
        var sp = document.createElement('span');
        sp.className = trendCls;
        sp.textContent = trendTxt;
        td4.appendChild(sp);
        tr.appendChild(td4);
      } else {
        var r = rowByCode(mc.code);
        var v = r ? r.infl : null;
        var tdc = document.createElement('td');
        fmtSignedSpan(tdc, v);
        var yr = wbInflYear(mc.code);
        var tg = h('span', 'tag', yr ? 'TAHUNAN ' + yr : 'TAHUNAN');
        tdc.appendChild(tg);
        tr.appendChild(tdc);
        var tdm = document.createElement('td', 'flat', '—'); tr.appendChild(tdm);
        var tdp = document.createElement('td', 'flat', '—'); tr.appendChild(tdp);
        var tdt = document.createElement('td', 'flat', '—'); tr.appendChild(tdt);
      }
      tb.appendChild(tr);
    }
    table.appendChild(tb);
    wrap.appendChild(table);
    host.appendChild(wrap);
  }

  function renderInflationChart() {
    var cvId = 'macro-infl-canvas';
    var items = [];
    var usVal = mYoY(fredHist('CPIAUCSL'), 12);
    for (var i = 0; i < MACRO_COUNTRIES.length; i++) {
      var mc = MACRO_COUNTRIES[i];
      if (mc.code === 'USA') {
        items.push({
          code: 'USA', name: mc.name, flag: FLAGS.USA || '', value: usVal,
          src: 'FRED bulanan (CPI YoY)', annual: false, year: null
        });
      } else {
        var r = rowByCode(mc.code);
        items.push({
          code: mc.code, name: mc.name, flag: FLAGS[mc.code] || '',
          value: r ? r.infl : null, src: 'World Bank (tahunan)',
          annual: true, year: wbInflYear(mc.code)
        });
      }
    }
    var drawItems = items.filter(function (it) { return it.value != null && isFinite(it.value); });
    drawItems.sort(function (a, b) { return b.value - a.value; });
    if (!drawItems.length) {
      unregChart(cvId);
      var c0 = chartCtx(cvId);
      if (c0) drawEmpty(c0, 'Data inflasi belum tersedia');
      msMsg('infl', 'DATA INFLASI BELUM TERSEDIA', mState.errs.CPIAUCSL || mState.fredErr || 'World Bank belum termuat.', true);
      return;
    }
    msMsg('infl', '', '', false);
    var vals = drawItems.map(function (it) { return it.value; });
    var range = mRange(vals, { zero: true, pad: 0.1 });
    var plot = { x0: 88, x1: 0, y0: 10, y1: 0 };
    var geom = null;

    function draw(hover) {
      var c = chartCtx(cvId);
      if (!c) return;
      var ctx = c.ctx;
      plot.x1 = c.W - 46;
      plot.y1 = c.H - 22;
      var n = drawItems.length;
      var bandH = (plot.y1 - plot.y0) / n;
      var xOf = function (v) { return plot.x0 + (v - range.lo) / (range.hi - range.lo) * (plot.x1 - plot.x0); };
      geom = { y0: plot.y0, bandH: bandH, n: n };
      var zeroX = xOf(0);
      // vertical grid + x labels
      ctx.save();
      ctx.font = '500 8.5px "JetBrains Mono", monospace';
      for (var g = 0; g <= 4; g++) {
        var gv = range.lo + (range.hi - range.lo) * g / 4;
        var gx = xOf(gv);
        ctx.strokeStyle = withAlpha(cvar('--border-subtle'), 0.3);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(gx) + 0.5, plot.y0);
        ctx.lineTo(Math.round(gx) + 0.5, plot.y1);
        ctx.stroke();
        ctx.fillStyle = cvar('--text-muted');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(gv.toFixed(1) + '%', gx, plot.y1 + 6);
      }
      // zero baseline
      ctx.strokeStyle = cvar('--border-strong');
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(Math.round(zeroX) + 0.5, plot.y0);
      ctx.lineTo(Math.round(zeroX) + 0.5, plot.y1);
      ctx.stroke();
      ctx.restore();
      for (var i = 0; i < n; i++) {
        var it = drawItems[i];
        var cy = plot.y0 + bandH * (i + 0.5);
        var bh = Math.min(18, bandH * 0.62);
        var xEnd = xOf(it.value);
        var col = it.annual ? withAlpha(cvar('--data-neutral'), 0.55) : withAlpha(cvar('--accent-primary'), 0.85);
        if (hover === i) col = it.annual ? cvar('--data-neutral') : cvar('--accent-primary');
        ctx.save();
        ctx.fillStyle = col;
        ctx.fillRect(Math.min(zeroX, xEnd), cy - bh / 2, Math.max(1.5, Math.abs(xEnd - zeroX)), bh);
        ctx.restore();
        ctx.save();
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'right';
        ctx.fillStyle = hover === i ? cvar('--text-primary') : cvar('--text-muted');
        ctx.fillText((it.flag ? it.flag + ' ' : '') + it.code, plot.x0 - 6, cy);
        ctx.textAlign = it.value >= 0 ? 'left' : 'right';
        ctx.fillStyle = it.value > 0 ? cvar('--data-up') : it.value < 0 ? cvar('--data-down') : cvar('--text-muted');
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillText(mSigned(it.value, 2, '%'), it.value >= 0 ? xEnd + 5 : xEnd - 5, cy);
        ctx.restore();
      }
    }

    chartRegistry[cvId] = {
      draw: draw,
      pick: function (py) {
        if (!geom) return -1;
        var k = Math.floor((py - geom.y0) / geom.bandH);
        if (k < 0) k = 0;
        if (k > geom.n - 1) k = geom.n - 1;
        return k;
      },
      tip: function (idx) {
        var it = drawItems[idx];
        var col = it.value > 0 ? cvar('--data-up') : it.value < 0 ? cvar('--data-down') : cvar('--text-muted');
        return {
          title: it.name + ' (' + it.code + ')',
          rows: [
            ['CPI YoY', mSigned(it.value, 2, '%'), col],
            ['Sumber', it.src + (it.year ? ' · ' + it.year : '')]
          ]
        };
      }
    };
    chartHover[cvId] = -1;
    draw(-1);
  }

  /* ------------------------------------------------------------------ */
  /* 7. SUKU BUNGA BANK SENTRAL                                         */
  /* ------------------------------------------------------------------ */
  function renderCbRates() {
    var host = document.getElementById('macro-cb-rates');
    if (!host) return;
    host.textContent = '';
    var dff = fredHist('DFF');
    var wrap = h('div', 'ms-table-wrap');
    var table = h('table', 'ms-table');
    var thead = document.createElement('thead');
    var trh = document.createElement('tr');
    ['Bank', 'Negara', 'Suku Bunga', 'Perubahan Terakhir', 'Tanggal', 'Sumber'].forEach(function (t) { trh.appendChild(h('th', '', t)); });
    thead.appendChild(trh);
    table.appendChild(thead);
    var tb = document.createElement('tbody');
    for (var i = 0; i < CB_BANKS.length; i++) {
      var b = CB_BANKS[i];
      var mc = countryByCode(b.code);
      var rateTxt = '—', changeTxt = '—', changeCls = 'flat', dateTxt = '—', srcTxt = '—';
      if (b.code === 'USA') {
        if (dff && dff.length) {
          var cur = dff[dff.length - 1].value;
          rateTxt = cur.toFixed(2) + '%';
          var j = dff.length - 2;
          while (j >= 0 && Math.abs(dff[j].value - cur) < 1e-9) j--;
          if (j >= 0) {
            var chg = cur - dff[j].value;
            changeTxt = mSigned(chg, 2, ' pp');
            changeCls = mClass(chg);
            dateTxt = mDateId(dff[j + 1].date);
          }
          srcTxt = 'FRED DFF (harian)';
        } else if (mState.keyMissing) {
          srcTxt = 'FRED belum aktif';
        } else if (mState.errs.DFF) {
          srcTxt = 'Gagal: ' + mState.errs.DFF;
        } else {
          srcTxt = 'FRED DFF (memuat…)';
        }
      } else {
        rateTxt = b.rate.toFixed(2) + '%';
        srcTxt = 'Konstanta';
      }
      var tr = document.createElement('tr');
      tr.appendChild(h('td', 'name', b.bank));
      tr.appendChild(h('td', 'name', (FLAGS[b.code] || '') + ' ' + (mc ? mc.name : b.code) + ' (' + b.code + ')'));
      tr.appendChild(h('td', '', rateTxt));
      var tdCh = document.createElement('td');
      var sp = document.createElement('span');
      sp.className = changeCls;
      sp.textContent = changeTxt;
      tdCh.appendChild(sp);
      tr.appendChild(tdCh);
      tr.appendChild(h('td', '', dateTxt));
      tr.appendChild(h('td', 'wrap', srcTxt));
      tb.appendChild(tr);
    }
    table.appendChild(tb);
    wrap.appendChild(table);
    host.appendChild(wrap);
  }

  /* ------------------------------------------------------------------ */
  /* 8. JADWAL EKONOMI (2 kolom: akan datang / sudah lewat)              */
  /* ------------------------------------------------------------------ */
  function mDayMonth(ts) {
    var d = new Date((+ts || 0) + 7 * 3600 * 1000);
    if (isNaN(d.getTime())) return '—';
    return d.getUTCDate() + ' ' + MONTHS_ID[d.getUTCMonth()];
  }

  function calCol(title, list, now, isPast) {
    var col = h('div', 'ms-cal-col' + (isPast ? ' past' : ''));
    col.appendChild(h('h4', '', title));
    if (!list.length) {
      col.appendChild(h('div', 'ms-cal-empty', isPast ? 'Belum ada jadwal yang lewat.' : 'Tidak ada jadwal mendatang.'));
      return col;
    }
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      var row = h('div', 'ms-cal-row');
      row.appendChild(h('span', 'cal-date', mDayMonth(e.ts)));
      row.appendChild(h('span', 'cal-flag', e.flag || ''));
      row.appendChild(h('span', 'cal-name', e.name || 'Jadwal ekonomi'));
      var cd = '—';
      if (isPast) cd = 'LEWAT';
      else {
        try {
          var fn = V['calendarCountdown'];
          cd = typeof fn === 'function' ? fn(e.ts, now) : '—';
        } catch (err) { cd = '—'; }
      }
      row.appendChild(h('span', 'cal-cd', cd));
      col.appendChild(row);
    }
    return col;
  }

  function renderCalendar() {
    var host = document.getElementById('macro-calendar');
    if (!host) return;
    host.textContent = '';
    var events = [];
    try {
      var build = V['calendarBuildEvents'];
      if (typeof build === 'function') events = build() || [];
    } catch (e) { events = []; }
    var now = Date.now();
    var upcoming = [], past = [];
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (!ev || !isFinite(ev.ts)) continue;
      if (ev.ts >= now) upcoming.push(ev);
      else past.push(ev);
    }
    upcoming.sort(function (a, b) { return a.ts - b.ts; });
    past.sort(function (a, b) { return b.ts - a.ts; });
    upcoming = upcoming.slice(0, 10);
    past = past.slice(0, 10);
    var grid = h('div', 'ms-cal-grid');
    grid.appendChild(calCol('AKAN DATANG', upcoming, now, false));
    grid.appendChild(calCol('SUDAH LEWAT', past, now, true));
    host.appendChild(grid);
    if (!events.length) host.appendChild(h('div', 'ms-note', 'Jadwal ekonomi belum tersedia.'));
  }

  /* ------------------------------------------------------------------ */
  /* 9. DETAIL EKONOMI AS (8 kartu)                                     */
  /* ------------------------------------------------------------------ */
  function usDeltaInfo(h) {
    if (!h || !h.length) return null;
    return h[h.length - 1];
  }

  function usPrev(h, back) {
    if (!h || h.length <= back) return null;
    return h[h.length - 1 - back];
  }

  function buildUsCards() {
    var out = [];
    var h, v, prev, pct, diff, d;

    // 1. Retail Sales (RSAFS, millions USD)
    h = fredHist('RSAFS'); v = usDeltaInfo(h);
    if (v) {
      prev = usPrev(h, 12);
      pct = prev && prev.value ? (v.value / prev.value - 1) * 100 : null;
      out.push({ label: 'Retail Sales', big: '$' + (v.value / 1000).toFixed(1) + 'B', delta: pct == null ? '—' : 'YoY ' + mSigned(pct, 2, '%'), cls: mClass(pct), date: v.date });
    } else out.push({ label: 'Retail Sales', big: '—', delta: '—', cls: 'flat', date: '' });

    // 2. Industrial Production (INDPRO, index)
    h = fredHist('INDPRO'); v = usDeltaInfo(h);
    if (v) {
      prev = usPrev(h, 12);
      pct = prev && prev.value ? (v.value / prev.value - 1) * 100 : null;
      out.push({ label: 'Industrial Production', big: v.value.toFixed(2), delta: pct == null ? '—' : 'YoY ' + mSigned(pct, 2, '%'), cls: mClass(pct), date: v.date });
    } else out.push({ label: 'Industrial Production', big: '—', delta: '—', cls: 'flat', date: '' });

    // 3. Housing Starts (HOUST, thousands)
    h = fredHist('HOUST'); v = usDeltaInfo(h);
    if (v) {
      prev = usPrev(h, 1);
      pct = prev && prev.value ? (v.value / prev.value - 1) * 100 : null;
      out.push({ label: 'Housing Starts', big: Math.round(v.value) + 'K', delta: pct == null ? '—' : 'MoM ' + mSigned(pct, 2, '%'), cls: mClass(pct), date: v.date });
    } else out.push({ label: 'Housing Starts', big: '—', delta: '—', cls: 'flat', date: '' });

    // 4. Consumer Sentiment (UMCSENT, index)
    h = fredHist('UMCSENT'); v = usDeltaInfo(h);
    if (v) {
      prev = usPrev(h, 1);
      diff = prev ? v.value - prev.value : null;
      out.push({ label: 'Consumer Sentiment', big: v.value.toFixed(1), delta: diff == null ? '—' : 'MoM ' + mSigned(diff, 1, ' poin'), cls: mClass(diff), date: v.date });
    } else out.push({ label: 'Consumer Sentiment', big: '—', delta: '—', cls: 'flat', date: '' });

    // 5. Real GDP (GDPC1, billions chained 2017 $, quarterly)
    h = fredHist('GDPC1'); v = usDeltaInfo(h);
    if (v) {
      prev = usPrev(h, 1);
      pct = prev && prev.value ? (Math.pow(v.value / prev.value, 4) - 1) * 100 : null;
      out.push({ label: 'Real GDP', big: '$' + (v.value / 1000).toFixed(2) + 'T', delta: pct == null ? '—' : 'QoQ anual. ' + mSigned(pct, 2, '%'), cls: mClass(pct), date: v.date });
    } else out.push({ label: 'Real GDP', big: '—', delta: '—', cls: 'flat', date: '' });

    // 6. Initial Claims (ICSA, weekly)
    h = fredHist('ICSA'); v = usDeltaInfo(h);
    if (v) {
      prev = usPrev(h, 1);
      d = function (x) { return x > 10000 ? x / 1000 : x; };
      var kv = d(v.value), kp = prev ? d(prev.value) : null;
      diff = kp == null ? null : kv - kp;
      out.push({ label: 'Initial Claims', big: Math.round(kv) + 'K', delta: diff == null ? '—' : 'WoW ' + mSigned(diff, 1, 'K'), cls: mClass(diff), date: v.date });
    } else out.push({ label: 'Initial Claims', big: '—', delta: '—', cls: 'flat', date: '' });

    // 7. DXY broad (DTWEXBGS, daily) — MoM ~ 21 hari perdagangan
    h = fredHist('DTWEXBGS'); v = usDeltaInfo(h);
    if (v) {
      prev = usPrev(h, 21);
      pct = prev && prev.value ? (v.value / prev.value - 1) * 100 : null;
      out.push({ label: 'DXY (broad)', big: v.value.toFixed(2), delta: pct == null ? '—' : 'MoM ' + mSigned(pct, 2, '%'), cls: mClass(pct), date: v.date });
    } else out.push({ label: 'DXY (broad)', big: '—', delta: '—', cls: 'flat', date: '' });

    // 8. WTI Crude (DCOILWTICO, daily $/bbl)
    h = fredHist('DCOILWTICO'); v = usDeltaInfo(h);
    if (v) {
      prev = usPrev(h, 21);
      pct = prev && prev.value ? (v.value / prev.value - 1) * 100 : null;
      out.push({ label: 'WTI Crude', big: '$' + v.value.toFixed(2), delta: pct == null ? '—' : 'MoM ' + mSigned(pct, 2, '%'), cls: mClass(pct), date: v.date });
    } else out.push({ label: 'WTI Crude', big: '—', delta: '—', cls: 'flat', date: '' });

    return out;
  }

  function renderUsDetail() {
    var host = document.getElementById('macro-us-detail');
    if (!host) return;
    host.textContent = '';
    var cards = buildUsCards();
    var got = cards.filter(function (c) { return c.big !== '—'; });
    if (!got.length) {
      var ph = h('div', 'ms-placeholder');
      ph.appendChild(h('div', 'mp-title', 'DATA EKONOMI AS BELUM TERSEDIA'));
      ph.appendChild(h('p', '', 'Gagal memuat seri FRED AS' + (mState.fredErr ? ': ' + mState.fredErr : '.') + ' Periksa FRED API Key / koneksi, lalu coba lagi.'));
      var b = h('button', 'btn btn-primary', 'Coba lagi');
      b.type = 'button';
      b.addEventListener('click', function () { macroLoadAll(true); });
      ph.appendChild(b);
      host.appendChild(ph);
      return;
    }
    var grid = h('div', 'ms-detail-grid');
    for (var i = 0; i < cards.length; i++) {
      var d = cards[i];
      var card = h('div', 'ms-stat');
      card.appendChild(h('div', 'st-label', d.label));
      card.appendChild(h('div', 'st-val', d.big));
      card.appendChild(h('div', 'st-delta ' + d.cls, d.delta));
      card.appendChild(h('div', 'st-date', d.big === '—' ? 'data belum tersedia' : 'per ' + mDateId(d.date)));
      grid.appendChild(card);
    }
    host.appendChild(grid);
    if (got.length < cards.length) {
      var miss = cards.filter(function (c) { return c.big === '—'; }).map(function (c) { return c.label; });
      host.appendChild(h('div', 'ms-note', 'Sebagian seri gagal dimuat: ' + miss.join(', ') + '. Tekan Muat ulang untuk mencoba lagi.'));
    }
  }

  /* ------------------------------------------------------------------ */
  /* 2. GLOBAL SNAPSHOT (8 negara)                                      */
  /* ------------------------------------------------------------------ */
  function snapshotRate(mc) {
    if (mc.code === 'USA') {
      var v = fredVal('DFF');
      return v == null ? '—' : v.toFixed(2) + '%';
    }
    for (var i = 0; i < CB_BANKS.length; i++) {
      if (CB_BANKS[i].code === mc.code) return CB_BANKS[i].rate.toFixed(2) + '%';
    }
    return '—';
  }

  function fillSnapDetail(det, mc, r) {
    var lines = [];
    lines.push('GDP: ' + (r ? macroFmtGdp(r.gdp) : '—') + (r && r.gdpYear ? ' (' + r.gdpYear + ')' : '') + ' · sumber World Bank');
    var cpiYr = wbInflYear(mc.code) || (r && r.gdpYear ? r.gdpYear : null);
    lines.push('CPI: ' + (r ? mSigned(r.infl, 2, '%') : '—') + (cpiYr ? ' (' + cpiYr + ')' : '') + ' · sumber World Bank');
    lines.push('Pengangguran: ' + (r && r.unemp != null ? r.unemp.toFixed(1) + '%' : '—') + ' · sumber World Bank');
    if (mc.cur === 'USD') lines.push('Kurs: 1.00 (mata uang dasar) · sumber Frankfurter');
    else lines.push('Kurs: ' + (r ? macroFmtRate(r.rate, mc.cur) : '—') + ' ' + mc.cur + ' per USD · sumber Frankfurter');
    if (mc.code === 'USA') {
      lines.push('Suku bunga (Rate): ' + snapshotRate(mc) + ' · FRED DFF');
      if (fredOn()) {
        var core = mYoY(fredHist('CPILFESL'), 12);
        var un = fredVal('UNRATE');
        var dff = fredVal('DFF');
        lines.push('FRED — Fed Funds (DFF): ' + (dff == null ? '—' : dff.toFixed(2) + '%') +
          ' · Core CPI YoY: ' + (core == null ? '—' : mSigned(core, 2, '%')) +
          ' · Unemployment: ' + (un == null ? '—' : un.toFixed(1) + '%'));
      } else {
        lines.push('FRED belum aktif — masukkan FRED API Key lewat tombol di toolbar.');
      }
    }
    for (var i = 0; i < lines.length; i++) det.appendChild(h('div', '', lines[i]));
  }

  function renderSnapshot() {
    var host = document.getElementById('macro-snapshot');
    if (!host) return;
    host.textContent = '';
    if (!state.macroRows) {
      try { if (!V['macroBusy']) loadMacro(); } catch (e) { /* noop */ }
      scheduleSnapRetry();
    } else {
      snapTries = 0;
    }
    var rowsMap = {};
    var rows = state.macroRows || [];
    for (var i = 0; i < rows.length; i++) if (rows[i]) rowsMap[rows[i].code] = rows[i];
    var grid = h('div', 'ms-snap-grid');
    for (var k = 0; k < MACRO_COUNTRIES.length; k++) {
      (function (mc) {
        var r = rowsMap[mc.code] || null;
        var item = h('div', 'ms-snap-item' + (snapOpenCode === mc.code ? ' open' : ''));
        item.setAttribute('data-code', mc.code);
        var card = h('div', 'ms-snap-card');
        var top = h('div', 'ms-snap-top');
        top.appendChild(h('span', 'flag', FLAGS[mc.code] || ''));
        top.appendChild(h('b', '', mc.code));
        top.appendChild(h('span', '', mc.name));
        card.appendChild(top);
        card.appendChild(h('div', 'ms-snap-sep'));
        var vals = [
          ['GDP', r ? macroFmtGdp(r.gdp) : '—'],
          ['CPI', r ? mSigned(r.infl, 2, '%') : '—'],
          ['Rate', snapshotRate(mc)],
          ['Unemp', r && r.unemp != null ? r.unemp.toFixed(1) + '%' : '—'],
          ['Kurs', r ? macroFmtRate(r.rate, mc.cur) : '—']
        ];
        for (var q = 0; q < vals.length; q++) {
          var row = h('div', 'ms-snap-row');
          row.appendChild(h('span', '', vals[q][0]));
          row.appendChild(h('b', '', vals[q][1]));
          card.appendChild(row);
        }
        card.appendChild(h('div', 'ms-snap-more', 'Buka detail ▸'));
        item.appendChild(card);
        var det = h('div', 'ms-snap-detail');
        det.hidden = snapOpenCode !== mc.code;
        fillSnapDetail(det, mc, r);
        item.appendChild(det);
        card.addEventListener('click', function () {
          snapOpenCode = snapOpenCode === mc.code ? null : mc.code;
          for (var j = 0; j < grid.children.length; j++) {
            var it = grid.children[j];
            var open = it.getAttribute('data-code') === snapOpenCode;
            it.classList.toggle('open', open);
            var dd = it.querySelector('.ms-snap-detail');
            if (dd) dd.hidden = !open;
          }
        });
        grid.appendChild(item);
      })(MACRO_COUNTRIES[k]);
    }
    host.appendChild(grid);
    if (!state.macroRows) {
      host.appendChild(h('div', 'ms-note', 'Data World Bank (GDP, CPI, pengangguran, kurs) sedang dimuat… Jika tidak kunjung tampil, tekan Muat ulang.'));
    }
  }

  /* ------------------------------------------------------------------ */
  /* FRED API Key modal                                                 */
  /* ------------------------------------------------------------------ */
  function setFredStatus(text, cls) {
    var el = document.getElementById('fred-key-status');
    if (!el) return;
    el.textContent = 'Status: ' + text;
    el.className = cls || '';
  }

  function buildFredModal() {
    if (document.getElementById('fred-modal')) return;
    var m = h('div', 'modal');
    m.id = 'fred-modal';
    m.hidden = true;
    var card = h('div', 'modal-card narrow');
    var head = h('div', 'modal-head');
    head.appendChild(h('span', '', 'FRED API KEY'));
    head.appendChild(h('span', 'mh-sub', 'Federal Reserve Economic Data'));
    var x = h('button', 'modal-x', '✕');
    x.type = 'button';
    x.id = 'fred-close';
    x.addEventListener('click', closeFredModal);
    head.appendChild(x);
    card.appendChild(head);
    var body = h('div', 'modal-body');
    var desc = h('div', 'fred-desc');
    desc.appendChild(document.createTextNode('FRED = Federal Reserve Economic Data. Database ekonomi gratis dari bank sentral AS. 800.000+ seri data. Key gratis, 1 menit.'));
    body.appendChild(desc);
    body.appendChild(h('div', 'fred-field-label', 'Dapatkan key:'));
    var a = h('a', 'fred-link', 'fred.stlouisfed.org/docs/api/api_key.html');
    a.href = 'https://fred.stlouisfed.org/docs/api/api_key.html';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    body.appendChild(a);
    body.appendChild(h('label', 'fred-field-label', 'FRED API Key (32 karakter)'));
    var inp = document.createElement('input');
    inp.id = 'fred-key-input';
    inp.type = 'password';
    inp.autocomplete = 'off';
    inp.spellcheck = false;
    inp.maxLength = 64;
    inp.placeholder = '32 karakter key';
    body.appendChild(inp);
    card.appendChild(body);
    var st = h('div', '', 'Status: —');
    st.id = 'fred-key-status';
    card.appendChild(st);
    var foot = h('div', 'modal-foot');
    var save = h('button', 'btn btn-primary', 'Simpan');
    save.type = 'button';
    save.id = 'fred-save';
    save.addEventListener('click', fredModalSave);
    var del = h('button', 'btn btn-danger', 'Hapus');
    del.type = 'button';
    del.id = 'fred-delete';
    del.addEventListener('click', fredModalDelete);
    var test = h('button', 'btn', 'Tes Koneksi');
    test.type = 'button';
    test.id = 'fred-test';
    test.addEventListener('click', fredModalTest);
    foot.appendChild(save);
    foot.appendChild(del);
    foot.appendChild(test);
    card.appendChild(foot);
    m.appendChild(card);
    m.addEventListener('mousedown', function (ev) { if (ev.target === m) closeFredModal(); });
    document.body.appendChild(m);
  }

  function openFredModal() {
    try {
      buildFredModal();
      var m = document.getElementById('fred-modal');
      if (!m) return;
      var inp = document.getElementById('fred-key-input');
      if (inp) inp.value = fredKey();
      setFredStatus('—', '');
      m.hidden = false;
      setTimeout(function () {
        try { if (inp) { inp.focus(); inp.select(); } } catch (e) { /* noop */ }
      }, 30);
    } catch (e) { console.warn('fred modal', e); }
  }

  function closeFredModal() {
    var m = document.getElementById('fred-modal');
    if (m) m.hidden = true;
  }

  function fredModalSave() {
    var inp = document.getElementById('fred-key-input');
    var k = inp ? String(inp.value || '').trim() : '';
    if (!k) {
      setFredStatus('Key kosong — masukkan 32 karakter key FRED.', 'warn');
      return;
    }
    var valid = /^[a-z0-9]{32}$/.test(k);
    setFredKey(k);
    mState.loadedAt = 0;
    if (!valid) {
      setFredStatus('Peringatan: format key biasanya 32 karakter alfanumerik huruf kecil. Key tetap disimpan; memuat ulang data…', 'warn');
      macroLoadAll(true);
      return;
    }
    setFredStatus('✓ Key disimpan. Memuat ulang data…', 'ok');
    closeFredModal();
    macroLoadAll(true);
  }

  function fredModalDelete() {
    setFredKey('');
    var inp = document.getElementById('fred-key-input');
    if (inp) inp.value = '';
    mState.loadedAt = 0;
    setFredStatus('Key dihapus. Memuat ulang data…', 'ok');
    closeFredModal();
    macroLoadAll(true);
  }

  function fredModalTest() {
    try {
      var inp = document.getElementById('fred-key-input');
      var k = inp ? String(inp.value || '').trim() : '';
      if (k && !/^[a-z0-9]{32}$/.test(k)) {
        setFredStatus('✗ Gagal: format key tidak valid (harus 32 karakter alfanumerik huruf kecil).', 'err');
        return;
      }
      setFredStatus('Menguji koneksi…', '');
      var p;
      if (k) {
        p = fredRawGet(fredDirectUrl('DGS10', 1, 'desc', k), 9000).then(function (j) {
          if (!j || !Array.isArray(j.observations)) throw new Error('Respons tidak valid');
          return 'FRED langsung';
        });
      } else {
        p = checkMacroBackend().then(function (ok) {
          if (!ok) throw new Error('FRED key kosong dan backend /health tidak merespons');
          return fredRawGet(fredProxyUrl('DGS10', 1, 'desc'), 9000).then(function (j) {
            if (!j || !Array.isArray(j.observations)) throw new Error('Respons tidak valid');
            return 'proxy server';
          });
        });
      }
      p.then(function (via) {
        setFredStatus('✓ Koneksi OK (' + via + ')', 'ok');
      }, function (e) {
        setFredStatus('✗ Gagal: ' + mErrText(e), 'err');
      });
    } catch (e) {
      setFredStatus('✗ Gagal: ' + mErrText(e), 'err');
    }
  }

  /* ------------------------------------------------------------------ */
  /* render dispatchers                                                 */
  /* ------------------------------------------------------------------ */
  function safeRender(fn, msgKey) {
    try { fn(); } catch (e) {
      console.warn('macro render', msgKey || '', e);
      if (msgKey) msMsg(msgKey, 'GAGAL MENAMPILKAN DATA', String((e && e.message) || e), true);
    }
  }

  function hideMsg(key) { msMsg(key, '', '', false); }

  function renderAllFred() {
    setNoKeyAll(false);
    safeRender(renderYieldCurve, 'yc');
    safeRender(renderFedCpi, 'fedcpi');
    safeRender(renderSpread, 'spread');
    safeRender(renderLabor, 'labor');
    safeRender(renderMoney, 'm2');
    safeRender(renderInflation, '');
    safeRender(renderInflationChart, 'infl');
    safeRender(renderCbRates, '');
    safeRender(renderUsDetail, '');
    safeRender(renderSnapshot, '');
    safeRender(renderCalendar, '');
  }

  function renderNoFred() {
    setNoKeyAll(true);
    hideMsg('yc');
    hideMsg('fedcpi');
    hideMsg('spread');
    hideMsg('labor');
    hideMsg('m2');
    hideMsg('infl');
    setStatus(document.getElementById('macro-yc-status'), 'FRED BELUM AKTIF', '--accent-amber');
    setStatus(document.getElementById('macro-spread-status'), 'FRED BELUM AKTIF', '--accent-amber');
    unregChart('macro-yc-canvas');
    unregChart('macro-fedcpi-canvas');
    unregChart('macro-spread-canvas');
    unregChart('macro-labor-canvas');
    unregChart('macro-m2-canvas');
    unregChart('macro-m2yoy-canvas');
    unregChart('macro-infl-canvas');
    safeRender(renderInflation, '');
    safeRender(renderInflationChart, 'infl');
    safeRender(renderCbRates, '');
    safeRender(renderSnapshot, '');
    safeRender(renderCalendar, '');
  }

  /* ------------------------------------------------------------------ */
  /* hover, resize, lifecycle                                           */
  /* ------------------------------------------------------------------ */
  function bindChartHover() {
    if (hoverBound) return;
    hoverBound = true;
    var ids = [
      'macro-yc-canvas', 'macro-fedcpi-canvas', 'macro-spread-canvas',
      'macro-labor-canvas', 'macro-m2-canvas', 'macro-m2yoy-canvas', 'macro-infl-canvas'
    ];
    ids.forEach(function (id) {
      var cv = document.getElementById(id);
      if (!cv) return;
      cv.addEventListener('mousemove', function (evt) {
        var reg = chartRegistry[id];
        if (!reg) { hideTip(); return; }
        var rect = cv.getBoundingClientRect();
        var px = evt.clientX - rect.left;
        var py = evt.clientY - rect.top;
        var idx = id === 'macro-infl-canvas' ? reg.pick(py, px) : reg.pick(px);
        if (idx == null || idx < 0) {
          if (chartHover[id] !== -1) { chartHover[id] = -1; reg.draw(-1); }
          hideTip();
          return;
        }
        if (chartHover[id] !== idx) {
          chartHover[id] = idx;
          reg.draw(idx);
        }
        var info = reg.tip(idx);
        if (info) showTip(evt, info.title, info.rows);
        else hideTip();
      });
      cv.addEventListener('mouseleave', function () {
        var reg = chartRegistry[id];
        chartHover[id] = -1;
        hideTip();
        if (reg) reg.draw(-1);
      });
    });
  }

  function redrawCharts() {
    var ids = Object.keys(chartRegistry);
    for (var i = 0; i < ids.length; i++) {
      var reg = chartRegistry[ids[i]];
      if (!reg) continue;
      var hv = chartHover[ids[i]];
      try { reg.draw(hv == null ? -1 : hv); } catch (e) { /* noop */ }
    }
  }

  function scheduleRedraw() {
    if (redrawRaf) return;
    redrawRaf = requestAnimationFrame(function () {
      redrawRaf = 0;
      hideTip();
      redrawCharts();
    });
  }

  function macroInit() {
    if (mState.inited) return;
    mState.inited = true;
    var r = document.getElementById('macro-refresh');
    if (r) r.addEventListener('click', function () { macroLoadAll(true); });
    var kb = document.getElementById('macro-key-btn');
    if (kb) kb.addEventListener('click', openFredModal);
    buildFredModal();
    bindChartHover();
    observeCompactMacro();
    if (typeof ResizeObserver === 'function') {
      var host = document.getElementById('view-macro');
      if (host) {
        try {
          resizeObs = new ResizeObserver(function () { scheduleRedraw(); });
          resizeObs.observe(host);
        } catch (e) { /* noop */ }
      }
    }
    window.addEventListener('resize', scheduleRedraw);
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var m = document.getElementById('fred-modal');
      if (m && !m.hidden) closeFredModal();
    });
    setInterval(function () {
      if (document.hidden) return;
      if (state.tab !== 'macro') return;
      macroLoadAll(true);
    }, MACRO_AUTO_MS);
    setBadge('FRED BELUM AKTIF', true);
    safeRender(renderCalendar, '');
    safeRender(renderSnapshot, '');
    ensureCompactMacroButton();
  }

  function macroOnShown() {
    if (!mState.inited) macroInit();
    ensureCompactMacroButton();
    safeRender(renderCalendar, '');
    safeRender(renderSnapshot, '');
    if (!mState.loadedAt) {
      macroLoadAll(false);
      return;
    }
    if (mState.keyMissing) safeRender(renderNoFred, '');
    else safeRender(renderAllFred, '');
    scheduleRedraw();
    if (!mState.loading && Date.now() - mState.loadedAt > MACRO_STALE_MS) macroLoadAll(false);
  }

  function macroRefresh() {
    macroLoadAll(true);
  }

  /* ------------------------------------------------------------------ */
  /* publish + O.macro public surface                                    */
  /* ------------------------------------------------------------------ */
  V['macroInit'] = macroInit;
  V['macroOnShown'] = macroOnShown;
  V['macroRefresh'] = macroRefresh;
  V['macroLoadAll'] = macroLoadAll;
  V['renderAllFred'] = renderAllFred;
  V['renderNoFred'] = renderNoFred;
  V['openFredModal'] = openFredModal;
  V['closeFredModal'] = closeFredModal;

  var __ns = O.macro = O.macro || {};
  [
    ['init', 'macroInit'],
    ['onShown', 'macroOnShown'],
    ['refresh', 'macroRefresh'],
    ['loadAll', 'macroLoadAll'],
    ['openKeyModal', 'openFredModal']
  ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true,
      configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
})();
