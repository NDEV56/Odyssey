/* =====================================================================
    ODYSSEY - micro
    Classic script (no modules / no build step). Registers onto
    window.ODYSSEY.micro. Load order: core, indicators, chart, drawing,
    panels, season, macro, app, micro.
    ===================================================================== */
(function () {
  'use strict';

  var O = window.ODYSSEY = window.ODYSSEY || {};
  var V = O._v || (O._v = {});
  var bus = O.bus;

  /* ---- function declarations ---- */

  function microInit() {
    // Initialize state and start streams
    state.micro = state.micro || {
      liquidations: { buffer: [], total1m: 0, total5m: 0, total1h: 0, total24h: 0, longValue: 0, shortValue: 0 },
      whales: { buffer: [], totalValue: 0 },
      funding: { data: [], lastUpdate: 0 },
      oi: { gainers: [], losers: [], lastUpdate: 0 }
    };
    O.micro.onShown();
  }

  function microOnShown() {
    // Start all streams when FLOW tab is shown
    try { if (O.sfx && O.sfxPlay) O.sfxPlay('tick'); } catch (e) {}
    startLiquidationWS();
    startFundingHTTP();
    startWhaleWorker();
    startOIMoversHTTP();
  }

  function microOffShown() {
    // Clean up when tab is hidden
    try { liquidationWS && liquidationWS.close(); } catch (e) {}
    try { fundingXHR && fundingXHR.abort(); } catch (e) {}
    try { oiXHR && oiXHR.abort(); } catch (e) {}
  }

  function startLiquidationWS() {
    liquidationWS = new WebSocket('wss://fstream.binance.com/ws/!forceOrder@arr');
    liquidationWS.onopen = function () { setConnStatus('LIVE', 'var(--data-up)'); };
    liquidationWS.onmessage = function (ev) {
      try {
        var d = JSON.parse(ev.data);
        if (d.e !== 'forceOrder') return;
        var o = d.o;
        var side = o.S; // SELL = long liquidated, BUY = short liquidated
        var sym = String(o.s || '').toUpperCase();
        var qty = parseFloat(o.q || 0);
        var price = parseFloat(o.ap || o.p || 0);
        var value = qty * price;
        if (value <= 0) return;

        var now = Date.now();
        var rec = { ts: now, sym: sym, side: side, qty: qty, price: price, value: value };

        // Update summary
        state.micro.liquidations.total24h += value;
        // simplify: just track last few for summary

        // Add to buffer (max 500)
        var buf = state.micro.liquidations.buffer;
        buf.push(rec);
        if (buf.length > 500) buf.shift();

        // Render if tab is visible
        if (document.hidden) return;
        renderLiquidationRow(rec);
      } catch (e) { /* ignore */ }
    };
    liquidationWS.onerror = function () { setConnStatus('TERPUTUS', 'var(--data-down)'); setTimeout(startLiquidationWS, 3000); };
    liquidationWS.onclose = function () { setConnStatus('TERPUTUS', 'var(--data-down)'); setTimeout(startLiquidationWS, 3000); };
  }

  function startFundingHTTP() {
    fetchFunding().then(function (data) {
      if (!data) return;
      renderFundingGrid(data);
      V.fundingData = data;
    }).catch(function (e) { console.warn('funding HTTP error', e); });
    // refresh every 60s
    setTimeout(startFundingHTTP, 60000);
  }

  function fetchFunding() {
    return fetch('https://fapi.binance.com/fapi/v1/premiumIndex')
      .then(function (r) { return r.json(); })
      .then(function (json) {
        var filtered = json.filter(function (s) { return String(s.symbol).endsWith('USDT'); });
        return filtered.map(function (s) {
          var rate = parseFloat(s.lastFundingRate) || 0;
          var annual = (rate * 3 * 365 * 100).toFixed(2);
          return {
            symbol: s.symbol,
            rate: rate,
            annual: annual,
            // intensity class
            intensity: Math.abs(rate) < 0.00005 ? 'neu' :
                     Math.abs(rate) < 0.0002 ? '1' :
                     Math.abs(rate) < 0.0005 ? '2' : '3',
            // sign
            sign: rate > 0 ? 'pos' : rate < 0 ? 'neg' : 'neu'
          };
        }).sort(function (a, b) { return Math.abs(b.rate) - Math.abs(a.rate); }).slice(0, 60);
      });
  }

  function renderFundingGrid(data) {
    var grid = document.getElementById('fund-grid');
    if (!grid) return;
    grid.textContent = '';
    for (var i = 0; i < data.length; i++) {
      var d = data[i];
      var tile = document.createElement('div');
      tile.className = 'fund-tile ' + (d.intensity === '1' ? 'pos-1' : d.intensity === '2' ? 'pos-2' : d.intensity === '3' ? 'pos-3' :
                     d.sign === 'pos' ? 'neg-1' : d.sign === 'neg' ? 'neg-2' : '');
      tile.innerHTML = '<div class="ft-sym">' + d.symbol + '</div>' +
        '<div class="ft-rate">' + (d.rate * 10000).toFixed(2) + '%</div>' +
        '<div class="ft-ann">' + d.annual + '% / tahun</div>';
      grid.appendChild(tile);
    }
  }

  function startWhaleWorker() {
    // Worker already sends whale messages via onWorkerMessage
    // Just ensure UI updates
    setInterval(function () {
      try { renderWhaleList(); } catch (e) { /* noop */ }
    }, 1000);
  }

  function renderWhaleList() {
    var list = document.getElementById('whale-list');
    if (!list) return;
    // get from state or bus
    var buf = state.micro ? state.micro.whales.buffer : [];
    // render latest 20
    var fragment = document.createDocumentFragment();
    for (var i = 0; i < Math.min(buf.length, 20); i++) {
      var r = buf[i];
      var row = document.createElement('div');
      row.className = 'fc-row ' + (r.value >= 100000 ? 'huge' : r.value >= 50000 ? 'big' : '');
      var sideStr = r.side === 'BUY' ? 'BUY' : 'SELL';
      row.innerHTML = '<span class="t">' + fmtClock(r.ts) + '</span>' +
        '<span class="sym">' + r.sym + '</span>' +
        '<span class="side ' + (r.side === 'BUY' ? 'short' : 'long') + '">' + sideStr + '</span>' +
        '<span class="val ' + (r.value >= 100000 ? 'huge' : r.value >= 50000 ? 'big' : '') + '">' + fmtValue(r.value) + '</span>' +
        '<span class="px">' + fmtPrice(r.price) + '</span>';
      fragment.appendChild(row);
    }
    list.textContent = '';
    list.appendChild(fragment);
    if (buf.length > 200) buf.splice(0, buf.length - 200);
    state.micro.whales.buffer = buf;
  }

  function startOIMoversHTTP() {
    fetchOI().then(function (data) {
      if (!data) return;
      renderOIMovers(data);
    }).catch(function (e) { console.warn('OI HTTP error', e); });
    setTimeout(startOIMoversHTTP, 300000); // 5 min
  }

  function fetchOI() {
    return fetch('https://fapi.binance.com/fapi/v1/ticker/24hr')
      .then(function (r) { return r.json(); })
      .then(function (tickers) {
        var usdt = tickers.filter(function (t) { return String(t.symbol).endsWith('USDT'); });
        usdt.sort(function (a, b) { return Number(b.quoteVolume) - Number(a.quoteVolume); });
        var top20 = usdt.slice(0, 20);
        var promises = top20.map(function (t) {
          return fetch('https://fapi.binance.com/futures/data/openInterestHist?symbol=' + t.symbol + '&period=1h&limit=2')
            .then(function (r) { return r.json(); })
            .then(function (oi) {
              var nowIdx = oi.length - 1;
              var prevIdx = 0;
              var change = ((oi[nowIdx].sumOpenInterest / oi[prevIdx].sumOpenInterest) - 1) * 100;
              return { symbol: t.symbol, change: change, oi: oi[nowIdx].sumOpenInterest };
            });
        });
        return Promise.all(promises);
      });
  }

  function renderOIMovers(data) {
    var gainers = data.filter(function (d) { return d.change > 0; }).sort(function (a, b) { return b.change - a.change; }).slice(0, 10);
    var losers = data.filter(function (d) { return d.change <= 0; }).sort(function (a, b) { return a.change - b.change; }).slice(0, 10);
    renderOIGrid('#oi-gainers', gainers, true);
    renderOIGrid('#oi-losers', losers, false);
  }

  function renderOIGrid(elId, items, isGainer) {
    var container = document.getElementById(elId);
    if (!container) return;
    container.textContent = '';
    for (var i = 0; i < items.length; i++) {
      var r = items[i];
      var row = document.createElement('div');
      row.className = 'oi-row';
      row.innerHTML = '<span class="sym">' + r.symbol + '</span>' +
        '<span class="chg ' + (r.change > 0 ? 'up' : 'down') + '">' + r.change.toFixed(1) + '%</span>' +
        '<span class="oi">' + fmtCompact(r.oi) + '</span>';
      container.appendChild(row);
    }
  }

  function fmtClock(ts) {
    var d = new Date(ts);
    return d.toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
  }

  function fmtValue(val) {
    if (val >= 1000000) return '$' + (val/1000000).toFixed(1) + 'M';
    if (val >= 100000) return '$' + (val/1000).toFixed(0) + 'K';
    return '$' + val;
  }

  function fmtPrice(p) {
    return '$' + parseFloat(p).toFixed(2);
  }

  function fmtCompact(num) {
    if (num >= 1000000000) return (num/1000000000).toFixed(1) + 'B';
    if (num >= 1000000) return (num/1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num/1000).toFixed(1) + 'K';
    return num;
  }

  function setConnStatus(txt, color) {
    var el = document.getElementById('liq-conn');
    if (el) {
      el.textContent = txt;
      el.style.color = color;
    }
  }

  /* ---- publish block ---- */
  V['microInit'] = microInit;
  V['microOnShown'] = microOnShown;
  V['microOffShown'] = microOffShown;
  V['startLiquidationWS'] = startLiquidationWS;
  V['startFundingHTTP'] = startFundingHTTP;
  V['startWhaleWorker'] = startWhaleWorker;
  V['startOIMoversHTTP'] = startOIMoversHTTP;

  /* ---- load-time / const ---- */

  /* ---- namespace ---- */
  var __ns = O.micro = O.micro || {};
  [ ['init', 'microInit'], ['onShown', 'microOnShown'], ['offShown', 'microOffShown'],
    ['startLiquidationWS', 'startLiquidationWS'], ['startFundingHTTP', 'startFundingHTTP'],
    ['startWhaleWorker', 'startWhaleWorker'], ['startOIMoversHTTP', 'startOIMoversHTTP'],
    ['state', 'V.micro'] ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true, configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
})();