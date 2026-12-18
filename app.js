/* =====================================================================
    ODYSSEY - app
    Classic script (no modules / no build step). Registers onto
    window.ODYSSEY. Load order: core, indicators, chart, drawing,
    panels, season, macro, app.
    ===================================================================== */
(function () {
  'use strict';

  var O = window.ODYSSEY = window.ODYSSEY || {};
  var V = O._v || (O._v = {});
  var bus = O.bus;

  /* ------------------------------------------------------------------ */
  /* function declarations (hoisted inside this scope)                  */
  /* ------------------------------------------------------------------ */
  async function init() {
  buildTicker();
  buildNewsFilters();
  initFlowStrip();
  buildChartControls();
  buildTypeControls();
  fpBindControls();
  loadCinds();
  loadWatchlist();
  loadAlerts();
  initLeftPanels();
  loadPaper();
  buildPaperPanel();
  togglePaper(state.paperOpen);
  toggleDataWindow(dwOn);
  buildTabs();
  buildProViews();
  try { if (O.sfx && typeof O.sfx.init === 'function') O.sfx.init(); } catch (e) { console.warn('sfx init', e); }
  try { if (O.news && typeof O.news.init === 'function') O.news.init(); } catch (e) { console.warn('news init', e); }
  try { if (O.analytics && typeof O.analytics.init === 'function') O.analytics.init(); } catch (e) { console.warn('analytics init', e); }
  try { if (O.macro && typeof O.macro.init === 'function') O.macro.init(); } catch (e) { console.warn('macro init', e); }
  try { initDraw(); } catch (e) { console.warn('initDraw', e); }
  try { initReplay(); } catch (e) { console.warn('initReplay', e); }
  try { buildSeasonPage(); } catch (e) { console.warn('buildSeasonPage', e); }
  buildMarketView();
  renderFundSkeleton();
  state.macroRows = null; state.macroSource = '';
  buildMacroTable();
  fsBtnEl.textContent = '⛶';
  fsBtnEl.addEventListener('click', function () { setFullscreen(!state.fullscreen); });
  paintHeader();
  setCenterTab(state.tab);
  try { if (O.chart && typeof O.chart.init === 'function') O.chart.init(); } catch (e) { console.warn('initChart', e); }
  renderNews();
  worker = startWorker();
  if (!rafId) rafId = requestAnimationFrame(frame);
  loadKlines();
  loadMarket(false);
  refreshTickers();
  loadFng();
  loadFundamental();
  loadFunding();
  loadSeason(false);
  connectNewsWS();
  checkBackend();
  setInterval(refreshTickers, 15000);
  setInterval(checkBackend, 30000);
  setInterval(loadFng, 300000);
  setInterval(function () { if (!document.hidden) { try { loadFunding(); } catch (e) { /* noop */ } } }, 60000);
  setInterval(function () { if (state.tab === 'market' && !document.hidden) { loadMarket(false); } }, 60000);
}
  // first-gesture AudioContext resume
  ['click','keydown','touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function once() {
      try { O.sfx.resume(); } catch (e) {}
      window.removeEventListener(ev, once);
    }, { once: true, passive: true });
  });

  // restore expanded state on init
  try { if (state.leftPanelExpanded) setLeftPanelExpanded(true); } catch (e) { console.warn('restore expanded', e); }

  // 5s sentiment recompute when chart tab is visible
  setInterval(function () {
    if (document.hidden) return;
    if (state.tab !== 'chart') return;
    try { O.analytics.recomputeSentiment(); } catch (e) {}
  }, 5000);

  // Finnhub key modal button click
  var fnhBtn = document.getElementById('news-sumber-btn');
  if (fnhBtn) {
    fnhBtn.addEventListener('click', function () {
      var modal = document.getElementById('news-finnhub-modal');
      if (modal) { modal.hidden = false; modal.style.display = 'block'; }
    });
  }

  // Esc key handler
  document.addEventListener('keydown', function (ev) {
    const key = ev.key;
    // collapse left panel on Esc (if no modal is open)
    if (key === 'Escape' && state.leftPanelExpanded) {
      if (symModalEl.hidden && indModalEl.hidden && alertModalEl.hidden && !paletteOpen) {
        ev.preventDefault();
        setLeftPanelExpanded(false);
        return;
      }
    }
    if (key === 'Escape') {
      if (!symModalEl.hidden) { ev.preventDefault(); closeSymbolSearch(); return; }
      if (!indModalEl.hidden) { ev.preventDefault(); closeIndModal(); return; }
      if (!alertModalEl.hidden) { ev.preventDefault(); alertModalEl.hidden = true; return; }
    }
    if (key === '/') {
      const t = ev.target;
      const tag = t && t.tagName ? String(t.tagName).toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || (t && t.isContentEditable)) return;
      ev.preventDefault();
      openPalette();
    }
  });

  window.addEventListener('resize', function () {
    lastChartW = 0; lastChartH = 0; chartResizeDirty = true; bookDirty = true; fbDirty = true;
    vpResizeDirty = true; draw.dirty = true;
    if (state.chartType === 'footprint') fpDirty = true;
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { chartResizeDirty = true; bookDirty = true; fbDirty = true; vpResizeDirty = true; refreshTickers(); if (state.chartType === 'footprint') fpDirty = true; draw.dirty = true; }
  });

  /* init().catch(renderFatal) is issued through O.boot.run() below */


  /* ------------------------------------------------------------------ */
  /* boot: global listeners are registered above, then init() runs      */
  /* ------------------------------------------------------------------ */
  V['init'] = init;

  // Jaring pengaman: semua key V yang belum punya properti window
  // didaftarkan di sini. Kalau nanti ada nama lupa masuk __NAMES,
  // ini mencegah ReferenceError di seluruh proyek.
  (function sweepVSlots() {
    var Vv = O._v || {};
    var keys = Object.keys(Vv);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k in window) continue;
      try {
        (function (nm) {
          Object.defineProperty(window, nm, {
            configurable: true,
            enumerable: false,
            get: function () { return Vv[nm]; },
            set: function (v) { Vv[nm] = v; }
          });
        })(k);
      } catch (e) { /* nama bentrok properti non-configurable browser — abaikan */ }
    }
  })();

  // Sentiment strip: 7 sinyalnya (takerBuyPct, longPct, fundingRate,
  // rsi14, ma20, fngValue) belum pernah di-set oleh kode mana pun,
  // jadi skornya selalu 50 — angka palsu. Disembunyikan sampai
  // sinyalnya benar-benar disambungkan di batch terpisah.
  (function hideSentimentStrip() {
    var ss = document.getElementById('sentiment-strip');
    var vc = document.getElementById('view-chart');
    if (ss) ss.style.display = 'none';
    // baris grid ke-2 (46px) ikut dihapus supaya tidak ada area kosong
    if (vc) vc.style.gridTemplateRows = '1fr 1fr';
  })();

  // Binding tombol yang sebelumnya mati (CSS-nya sudah cursor:pointer)
  (function bindDeadButtons() {
    var symEl = document.getElementById('chart-symbol');
    if (symEl) symEl.addEventListener('click', function () {
      try { openSymbolSearch(); } catch (e) { /* noop */ }
    });
    var seasonEl = document.getElementById('season-badge');
    if (seasonEl) seasonEl.addEventListener('click', function () {
      try { setCenterTab('season'); } catch (e) { /* noop */ }
    });
  })();

  var boot = O.boot = O.boot || {};
  Object.defineProperty(boot, 'init', { enumerable: true, configurable: true, get: function () { return V.init; } });
  boot.run = function () {
    try { return init().catch(renderFatal); }
    catch (e) { renderFatal(e); }
  };
  boot.run();
})();