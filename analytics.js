/* =====================================================================
    ODYSSEY - analytics
    Classic script (no modules / no build step). Registers onto
    window.ODYSSEY.analytics. Load order: core, indicators, chart, drawing,
    panels, season, macro, app, analytics.
    ===================================================================== */
(function () {
  'use strict';

  var O = window.ODYSSEY = window.ODYSSEY || {};
  var V = O._v || (O._v = {});
  var bus = O.bus;

  /* ---- function declarations ---- */

  function analyticsInit() {
    // init sentiment state
    V.sentiment = V.sentiment || { score: 50, label: 'NEUTRAL', signals: {}, lastUpdate: 0 };
    V.quality = V.quality || { score: 50, label: 'SEHAT', metrics: {} };
    // bind visibility change
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { recomputeSentiment(); }
    });
  }

  function recomputeSentiment() {
    try {
      var s = state;
      var s1 = 0, s2 = 0, s3 = 0, s4 = 0, s5 = 0, s6 = 0, s7 = 0;
      var w1 = 20, w2 = 20, w3 = 15, w4 = 15, w5 = 10, w6 = 10, w7 = 10;
      var hasMissing = false;
      var missing = [];

      // 1) Orderbook imbalance from depthView
      if (s.depthView && s.depthView.bids && s.depthView.asks) {
        var tot = 0, bd = 0, ba = 0;
        s.depthView.bids.forEach(function (q, px) { if (q > 0) { bd += q; tot += q; } });
        s.depthView.asks.forEach(function (q, px) { if (q > 0) { ba += q; tot += q; } });
        if (tot > 0) { s1 = 50 + (bd - ba) / tot * 50; }
      } else { hasMissing = true; missing.push('OB imbalance'); }

      // 2) Taker buy/sell from klines
      if (s.takerBuyPct !== undefined && s.takerSellPct !== undefined) {
        var totalPct = s.takerBuyPct + s.takerSellPct;
        if (totalPct > 0) { s2 = 50 + (s.takerBuyPct - s.takerSellPct) / totalPct * 50; }
        else { s2 = 50; }
      } else { hasMissing = true; missing.push('taker flow'); }

      // 3) Long/Short ratio
      if (s.longPct !== undefined && s.shortPct !== undefined) {
        s3 = s.longPct;
      } else { hasMissing = true; missing.push('long/short'); }

      // 4) Funding rate
      if (s.fundingRate !== undefined) {
        // positive funding = longs pay = crowded long = bearish tilt, so invert
        var fr = s.fundingRate * 100 * 8;
        if (isNaN(fr) || !isFinite(fr)) fr = 0;
        s4 = 50 - clamp(fr, -50, 50);
      } else { hasMissing = true; missing.push('funding'); }

      // 5) RSI(14)
      if (s.rsi14 !== undefined) {
        s5 = clamp(+s.rsi14, 0, 100);
      } else { hasMissing = true; missing.push('RSI'); }

      // 6) Price vs MA20/MA50
      if (s.price !== undefined && s.ma20 !== undefined && s.ma50 !== undefined) {
        var avg = ((s.price / s.ma20 - 1) * 500 + (s.price / s.ma50 - 1) * 500) / 2;
        s6 = clamp(50 + avg, 0, 100);
      } else { hasMissing = true; missing.push('MA'); }

      // 7) Fear & Greed
      if (s.fngValue !== undefined) {
        s7 = clamp(+s.fngValue, 0, 100);
      } else { hasMissing = true; missing.push('F&G'); }

      // weighted sum
      var totalWeight = w1 + w2 + w3 + w4 + w5 + w6 + w7;
      if (hasMissing) {
        // re-normalize: divide each weight by totalWeight excluding missing
        var activeWeights = [w1, w2, w3, w4, w5, w6, w7];
        var activeCount = 7 - missing.length;
        for (var i = 0; i < 7; i++) {
          if (missing.includes(['OB imbalance','taker flow','long/short','funding','RSI','MA','F&G'][i])) {
            activeWeights[i] = 0;
          }
        }
        totalWeight = 0;
        for (var j = 0; j < 7; j++) { totalWeight += activeWeights[j]; }
      }
      var score = (s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4 + s5 * w5 + s6 * w6 + s7 * w7) / totalWeight;
      score = Math.round(clamp(score, 0, 100));

      // labels
      var label, labelColor;
      if (score <= 20) { label = 'STRONG SELL PRESSURE'; labelColor = 'var(--data-down)'; }
      else if (score <= 40) { label = 'SELL PRESSURE'; labelColor = 'var(--data-down)'; }
      else if (score <= 60) { label = 'NEUTRAL'; labelColor = 'var(--data-neutral)'; }
      else if (score <= 80) { label = 'BUY PRESSURE'; labelColor = 'var(--data-up)'; }
      else { label = 'STRONG BUY PRESSURE'; labelColor = 'var(--data-up)'; }

      V.sentiment = { score: score, label: label, signals: { s1: s1, s2: s2, s3: s3, s4: s4, s5: s5, s6: s6, s7: s7 }, lastUpdate: Date.now() };

      // emit event so UI can update
      try { bus.emit('sentiment-updated', { score: score, label: label, signals: V.sentiment.signals, missing: missing }); } catch (e) {}

      // show * tooltip if signals missing
      if (hasMissing) {
        try { bus.emit('show-tooltip', { text: 'Signal hilang: ' + missing.join(', '), timeout: 5000 }); } catch (e) {}
      }
    } catch (e) { console.warn('recomputeSentiment error', e); }
  }

  function renderSentimentStrip(hostEl) {
    if (!hostEl) return;
    // create strip HTML
    var score = V.sentiment ? V.sentiment.score : 50;
    var label = V.sentiment ? V.sentiment.label : 'NEUTRAL';
    var signals = V.sentiment ? V.sentiment.signals : {};

    var html = '<section id="sentiment-strip">' +
      '<div class="ss-left">' +
        '<span class="ss-label">SENTIMEN</span>' +
        '<span class="ss-score" id="ss-score">' + score + '</span>' +
        '<span class="ss-tag" id="ss-tag">' + label + '</span>' +
      '</div>' +
      '<div class="ss-bar"><i id="ss-bar-fill"></i><span id="ss-bar-marker"></span></div>' +
      '<div class="ss-breakdown" id="ss-breakdown"></div>' +
    '</section>';

    hostEl.innerHTML = html;

    // set bar fill width (0-100%)
    var barFill = document.getElementById('ss-bar-fill');
    if (barFill) {
      var grad = barFill.style.background;
      barFill.style.width = Math.max(0, Math.min(100, score)) + '%';
    }

    // set marker position
    var marker = document.getElementById('ss-bar-marker');
    if (marker) {
      marker.style.left = Math.max(0, Math.min(100, score)) + '%';
    }

    // set breakdown
    var breakdown = document.getElementById('ss-breakdown');
    if (breakdown && signals) {
      var parts = [];
      var signalNames = ['OB', 'Taker', 'L/S', 'Fund', 'RSI', 'MA', 'F&G'];
      var signalWeights = [20, 20, 15, 15, 10, 10, 10];
      for (var i = 0; i < 7; i++) {
        var sigVal = signals['s' + (i+1)] || 50;
        var contrib = Math.round((sigVal - 50) * signalWeights[i] / 20); // contribution in range -20..20
        var dir = contrib >= 0 ? 'up' : 'down';
        parts.push('<span class="' + dir + '" title="' + signalNames[i] + ': ' + sigVal + '">▲' + Math.abs(contrib) + '</span>');
      }
      breakdown.innerHTML = '<b>Kontribusi:</b> ' + parts.join(' • ');
    }

    // apply CSS classes
    var ssLeft = document.querySelector('#sentiment-strip .ss-left');
    if (ssLeft) { ssLeft.style.color = labelColor; }

    // store reference for later updates
    O._sentimentStripEl = document.getElementById('sentiment-strip');
  }

  function renderQuality(hostEl, coinData, coinMeta) {
    if (!hostEl || !coinData) return;
    try {
      var score = V.quality ? V.quality.score : 50;
      var label = V.quality ? V.quality.label : 'SEHAT';
      var metrics = V.quality ? V.quality.metrics : {};

      // compute quality score if not already done
      if (!metrics.mcapRank && coinData.market_cap_rank !== undefined) {
        computeQualityScore(coinData, metrics);
        V.quality = { score: computeQualityScore(coinData, metrics), label: labelForScore(computeQualityScore(coinData, metrics)), metrics: metrics };
      }

      // LATAR BELAKANG section
      var founders = COIN_FOUNDERS && COIN_FOUNDERS[String(coinData.symbol || '').toUpperCase()] || '—';
      var genesis = coinData.genesis_date ? new Date(coinData.genesis_date).toLocaleDateString('id-ID') : '—';
      var desc = coinData.description ? coinData.description.substring(0, 150) + (coinData.description.length > 150 ? '…' : '') : '—';

      var latarHTML = '<div style="margin:8px 0;padding:6px 8px;border:1px solid var(--border-subtle);background:var(--bg-elev);border-radius:3px;font-size:9px;">' +
        '<b>LATAR BELAKANG</b><br>' +
        'Genesis: ' + genesis + '<br>' +
        'Pencipta: ' + founders + '<br>' +
        'Deskripsi: ' + (desc ? desc + ' <a href="#" class="quality-expand">baca lebih lanjut</a> :' : '') +
      '</div>';

      // quality card HTML
      var labelColor, labelBg;
      if (score >= 80) { labelColor = 'var(--data-up)'; labelBg = 'rgba(0, 245, 155, 0.15)'; }
      else if (score >= 60) { labelColor = 'var(--data-up)'; labelBg = 'rgba(0, 245, 155, 0.08)'; }
      else if (score >= 40) { labelColor = 'var(--accent-amber)'; labelBg = 'rgba(255, 192, 48, 0.15)'; }
      else if (score >= 20) { labelColor = 'var(--data-down)'; labelBg = 'rgba(255, 45, 77, 0.15)'; }
      else { labelColor = 'var(--data-down)'; labelBg = 'rgba(255, 45, 77, 0.2)'; }

      var html = '<div style="margin:8px 0;padding:8px;border:1px solid var(--border-subtle);background:var(--bg-elev);border-radius:4px;font-size:9px;color:var(--text-primary);line-height:1.4;">' +
        '<b>SKOR KUALITAS KOIN</b><br>' +
        score + '  ' + label +
      '</div>' +
      latarHTML +
      '<div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border-subtle);font-size:8px;color:var(--accent-amber);">' +
        '⚠️ Skor ini ringkasan metrik, bukan saran investasi. Selalu lakukan riset sendiri.' +
      '</div>';

      hostEl.innerHTML = html;

      // render per-metric rows
      var metricRows = '';
      var m = metrics;
      // Market cap rank
      metricRows += '<div style="margin:4px 0;font-size:9px;color:var(--text-muted);"><span style="color:var(--text-muted);">Kap Pasar</span> ' +
        (m.mcapRank !== undefined ? (m.mcapRank >= 1 && m.mcapRank <= 10 ? '1-10 → 100' : m.mcapRank <= 25 ? '80' : m.mcapRank <= 50 ? '60' : '40') : '—') +
        '</div>';
      // Volume/MCap
      metricRows += '<div style="margin:4px 0;font-size:9px;color:var(--text-muted);"><span style="color:var(--text-muted);">Vol/MCap</span> ' +
        (m.volMCap !== undefined ? ((m.volMCap || 0) >= 0.15 ? '≥0.15 → 100' : (m.volMCap || 0) >= 0.08 ? '70' : (m.volMCap || 0) >= 0.03 ? '40' : '10') : '—') +
        '</div>';
      // Supply progress
      metricRows += '<div style="margin:4px 0;font-size:9px;color:var(--text-muted);"><span style="color:var(--text-muted);">Suplai</span> ' +
        (m.supplyProg !== undefined ? (m.supplyProg >= 0.9 ? '≥90% → 100' : m.supplyProg >= 0.7 ? '75' : m.supplyProg >= 0.5 ? '50' : m.supplyProg >= 0.3 ? '30' : '< 0.3 → 15') : '—') +
        '</div>';
      // Distance from ATH
      metricRows += '<div style="margin:4px 0;font-size:9px;color:var(--text-muted);"><span style="color:var(--text-muted);">Dari ATH</span> ' +
        (m.athDis !== undefined ? (m.athDis >= -30 ? '≥-30% → 100' : m.athDis >= -50 ? '75' : m.athDis >= -70 ? '50' : m.athDis >= -85 ? '25' : '< -85% → 10') : '—') +
        '</div>';
      // Project age
      metricRows += '<div style="margin:4px 0;font-size:9px;color:var(--text-muted);"><span style="color:var(--text-muted);">Umur Proyek</span> ' +
        (m.projAge !== undefined ? (m.projAge >= 8 ? '≥8 yr → 100' : m.projAge >= 5 ? '80' : m.projAge >= 3 ? '60' : m.projAge >= 1 ? '35' : '< 1 yr → 15') : '—') +
        '</div>';
      // Developer activity
      metricRows += '<div style="margin:4px 0;font-size:9px;color:var(--text-muted);"><span style="color:var(--text-muted);">Developer</span> ' +
        (m.devAct !== undefined ? (m.devAct >= 100 ? '≥100 → 100' : m.devAct >= 50 ? '80' : m.devAct >= 20 ? '60' : m.devAct >= 5 ? '35' : '0 → 10') : '—') +
        '</div>';
      // Community
      metricRows += '<div style="margin:4px 0;font-size:9px;color:var(--text-muted);"><span style="color:var(--text-muted);">Komunitas</span> ' +
        (m.community !== undefined ? (m.community >= 1000000 ? '≥1M → 100' : m.community >= 300000 ? '75' : m.community >= 100000 ? '55' : m.community >= 30000 ? '35' : '< 30k → 15') : '—') +
        '</div>';
      // Exchange liquidity
      metricRows += '<div style="margin:4px 0;font-size:9px;color:var(--text-muted);"><span style="color:var(--text-muted);">Likuiditas</span> ' +
        (m.liqVenues !== undefined ? (m.liqVenues >= 50 ? '≥50 → 100' : m.liqVenues >= 20 ? '75' : m.liqVenues >= 10 ? '55' : m.liqVenues >= 5 ? '35' : '< 5 → 15') : '—') +
        '</div>';

      // insert metric rows before the disclaimer
      var disclaimerIndex = html.indexOf('⚠️');
      if (disclaimerIndex > 0) {
        html = html.substring(0, disclaimerIndex) + metricRows + html.substring(disclaimerIndex);
      } else {
        html = html + metricRows;
      }

      hostEl.innerHTML = html;
    } catch (e) { console.warn('renderQuality error', e); }
  }

  function computeQualityScore(coinData, metrics) {
    try {
      metrics = metrics || {};

      // 1) Market cap rank
      var mcr = coinData.market_cap_rank;
      var mcrScore = 20; // default low
      if (mcr !== undefined && mcr !== null) {
        if (mcr <= 10) mcrScore = 100;
        else if (mcr <= 25) mcrScore = 80;
        else if (mcr <= 50) mcrScore = 60;
        else if (mcr <= 100) mcrScore = 40;
        else mcrScore = 20;
      }
      metrics.mcapRank = mcrScore;

      // 2) Volume / MCap ratio
      var mcap = coinData.market_cap ? coinData.market_cap.usd : null;
      var vol = coinData.total_volume ? coinData.total_volume.usd : null;
      var vmScore = 10; // default low
      if (mcap && vol && mcap > 0) {
        var ratio = vol / mcap;
        if (ratio >= 0.15) vmScore = 100;
        else if (ratio >= 0.08) vmScore = 70;
        else if (ratio >= 0.03) vmScore = 40;
        else if (ratio >= 0.01) vmScore = 10;
        else vmScore = 1;
      }
      metrics.volMCap = ratio ? ratio.toFixed(3) : '—';
      metrics.volMCapScore = vmScore;

      // 3) Supply progress
      var circ = coinData.circulating_supply;
      var maxS = coinData.max_supply;
      var total = coinData.total_supply;
      var spScore = 70; // default if no max_supply
      if (circ !== undefined && circ !== null) {
        if (maxS && maxS > 0) {
          var pct = circ / maxS;
          if (pct >= 0.9) spScore = 100;
          else if (pct >= 0.7) spScore = 75;
          else if (pct >= 0.5) spScore = 50;
          else if (pct >= 0.3) spScore = 30;
          else spScore = 15;
        } else { spScore = 70; } // no max_supply
      }
      metrics.supplyProg = maxS ? (circ / maxS * 100).toFixed(1) + '%' : '—';
      metrics.supplyProgScore = spScore;

      // 4) Distance from ATH
      var athChg = coinData.ath_change_percentage ? coinData.ath_change_percentage.usd : null;
      var athScore = 10; // default worst
      if (athChg !== undefined && athChg !== null) {
        if (athChg >= -30) athScore = 100;
        else if (athChg >= -50) athScore = 75;
        else if (athChg >= -70) athScore = 50;
        else if (athChg >= -85) athScore = 25;
        else athScore = 10;
      }
      metrics.athDis = athChg ? athChg.toFixed(1) + '%' : '—';
      metrics.athDisScore = athScore;

      // 5) Project age
      var genesis = coinData.genesis_date;
      var projAgeScore = 50; // default unknown
      if (genesis) {
        var now = new Date();
        var genDate = new Date(genesis);
        var ageYrs = (now - genDate) / (365.25 * 1000 * 60 * 60 * 24);
        if (ageYrs >= 8) projAgeScore = 100;
        else if (ageYrs >= 5) projAgeScore = 80;
        else if (ageYrs >= 3) projAgeScore = 60;
        else if (ageYrs >= 1) projAgeScore = 35;
        else projAgeScore = 15;
      }
      metrics.projAge = genesis ? Math.round(ageYrs || 0) + ' yr' : 'unknown';
      metrics.projAgeScore = projAgeScore;

      // 6) Developer activity
      var devCommits = coinData.developer_data ? coinData.developer_data.commit_count_4_weeks : 0;
      var devStars = coinData.stars ? coinData.stars : 0;
      var devScore = 10; // default 0 commits
      if (devCommits !== undefined && devCommits !== null) {
        if (devCommits >= 100) devScore = 100;
        else if (devCommits >= 50) devScore = 80;
        else if (devCommits >= 20) devScore = 60;
        else if (devCommits >= 5) devScore = 35;
        else devScore = 10;
      } else if (devStars >= 100) { devScore = 80; }
      metrics.devAct = devCommits !== undefined ? String(devCommits) : '—';
      metrics.devActScore = devScore;

      // 7) Community
      var twitter = coinData.community_data ? coinData.community_data.twitter_followers : 0;
      var reddit = coinData.community_data ? coinData.community_data.reddit_subscribers : 0;
      var comScore = 15; // default
      if (twitter !== undefined && twitter !== null) {
        if (twitter >= 1000000) comScore = 100;
        else if (twitter >= 300000) comScore = 75;
        else if (twitter >= 100000) comScore = 55;
        else if (twitter >= 30000) comScore = 35;
        else comScore = 15;
      }
      metrics.community = (twitter || 0) + (twitter ? ' tw' : '') + (reddit ? ' + ' + reddit + ' rs' : '');
      metrics.communityScore = comScore;

      // 8) Exchange liquidity (ticker count proxy)
      var tickerCount = coinData.tickers ? coinData.tickers.length : 0;
      var liqScore = 15; // default
      if (tickerCount !== undefined && tickerCount !== null) {
        if (tickerCount >= 50) liqScore = 100;
        else if (tickerCount >= 20) liqScore = 75;
        else if (tickerCount >= 10) liqScore = 55;
        else if (tickerCount >= 5) liqScore = 35;
        else liqScore = 15;
      }
      metrics.liqVenues = String(tickerCount);
      metrics.liqVenuesScore = liqScore;

      // weighted sum
      var weights = { mcapRank: 20, volMCap: 15, supplyProg: 10, athDis: 10, projAge: 10, devAct: 15, community: 10, liqVenues: 10 };
      var total = 0;
      for (var k in weights) {
        total += (metrics[k + 'Score'] || 0) * (weights[k] / 100);
      }
      var finalScore = Math.round(clamp(total, 0, 100));

      var label, labelColor;
      if (finalScore >= 80) { label = 'SOLID'; labelColor = 'var(--data-up)'; }
      else if (finalScore >= 60) { label = 'SEHAT'; labelColor = 'var(--data-up)'; }
      else if (finalScore >= 40) { label = 'SPEKULATIF'; labelColor = 'var(--accent-amber)'; }
      else if (finalScore >= 20) { label = 'RISIKO TINGGI'; labelColor = 'var(--data-down)'; }
      else { label = 'RISIKO SANGAT TINGGI'; labelColor = 'var(--data-down)'; }

      return { score: finalScore, label: label, labelColor: labelColor, metrics: metrics };
    } catch (e) { console.warn('computeQualityScore error', e); return { score: 50, label: 'SEHAT', metrics: {} }; }
  }

  function labelForScore(score) {
    if (score >= 80) return 'SOLID';
    if (score >= 60) return 'SEHAT';
    if (score >= 40) return 'SPEKULATIF';
    if (score >= 20) return 'RISIKO TINGGI';
    return 'RISIKO SANGAT TINGGI';
  }

  /* ---- publish block ---- */
  V['recomputeSentiment'] = recomputeSentiment;
  V['renderSentimentStrip'] = renderSentimentStrip;
  V['renderQuality'] = renderQuality;
  V['computeQualityScore'] = computeQualityScore;

  /* ---- load-time / const ---- */
  var COIN_FOUNDERS = {
    BTC: 'Satoshi Nakamoto (pseudonim)',
    ETH: 'Vitalik Buterin, Gavin Wood, Joseph Lubin',
    SOL: 'Anatoly Yakovenko, Raj Gokal',
    BNB: 'Changpeng Zhao (CZ), Yi He',
    XRP: 'Chris Larsen, Jed McCaleb',
    ADA: 'Charles Hoskinson',
    DOGE: 'Billy Markus, Jackson Palmer',
    DOT: 'Gavin Wood',
    AVAX: 'Emin Gün Sirer',
    MATIC: 'Sandeep Nailwal, Jaynti Kanani',
    LINK: 'Sergey Nazarov',
    LTC: 'Charlie Lee',
    ATOM: 'Jae Kwon, Ethan Buchman',
    UNI: 'Hayden Adams',
    XLM: 'Jed McCaleb',
    NEAR: 'Illia Polosukhin, Alexander Skidanov',
    TRX: 'Justin Sun',
    TON: 'Nikolai Durov, Pavel Durov',
    SHIB: 'Ryoshi (pseudonim)',
    ARB: 'Offchain Labs',
    OP: 'Optimism Foundation',
    SUI: 'Mysten Labs',
    APT: 'Mo Shaikh, Avery Ching',
    FIL: 'Juan Benet',
    INJ: 'Eric Chen, Albert Chon',
    SEI: 'Jeff Feng, Jay Jog',
    TIA: 'Mustafa Al-Bassam',
    PEPE: 'Anonim',
  };

  /* ---- namespace ---- */
  var __ns = O.analytics = O.analytics || {};
  [ ['recomputeSentiment', 'recomputeSentiment'], ['renderSentimentStrip', 'renderSentimentStrip'],
    ['renderQuality', 'renderQuality'], ['computeQualityScore', 'computeQualityScore'],
    ['state', 'V.sentiment'] ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true, configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
})();