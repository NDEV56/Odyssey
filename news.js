/* =====================================================================
    ODYSSEY - news
    Classic script (no modules / no build step). Registers onto
    window.ODYSSEY.news. Load order: core, indicators, chart, drawing,
    panels, season, macro, app, news.
    ===================================================================== */
(function () {
  'use strict';

  var O = window.ODYSSEY = window.ODYSSEY || {};
  var V = O._v || (O._v = {});
  var bus = O.bus;

  /* ---- function declarations ---- */

  function newsInit() {
    var key = lsGet('odyssey_finnhub_key');
    if (key) { V.finnhubKey = String(key); }
    pollFinnhub();
    pollRSS();
  }

  function pollFinnhub() {
    var key = V.finnhubKey || lsGet('odyssey_finnhub_key');
    if (!key) { setTimeout(pollFinnhub, 15000); return; }
    var cats = ['general','crypto','forex','merger'];
    var idx = 0;
    function fetchCat() {
      try {
        var url = 'https://finnhub.io/api/v1/news?category=' + cats[idx] + '&token=' + key;
        fetchJSON(url, { timeout: 8000 }, function (data) {
          if (data && Array.isArray(data) && data.length > 0) {
            for (var i = 0; i < data.length; i++) {
              var it = normalizeNewsLocally(data[i]);
              if (it) { O.bus.emit('news', { item: it }); }
            }
          }
          idx = (idx + 1) % cats.length;
          setTimeout(fetchCat, 15000);
        });
      } catch (e) {
        // ignore and continue
      }
    }
    fetchCat();
  }

  function pollRSS() {
    fetchJSON('/api/news/rss?url=' + encodeURIComponent(RSS_FEEDS[0]), { timeout: 10000 }, function (data) {
      if (data && data.items) {
        for (var i = 0; i < data.items.length; i++) {
          var it = normalizeNewsLocally(data.items[i]);
          if (it) { O.bus.emit('news', { item: it }); }
        }
      }
    });
    setTimeout(pollRSS, 90000);
  }

  function normalizeNewsLocally(n) {
    if (!n || typeof n !== 'object') return null;
    var assetRaw = String(n.asset || n.tag || 'GENERAL').toUpperCase().trim();
    var asset = 'GENERAL';
    if (assetRaw === 'BTC' || assetRaw === 'ETH' || assetRaw === 'ALT') asset = assetRaw;
    else if (assetRaw === 'MACRO') asset = 'MACRO';
    else if (assetRaw === 'IDN' || assetRaw === 'ID' || assetRaw === 'INDONESIA') asset = 'IDN';
    var title = String(n.title || n.headline || '').trim().slice(0, 150);
    if (!title) return null;
    var sent = String(n.sentiment || n.sent || '').toUpperCase().trim();
    var score = n.score != null ? +n.score : (n.sentiment_score != null ? +n.sentiment_score : NaN);
    if (!Number.isFinite(score)) score = sent === 'BULLISH' ? 0.65 : sent === 'BEARISH' ? 0.35 : 0.5;
    if (score > 1 || score < 0) score = (clamp(score, -1, 1) + 1) / 2;
    score = clamp(score, 0, 1);
    if (sent !== 'BULLISH' && sent !== 'BEARISH' && sent !== 'NEUTRAL') sent = score > 0.55 ? 'BULLISH' : score < 0.45 ? 'BEARISH' : 'NEUTRAL';
    var rawTs = n.time != null ? n.time : (n.ts != null ? n.ts : (n.timestamp != null ? n.timestamp : n.published_at));
    var ts = normTime(rawTs);
    var source = String(n.source || n.src || 'WIRE').trim().slice(0, 24) || 'WIRE';
    var coin = null;
    if (asset === 'BTC') coin = 'BTC';
    else if (asset === 'ETH') coin = 'ETH';
    else if (asset === 'ALT') {
      var c = String(n.coin || n.symbol || '').toUpperCase().replace(/USDT$/, '').replace(/[^A-Z0-9]/g, '');
      if (c && c !== 'ALT') coin = c;
    }
    return { ts: ts, source: source, asset: asset, cat: ASSET_CAT[asset] || 'GLOBAL', sent: sent, score: score, title: title, coin: coin, url: n.url || n.link || '' };
  }

  function computeSentiment(headline) {
    var lower = (headline || '').toLowerCase();
    var bh = 0, br = 0;
    for (var i = 0; i < BULLISH_WORDS.length; i++) {
      if (lower.includes(BULLISH_WORDS[i].toLowerCase())) bh++;
    }
    for (var j = 0; j < BEARISH_WORDS.length; j++) {
      if (lower.includes(BEARISH_WORDS[j].toLowerCase())) br++;
    }
    // override checks
    for (var k = 0; k < OVERRIDE_BEARISH.length; k++) {
      if (lower.includes(OVERRIDE_BEARISH[k].toLowerCase())) { return { label: 'BEARISH', score: 0.92 }; }
    }
    for (var l = 0; l < OVERRIDE_BULLISH.length; l++) {
      if (lower.includes(OVERRIDE_BULLISH[l].toLowerCase())) { return { label: 'BULLISH', score: 0.90 }; }
    }
    var score = clamp(0.5 + (bh - br) * 0.15, 0, 1);
    var label = score > 0.55 ? 'BULLISH' : score < 0.45 ? 'BEARISH' : 'NEUTRAL';
    return { label: label, score: score };
  }

  function renderKeyModal(host) {
    if (!host) return;
    var key = lsGet('odyssey_finnhub_key') || '';
    var modal = h('div', 'news-key-modal');
    modal.style.position = 'fixed';
    modal.style.top = '5%';
    modal.style.left = '50%';
    modal.style.transform = 'translateX(-50%)';
    modal.style.width = '320px';
    modal.style.background = 'var(--bg-card)';
    modal.style.border = '1px solid var(--border-strong)';
    modal.style.borderRadius = '4px';
    modal.style.padding = '20px';
    modal.style.zIndex = 200;
    modal.style.maxHeight = 'calc(90vh - 40px)';
    modal.style.overflowY = 'auto';

    var closeBtn = h('span', 'modal-x', '✕');
    closeBtn.style.cursor = 'pointer';
    closeBtn.style.fontSize = '14px';
    closeBtn.style.float = 'right';
    closeBtn.style.fontWeight = 'bold';

    var title = h('div', '', 'SUMBER BERITA');
    var desc = h('div', '', 'Finnhub API Key disimpan di localStorage. Dapatkan gratis: finnhub.io');
    var input = h('input', 'finnhub-key-input', '');
    input.type = 'text';
    input.maxLength = 20;
    input.value = key;
    input.style.width = '100%';
    input.style.margin = '10px 0';
    input.style.padding = '6px';
    input.style.border = '1px solid var(--border-subtle)';
    input.style.borderRadius = '3px';
    input.style.background = 'var(--bg-elev)';
    input.style.color = 'var(--text-primary)';

    var status = h('div', '', 'Status: —');
    status.style.margin = '10px 0';
    status.style.fontSize = '9px';

    var buttons = h('div', '');
    var simpanBtn = h('button', 'btn', 'Simpan');
    simpanBtn.type = 'button';
    simpanBtn.style.marginRight = '8px';
    var hapusBtn = h('button', 'btn', 'Hapus');
    hapusBtn.type = 'button';
    var tesBtn = h('button', 'btn', 'Tes Koneksi');
    tesBtn.type = 'button';

    simpanBtn.addEventListener('click', function () {
      var k = input.value.trim();
      // validate: 32 lowercase alphanumeric
      if (k && /^[a-z0-9]{32}$/.test(k)) {
        lsSet('odyssey_finnhub_key', k);
        V.finnhubKey = k;
        status.textContent = '✓ Koneksi OK';
        status.style.color = 'var(--data-up)';
      } else if (k) {
        status.textContent = '⚠ Key harus 32 karakter huruf kecil angka';
        status.style.color = 'var(--accent-amber)';
      } else {
        lsSet('odyssey_finnhub_key', '');
        V.finnhubKey = '';
        status.textContent = '✗ Key dihapus';
        status.style.color = 'var(--data-down)';
      }
    });

    hapusBtn.addEventListener('click', function () {
      lsSet('odyssey_finnhub_key', '');
      V.finnhubKey = '';
      status.textContent = '✗ Key dihapus';
      status.style.color = 'var(--data-down)';
    });

    tesBtn.addEventListener('click', function () {
      if (!V.finnhubKey) { status.textContent = '⚠ Masukkan key terlebih dahulu'; status.style.color = 'var(--accent-amber)'; return; }
      try {
        fetchJSON('https://finnhub.io/api/v1/news?category=general&token=' + V.finnhubKey + '&limit=1', { timeout: 5000 }, function (data) {
          if (data && Array.isArray(data) && data.length > 0) {
            status.textContent = '✓ Koneksi OK';
            status.style.color = 'var(--data-up)';
          } else {
            status.textContent = '✗ Gagal: respons kosong';
            status.style.color = 'var(--data-down)';
          }
        });
      } catch (e) {
        status.textContent = '✗ Gagal: ' + (e && e.message ? e.message : 'network');
        status.style.color = 'var(--data-down)';
      }
    });

    modal.appendChild(closeBtn);
    modal.appendChild(title);
    modal.appendChild(desc);
    modal.appendChild(input);
    modal.appendChild(status);
    modal.appendChild(buttons);
    buttons.appendChild(simpanBtn);
    buttons.appendChild(hapusBtn);
    buttons.appendChild(tesBtn);
    document.body.appendChild(modal);

    // close on outside click
    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target === closeBtn) { document.body.removeChild(modal); }
    });
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { document.body.removeChild(modal); }
    });
  }

  /* ---- publish block ---- */
  V['newsInit'] = newsInit;
  V['pollFinnhub'] = pollFinnhub;
  V['pollRSS'] = pollRSS;
  V['normalizeNewsLocally'] = normalizeNewsLocally;
  V['computeSentiment'] = computeSentiment;
  V['renderKeyModal'] = renderKeyModal;

  /* ---- load-time / const ---- */
  V['finnhubKey'] = '';
  V['RSS_FEEDS'] = [
    'https://www.coindesk.com/arc/outboundfeeds/rss/',
    'https://cointelegraph.com/rss',
    'https://decrypt.co/feed',
    'https://www.theblock.co/rss.xml',
    'https://bitcoinmagazine.com/.rss/full/',
    'https://cryptoslate.com/feed/',
    'https://www.cnbc.com/id/100003114/device/rss/rss.html',
    'https://www.federalreserve.gov/feeds/press_all.xml'
  ];
  var ASSET_CAT = { BTC: 'CRYPTO', ETH: 'CRYPTO', ALT: 'CRYPTO', MACRO: 'MACRO', IDN: 'IDN', GENERAL: 'GLOBAL' };

  var BULLISH_WORDS = ['surge','rally','soar','bull','bullish','gain',
    'jump','rise','all-time high','ath','adoption','approve','etf',
    'inflow','upgrade','partnership','breakout','accumulate','support',
    'institutional','mainstream','record high','boost','optimism','recover'];
  var BEARISH_WORDS = ['crash','plunge','dump','bear','bearish','drop',
    'fall','decline','hack','exploit','scam','fraud','lawsuit','sue',
    'sec charges','ban','crackdown','liquidation','outflow','delist',
    'bankruptcy','collapse','warning','plummet','slump','tumble',
    'selloff','fear'];
  var OVERRIDE_BEARISH = ['hack','exploit','scam','rug','fraud','sue',
    'lawsuit','bankruptcy','collapse','delist','sec charges'];
  var OVERRIDE_BULLISH = ['all-time high','ath','etf approved','halving','adoption'];

  /* ---- namespace ---- */
  var __ns = O.news = O.news || {};
  [ ['init', 'newsInit'], ['pollFinnhub', 'pollFinnhub'], ['pollRSS', 'pollRSS'],
    ['normalizeLocally', 'normalizeNewsLocally'], ['sentiment', 'computeSentiment'],
    ['renderModal', 'renderKeyModal'], ['state', 'finnhubKey'] ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true, configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
})();