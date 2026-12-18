/* =====================================================================
    ODYSSEY - core
    Classic script (no modules / no build step). Registers onto
    window.ODYSSEY.
    ===================================================================== */
(function () {
  'use strict';

  var O = window.ODYSSEY = window.ODYSSEY || {};
  var V = O._v || (O._v = {});

  var __NAMES = [
    '$','$$','addCindDwRows','addHist','addLine','addNews','ALERT_KEY','ALERT_LABEL',
    'alertBodyEl','alertCloseEl','alertModalEl','alerts','alertSeq','alertsTick','alertSubEl','allBtn',
    'anyOverlayActive','API_BASE','appEl','applyKlinesToChart','applyLivePrice','applyOffsetArr','ASKS_OFF','ASSET_CAT',
    'assetChipsEl','audioCtx','backendOk','bannerEl','bannerTimer','BASE_COINS','baseChartType','beep',
    'BI_DATES','BIDS_OFF','bindDrawKeyboard','bindDrawPointer','bindTextInput','bookCanvas','bookCtx','bookDirty',
    'bookH','bookPanelEl','bookW','BUF_BYTES','BUF_SLOTS','buildChartControls','buildMacroTable','buildMarketView',
    'buildNewsFilters','buildPaperPanel','buildProViews','buildReplayBar','buildSeasonPage','buildTabs','buildTicker','buildTypeControls',
    'calcATR','calcBB','calcBtcPct','calcEMA','calcEMAof','calcHMA','calcIchimoku','calcMACD',
    'calcRMA','calcRSI','calcSMA','calcSMAof','calcStoch','calcVWAP','calcWMA','calcWMAof',
    'calendarBuildEvents','calendarCountdown','calendarNfpDates','calendarRefresh','candleSeries','canLabel','cbTotal','centerTabsEl',
    'CG_IDS','chart','CHART_TYPE_KEYS','chartActionsEl','chartBars','chartChangeEl','chartContainerEl','chartMetaEl',
    'chartMode','chartMsgBtn','chartMsgEl','chartMsgText','chartNoticeEl','chartPanelEl','chartPriceEl','chartReady',
    'chartResizeDirty','chartSymbolEl','chartTipEl','checkBackend','CIND_KEY','CIND_LABEL','CIND_MAX','cindAdd',
    'cindCompute','cindDefaults','cindDirty','cindEditing','cindEditTab','cindIsOverlay','cindIsPane','cindLastCalc',
    'cindLineOpts','cindOverlayArrays','cindPaneEls','cindPanes','cindRemove','cinds','cindSeq','cindSeriesMap',
    'cindSummary','cindTitle','cindVisible','clamp','clearAll','clearFlowStrip','closeFredModal','closeIndModal',
    'closePalette','closeSymbolSearch','coinMeta','COL','computeCindRaw','computeIndicators','computeQualityScore','computeSeason',
    'computeSentiment','computeTakerFlow','computeVolumeProfile','connectNewsWS','connEl','connMsEl','CPI_DATES','createMainSeries',
    'ctabBtns','curSeriesBase','dataWindowEl','dateToSeasonIdx','daysInMonth','dedupeK','depthCopiedSeq','depthCopy',
    'dirClass','distToSeg','draw','DRAW_NEED_2','DRAW_NEED_3','DRAW_TOOLS','drawApplySave','drawBegin',
    'drawBeginTextEdit','drawBuildFromPack','drawBuildToolbar','drawCanvasEl','drawCanvasSize','drawCindOverlays','drawCindPane','drawCindPanes',
    'drawCommit','drawCopyPack','drawCopyStyle','drawCtxHide','drawCtxShow','drawDelete','drawDirtySoon','drawDragBaseIdx',
    'drawDragBaseP','drawDragBaseT','drawDragging','drawDragSnap','drawDuplicate','drawExtendToLeft','drawExtendToRight','drawFallback',
    'drawFbMain','drawFbPane','drawFitCanvas','drawFootprint','drawGetTemplate','drawGroupLabel','drawGroupOf','drawHitObj',
    'drawHitStart','drawHitTest','drawKey','drawLastMove','drawLevelRow','drawLoad','drawMouse','drawNearestIdx',
    'drawNewObj','drawObjAll','drawObjInRange','drawObjPts','drawObjPts2','drawObjVisible','drawOnChartClick','drawOnContextMaybeChanged',
    'drawOnPointerDown','drawOnPointerMove','drawOnPointerUp','drawOpenSettings','drawOrderbook','drawOverlay','drawOverlayGlobal','drawPack',
    'drawPanelClose','drawPanelEl','drawPanelElOn','drawPanelRender','drawPanelRenderTab','drawPaste','drawPointFromEvent','drawPreviewStyle',
    'drawPreviewTemplate','drawPtPix','drawPtToPix','drawPtToPixPt','drawPtToPixSafe','drawPushUndo','drawRedo','drawRenderArrow',
    'drawRenderBrush','drawRenderDateRange','drawRenderEllipse','drawRenderFib','drawRenderHline','drawRenderLine','drawRenderMeasure','drawRenderObj',
    'drawRenderPosition','drawRenderPriceRange','drawRenderRect','drawRenderSel','drawRenderText','drawRenderTriangle','drawRenderVline','drawReplayRouter',
    'drawResize','drawSave','drawSaveAsTemplate','drawSaveSoon','drawSaveT','drawScreenToPrice','drawScreenToTime','drawSelOnly',
    'drawSetObjPoint','drawSetTool','drawShowCanvas','drawSnap','drawSparkOn','drawStartPrice','drawStartTime','drawStyleDefaults',
    'drawSyncPointerMode','drawSyncSel','drawTemplateApply','drawTextInEl','drawTextShort','drawToolbarEl','drawToolbarMark','drawTplEl',
    'drawTplRender','drawTranslateBody','drawTreeEl','drawTreeIcon','drawTreeMark','drawTreeRender','drawTreeRenderGroup','drawTreeRow',
    'drawTypeLabel','drawUndo','drawVector','drawVisibleRange','drawVolumeProfile','drawZoomToObj','dwBtn','dwOn',
    'dwShow','ensureBookCanvas','ensureChartMsg','exitReplay','fallbackPanesEl','fbDirty','fbMacdEl','fbMainEl',
    'fbRsiEl','fbWindow','fetchCgSeason','fetchFxRates','fetchJSON','fetchLongShort','fetchOlderKlines','fetchPaprikaSeason',
    'FIB_EXTEND','FIB_RETRACE','fieldCheck','fieldColor','fieldRange','fieldSelect','fillFunding','finnhubKey',
    'fitCanvas','flashPrice','FLOW_REFRESH_MS','flowFmtNum','flowOnCoinChange','flowRefresh','flowState','flowStripEl',
    'fmtAmt','fmtClock','fmtCompact','fmtDate','fmtInd','fmtPct','fmtPrice','fngBadgeEl',
    'FOMC_DATES','fpActiveCandles','fpBindControls','fpCanvasEl','fpControlsReady','fpCountsEl','fpCur','fpDeltaEl',
    'fpDirty','fpDrag','fpEnteredAt','fpFmt','fpHistArr','fpHover','fpImb','fpImbalanceEl',
    'fpInfoEl','fpLastTradeAt','fpLevelsEl','fpLevelsN','fpLevelsValEl','fpMsgEl','fpPan','fpProvider',
    'fpResetMain','fpRowsFor','fpShowCounts','fpShowDelta','fpShowImb','fpSigned','fpTimeLabel','fpWrapEl',
    'fpZoom','frame','fsBtnEl','FUND_RETRY_MS','FUND_TTL_MS','fundamentalEl','fundCache','fundDiskGet',
    'fundDiskSet','fundingData','fundingReq','fundReq','fundShell','fundSleep','getCoin','getTF',
    'getVisibleRangeSafe','goodBar','h','haBars','hasFill','hideChartMsg','highlightMacro','histData',
    'IND_KEYS','IND_TITLES','indBodyEl','indBtns','indCache','indCloseEl','indDirty','indFootEl',
    'indGroupEl','indInfoEl','indLastCalc','indModalEl','indSeries','indSubEl','indTitleEl','initChart',
    'initDraw','initFlowStrip','initLeftPanels','initReplay','isOverlayType','JOURNAL_KEY','JOURNAL_MAX','klTimes',
    'lastAlertCheck','lastChartH','lastChartW','lastConnCls','lastConnMs','lastDrawnSeq','lastDwIdx','lastPriceCoin',
    'lastShownPrice','lastSlowTick','lastValid','lastVisibleRange','LEFT_PANELS','leftContentEl','leftPanelEl','leftRailEl',
    'lineData','liveDirty','loadAlerts','loadAllHistory','loadCinds','loadFng','loadFundamental','loadFunding',
    'loadJournal','loadKlines','loadMacro','loadMarket','loadOlder','loadPaper','loadSeason','loadSymbols',
    'loadWatchlist','loopRegister','lsGet','lsSet','lwc','lwcHostEl','MACRO_COUNTRIES','macroBusy',
    'macroFmtGdp','macroFmtInfl','macroFmtRate','macroFmtUnemp','macroInit','macroLoadAll','macroOnShown','macroPanelEl',
    'macroRefresh','macroRowEls','mainSeries','makeBoolArr','makeLegend','makeNewsRow','makeOfflineBlock','mapCgMarket',
    'mapClosesToDates','mapPaprika','mapResampledToChart','MARKET_COLS','MARKET_KEY','MARKET_TTL','marketSortVal','markPaletteSel',
    'markSymSel','MAX_KLINES','MAX_LEVELS','MAX_NEWS','microInit','microOffShown','microOnShown','mkCheck',
    'mkColorField','mkField','mkNumInput','mkRangeField','mkSelInput','mktErrEl','mktErrTxt','mktSourceEl',
    'mktTbody','mktUpdatedEl','money','moneySigned','monthShort','NEWS_ASSETS','NEWS_CATS','NEWS_PRESETS',
    'newsAssetBtns','newsAssetsEl','newsAttempts','newsCatBtns','newsCatsEl','newsCountEl','newsDown','newsFiltersEl',
    'newsInit','newsListEl','newsPass','newsRetryTimer','newsSeen','newsURL','newsWS','normalizeNews',
    'normalizeNewsLocally','normHex','normTime','numOrNull','olderThrottleTimer','onSeasonShown','onWorkerMessage','openAlertModal',
    'openFredModal','openIndicatorManager','openPalette','openSymbolSearch','pad2','paintConn','paintHeader','paletteCommands',
    'paletteEl','paletteInputEl','paletteItems','paletteOpen','paletteResultsEl','paletteSel','paneDirty','paneMode',
    'paper','PAPER_KEY','PAPER_START','paperBuilt','paperCalc','paperClose','paperCloseManual','paperLastTick',
    'paperOrder','paperPanelEl','paperPosRefs','paperRefs','paperRender','paperReset','paperTick','paperUpdateLive',
    'PAPRIKA_IDS','parseBinanceKlines','parseBybitKlines','parseOkxKlines','pnum','pollFinnhub','pollRSS','priceDecimals',
    'priceFlashCls','priceFlashTimer','priceToY','providerEl','providerShown','rafId','rebuildIndicators','recomputeCinds',
    'recomputeIndicators','recomputeSentiment','refreshTickers','registerMarketCoins','removeCindSeries','removeIndicators','renderAlertModal','renderAlertsPanel',
    'renderAllFred','renderCalendarPanel','renderCinds','renderFatal','renderFlowStrip','renderFullbar','renderFundamental','renderFundError',
    'renderFundSkeleton','renderIndManager','renderIndModal','renderIndSettings','renderJournalPanel','renderKeyModal','renderLeftPanel','renderMarket',
    'renderMarketRail','renderNews','renderNoFred','renderQuality','renderSentimentStrip','renderSymChips','renderSymList','renderWatchlistPanel',
    'renkoBars','renkoBrick','replaceMainSeries','replay','replayApply','replayBarEl','replayBtn','replayJumpTo',
    'replayMark','replayPickTime','replayStart','replayStep','replayTick','resampleKlines','resizeChart','resizeObs',
    'resolveCg','rootCS','RSS_FEEDS','runPaletteItem','saveAlerts','saveCinds','saveInd','saveJournal',
    'savePaper','saveWatchlist','scheduleOlderLoad','SEASON_KEY','SEASON_STABLES','seasonApplyUI','seasonBadgeEl','seasonBlockCalendar',
    'seasonBlockGauge','seasonBlockStats','seasonBusy','seasonColor','seasonComputeAndRender','seasonComputeStats','seasonFallbackOnly','seasonHideTip',
    'seasonHist','seasonHistBusy','seasonJumpToDay','seasonLabel','seasonLoading','seasonNote','seasonPageEl','seasonPaint',
    'seasonPeriod','seasonProgress','seasonProgressCache','seasonRenderCalendar','seasonRetryTimer','seasonSaveHist','seasonSetPeriod','seasonShowTip',
    'seasonStats','seasonStatus','seasonStatusShow','SENT_CLASS','seriesOptsFor','setBanner','setCenterTab','setChartType',
    'setCoin','setFullscreen','setLeftPanel','setLeftPanelExpanded','setMainSeriesData','setMarketSort','setNewsFilter','setProvider',
    'setTF','setTick','sfxInit','sfxPlay','sfxRenderUI','sfxResume','sfxSetMuted','sfxSetVolume',
    'sfxState','sfxTogglePanel','sfxTone','showChartMsg','sizePanes','sortHeads','srcVals','startFundingHTTP',
    'startLiquidationWS','startOIMoversHTTP','startWhaleWorker','startWorker','state','stTextColor','switchCoin','SYM_CATS',
    'SYM_EXCHS','SYM_KEY','SYM_MAX_ROWS','SYM_QUOTE_OK','SYM_QUOTES','SYM_TTL','symAll','symCatEl',
    'symChipRow','symCloseEl','symComputeRows','symCountEl','symErr','symExchEl','symFilter','symFootEl',
    'symInputEl','symListEl','symLoaded','symLoading','symModalEl','symParseBinance','symParseBybit','symParseOkx',
    'symPick','symQuoteEl','symRowEls','symRows','symScore','symSel','symSrcTxt','symToggleWl',
    'syncChartControls','syncChartVisibility','syncFallbackPanes','syncLeftPanelUI','syncNewsFilterUI','syncTypeChips','TABS','TAG_CLASS',
    'tfBtns','tfGroupEl','TFS','TICK_SYMS','tickerBusy','tickerDirty','tickerEl','tickerTrack',
    'tickRefs','timeIndex','timeToX','toast','toastHostEl','toDateInput','toggleDataWindow','toggleIndicator',
    'toggleLeftPanelExpanded','toggleMacro','togglePaper','toggleRailCollapsed','toggleReplay','toggleVolumeProfile','TYPE_DEFS','TYPE_LABEL',
    'typeBtns','typeGroupEl','updateChartNotice','updateHeaderNotice','updateIndicatorsLive','updateIndInfo','updateMainSeriesLive','updateMarketMeta',
    'updatePalette','updateSymStatus','v5Mode','viewFlowEl','viewMacroEl','viewMarketEl','viewSeasonEl','volSeries',
    'vpBadgeEl','vpCanvasEl','vpDirty','vpOn','vpResizeDirty','watchlist','wbFetch','withAlpha',
    'WL_KEY','WL_MAX','wlIndex','wlKey','worker','WORKER_SRC','workerGet','workerPost',
    'xToTime','yToPrice'
  ];

  var __bad = [];
  for (var __i = 0; __i < __NAMES.length; __i++) {
    (function (nm) {
      try {
        Object.defineProperty(window, nm, {
          configurable: true,
          enumerable: false,
          get: function () { return V[nm]; },
          set: function (v) { V[nm] = v; }
        });
      } catch (e) { __bad.push(nm); }
    })(__NAMES[__i]);
  }
  if (__bad.length) console.warn('[odyssey] slot non-configurable:', __bad.join(', '));
  O._def = function (nm, v) { V[nm] = v; };

  // ------------------------------------------------------------------
  // Event bus
  // ------------------------------------------------------------------
  O.bus = (function () {
    var map = new Map();
    return {
      on: function (ev, fn) { if (!map.has(ev)) map.set(ev, new Set()); map.get(ev).add(fn); return fn; },
      off: function (ev, fn) { var s = map.get(ev); if (s) s.delete(fn); },
      emit: function (ev, d) { var s = map.get(ev); if (s) s.forEach(function (fn) { try { fn(d); } catch (e) { /* noop */ } }); }
    };
  })();

  // ------------------------------------------------------------------
  // Hoisted function declarations
  // ------------------------------------------------------------------

  function withAlpha(color, a) {
    if (!color || typeof a !== 'number') return color;
    var c = String(color);
    if (c.charAt(0) !== '#') return c;
    var r = parseInt(c.substring(1, 3), 16);
    var g = parseInt(c.substring(3, 5), 16);
    var b = parseInt(c.substring(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  function clamp(v, lo, hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }

  function h(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  function lsGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw == null || raw === '') return fallback;
      try { return JSON.parse(raw); } catch (e) { return raw; }
    } catch (e) { return fallback; }
  }

  function lsSet(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* noop */ }
  }

  function fetchJSON(url, opts, cb) {
    if (typeof opts === 'function') { cb = opts; opts = {}; }
    var o = opts || {};
    var timeout = typeof o.timeout === 'number' ? o.timeout : 10000;
    return new Promise(function (resolve, reject) {
      var ctrl = new AbortController();
      var to = setTimeout(function () { try { ctrl.abort(); } catch (e) { /* noop */ } }, timeout);
      fetch(url, { signal: ctrl.signal })
        .then(function (r) {
          if (!r.ok) { throw new Error('HTTP ' + r.status); }
          return r.json();
        })
        .then(function (j) {
          clearTimeout(to);
          resolve(j);
          if (typeof cb === 'function') cb(j);
        })
        .catch(function (e) {
          clearTimeout(to);
          reject(e);
          if (typeof cb === 'function') cb(null);
        });
    });
  }

  function fmtPrice(v, dec) {
    var n = Number(v);
    if (!Number.isFinite(n)) return '—';
    dec = (typeof dec === 'number') ? dec : 2;
    return '$' + n.toFixed(dec);
  }

  function fmtPct(v, withSign) {
    var n = Number(v);
    if (!Number.isFinite(n)) return '—';
    var s = Math.abs(n).toFixed(1) + '%';
    if (withSign) {
      if (n > 0) s = '+' + s;
      else if (n < 0) s = '-' + s;
    }
    return s;
  }

  function fmtCompact(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return '—';
    if (n >= 1000000000) return (n / 1000000000).toFixed(1) + 'B';
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return String(n);
  }

  function dirClass(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 'flat';
    if (n > 0) return 'up';
    if (n < 0) return 'down';
    return 'flat';
  }

  function pad2(n) {
    n = Number(n) || 0;
    return (n < 10 ? '0' : '') + n;
  }

  function fmtClock(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function normTime(v) {
    if (v == null || v === '') return Date.now();
    var n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return Date.now();
    return n < 1e12 ? n * 1000 : n;
  }

  function getCoin(sym) {
    const s = String(sym || 'BTC').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'BTC';
    const isCur = s === state.coin;
    const quote = isCur ? (state.quote || 'USDT') : 'USDT';
    const base = BASE_COINS[s];
    const m = coinMeta[s];
    const price = m && Number.isFinite(m.price) ? m.price : NaN;
    const dec = base && base.dec != null ? base.dec
      : (Number.isFinite(price) ? (price < 0.01 ? 8 : price < 1 ? 6 : price < 100 ? 4 : 2) : 4);
    return {
      sym: s, base: s, quote: quote, pair: s + quote,
      cg: (base && base.cg) || (m && m.cg) || null,
      dec: dec, name: (base && base.name) || (m && m.name) || s,
      dynamic: !base
    };
  }

  function setCoin(sym) {
    const c = getCoin(sym);
    state.coin = c.sym;
    try { if (worker) worker.postMessage({ type: 'coin', coin: c.sym }); } catch (e) { /* noop */ }
  }

  function getTF(label) {
    if (label) {
      for (var i = 0; i < TFS.length; i++) {
        if (TFS[i].label === label) return TFS[i];
      }
    }
    for (var j = 0; j < TFS.length; j++) {
      if (TFS[j].binance === label || TFS[j].okx === label) return TFS[j];
    }
    for (var k = 0; k < TFS.length; k++) {
      if (TFS[k].ms === label) return TFS[k];
    }
    for (var d = 0; d < TFS.length; d++) {
      if (TFS[d].label === '15m') return TFS[d];
    }
    return TFS[0] || { label: '15m', binance: '15m', bybit: '15', okx: '15m', ms: 900000 };
  }

  function saveInd() {
    try {
      var o = {};
      IND_KEYS.forEach(function (k) { o[k] = !!state.ind[k]; });
      lsSet('odyssey.indicators', o);
    } catch (e) { /* noop */ }
  }

  function setBanner(text, sticky) {
    try {
      if (!bannerEl) return;
      bannerEl.textContent = text || '';
      if (sticky) { bannerEl.hidden = false; return; }
      bannerEl.hidden = false;
      if (bannerTimer) clearTimeout(bannerTimer);
      bannerTimer = setTimeout(function () { bannerEl.hidden = true; }, 5000);
    } catch (e) { /* noop */ }
  }

  function renderFatal(err) {
    try {
      var msg = (err && (err.stack || err.message)) ? (err.message || String(err)) : String(err);
      setBanner('ERROR: ' + msg, true);
    } catch (e) { /* noop */ }
  }

  // internal render flags (consumed by frame / setCenterTab)
  var loopFns = [];

  function startWorker() {
    let w = null;
    try {
      const blob = new Blob([WORKER_SRC], { type: 'text/javascript' });
      const url = URL.createObjectURL(blob);
      w = new Worker(url);
    } catch (e) { setBanner('Web Worker tidak didukung browser ini; data real-time tidak tersedia.', true); return null; }
    w.onmessage = onWorkerMessage;
    w.onerror = function (ev) { try { setBanner('Worker bermasalah: ' + (ev.message || 'tidak diketahui')); } catch (e) { /* noop */ } };
    let sab = null;
    try {
      if (typeof SharedArrayBuffer !== 'undefined') {
        sab = new SharedArrayBuffer(BUF_BYTES);
        state.depthSab = new Float64Array(sab);
      }
    } catch (e) { sab = null; state.depthSab = null; }
    state.depthView = state.depthSab;
    try { w.postMessage({ type: 'init', coin: state.coin, sab: sab }); }
    catch (e) {
      state.depthSab = null; state.depthView = null;
      try { w.postMessage({ type: 'init', coin: state.coin, sab: null }); } catch (e2) { /* noop */ }
    }
    return w;
  }

  function setProvider(src) {
    state.provider = src || '';
    if (providerEl) providerEl.textContent = src || '—';
  }

  function paintConn() {
    const now = Date.now();
    const has = state.lastMsgAt > 0;
    const ms = has ? Math.max(0, now - state.lastMsgAt) : 0;
    if (ms !== lastConnMs) {
      lastConnMs = ms;
      connMsEl.textContent = ms > 9999 ? '9999+' : String(ms);
    }
    const cls = !has || ms > 15000 ? 'dead' : ms > 4000 ? 'stale' : '';
    if (cls !== lastConnCls) {
      lastConnCls = cls;
      connEl.classList.toggle('stale', cls === 'stale');
      connEl.classList.toggle('dead', cls === 'dead');
    }
  }

  function onWorkerMessage(ev) {
  const m = ev.data;
  if (!m || !m.type) return;
  if (m.type === 'ticker') {
    state.lastMsgAt = Date.now();
    setProvider(m.src);
    const p = +m.p;
    if (Number.isFinite(p) && p > 0) {
      state.prevPrice = state.livePrice;
      state.livePrice = p;
      state.change24 = +m.chg || 0;
      state.high24 = +m.high || 0;
      state.low24 = +m.low || 0;
      state.vol24 = +m.vol || 0;
      tickerDirty = true;
      liveDirty = true;
    }
  } else if (m.type === 'depth') {
    state.lastMsgAt = Date.now();
    setProvider(m.src);
    if (m.buf) { state.depthView = new Float64Array(m.buf); state.depthSab = null; }
    else if (state.depthSab) { state.depthView = state.depthSab; }
    bookDirty = true;
  } else if (m.type === 'fp-hist') {
    try { if (O.chart && O.chart.onFpHist) O.chart.onFpHist(m); } catch (e) { /* noop */ }
  } else if (m.type === 'fp-cur') {
    try { if (O.chart && O.chart.onFpCur) O.chart.onFpCur(m); } catch (e) { /* noop */ }
  } else if (m.type === 'status') {
    if (m.state === 'connecting') { state.providerPending = m.label || ''; state.wsLive = false; bookDirty = true; }
    else if (m.state === 'live') { state.wsLive = true; setProvider(m.provider); }
    else if (m.state === 'retry' || m.state === 'wait') { state.wsLive = false; bookDirty = true; }
  }
  try {
    if (m.type === 'ticker') O.bus.emit('ticker', { p: state.livePrice, chg: state.change24, high: state.high24, low: state.low24, vol: state.vol24, src: m.src });
    else if (m.type === 'depth') O.bus.emit('depth', { view: state.depthView, seq: state.lastMsgAt });
    else if (m.type === 'fp-hist') O.bus.emit('fp-hist', { candles: m.candles, provider: m.provider, reset: !!m.reset });
    else if (m.type === 'fp-cur') O.bus.emit('fp-cur', { candle: m.candle, provider: m.provider });
    else if (m.type === 'status') O.bus.emit('ws-status', { state: m.state, provider: m.provider || '', label: m.label || '' });
  } catch (e) { /* noop */ }
}

    function buildTicker() {
    if (!tickerTrack) return;
    tickerTrack.textContent = '';
    var syms = TICK_SYMS.slice();
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < syms.length; i++) {
        var s = syms[i];
        var ref = tickRefs[s] || { px: '—', chg: '—', cls: 'flat' };
        var item = h('span', 'tick-item', '');
        item.setAttribute('data-sym', s);
        item.appendChild(h('span', 'tick-sym', s));
        item.appendChild(h('span', 'tick-px', ref.px));
        item.appendChild(h('span', 'tick-ch ' + (ref.cls || 'flat'), ref.chg));
        tickerTrack.appendChild(item);
      }
    }
  }

  function setTick(sym, pxText, chText, cls) {
    try {
      tickRefs[sym] = { px: pxText, chg: chText, cls: cls || 'flat' };
      if (tickerTrack) {
        var items = tickerTrack.querySelectorAll('.tick-item');
        for (var i = 0; i < items.length; i++) {
          if (items[i].getAttribute('data-sym') === sym) {
            var pxEl = items[i].querySelector('.tick-px');
            var chEl = items[i].querySelector('.tick-ch');
            if (pxEl) pxEl.textContent = pxText;
            if (chEl) chEl.textContent = chText;
          }
        }
      }
    } catch (e) { /* noop */ }
  }

    function applyTickerBinance(arr) {
    if (!Array.isArray(arr)) return false;
    var hit = 0;
    for (var i = 0; i < arr.length; i++) {
      var t = arr[i];
      if (!t || !t.symbol) continue;
      var sym = String(t.symbol).replace(/USDT$/, '');
      if (!tickRefs[sym] && TICK_SYMS.indexOf(sym) < 0) continue;
      var p = parseFloat(t.lastPrice);
      if (!(p > 0)) continue;
      var pct = parseFloat(t.priceChangePercent);
      if (!Number.isFinite(pct)) pct = 0;
      setTick(sym, fmtPrice(p, priceDec2(p)), fmtPct(pct), dirClass(pct));
      hit++;
    }
    return hit > 0;
  }

    function applyTickerOkx(list) {
    if (!Array.isArray(list)) return false;
    var hit = 0;
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (!t || !t.instId || String(t.instId).slice(-5) !== '-USDT') continue;
      var sym = String(t.instId).replace('-USDT', '').toUpperCase();
      if (!tickRefs[sym] && TICK_SYMS.indexOf(sym) < 0) continue;
      var last = parseFloat(t.last);
      if (!(last > 0)) continue;
      var open = parseFloat(t.open24h);
      var pct = (open > 0) ? ((last - open) / open * 100) : 0;
      setTick(sym, fmtPrice(last, priceDec2(last)), fmtPct(pct), dirClass(pct));
      hit++;
    }
    return hit > 0;
  }

    function loadUsdIdr() {
    fetchJSON('https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR', { timeout: 8000 })
      .then(function (j) {
        var r = j && j.rates && j.rates.IDR;
        if (!(r > 0)) return;
        setTick('USDIDR', 'Rp' + Math.round(r).toLocaleString('id-ID'), '', 'flat');
      })
      .catch(function () { /* noop */ });
  }

    function refreshTickers() {
    fetchJSON('https://api.binance.com/api/v3/ticker/24hr', { timeout: 8000 })
      .then(function (j) {
        if (!applyTickerBinance(j)) {
          return fetchJSON('https://www.okx.com/api/v5/market/tickers?instType=SPOT', { timeout: 8000 })
            .then(function (k) { applyTickerOkx(k && k.data); });
        }
        return null;
      })
      .catch(function () {
        return fetchJSON('https://www.okx.com/api/v5/market/tickers?instType=SPOT', { timeout: 8000 })
          .then(function (k) { applyTickerOkx(k && k.data); })
          .catch(function () { /* noop */ });
      });
    loadUsdIdr();
  }

  function loadFng() {
    fetchJSON('https://api.alternative.me/fng/?limit=1', { timeout: 8000 })
      .then(function (j) {
        var arr = j && j.data;
        if (!Array.isArray(arr) || !arr.length) return;
        var f = arr[0];
        var v = parseInt(f && f.value, 10);
        if (!Number.isFinite(v)) return;
        state.fng = f;
        if (fngBadgeEl) {
          fngBadgeEl.textContent = 'F&G ' + v;
          fngBadgeEl.title = 'Fear & Greed Index: ' + v + ' — ' +
            String((f && f.value_classification) || '') + ' (alternative.me)';
          var col = v <= 25 ? COL['--data-down'] : v >= 75 ? COL['--data-up'] : COL['--accent-amber'];
          fngBadgeEl.style.color = col;
          fngBadgeEl.style.borderColor = col;
        }
      })
      .catch(function () { /* noop */ });
  }

  function ensureBookCanvas() {
    try {
      if (!bookCanvas) return null;
      if (bookCanvas.width === 0 || !bookCtx) {
        var parent = bookCanvas.parentNode;
        if (!parent) return bookCanvas;
        var w = parent.clientWidth || 220;
        var h = parent.clientHeight || 220;
        var dpr = window.devicePixelRatio || 1;
        bookCanvas.width = Math.round(w * dpr);
        bookCanvas.height = Math.round(h * dpr);
        bookCanvas.style.width = w + 'px';
        bookCanvas.style.height = h + 'px';
        bookCtx = bookCanvas.getContext('2d');
      }
    } catch (e) { /* noop */ }
    return bookCanvas;
  }

  function fmtAmt(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return '—';
    if (n >= 1000000000) return (n / 1000000000).toFixed(1) + 'B';
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return String(n);
  }

    function drawOrderbook() {
    var cv = ensureBookCanvas();
    if (!cv) return;
    var d = state.depthView;
    var parent = cv.parentNode;
    var W = parent ? (parent.clientWidth || 240) : 240;
    var H = parent ? (parent.clientHeight || 240) : 240;
    if (W < 20 || H < 20) return;
    var dpr = window.devicePixelRatio || 1;
    var pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw; cv.height = ph;
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    if (!bookCtx) bookCtx = cv.getContext('2d');
    var ctx = bookCtx;
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // ---- data kosong ----
    var nb = d ? (d[1] | 0) : 0;
    var na = d ? (d[2] | 0) : 0;
    var bids = [], asks = [];
    for (var i = 0; i < nb && i < MAX_LEVELS; i++) {
      var o = BIDS_OFF + i * 3;
      var px = d[o], q = d[o + 1], cum = d[o + 2];
      if (px > 0 && cum > 0) bids.push({ px: px, q: q, cum: cum });
    }
    for (var j = 0; j < na && j < MAX_LEVELS; j++) {
      var o2 = ASKS_OFF + j * 3;
      var px2 = d[o2], q2 = d[o2 + 1], cum2 = d[o2 + 2];
      if (px2 > 0 && cum2 > 0) asks.push({ px: px2, q: q2, cum: cum2 });
    }
    if (!bids.length && !asks.length) {
      ctx.fillStyle = COL['--text-muted'];
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Menunggu orderbook…', W / 2, H / 2);
      return;
    }

    // ---- batasi jumlah baris supaya tidak sub-pixel ----
    var maxRows = Math.max(5, Math.min(MAX_LEVELS, Math.floor((H / 2) / 9)));
    if (bids.length > maxRows) bids.length = maxRows;
    if (asks.length > maxRows) asks.length = maxRows;

    var maxCum = 1;
    for (var b1 = 0; b1 < bids.length; b1++) if (bids[b1].cum > maxCum) maxCum = bids[b1].cum;
    for (var a1 = 0; a1 < asks.length; a1++) if (asks[a1].cum > maxCum) maxCum = asks[a1].cum;

    var padL = 4, padR = 4, padT = 14, padB = 14;
    var midX = W / 2;
    var halfW = (W / 2) - 6;
    var topH = H - padT - padB;
    var askRowH = topH / Math.max(1, asks.length * 2);
    var bidRowH = topH / Math.max(1, bids.length * 2);
    var co = COL['--bg-card'] || '#101014';

    // ---- ASK (atas, harga tertinggi paling atas) ----
    ctx.textBaseline = 'middle';
    ctx.font = '9px "JetBrains Mono", monospace';
    for (var ai = 0; ai < asks.length; ai++) {
      var a = asks[ai];
      var ay = padT + (asks.length - 1 - ai) * askRowH;
      var aw = Math.max(1, (a.cum / maxCum) * halfW);
      var aAlpha = 0.16 + 0.34 * (1 - ai / Math.max(1, asks.length));
      ctx.fillStyle = withAlpha(COL['--data-down'], aAlpha);
      ctx.fillRect(midX, ay, aw, Math.max(1, askRowH - 1));
      if (ai === 0) {
        ctx.fillStyle = COL['--data-down'];
        ctx.fillRect(midX, ay, Math.min(aw, 2), Math.max(1, askRowH - 1));
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = COL['--text-muted'];
      ctx.fillText(fmtPrice(a.px, priceDec2(a.px)), W - padR, ay + askRowH / 2);
      ctx.textAlign = 'left';
      ctx.fillStyle = withAlpha(COL['--text-primary'], 0.75);
      ctx.fillText(fmtAmt(a.cum), midX + 5, ay + askRowH / 2);
    }

    // ---- BID (bawah, harga terbaik paling atas) ----
    for (var bi = 0; bi < bids.length; bi++) {
      var b = bids[bi];
      var by = padT + asks.length * askRowH + bi * bidRowH;
      var bw = Math.max(1, (b.cum / maxCum) * halfW);
      var bAlpha = 0.16 + 0.34 * (1 - bi / Math.max(1, bids.length));
      ctx.fillStyle = withAlpha(COL['--data-up'], bAlpha);
      ctx.fillRect(midX - bw, by, bw, Math.max(1, bidRowH - 1));
      if (bi === 0) {
        ctx.fillStyle = COL['--data-up'];
        ctx.fillRect(midX - Math.min(bw, 2), by, Math.min(bw, 2), Math.max(1, bidRowH - 1));
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = COL['--text-muted'];
      ctx.fillText(fmtPrice(b.px, priceDec2(b.px)), padL, by + bidRowH / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = withAlpha(COL['--text-primary'], 0.75);
      ctx.fillText(fmtAmt(b.cum), midX - 5, by + bidRowH / 2);
    }

    // ---- garis tengah + spread ----
    var midY = padT + asks.length * askRowH;
    ctx.strokeStyle = COL['--border-strong'];
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(midY) + 0.5);
    ctx.lineTo(W, Math.round(midY) + 0.5);
    ctx.stroke();

    var bestBid = bids.length ? bids[0].px : 0;
    var bestAsk = asks.length ? asks[0].px : 0;
    var spreadTxt = '—';
    if (bestBid > 0 && bestAsk > 0) {
      spreadTxt = 'SPREAD ' + fmtPrice(bestAsk - bestBid, priceDec2(bestAsk)) +
        '  ·  ' + ((bestAsk - bestBid) / bestAsk * 100).toFixed(3) + '%';
    }
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = co;
    var tw = ctx.measureText(spreadTxt).width + 12;
    ctx.fillRect(midX - tw / 2, midY - 8, tw, 16);
    ctx.fillStyle = COL['--accent-amber'];
    ctx.fillText(spreadTxt, midX, midY);

    // ---- header kiri/kanan ----
    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = withAlpha(COL['--data-up'], 0.9);
    ctx.fillText('BID', padL, 7);
    ctx.textAlign = 'right';
    ctx.fillStyle = withAlpha(COL['--data-down'], 0.9);
    ctx.fillText('ASK', W - padR, 7);
  }

    function priceDec2(p) {
    var n = Number(p) || 0;
    if (n < 0.01) return 8;
    if (n < 1) return 6;
    if (n < 100) return 4;
    return 2;
  }

  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    const now = typeof ts === 'number' ? ts : Date.now();
    try { paintConn(); } catch (e) { /* noop */ }
    if (tickerDirty) {
      tickerDirty = false;
      try {
        if (O.chart && typeof O.chart.paintHeader === 'function') O.chart.paintHeader();
        const c = getCoin(state.coin);
        if (tickRefs[c.sym] && Number.isFinite(state.livePrice)) {
          setTick(c.sym, fmtPrice(state.livePrice, c.dec), fmtPct(state.change24), dirClass(state.change24));
        }
      } catch (e) { /* noop */ }
    }
    if (liveDirty) {
      liveDirty = false;
      try { if (O.chart && typeof O.chart.applyLive === 'function') O.chart.applyLive(); } catch (e) { /* noop */ }
    }
    const dv = state.depthView;
    if (bookDirty || (dv && dv[7] !== lastDrawnSeq)) {
      bookDirty = false;
      if (dv) lastDrawnSeq = dv[7];
      try { drawOrderbook(); } catch (e) { /* noop */ }
    }
    if (now - lastSlowTick >= 500) {
      lastSlowTick = now;
      try { if (O.panels && O.panels.paperTick) O.panels.paperTick(); } catch (e) { /* noop */ }
      try { if (O.panels && O.panels.alertsTick) O.panels.alertsTick(); } catch (e) { /* noop */ }
      try { if (O.chart && O.chart.updateHeaderNotice) O.chart.updateHeaderNotice(); } catch (e) { /* noop */ }
    }
    try { if (O.chart && O.chart.frameExtras) O.chart.frameExtras(now); } catch (e) { /* noop */ }
    try { if (O.draw && O.draw.overlay && draw.dirty) O.draw.overlay(); } catch (e) { /* noop */ }
  }

  function buildTabs() {
    if (!centerTabsEl) return;
    var btns = centerTabsEl.querySelectorAll('.ctab');
    for (var i = 0; i < btns.length; i++) {
      (function (b) {
        b.addEventListener('click', function () { setCenterTab(b.getAttribute('data-tab')); });
      })(btns[i]);
    }
    ctabBtns = {};
    var names = (typeof TABS !== 'undefined' && TABS) ? TABS : [];
    for (var j = 0; j < names.length; j++) {
      var b2 = centerTabsEl.querySelector('.ctab[data-tab="' + names[j] + '"]');
      if (b2) ctabBtns[names[j]] = b2;
    }
  }

  function buildProViews() {
    try {
      var names = (typeof TABS !== 'undefined' && TABS) ? TABS : [];
      for (var i = 0; i < names.length; i++) {
        var v = document.getElementById('view-' + names[i]);
        if (v) v.classList.toggle('active', state.tab === names[i]);
      }
    } catch (e) { /* noop */ }
  }

  function setCenterTab(tab) {
    if (TABS.indexOf(tab) < 0) tab = 'chart';
    state.tab = tab;
    lsSet('odyssey.tab', tab);
    for (var i = 0; i < TABS.length; i++) {
      var t = TABS[i];
      var btn = ctabBtns[t];
      if (btn) btn.classList.toggle('active', t === tab);
      var v = document.getElementById('view-' + t);
      if (v) v.classList.toggle('active', t === tab);
    }
    if (tab === 'chart') {
      chartResizeDirty = true; fbDirty = true; bookDirty = true;
      vpResizeDirty = true; vpDirty = true;
      if (state.chartType === 'footprint') fpDirty = true;
      requestAnimationFrame(function () {
        try { resizeChart(); } catch (e) { /* noop */ }
      });
    } else if (tab === 'market') {
      if (!state.marketRows.length && !state.marketLoading) {
        try { if (typeof loadMarket === 'function') loadMarket(false); } catch (e) { /* noop */ }
      }
    } else if (tab === 'season') {
      O.bus.emit('tab-change', { tab: 'season' });
    } else if (tab === 'macro') {
      try { if (O.macro && typeof O.macro.onShown === 'function') O.macro.onShown(); } catch (e) { /* noop */ }
    }
    try { draw.dirty = true; } catch (e) { /* noop */ }
    O.bus.emit('tab-change', { tab: tab });
  }

  function setFullscreen(on) {
    state.fullscreen = !!on;
    if (chartPanelEl) chartPanelEl.classList.toggle('fullscreen', state.fullscreen);
    if (fsBtnEl) {
      fsBtnEl.classList.toggle('active', state.fullscreen);
      fsBtnEl.textContent = state.fullscreen ? '✕' : '⛶';
    }
    lastChartW = 0;
    lastChartH = 0;
    chartResizeDirty = true;
    try { if (O.draw && O.draw.dirtySoon) O.draw.dirtySoon(); } catch (e) { /* noop */ }
  }

  function syncLeftPanelUI() {
    if (leftPanelEl) {
      leftPanelEl.classList.toggle('expanded', state.leftPanelExpanded);
      leftPanelEl.classList.toggle('rail-collapsed', !!state.railCollapsed && !state.leftPanelExpanded);
    }
    if (appEl) {
      appEl.classList.toggle('panel-expanded', state.leftPanelExpanded);
    }
    if (leftRailEl) {
      const btns = leftRailEl.querySelectorAll('.rail-btn[data-panel]');
      for (let i = 0; i < btns.length; i++) {
        const on = btns[i].getAttribute('data-panel') === state.leftPanel;
        btns[i].classList.toggle('active', on);
      }
    }
    for (const p of ['news', 'market', 'watchlist', 'alerts', 'calendar', 'journal']) {
      const el = document.getElementById('lpanel-' + p);
      if (el) el.classList.toggle('active', p === state.leftPanel);
    }
    const rc = document.getElementById('rail-collapse');
    if (rc) {
      rc.title = state.railCollapsed ? 'Tampilkan rail panel' : 'Sembunyikan rail panel';
      rc.textContent = state.railCollapsed ? '›' : '‹';
    }
  }

  function renderLeftPanel(name) {
    try { if (O.panels && typeof O.panels.renderLeftPanel === 'function') O.panels.renderLeftPanel(name || state.leftPanel); } catch (e) { /* noop */ }
  }

  function renderFullbar(host, icon, title, sub) {
    try { if (O.panels && typeof O.panels.renderFullbar === 'function') O.panels.renderFullbar(host, icon, title, sub); } catch (e) { /* noop */ }
  }

  function setLeftPanelExpanded(on) {
    state.leftPanelExpanded = !!on;
    lsSet('odyssey.leftPanelExpanded', state.leftPanelExpanded);
    syncLeftPanelUI();
    try { if (O.panels && typeof O.panels.renderLeftPanel === 'function') O.panels.renderLeftPanel(state.leftPanel); } catch (e) { /* noop */ }
    try { chartResizeDirty = true; bookDirty = true; fbDirty = true; vpResizeDirty = true; } catch (e) { /* noop */ }
    try { if (O.draw && O.draw.dirtySoon) O.draw.dirtySoon(); } catch (e) { /* noop */ }
  }

  function toggleLeftPanelExpanded() {
    setLeftPanelExpanded(!state.leftPanelExpanded);
  }

  function workerPost(m) {
    if (worker) {
      try { worker.postMessage(m); } catch (e) { /* noop */ }
    }
  }

  function workerGet() {
    return worker;
  }

  function loopRegister(fn) {
    loopFns.push(fn);
  }

  /* ------------------------------------------------------------------
     Publish block
     ------------------------------------------------------------------ */
  V['withAlpha'] = withAlpha;
  V['clamp'] = clamp;
  V['h'] = h;
  V['lsGet'] = lsGet;
  V['lsSet'] = lsSet;
  V['fetchJSON'] = fetchJSON;
  V['fmtPrice'] = fmtPrice;
  V['fmtPct'] = fmtPct;
  V['fmtCompact'] = fmtCompact;
  V['dirClass'] = dirClass;
  V['pad2'] = pad2;
  V['fmtClock'] = fmtClock;
  V['normTime'] = normTime;
  V['getCoin'] = getCoin;
  V['getTF'] = getTF;
  V['saveInd'] = saveInd;
  V['setBanner'] = setBanner;
  V['renderFatal'] = renderFatal;
  V['startWorker'] = startWorker;
  V['setProvider'] = setProvider;
  V['onWorkerMessage'] = onWorkerMessage;
  V['paintConn'] = paintConn;
  V['buildTicker'] = buildTicker;
  V['setTick'] = setTick;
  V['refreshTickers'] = refreshTickers;
  V['applyTickerBinance'] = applyTickerBinance;
  V['applyTickerOkx'] = applyTickerOkx;
  V['loadUsdIdr'] = loadUsdIdr;
  V['loadFng'] = loadFng;
  V['ensureBookCanvas'] = ensureBookCanvas;
  V['fmtAmt'] = fmtAmt;
  V['drawOrderbook'] = drawOrderbook;
  V['priceDec2'] = priceDec2;
  V['frame'] = frame;
  V['buildTabs'] = buildTabs;
  V['buildProViews'] = buildProViews;
  V['setCenterTab'] = setCenterTab;
  V['setFullscreen'] = setFullscreen;
  V['setCoin'] = setCoin;
  V['syncLeftPanelUI'] = syncLeftPanelUI;
  V['renderLeftPanel'] = renderLeftPanel;
  V['renderFullbar'] = renderFullbar;
  V['setLeftPanelExpanded'] = setLeftPanelExpanded;
  V['toggleLeftPanelExpanded'] = toggleLeftPanelExpanded;
  V['workerPost'] = workerPost;
  V['workerGet'] = workerGet;
  V['loopRegister'] = loopRegister;

  // ------------------------------------------------------------------
  // Load-time / const section
  // ------------------------------------------------------------------
  V['$'] = (s, r = document) => r.querySelector(s);
  V['$$'] = (s, r = document) => Array.from(r.querySelectorAll(s));
  V['rootCS'] = getComputedStyle(document.documentElement);
  V['COL'] = {};
  ['bg-main','bg-card','bg-elev','bg-hover','border-subtle','border-strong',
   'accent-primary','accent-hot','accent-amber','data-up','data-down',
   'data-neutral','text-primary','text-muted'].forEach(k => {
    COL['--' + k] = (rootCS.getPropertyValue('--' + k) || '').trim();
  });

  V['BASE_COINS'] = {
    BTC: { sym:'BTC', base:'BTC', pair:'BTCUSDT', cg:'bitcoin',     dec:2, name:'Bitcoin'  },
    ETH: { sym:'ETH', base:'ETH', pair:'ETHUSDT', cg:'ethereum',    dec:2, name:'Ethereum' },
    SOL: { sym:'SOL', base:'SOL', pair:'SOLUSDT', cg:'solana',      dec:2, name:'Solana'   },
    BNB: { sym:'BNB', base:'BNB', pair:'BNBUSDT', cg:'binancecoin', dec:2, name:'BNB'      },
    XRP: { sym:'XRP', base:'XRP', pair:'XRPUSDT', cg:'ripple',      dec:4, name:'XRP'      }
  };
  V['coinMeta'] = {};

  V['TFS'] = [
    { label:'1m',  binance:'1m',  bybit:'1',   okx:'1m',  ms:60000     },
    { label:'5m',  binance:'5m',  bybit:'5',   okx:'5m',  ms:300000    },
    { label:'15m', binance:'15m', bybit:'15',  okx:'15m', ms:900000    },
    { label:'1H',  binance:'1h',  bybit:'60',  okx:'1H',  ms:3600000   },
    { label:'4H',  binance:'4h',  bybit:'240', okx:'4H',  ms:14400000  },
    { label:'1D',  binance:'1d',  bybit:'D',   okx:'1D',  ms:86400000  },
    { label:'1W',  binance:'1w',  bybit:'W',   okx:'1W',  ms:604800000 }
  ];

  V['BUF_SLOTS'] = 512;
  V['BUF_BYTES'] = BUF_SLOTS * 8;
  V['BIDS_OFF'] = 8;
  V['ASKS_OFF'] = 158;
  V['MAX_LEVELS'] = 50;
  V['MAX_NEWS'] = 200;
  V['MAX_KLINES'] = 20000;
  V['API_BASE'] = location.protocol === 'file:' ? 'http://127.0.0.1:8000' : '';
  V['IND_KEYS'] = ['MA', 'EMA', 'BB', 'RSI', 'MACD', 'VWAP'];
  V['TABS'] = ['chart', 'market', 'season', 'macro'];
  V['CHART_TYPE_KEYS'] = ['candle', 'bar', 'line', 'area', 'ha', 'renko', 'footprint', 'vp'];

  V['state'] = {
    tab: 'chart', fullscreen: false,
    chartType: 'candle', dataWindow: false, paperOpen: false,
    ind: { MA: false, EMA: false, BB: false, RSI: false, MACD: false, VWAP: false },
    livePrice: NaN, prevPrice: NaN, change24: NaN, high24: 0, low24: 0, vol24: 0,
    coin: 'BTC', quote: 'USDT', tf: '15m',
    provider: '', providerPending: '', lastMsgAt: 0, wsLive: false,
    depthView: null, depthSab: null,
    klines: [], klinesSource: '', klinesLoading: false, klinesReq: 0, klinesErr: '',
    klinesOlderLoading: false, klinesExhausted: false, klinesCap: false, klinesOlderAt: 0,
    loadAllBusy: false, loadAllMsg: '', loadingOlderText: '', pendingApply: false,
    leftPanel: 'news', railCollapsed: false, leftPanelExpanded: false,
    newsCat: 'ALL', newsAsset: 'ALL', newsAll: [], newsOffline: false, newsOnline: false, newsFiltered: [],
    macroRows: null, macroSource: '', macroOpenKey: null,
    marketRows: [], marketSort: { key: 'rank', dir: 1 }, marketSource: '', marketErr: '',
    marketCache: false, marketTs: 0, marketLoading: false,
    season: null, fng: null
  };

  (function restorePrefs() {
    try {
      const t = lsGet('odyssey.tab', 'chart');
      if (TABS.indexOf(t) >= 0) state.tab = t;
      const ind = lsGet('odyssey.indicators', null);
      if (ind && typeof ind === 'object') IND_KEYS.forEach(k => { if (ind[k]) state.ind[k] = true; });
      const tf = lsGet('odyssey.tf', '15m');
      if (TFS.some(x => x.label === tf)) state.tf = tf;
      const ct = lsGet('odyssey.chartType', 'candle');
      if (CHART_TYPE_KEYS.indexOf(ct) >= 0) state.chartType = ct;
      state.dataWindow = !!lsGet('odyssey.dataWindow', false);
      state.paperOpen = !!lsGet('odyssey.paperOpen', false);
      state.pendingApply = false;
      const lp = lsGet('odyssey.leftPanel', 'news');
      state.leftPanel = ['news', 'market', 'watchlist', 'alerts', 'calendar', 'journal'].indexOf(lp) >= 0 ? lp : 'news';
      state.railCollapsed = !!lsGet('odyssey.railCollapsed', false);
      state.leftPanelExpanded = !!lsGet('odyssey.leftPanelExpanded', false);
    } catch (e) { state.chartType = 'candle'; }
    if (CHART_TYPE_KEYS.indexOf(state.chartType) < 0) state.chartType = 'candle';
  })();

  // DOM REFS — cache every element ONCE
  V['tickerEl']         = document.getElementById('ticker');
  V['tickerTrack']      = tickerEl ? tickerEl.querySelector('.ticker-track') : null;
  V['connEl']           = document.getElementById('conn');
  V['connMsEl']         = document.getElementById('conn-ms');
  V['providerEl']       = document.getElementById('provider');
  V['fngBadgeEl']       = document.getElementById('fng-badge');
  V['newsCountEl']      = document.getElementById('news-count');
  V['newsFiltersEl']    = document.getElementById('news-filters');
  V['newsListEl']       = document.getElementById('news-list');
  V['leftPanelEl']      = document.getElementById('left-panel');
  V['leftRailEl']       = document.getElementById('left-rail');
  V['leftContentEl']    = document.getElementById('left-content');
  V['newsCatsEl']       = document.getElementById('news-cats');
  V['newsAssetsEl']     = document.getElementById('news-assets');
  V['flowStripEl']      = document.getElementById('flow-strip');
  V['appEl']            = document.getElementById('app');
  V['centerTabsEl']     = document.getElementById('center-tabs');
  V['chartPanelEl']     = document.getElementById('chart-panel');
  V['chartSymbolEl']    = document.getElementById('chart-symbol');
  V['chartPriceEl']     = document.getElementById('chart-price');
  V['chartChangeEl']    = document.getElementById('chart-change');
  V['chartMetaEl']      = document.getElementById('chart-meta');
  V['fsBtnEl']          = document.getElementById('fs-btn');
  V['tfGroupEl']        = document.getElementById('tf-group');
  V['indGroupEl']       = document.getElementById('ind-group');
  V['indInfoEl']        = document.getElementById('ind-info');
  V['chartContainerEl'] = document.getElementById('chart-container');
  V['lwcHostEl']        = document.getElementById('lwc-host');
  V['fbMainEl']         = document.getElementById('fb-main');
  V['fallbackPanesEl']  = document.getElementById('fallback-panes');
  V['fbRsiEl']          = document.getElementById('fb-rsi');
  V['fbMacdEl']         = document.getElementById('fb-macd');
  V['bookPanelEl']      = document.getElementById('book-panel');
  V['bookCanvas']       = document.getElementById('orderbook-canvas');
  V['fundamentalEl']    = document.getElementById('fundamental-panel');
  V['macroPanelEl']     = document.getElementById('macro-panel');
  V['viewMarketEl']     = document.getElementById('view-market');
  V['viewFlowEl']       = document.getElementById('view-flow');
  V['viewSeasonEl']     = document.getElementById('view-season');
  V['viewMacroEl']      = document.getElementById('view-macro');
  V['paletteEl']        = document.getElementById('palette');
  V['paletteInputEl']   = document.getElementById('palette-input');
  V['paletteResultsEl'] = document.getElementById('palette-results');
  V['typeGroupEl']      = document.getElementById('type-group');
  V['chartActionsEl']   = document.getElementById('chart-actions');
  V['chartNoticeEl']    = document.getElementById('chart-notice');
  V['dataWindowEl']     = document.getElementById('data-window');
  V['paperPanelEl']     = document.getElementById('paper-panel');
  V['cindPaneEls']      = [];
  for (let _ci = 0; _ci < 8; _ci++) cindPaneEls.push(document.getElementById('cind-pane-' + _ci));
  V['symModalEl']       = document.getElementById('sym-modal');
  V['symInputEl']       = document.getElementById('sym-input');
  V['symCatEl']         = document.getElementById('sym-cat');
  V['symExchEl']        = document.getElementById('sym-exch');
  V['symQuoteEl']       = document.getElementById('sym-quote');
  V['symListEl']        = document.getElementById('sym-list');
  V['symCountEl']       = document.getElementById('sym-count');
  V['symFootEl']        = document.getElementById('sym-foot');
  V['symCloseEl']       = document.getElementById('sym-close');
  V['indModalEl']       = document.getElementById('ind-modal');
  V['indBodyEl']        = document.getElementById('ind-body');
  V['indFootEl']        = document.getElementById('ind-foot');
  V['indTitleEl']       = document.getElementById('ind-modal-title');
  V['indSubEl']         = document.getElementById('ind-modal-sub');
  V['indCloseEl']       = document.getElementById('ind-close');
  V['alertModalEl']     = document.getElementById('alert-modal');
  V['alertBodyEl']      = document.getElementById('alert-body');
  V['alertSubEl']       = document.getElementById('alert-sub');
  V['alertCloseEl']     = document.getElementById('alert-close');
  V['toastHostEl']      = document.getElementById('toast-host');

  V['bannerTimer'] = 0;
  V['bannerEl'] = h('div');
  bannerEl.id = 'banner';
  bannerEl.hidden = true;
  bannerEl.setAttribute('role', 'status');
  (function () { const app = document.getElementById('app'); if (app) app.appendChild(bannerEl); })();

  V['worker'] = null;
  V['bookDirty'] = true;
  V['lastDrawnSeq'] = -1;
  V['depthCopiedSeq'] = -1;
  V['tickerDirty'] = false;
  V['depthCopy'] = new Float64Array(BUF_SLOTS);
  V['providerShown'] = '';
  V['lastConnMs'] = -1;
  V['lastConnCls'] = '';
  V['TICK_SYMS'] = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'USDIDR'];
  V['CG_IDS'] = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', BNB: 'binancecoin', XRP: 'ripple' };
  V['tickRefs'] = {};
  V['tickerBusy'] = false;
  V['bookCtx'] = null;
  V['bookW'] = 0;
  V['bookH'] = 0;
  V['rafId'] = 0;
  V['liveDirty'] = false;
  V['ctabBtns'] = {};
  V['TYPE_DEFS'] = [
    { key: 'candle',    label: 'CANDLE'    },
    { key: 'bar',       label: 'BAR'       },
    { key: 'line',      label: 'LINE'      },
    { key: 'area',      label: 'AREA'      },
    { key: 'ha',        label: 'HEIKIN ASHI' },
    { key: 'renko',     label: 'RENKO'     },
    { key: 'footprint', label: 'FOOTPRINT' },
    { key: 'vp',        label: 'VOL PROFILE' }
  ];
  V['TYPE_LABEL'] = { candle: 'CANDLE', bar: 'BAR', line: 'LINE', area: 'AREA', ha: 'HEIKIN ASHI', renko: 'RENKO', footprint: 'FOOTPRINT' };
  V['typeBtns'] = {};
  V['lastSlowTick'] = 0;

  // =====================================================================
  // WORKER_SRC — COPY VERBATIM (Batch 4 R8: no whale checks here)
  // =====================================================================
  V['WORKER_SRC'] = String.raw`'use strict';
const BUF_SIZE = 512, BIDS_OFF = 8, ASKS_OFF = 158, MAXL = 50;
let sabView = null, outBuf = null;
let ws = null, prov = '', pair = 'BTCUSDT', base = 'BTC';
let stopped = false, connGen = 0, provIdx = 0, attempt = 0;
let retryTimer = null, connTimer = null, pingTimer = null, watchTimer = null;
let seq = 0, lastMsg = 0, snapReady = false, syncing = false, dirtySort = true;
const snapBuf = [];
const bids = new Map(), asks = new Map();
const kb = [], ka = [];
const ORDER = ['binance', 'bybit', 'okx'];
const LABEL = { binance: 'BINANCE', bybit: 'BYBIT', okx: 'OKX' };
let fpOn = false, fpTfMs = 900000, fpMap = new Map(), fpCurT = 0, fpHist = [], fpDirtyW = false, fpTimer = null, fpSeq = 0;

function post(m) { try { self.postMessage(m); } catch (e) { /* channel tertutup */ } }
function fpBucket(p) {
  if (p >= 1000) return 10;
  if (p >= 100) return 1;
  if (p >= 1) return 0.01;
  if (p >= 0.1) return 0.001;
  if (p >= 0.01) return 0.0001;
  if (p >= 0.001) return 0.00001;
  return 0.0000001;
}
function fpLevelsArr() {
  const out = [];
  fpMap.forEach(function (l) { out.push([l.p, +l.b.toFixed(4), +l.a.toFixed(4), l.bc, l.ac]); });
  if (out.length > 80) { out.sort(function (x, y) { return (y[1] + y[2]) - (x[1] + x[2]); }); out.length = 80; }
  return out;
}
function postHist(reset) { post({ type: 'fp-hist', candles: fpHist.slice(), provider: prov, seq: ++fpSeq, reset: !!reset }); }
function fpCloseCandle() {
  if (!fpCurT) return;
  fpHist.push({ t: fpCurT, levels: fpLevelsArr() });
  if (fpHist.length > 200) fpHist.shift();
  fpMap.clear(); fpCurT = 0; fpDirtyW = true;
  postHist();
}
function fpAdd(price, qty, isSell) {
  if (!fpOn) return;
  if (!(price > 0) || !(qty > 0)) return;
  const t = Date.now();
  const b = Math.floor(t / fpTfMs) * fpTfMs / 1000;
  if (fpCurT && b !== fpCurT) fpCloseCandle();
  fpCurT = b;
  const bucket = fpBucket(price);
  const step = Math.floor(price / bucket + 1e-9);
  const key = bucket + '|' + step;
  let l = fpMap.get(key);
  if (!l) { l = { p: bucket * step, b: 0, a: 0, bc: 0, ac: 0 }; fpMap.set(key, l); }
  if (isSell) { l.b += qty; l.bc++; } else { l.a += qty; l.ac++; }
  fpDirtyW = true;
}
function fpReset() {
  fpMap.clear(); fpCurT = 0; fpHist.length = 0; fpDirtyW = false;
  postHist(true);
}
function fpEmit() {
  if (!fpOn) return;
  if (fpCurT && Date.now() - fpCurT * 1000 >= fpTfMs) fpCloseCandle();
  if (!fpDirtyW || !fpCurT) return;
  fpDirtyW = false;
  post({ type: 'fp-cur', candle: { t: fpCurT, levels: fpLevelsArr() }, provider: prov, seq: ++fpSeq });
}
function setPair(coin) {
  let s = String(coin || 'BTC').toUpperCase();
  s = s.replace(/[^A-Z0-9]/g, '');
  base = s || 'BTC';
  pair = base + 'USDT';
}
function clearConnTimer() { if (connTimer) { clearTimeout(connTimer); connTimer = null; } }
function clearPing() { if (pingTimer) { clearInterval(pingTimer); pingTimer = null; } }
function clearWatch() { if (watchTimer) { clearInterval(watchTimer); watchTimer = null; } }
function closeWs() {
  clearConnTimer(); clearPing(); clearWatch();
  if (ws) {
    try { ws.onopen = null; ws.onmessage = null; ws.onerror = null; ws.onclose = null; ws.close(); } catch (e) { /* noop */ }
    ws = null;
  }
}
function scheduleNext(why) {
  if (stopped) return;
  provIdx++;
  if (provIdx >= ORDER.length) {
    provIdx = 0; attempt++;
    const wait = Math.min(30000, 1000 * Math.pow(2, Math.min(attempt - 1, 5)));
    post({ type: 'status', state: 'wait', retryMs: wait, why: why || '' });
    retryTimer = setTimeout(function () { retryTimer = null; startProv(); }, wait);
  } else {
    post({ type: 'status', state: 'retry', why: why || '' });
    retryTimer = setTimeout(function () { retryTimer = null; startProv(); }, 250);
  }
}
function failover(why) {
  if (stopped) return;
  closeWs();
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  scheduleNext(why);
}
function startProv() { if (!stopped) connect(ORDER[provIdx]); }

function connect(p) {
  if (stopped) return;
  closeWs();
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  if (prov && prov !== p) { fpMap.clear(); fpCurT = 0; fpHist.length = 0; fpDirtyW = false; if (fpOn) postHist(true); }
  prov = p; snapReady = false; syncing = false; snapBuf.length = 0;
  bids.clear(); asks.clear(); dirtySort = true; lastMsg = 0;
  const gen = ++connGen;
  let url = '';
  const low = pair.toLowerCase();
  if (p === 'binance') url = 'wss://stream.binance.com:9443/stream?streams=' + low + '@ticker/' + low + '@depth@100ms/' + low + '@aggTrade';
  else if (p === 'bybit') url = 'wss://stream.bybit.com/v5/public/spot';
  else url = 'wss://ws.okx.com:8443/ws/v5/public';
  post({ type: 'status', state: 'connecting', provider: p, label: LABEL[p] });
  let sock;
  try { sock = new WebSocket(url); } catch (e) { scheduleNext('ws'); return; }
  ws = sock;
  let alive = false;
  function markAlive() {
    if (gen !== connGen) return false;
    lastMsg = Date.now();
    if (!alive) {
      alive = true; clearConnTimer(); attempt = 0;
      post({ type: 'status', state: 'live', provider: p, label: LABEL[p] });
    }
    return true;
  }
  sock.onerror = function () { if (gen === connGen) failover('error'); };
  sock.onclose = function () { if (gen === connGen) failover('close'); };
  connTimer = setTimeout(function () {
    connTimer = null;
    if (gen !== connGen || stopped) return;
    if (!alive) failover('timeout');
  }, 2000);
  watchTimer = setInterval(function () {
    if (gen !== connGen || stopped) return;
    if (alive && Date.now() - lastMsg > 9000) failover('stale');
  }, 2000);

  if (p === 'binance') {
    sock.onopen = function () { if (gen === connGen) post({ type: 'status', state: 'open', provider: p, label: LABEL[p] }); };
    sock.onmessage = function (ev) {
      if (gen !== connGen) return;
      if (!markAlive()) return;
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      const d = m && m.data ? m.data : m;
      if (!d || !d.e) return;
      if (d.e === '24hrTicker') {
        const lp = parseFloat(d.c);
        if (lp > 0) post({ type: 'ticker', p: lp, chg: parseFloat(d.P) || 0, high: parseFloat(d.h) || 0, low: parseFloat(d.l) || 0, vol: parseFloat(d.q) || 0, src: p });
      } else if (d.e === 'aggTrade') {
        fpAdd(parseFloat(d.p), parseFloat(d.q), d.m === true);
      } else if (d.e === 'depthUpdate') {
        if (!snapReady) {
          snapBuf.push(d);
          if (snapBuf.length > 6000) snapBuf.splice(0, 1000);
          if (!syncing) fetchSnap(gen, p);
        } else {
          applyDiff(d.b, d.a);
          emitDepth(p);
        }
      }
    };
  } else if (p === 'bybit') {
    sock.onopen = function () {
      if (gen !== connGen) return;
      try { sock.send(JSON.stringify({ op: 'subscribe', args: ['tickers.' + pair, 'orderbook.50.' + pair, 'publicTrade.' + pair] })); } catch (e) { /* noop */ }
    };
    sock.onmessage = function (ev) {
      if (gen !== connGen) return;
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m) return;
      if (m.op === 'pong') return;
      if (m.op === 'subscribe') { if (m.success === false) failover('sub'); return; }
      if (!m.topic) return;
      if (!markAlive()) return;
      if (m.topic.indexOf('publicTrade.') === 0) {
        const arr = m.data || [];
        for (let i = 0; i < arr.length; i++) { const tr = arr[i]; fpAdd(parseFloat(tr.p), parseFloat(tr.v), tr.S === 'Sell'); }
        return;
      }
      if (m.topic.indexOf('tickers.') === 0) {
        const t = m.data || {};
        const lp = parseFloat(t.lastPrice);
        if (lp > 0) post({ type: 'ticker', p: lp, chg: (parseFloat(t.price24hPcnt) || 0) * 100, high: parseFloat(t.highPrice24h) || 0, low: parseFloat(t.lowPrice24h) || 0, vol: parseFloat(t.turnover24h) || 0, src: p });
      } else if (m.topic.indexOf('orderbook') === 0) {
        const od = m.data || {};
        if (m.type === 'snapshot') { bids.clear(); asks.clear(); snapReady = true; }
        applyDiff(od.b, od.a);
        if (snapReady) emitDepth(p);
      }
    };
    pingTimer = setInterval(function () {
      if (gen === connGen && sock && sock.readyState === 1) { try { sock.send(JSON.stringify({ op: 'ping' })); } catch (e) { /* noop */ } }
    }, 20000);
  } else {
    sock.onopen = function () {
      if (gen !== connGen) return;
      try {
        sock.send(JSON.stringify({ op: 'subscribe', args: [{ channel: 'tickers', instId: base + '-USDT' }, { channel: 'books', instId: base + '-USDT' }, { channel: 'trades', instId: base + '-USDT' }] }));
      } catch (e) { /* noop */ }
    };
    sock.onmessage = function (ev) {
      if (gen !== connGen) return;
      if (ev.data === 'pong') return;
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m) return;
      if (m.event === 'error') { failover('sub'); return; }
      if (m.event === 'subscribe' || !m.arg || !m.data || !m.data.length) return;
      if (!markAlive()) return;
      const ch = m.arg.channel;
      if (ch === 'tickers') {
        const t = m.data[0];
        const lp = parseFloat(t.last) || 0, op = parseFloat(t.open24h) || 0;
        if (lp > 0) post({ type: 'ticker', p: lp, chg: op > 0 ? (lp - op) / op * 100 : 0, high: parseFloat(t.high24h) || 0, low: parseFloat(t.low24h) || 0, vol: (parseFloat(t.volCcy24h) || 0) * lp, src: p });
      } else if (ch === 'books') {
        const od = m.data[0];
        if (!snapReady) { bids.clear(); asks.clear(); snapReady = true; applyDiff(od.bids, od.asks); }
        else applyDiff(od.bids, od.asks);
        emitDepth(p);
      } else if (ch === 'trades') {
        for (let i = 0; i < m.data.length; i++) { const tr = m.data[i]; fpAdd(parseFloat(tr.px), parseFloat(tr.sz), tr.side === 'sell'); }
      }
    };
    pingTimer = setInterval(function () {
      if (gen === connGen && sock && sock.readyState === 1) { try { sock.send('ping'); } catch (e) { /* noop */ } }
    }, 20000);
  }
}
async function fetchSnap(gen, p) {
  syncing = true;
  let r = null;
  try {
    const ctrl = new AbortController();
    const to = setTimeout(function () { try { ctrl.abort(); } catch (e) { /* noop */ } }, 5000);
    try {
      const res = await fetch('https://api.binance.com/api/v3/depth?symbol=' + pair + '&limit=1000', { signal: ctrl.signal, cache: 'no-store' });
      if (res.ok) r = await res.json();
    } catch (e) { r = null; }
    clearTimeout(to);
    if (gen !== connGen || stopped) { syncing = false; return; }
    if (!r || !r.bids || !r.asks) { syncing = false; failover('snap'); return; }
    bids.clear(); asks.clear();
    for (let i = 0; i < r.bids.length; i++) { const px = parseFloat(r.bids[i][0]), q = parseFloat(r.bids[i][1]); if (px > 0 && q > 0) bids.set(px, q); }
    for (let i = 0; i < r.asks.length; i++) { const px = parseFloat(r.asks[i][0]), q = parseFloat(r.asks[i][1]); if (px > 0 && q > 0) asks.set(px, q); }
    snapReady = true;
  } catch (e) {
    if (gen === connGen && !stopped) failover('snap');
  } finally {
    clearTimeout(to);
    syncing = false;
  }
}
function applyDiff(b, a) {
  if (b) for (let i = 0; i < b.length; i++) {
    const px = parseFloat(b[i][0]), q = parseFloat(b[i][1]);
    if (!(px > 0)) continue;
    if (q > 0) bids.set(px, q); else bids.delete(px);
  }
  if (a) for (let i = 0; i < a.length; i++) {
    const px = parseFloat(a[i][0]), q = parseFloat(a[i][1]);
    if (!(px > 0)) continue;
    if (q > 0) asks.set(px, q); else asks.delete(px);
  }
  dirtySort = true;
}
function emitDepth(src) {
  if (!bids.size && !asks.size) return;
  if (dirtySort) {
    kb.length = 0; ka.length = 0;
    bids.forEach(function (q, px) { if (q > 0) kb.push(px); });
    asks.forEach(function (q, px) { if (q > 0) ka.push(px); });
    kb.sort(function (x, y) { return y - x; });
    ka.sort(function (x, y) { return x - y; });
    dirtySort = false;
  }
  const nb = Math.min(MAXL, kb.length), na = Math.min(MAXL, ka.length);
  if (!nb && !na) return;
  const t = sabView || outBuf || (outBuf = new Float64Array(BUF_SIZE));
  const bb = nb ? kb[0] : 0, ba = na ? ka[0] : 0;
  const mid = (nb && na) ? (bb + ba) / 2 : (bb || ba || 0);
  t[0] = Date.now(); t[1] = nb; t[2] = na; t[3] = bb; t[4] = ba; t[5] = mid;
  t[6] = (nb && na && mid > 0) ? (ba - bb) / mid * 100 : 0;
  t[7] = ++seq;
  let cum = 0, o = BIDS_OFF;
  for (let i = 0; i < nb; i++) { const px = kb[i], q = bids.get(px) || 0; cum += q; t[o++] = px; t[o++] = q; t[o++] = cum; }
  cum = 0; o = ASKS_OFF;
  for (let i = 0; i < na; i++) { const px = ka[i], q = asks.get(px) || 0; cum += q; t[o++] = px; t[o++] = q; t[o++] = cum; }
  if (sabView) { post({ type: 'depth', seq: seq, src: src }); }
  else { const buf = t.buffer; outBuf = null; post({ type: 'depth', seq: seq, src: src, buf: buf }, [buf]); }
}
self.onmessage = function (ev) {
  const m = ev.data || {};
  if (!m.type) return;
  if (m.type === 'init') {
    if (m.sab) { try { sabView = new Float64Array(m.sab); } catch (e) { sabView = null; } }
    if (m.coin) setPair(m.coin);
    stopped = false; provIdx = 0; attempt = 0;
    startProv();
  } else if (m.type === 'coin') {
    setPair(m.coin);
    closeWs();
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    provIdx = 0; attempt = 0; snapReady = false; syncing = false; snapBuf.length = 0;
    bids.clear(); asks.clear(); dirtySort = true; seq = 0;
    fpMap.clear(); fpCurT = 0; fpHist.length = 0; fpDirtyW = false; postHist(true);
    startProv();
  } else if (m.type === 'fp') {
    fpOn = !!m.on;
    if (m.tfMs > 0) {
      if (m.tfMs !== fpTfMs) { fpTfMs = m.tfMs; fpMap.clear(); fpCurT = 0; fpHist.length = 0; }
    }
    if (fpOn) {
      if (!fpTimer) fpTimer = setInterval(fpEmit, 100);
      postHist(true);
      if (fpCurT) post({ type: 'fp-cur', candle: { t: fpCurT, levels: fpLevelsArr() }, provider: prov, seq: ++fpSeq });
    } else if (fpTimer) { clearInterval(fpTimer); fpTimer = null; }
  } else if (m.type === 'tf') {
    if (m.tfMs > 0 && m.tfMs !== fpTfMs) { fpTfMs = m.tfMs; fpMap.clear(); fpCurT = 0; fpHist.length = 0; postHist(true); }
  } else if (m.type === 'stop') {
    stopped = true; closeWs();
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  }
};
`;
var __ns = O.utils = O.utils || {};
[ ['$','$'], ['$$','$$'], ['h','h'], ['clamp','clamp'], ['withAlpha','withAlpha'],
  ['lsGet','lsGet'], ['lsSet','lsSet'], ['fetchJSON','fetchJSON'],
  ['fmtPrice','fmtPrice'], ['fmtPct','fmtPct'], ['fmtCompact','fmtCompact'],
  ['dirClass','dirClass'], ['pad2','pad2'], ['fmtClock','fmtClock'], ['normTime','normTime'],
  ['toast','toast'], ['setBanner','setBanner'], ['renderFatal','renderFatal']
].forEach(function (p) {
  Object.defineProperty(__ns, p[0], {
    enumerable: true, configurable: true,
    get: function () { return V[p[1]]; },
    set: function (v) { V[p[1]] = v; }
  });
});

var __ns = O.config = O.config || {};
[ ['COL','COL'], ['BASE_COINS','BASE_COINS'], ['coinMeta','coinMeta'], ['getCoin','getCoin'],
  ['TFS','TFS'], ['getTF','getTF'], ['BUF_SLOTS','BUF_SLOTS'], ['BUF_BYTES','BUF_BYTES'],
  ['BIDS_OFF','BIDS_OFF'], ['ASKS_OFF','ASKS_OFF'], ['MAX_LEVELS','MAX_LEVELS'],
  ['MAX_NEWS','MAX_NEWS'], ['MAX_KLINES','MAX_KLINES'], ['API_BASE','API_BASE'],
  ['IND_KEYS','IND_KEYS'], ['TABS','TABS'], ['CHART_TYPE_KEYS','CHART_TYPE_KEYS'],
  ['TYPE_DEFS','TYPE_DEFS'], ['TYPE_LABEL','TYPE_LABEL']
].forEach(function (p) {
  Object.defineProperty(__ns, p[0], {
    enumerable: true, configurable: true,
    get: function () { return V[p[1]]; },
    set: function (v) { V[p[1]] = v; }
  });
});

var __ns = O.state = O.state || {};
Object.defineProperty(__ns, 'state', { enumerable:true, configurable:true,
  get: function () { return V['state']; }, set: function (v) { V['state'] = v; } });

var __ns = O.worker = O.worker || {};
[ ['start','startWorker'], ['post','workerPost'], ['get','workerGet'] ].forEach(function (p) {
  Object.defineProperty(__ns, p[0], {
    enumerable: true, configurable: true,
    get: function () { return V[p[1]]; },
    set: function (v) { V[p[1]] = v; }
  });
});

var __ns = O.market = O.market || {};
[ ['refreshTickers','refreshTickers'], ['loadFng','loadFng'], ['paintConn','paintConn'] ].forEach(function (p) {
  Object.defineProperty(__ns, p[0], {
    enumerable: true, configurable: true,
    get: function () { return V[p[1]]; },
    set: function (v) { V[p[1]] = v; }
  });
});

var __ns = O.loop = O.loop || {};
[ ['frame','frame'], ['register','loopRegister'] ].forEach(function (p) {
  Object.defineProperty(__ns, p[0], {
    enumerable: true, configurable: true,
    get: function () { return V[p[1]]; },
    set: function (v) { V[p[1]] = v; }
  });
});

var __ns = O.dom = O.dom || {};
[ ['tickerEl','tickerEl'], ['tickerTrack','tickerTrack'], ['connEl','connEl'], ['connMsEl','connMsEl'],
  ['providerEl','providerEl'], ['fngBadgeEl','fngBadgeEl'], ['newsCountEl','newsCountEl'],
  ['newsFiltersEl','newsFiltersEl'], ['newsListEl','newsListEl'], ['centerTabsEl','centerTabsEl'],
  ['chartPanelEl','chartPanelEl'], ['chartSymbolEl','chartSymbolEl'], ['chartPriceEl','chartPriceEl'],
  ['chartChangeEl','chartChangeEl'], ['chartMetaEl','chartMetaEl'], ['fsBtnEl','fsBtnEl'],
  ['tfGroupEl','tfGroupEl'], ['indGroupEl','indGroupEl'], ['indInfoEl','indInfoEl'],
  ['chartContainerEl','chartContainerEl'], ['lwcHostEl','lwcHostEl'], ['fbMainEl','fbMainEl'],
  ['fallbackPanesEl','fallbackPanesEl'], ['fbRsiEl','fbRsiEl'], ['fbMacdEl','fbMacdEl'],
  ['bookPanelEl','bookPanelEl'], ['bookCanvas','bookCanvas'], ['fundamentalEl','fundamentalEl'],
  ['macroPanelEl','macroPanelEl'], ['viewMarketEl','viewMarketEl'], ['paletteEl','paletteEl'],
  ['paletteInputEl','paletteInputEl'], ['paletteResultsEl','paletteResultsEl'],
  ['typeGroupEl','typeGroupEl'], ['chartActionsEl','chartActionsEl'], ['chartNoticeEl','chartNoticeEl'],
  ['dataWindowEl','dataWindowEl'], ['paperPanelEl','paperPanelEl'], ['viewSeasonEl','viewSeasonEl'],
  ['viewMacroEl','viewMacroEl'], ['symModalEl','symModalEl'], ['symInputEl','symInputEl'],
  ['symCatEl','symCatEl'], ['symExchEl','symExchEl'], ['symQuoteEl','symQuoteEl'],
  ['symListEl','symListEl'], ['symCountEl','symCountEl'], ['symFootEl','symFootEl'],
  ['symCloseEl','symCloseEl'], ['indModalEl','indModalEl'], ['indBodyEl','indBodyEl'],
  ['indFootEl','indFootEl'], ['indTitleEl','indTitleEl'], ['indSubEl','indSubEl'],
  ['indCloseEl','indCloseEl'], ['alertModalEl','alertModalEl'], ['alertBodyEl','alertBodyEl'],
  ['alertSubEl','alertSubEl'], ['alertCloseEl','alertCloseEl'], ['toastHostEl','toastHostEl'],
  ['bannerEl','bannerEl'], ['ensureBookCanvas','ensureBookCanvas'],
  ['leftPanelEl','leftPanelEl'], ['leftRailEl','leftRailEl'], ['leftContentEl','leftContentEl'],
  ['newsCatsEl','newsCatsEl'], ['newsAssetsEl','newsAssetsEl'], ['flowStripEl','flowStripEl'],
  ['appEl','appEl']
].forEach(function (p) {
  Object.defineProperty(__ns, p[0], {
    enumerable: true, configurable: true,
    get: function () { return V[p[1]]; },
    set: function (v) { V[p[1]] = v; }
  });
});
})();
