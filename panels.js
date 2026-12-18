/* =====================================================================
   ODYSSEY - panels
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
  function buildNewsFilters() {
  let tabs = newsCatsEl, chips = newsAssetsEl;
  if (tabs) tabs.textContent = ''; else newsFiltersEl.textContent = '';
  if (!tabs) { tabs = h('div', 'cat-col'); newsCatsEl = tabs; }
  tabs.className = 'cat-col';
  for (const c of NEWS_CATS) {
    const b = h('button', 'cat-tab', c);
    b.type = 'button';
    b.title = 'Kategori berita: ' + c;
    b.addEventListener('click', () => setNewsFilter(c, state.newsAsset));
    tabs.appendChild(b);
    newsCatBtns[c] = b;
  }
  if (!chips) { chips = h('div', 'asset-chips'); newsAssetsEl = chips; }
  chips.className = 'asset-chips';
  chips.appendChild(h('span', 'asset-label', 'ASET'));
  for (const a of NEWS_ASSETS) {
    const b = h('button', 'chip', a);
    b.type = 'button';
    b.title = 'Filter aset berita: ' + a;
    b.addEventListener('click', () => setNewsFilter(state.newsCat, a));
    chips.appendChild(b);
    newsAssetBtns[a] = b;
  }
  assetChipsEl = chips;
  if (tabs.parentNode !== newsFiltersEl) newsFiltersEl.appendChild(tabs);
  if (chips.parentNode !== newsFiltersEl) newsFiltersEl.appendChild(chips);
  syncNewsFilterUI();
}

  function syncNewsFilterUI() {
  for (const c of NEWS_CATS) newsCatBtns[c].classList.toggle('active', state.newsCat === c);
  for (const a of NEWS_ASSETS) newsAssetBtns[a].classList.toggle('active', state.newsAsset === a);
  assetChipsEl.hidden = !(state.newsCat === 'ALL' || state.newsCat === 'CRYPTO');
}

  function setNewsFilter(cat, asset) {
  state.newsCat = NEWS_CATS.indexOf(cat) >= 0 ? cat : 'ALL';
  state.newsAsset = NEWS_ASSETS.indexOf(asset) >= 0 ? asset : 'ALL';
  if (state.newsCat !== 'ALL' && state.newsCat !== 'CRYPTO') state.newsAsset = 'ALL';
  syncNewsFilterUI();
  renderNews();
}

  function newsPass(it) {
  if (state.newsCat === 'ALL') return state.newsAsset === 'ALL' || it.asset === state.newsAsset;
  if (state.newsCat === 'CRYPTO') return it.cat === 'CRYPTO' && (state.newsAsset === 'ALL' || it.asset === state.newsAsset);
  return it.cat === state.newsCat;
}

  function normalizeNews(n) {
  if (!n || typeof n !== 'object') return null;
  const assetRaw = String(n.asset || n.tag || 'GENERAL').toUpperCase().trim();
  let asset = 'GENERAL';
  if (assetRaw === 'BTC' || assetRaw === 'ETH' || assetRaw === 'ALT') asset = assetRaw;
  else if (assetRaw === 'MACRO') asset = 'MACRO';
  else if (assetRaw === 'IDN' || assetRaw === 'ID' || assetRaw === 'INDONESIA') asset = 'IDN';
  const title = String(n.title || n.headline || '').trim().slice(0, 150);
  if (!title) return null;
  let sent = String(n.sentiment || n.sent || '').toUpperCase().trim();
  let score = n.score != null ? +n.score : (n.sentiment_score != null ? +n.sentiment_score : NaN);
  if (!Number.isFinite(score)) score = sent === 'BULLISH' ? 0.65 : sent === 'BEARISH' ? 0.35 : 0.5;
  if (score > 1 || score < 0) score = (clamp(score, -1, 1) + 1) / 2;
  score = clamp(score, 0, 1);
  if (sent !== 'BULLISH' && sent !== 'BEARISH' && sent !== 'NEUTRAL') sent = score > 0.55 ? 'BULLISH' : score < 0.45 ? 'BEARISH' : 'NEUTRAL';
  const rawTs = n.time != null ? n.time : (n.ts != null ? n.ts : (n.timestamp != null ? n.timestamp : n.published_at));
  const ts = normTime(rawTs);
  const source = String(n.source || n.src || 'WIRE').trim().slice(0, 24) || 'WIRE';
  let coin = null;
  if (asset === 'BTC') coin = 'BTC';
  else if (asset === 'ETH') coin = 'ETH';
  else if (asset === 'ALT') {
    const c = String(n.coin || n.symbol || '').toUpperCase().replace(/USDT$/, '').replace(/[^A-Z0-9]/g, '');
    if (c && c !== 'ALT') coin = c;
  }
  return { ts: ts, source: source, asset: asset, cat: ASSET_CAT[asset] || 'GLOBAL', sent: sent, score: score, title: title, coin: coin, url: n.url || n.link || '' };
}

  function makeNewsRow(it, fresh) {
  const row = h('div', 'news-row' + (fresh ? ' fresh' : ''));
  row._news = it;
  const meta = h('div', 'news-meta');
  meta.appendChild(h('span', 'news-time', '[' + fmtClock(it.ts) + ']'));
  meta.appendChild(h('span', 'src-badge', it.source));
  meta.appendChild(h('span', 'tag ' + (TAG_CLASS[it.asset] || 'tag-general'), it.asset));
  meta.appendChild(h('span', 'sent ' + (SENT_CLASS[it.sent] || 'flat'), it.sent + ' ▸ ' + it.score.toFixed(2)));
  row.appendChild(meta);
  row.appendChild(h('div', 'news-title', it.title));
  return row;
}

  function makeOfflineBlock() {
  const box = h('div', 'offline-block');
  box.appendChild(h('div', 'ob-title', 'FEED BERITA OFFLINE'));
  box.appendChild(h('p', '', 'Feed berita offline. Jalankan server.py untuk mengaktifkan.'));
  const btn = h('button', 'btn', 'Coba lagi');
  btn.type = 'button';
  btn.addEventListener('click', () => { state.newsOffline = false; renderNews(); connectNewsWS(true); checkBackend(); });
  box.appendChild(btn);
  return box;
}

  function renderNews() {
  newsListEl.textContent = '';
  const frag = document.createDocumentFragment();
  if (state.newsOffline) frag.appendChild(makeOfflineBlock());
  const shown = [];
  for (let i = 0; i < state.newsAll.length; i++) {
    const it = state.newsAll[i];
    if (!newsPass(it)) continue;
    shown.push(it);
    frag.appendChild(makeNewsRow(it, false));
    if (shown.length >= MAX_NEWS) break;
  }
  newsListEl.appendChild(frag);
  if (!shown.length && !state.newsOffline) {
    newsListEl.appendChild(h('div', 'news-empty', state.newsOnline ? 'Belum ada berita untuk filter ini.' : 'Menghubungkan ke feed berita…'));
  }
  newsCountEl.textContent = String(shown.length);
}

  function addNews(rawList) {
  const list = Array.isArray(rawList) ? rawList : [rawList];
  const items = [];
  for (let i = 0; i < list.length; i++) {
    const it = normalizeNews(list[i]);
    if (!it) continue;
    const key = it.ts + '|' + it.title;
    if (newsSeen.has(key)) continue;
    newsSeen.add(key);
    items.push(it);
  }
  if (!items.length) return;
  if (items.length > 1) items.sort((a, b) => a.ts - b.ts);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    state.newsAll.unshift(it);
    O.bus.emit('news', { item: it });
    if (!newsPass(it)) continue;
    // play ping for high-confidence bullish/bearish news
    try { if (O.sfx && O.sfxPlay && it.sent && (it.sent === 'BULLISH' || it.sent === 'BEARISH') && it.score >= 0.85) { O.sfxPlay('ping'); } } catch (e) { /* noop */ }
    const row = makeNewsRow(it, true);
    const em = newsListEl.getElementsByClassName('news-empty')[0];
    if (em) em.remove();
    newsListEl.insertBefore(row, newsListEl.firstChild);
    (function (r) { setTimeout(function () { try { r.classList.remove('fresh'); } catch (e) { /* noop */ } }, 1000); })(row);
  }
  if (state.newsAll.length > MAX_NEWS) state.newsAll.length = MAX_NEWS;
  const rows = newsListEl.getElementsByClassName('news-row');
  while (rows.length > MAX_NEWS) rows[rows.length - 1].remove();
  newsCountEl.textContent = String(rows.length);
}

  function newsURL() {
  if (location.protocol === 'file:' || !location.host) return 'ws://127.0.0.1:8000/ws/news';
  return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/news';
}

  function connectNewsWS(force) {
  if (!force && newsWS && (newsWS.readyState === 0 || newsWS.readyState === 1)) return;
  if (newsWS) { try { newsWS.onopen = newsWS.onmessage = newsWS.onerror = newsWS.onclose = null; newsWS.close(); } catch (e) { /* noop */ } newsWS = null; }
  if (newsRetryTimer) { clearTimeout(newsRetryTimer); newsRetryTimer = null; }
  let s;
  try { s = new WebSocket(newsURL()); } catch (e) { newsDown(); return; }
  newsWS = s;
  s.onopen = function () {
    newsAttempts = 0;
    state.newsOnline = true;
    if (state.newsOffline) { state.newsOffline = false; renderNews(); }
  };
  s.onmessage = function (ev) {
    try {
      const data = JSON.parse(ev.data);
      if (Array.isArray(data)) addNews(data);
      else if (data && Array.isArray(data.items)) addNews(data.items);
      else addNews(data);
    } catch (e) { /* pesan tidak valid diabaikan */ }
  };
  s.onerror = function () { /* onclose yang menangani */ };
  s.onclose = function () { if (newsWS === s) { newsWS = null; newsDown(); } };
}

  function newsDown() {
  state.newsOnline = false;
  state.newsOffline = true;
  renderNews();
  newsAttempts = Math.min(newsAttempts + 1, 4);
  const wait = Math.min(30000, 3000 * Math.pow(2, newsAttempts - 1));
  if (newsRetryTimer) clearTimeout(newsRetryTimer);
  newsRetryTimer = setTimeout(function () { newsRetryTimer = null; connectNewsWS(); }, wait);
}

  async function checkBackend() {
  let ok = false;
  try {
    const ctrl = new AbortController();
    const to = setTimeout(function () { try { ctrl.abort(); } catch (e) { /* noop */ } }, 3000);
    try {
      const r = await fetch(API_BASE + '/health', { signal: ctrl.signal, cache: 'no-store' });
      ok = r.ok;
    } catch (e) { ok = false; }
    clearTimeout(to);
  } catch (e) { ok = false; }
  const was = backendOk;
  backendOk = ok;
  O.bus.emit('backend-status', { online: ok });
  if (ok && !was) {
    connectNewsWS();
    loadMacro();
  }
}

  async function resolveCg(sym) {
  if (coinMeta[sym] && coinMeta[sym].cg) return coinMeta[sym].cg;
  try {
    const d = await fetchJSON('https://api.coingecko.com/api/v3/search?query=' + encodeURIComponent(sym), { timeout: 7000 });
    const arr = d && d.coins;
    if (Array.isArray(arr) && arr.length) {
      let hit = null;
      for (const c of arr) if (String(c.symbol || '').toUpperCase() === sym) { hit = c.id; break; }
      if (!hit) hit = arr[0].id;
      if (hit) { coinMeta[sym] = Object.assign({}, coinMeta[sym] || {}, { cg: hit }); return hit; }
    }
  } catch (e) { /* noop */ }
  return null;
}

  function fundShell(title, rightEl) {
  fundamentalEl.textContent = '';
  const head = h('div', 'panel-head');
  head.appendChild(h('span', '', title));
  if (rightEl) head.appendChild(rightEl);
  fundamentalEl.appendChild(head);
}

  function renderFundSkeleton() {
  fundShell('FUNDAMENTAL');
  const box = h('div', 'fund-err');
  box.appendChild(h('span', '', 'Memuat data fundamental ' + getCoin(state.coin).sym + '…'));
  fundamentalEl.appendChild(box);
}

  function renderFundError(msg) {
  fundShell('FUNDAMENTAL');
  const box = h('div', 'fund-err');
  box.appendChild(h('span', '', msg));
  const btn = h('button', 'btn', 'Coba lagi');
  btn.type = 'button';
  btn.addEventListener('click', () => { loadFundamental(); loadFunding(); });
  box.appendChild(btn);
  fundamentalEl.appendChild(box);
  const dv = h('div'); dv.id = 'fund-deriv-body';
  fundamentalEl.appendChild(dv);
  fillFunding();
}

  function renderFundamental(coin, d, isCache, ts, source, note) {
  const md = d.market_data || {};
  const badges = [];
  if (isCache) badges.push(h('span', 'cache-tag', 'CACHE ' + Math.max(0, Math.round((Date.now() - ts) / 60000)) + 'm'));
  if (source === 'COINPAPRIKA') badges.push(h('span', 'cache-tag src-tag', 'SUMBER: COINPAPRIKA'));
  let right = null;
  if (badges.length === 1) right = badges[0];
  else if (badges.length > 1) { right = h('span', 'fund-badges'); for (const b of badges) right.appendChild(b); }
  fundShell('FUNDAMENTAL', right);
  if (note) fundamentalEl.appendChild(h('div', 'fund-note', note));
  const fh = h('div', 'fund-head');
  const fid = h('div', 'fund-id');
  fid.appendChild(h('span', 'sym', String(d.symbol || coin.sym).toUpperCase()));
  fid.appendChild(h('span', 'name', d.name || coin.name));
  fh.appendChild(fid);
  fh.appendChild(h('span', 'fund-rank', d.market_cap_rank ? '#' + d.market_cap_rank : '—'));
  fundamentalEl.appendChild(fh);
  const price = md.current_price ? md.current_price.usd : null;
  const chg24 = md.price_change_percentage_24h;
  const pr = h('div', 'fund-price-row');
  pr.appendChild(h('b', '', price != null ? '$' + fmtPrice(price, price >= 1000 ? 2 : price >= 1 ? 4 : 6) : '—'));
  pr.appendChild(h('span', 'num ' + dirClass(chg24), fmtPct(chg24) + ' 24J'));
  fundamentalEl.appendChild(pr);
  const chgs = h('div', 'fund-chgs');
  [['1J', md.price_change_percentage_1h_in_currency], ['24J', chg24], ['7H', md.price_change_percentage_7d], ['30H', md.price_change_percentage_30d], ['1TH', md.price_change_percentage_1y]].forEach(function (it) {
    const box = h('div', 'fund-chg');
    box.appendChild(h('span', '', it[0]));
    box.appendChild(h('b', dirClass(it[1]), fmtPct(it[1])));
    chgs.appendChild(box);
  });
  fundamentalEl.appendChild(chgs);
  const addRow = function (g, k, v, cls) { g.appendChild(h('div', 'k', k)); g.appendChild(h('div', 'v' + (cls ? ' ' + cls : ''), v)); };
  fundamentalEl.appendChild(h('div', 'fund-sec', 'VALUASI & PASAR'));
  const g1 = h('div', 'fund-grid');
  const mcap = md.market_cap ? md.market_cap.usd : null;
  const fdv = md.fully_diluted_valuation ? md.fully_diluted_valuation.usd : null;
  const vol = md.total_volume ? md.total_volume.usd : null;
  addRow(g1, 'Kap Pasar', fmtCompact(mcap));
  addRow(g1, 'FDV', fmtCompact(fdv));
  addRow(g1, 'Volume 24J', fmtCompact(vol));
  if (mcap > 0 && vol > 0) addRow(g1, 'Rasio Vol/MCap', (vol / mcap).toFixed(2) + '×');
  const ath = md.ath ? md.ath.usd : null, athChg = md.ath_change_percentage ? md.ath_change_percentage.usd : null;
  addRow(g1, 'ATH', ath != null ? '$' + fmtPrice(ath, ath >= 1000 ? 0 : ath >= 1 ? 2 : 6) + ' (' + fmtPct(athChg) + ')' : '—');
  const atl = md.atl ? md.atl.usd : null, atlChg = md.atl_change_percentage ? md.atl_change_percentage.usd : null;
  addRow(g1, 'ATL', atl != null ? '$' + fmtPrice(atl, atl >= 1000 ? 0 : atl >= 1 ? 2 : 6) + ' (' + fmtPct(atlChg) + ')' : '—');
  fundamentalEl.appendChild(g1);
  fundamentalEl.appendChild(h('div', 'fund-sec', 'SUPLAI'));
  const circ = md.circulating_supply, total = md.total_supply, maxS = md.max_supply;
  const sw = h('div', 'supply-wrap');
  const sl = h('div', 'supply-label');
  sl.appendChild(h('span', '', 'BEREDAR'));
  sl.appendChild(h('span', '', fmtCompact(circ, '') + ' / ' + (maxS ? fmtCompact(maxS, '') : (total ? fmtCompact(total, '') + ' total' : '∞'))));
  sw.appendChild(sl);
  const sb = h('div', 'supply-bar');
  const si = h('i');
  const supPct = circ == null ? 0 : (maxS ? (circ / maxS) * 100 : (total ? (circ / total) * 100 : 100));
  si.style.width = (Number.isFinite(supPct) ? clamp(supPct, 0, 100) : 0).toFixed(1) + '%';
  sb.appendChild(si);
  sw.appendChild(sb);
  fundamentalEl.appendChild(sw);
  const g2 = h('div', 'fund-grid');
  g2.style.marginTop = '5px';
  addRow(g2, 'Beredar', circ != null ? fmtCompact(circ, '') : '—');
  addRow(g2, 'Total', total != null ? fmtCompact(total, '') : '—');
  addRow(g2, 'Maks', maxS != null ? fmtCompact(maxS, '') : '∞');
  fundamentalEl.appendChild(g2);
  fundamentalEl.appendChild(h('div', 'fund-sec', 'DERIVATIF · FUNDING & OPEN INTEREST'));
  const dv = h('div'); dv.id = 'fund-deriv-body';
  fundamentalEl.appendChild(dv);
  fillFunding();

  // emit fundamental-loaded event
  try { bus.emit('fundamental-loaded', { coin: coin.sym, data: d }); } catch (e) { /* noop */ }

  // recompute sentiment strip
  try { if (O.analytics && typeof O.analytics.recomputeSentiment === 'function') O.analytics.recomputeSentiment(); } catch (e) { /* noop */ }
}

  async function fetchFundCoinGecko(cg, req) {
  const url = 'https://api.coingecko.com/api/v3/coins/' + encodeURIComponent(cg) + '?localization=false&tickers=false&market_data=true&community_data=true&developer_data=true';
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const d = await fetchJSON(url, { timeout: 9000 });
      if (!d || !d.market_data) { const err = new Error('data kosong'); err.name = 'EmptyData'; throw err; }
      return { ok: true, aborted: false, data: d, err: null };
    } catch (e) {
      lastErr = e;
      if (req !== fundReq) return { ok: false, aborted: true, data: null, err: e };
      if (attempt === 0) {
        await fundSleep(FUND_RETRY_MS);
        if (req !== fundReq) return { ok: false, aborted: true, data: null, err: e };
      }
    }
  }
  return { ok: false, aborted: false, data: null, err: lastErr };
}

  function fundErrKind(e) {
  if (e && (e.status === 429 || e.status === 418)) return '429';
  const nm = e && e.name ? String(e.name) : '';
  const msg = e && e.message ? String(e.message) : '';
  if (nm === 'TypeError' || nm === 'AbortError' || /failed to fetch|networkerror|network error|load failed|fetch/i.test(msg)) return 'net';
  return 'other';
}

  function fundErrMessage(e) {
  const kind = fundErrKind(e);
  if (kind === '429') return 'Batas permintaan CoinGecko tercapai (429). Menampilkan data cache.';
  if (kind === 'net') return 'Koneksi ke CoinGecko gagal. Mencoba sumber alternatif.';
  return 'Gagal memuat fundamental: ' + ((e && e.message) || 'jaringan');
}

  function fundShortReason(e) {
  const kind = fundErrKind(e);
  if (kind === '429') return 'Batas permintaan CoinGecko tercapai (429).';
  if (kind === 'net') return 'Koneksi ke CoinGecko gagal.';
  return 'Gagal memuat fundamental: ' + ((e && e.message) || 'jaringan') + '.';
}

  async function resolvePaprikaId(coin) {
  const sym = coin.sym;
  if (PAPRIKA_IDS[sym]) return PAPRIKA_IDS[sym];
  if (coinMeta[sym] && coinMeta[sym].paprika) return coinMeta[sym].paprika;
  try {
    const d = await fetchJSON('https://api.coinpaprika.com/v1/search?q=' + encodeURIComponent(sym), { timeout: 7000 });
    const arr = Array.isArray(d) ? d : (d && Array.isArray(d.currencies) ? d.currencies : []);
    let hit = null;
    for (const c of arr) if (c && String(c.symbol || '').toUpperCase() === sym) { hit = c.id; break; }
    if (!hit && arr.length && arr[0] && arr[0].id) hit = arr[0].id;
    if (hit) { coinMeta[sym] = Object.assign({}, coinMeta[sym] || {}, { paprika: hit }); return hit; }
  } catch (e) { /* noop */ }
  return null;
}

  function mapPaprikaToCoin(coin, p) {
  const q = (p && p.quotes && p.quotes.USD) || {};
  const num = function (v) { return v != null && Number.isFinite(+v) ? +v : null; };
  return {
    id: p && p.id ? p.id : '',
    symbol: p && p.symbol ? p.symbol : coin.sym,
    name: p && p.name ? p.name : coin.name,
    market_cap_rank: num(p && p.rank),
    market_data: {
      current_price: { usd: num(q.price) },
      price_change_percentage_1h_in_currency: null,
      price_change_percentage_24h: num(q.percent_change_24h),
      price_change_percentage_7d: num(q.percent_change_7d),
      price_change_percentage_30d: num(q.percent_change_30d),
      price_change_percentage_1y: null,
      market_cap: { usd: num(q.market_cap) },
      fully_diluted_valuation: { usd: null },
      total_volume: { usd: num(q.volume_24h) },
      ath: null, ath_change_percentage: null, atl: null, atl_change_percentage: null,
      circulating_supply: num(p && p.circulating_supply),
      total_supply: num(p && p.total_supply),
      max_supply: num(p && p.max_supply),
    },
  };
}

  async function loadFundamental() {
  const coin = getCoin(state.coin);
  const req = ++fundReq;
  renderFundSkeleton();
  try {
    let cg = coin.cg || null;
    if (!cg) {
      cg = await resolveCg(coin.sym);
      if (req !== fundReq) return;
    }
    const mem = cg && fundCache.get(cg) ? fundCache.get(cg) : null;
    const disk = cg ? fundDiskGet(cg) : null;
    const cached = (mem && disk) ? (disk.ts > mem.ts ? disk : mem) : (mem || disk || null);
    if (cached && Date.now() - cached.ts < FUND_TTL_MS) {
      renderFundamental(coin, cached.data, true, cached.ts);
      return;
    }
    let cgErr = null;
    if (cg) {
      const res = await fetchFundCoinGecko(cg, req);
      if (res.aborted || req !== fundReq) return;
      if (res.ok) {
        const rec = { ts: Date.now(), data: res.data };
        fundCache.set(cg, rec);
        fundDiskSet(cg, res.data);
        renderFundamental(coin, res.data, false, rec.ts);
        return;
      }
      cgErr = res.err;
    } else {
      cgErr = new TypeError('Failed to fetch');
    }
    if (req !== fundReq) return;
    const kind = fundErrKind(cgErr);
    if (cached) {
      const note = fundShortReason(cgErr) + ' Menampilkan data cache.';
      renderFundamental(coin, cached.data, true, cached.ts, null, note);
      return;
    }
    let paprikaOk = false;
    try {
      const pid = await resolvePaprikaId(coin);
      if (req !== fundReq) return;
      if (pid) {
        const p = await fetchJSON('https://api.coinpaprika.com/v1/tickers/' + encodeURIComponent(pid), { timeout: 9000 });
        if (req !== fundReq) return;
        if (p && p.quotes && p.quotes.USD) {
          const mapped = mapPaprikaToCoin(coin, p);
          const note = kind === 'net' ? fundErrMessage(cgErr) : fundShortReason(cgErr) + ' Menampilkan sumber alternatif (CoinPaprika).';
          renderFundamental(coin, mapped, false, Date.now(), 'COINPAPRIKA', note);
          paprikaOk = true;
        }
      }
    } catch (e2) { /* sumber alternatif gagal */ }
    if (req !== fundReq || paprikaOk) return;
    renderFundError(fundShortReason(cgErr) + ' Data cache belum tersedia dan sumber alternatif (CoinPaprika) juga tidak dapat diakses.');
  } catch (e) {
    if (req === fundReq) renderFundError('Gagal memuat fundamental: ' + ((e && e.message) || 'jaringan'));
  }
}

  async function loadFunding() {
  const coin = getCoin(state.coin);
  const req = ++fundingReq;
  const out = { rate: null, next: null, oi: null, oiUsd: null, src: '' };
  try {
    const res = await Promise.all([
      fetchJSON('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=' + coin.pair, { timeout: 6000 }).catch(() => null),
      fetchJSON('https://fapi.binance.com/fapi/v1/openInterest?symbol=' + coin.pair, { timeout: 6000 }).catch(() => null),
    ]);
    const pi = res[0], oi = res[1];
    if (pi && pi.lastFundingRate != null) { out.rate = +pi.lastFundingRate * 100; out.next = pi.nextFundingTime ? Math.floor(+pi.nextFundingTime / 1000) : null; out.src = 'BINANCE FUT'; }
    if (oi && oi.openInterest != null) { out.oi = +oi.openInterest; out.oiUsd = out.oi * (+(pi && pi.markPrice) || 0); }
  } catch (e) { /* coba OKX */ }
  if (req !== fundingReq) return;
  if (out.rate == null) {
    try {
      const inst = coin.base + '-USDT-SWAP';
      const res = await Promise.all([
        fetchJSON('https://www.okx.com/api/v5/public/funding-rate?instId=' + inst, { timeout: 6000 }).catch(() => null),
        fetchJSON('https://www.okx.com/api/v5/public/open-interest?instId=' + inst, { timeout: 6000 }).catch(() => null),
      ]);
      const f = res[0] && res[0].data && res[0].data[0];
      if (f && f.fundingRate != null) { out.rate = +f.fundingRate * 100; out.next = f.fundingTime ? Math.floor(+f.fundingTime / 1000) : null; out.src = 'OKX SWAP'; }
      const o = res[1] && res[1].data && res[1].data[0];
      if (o && o.oiUsd != null) { out.oiUsd = +o.oiUsd; if (o.oiCcy != null) out.oi = +o.oiCcy; else if (o.oi != null) out.oi = +o.oi; }
    } catch (e2) { /* tetap — */ }
  }
  if (req !== fundingReq) return;
  fundingData = out;
  fillFunding();
}

  function fillFunding() {
  const box = document.getElementById('fund-deriv-body');
  if (!box) return;
  box.textContent = '';
  const g = h('div', 'fund-grid');
  const add = function (k, v, cls) { g.appendChild(h('div', 'k', k)); g.appendChild(h('div', 'v' + (cls ? ' ' + cls : ''), v)); };
  const d = fundingData;
  if (!d || (d.rate == null && d.oi == null)) {
    add('Funding Rate', '—');
    add('Open Interest', '—');
    box.appendChild(g);
    box.appendChild(h('div', 'fund-err', 'Data derivatif belum tersedia (Binance Futures & OKX Swap tidak dapat diakses).'));
    return;
  }
  if (d.rate != null) add('Funding Rate', fmtPct(d.rate) + (d.next ? ' · ' + fmtClock(d.next) : ''), dirClass(d.rate));
  else add('Funding Rate', '—');
  add('Open Interest', d.oiUsd != null ? fmtCompact(d.oiUsd) : (d.oi != null ? fmtAmt(d.oi) : '—'));
  if (d.oi != null) add('OI (koin)', fmtAmt(d.oi));
  if (d.src) add('Sumber', d.src);
  box.appendChild(g);
}

  function seasonApplyUI(s) {
  if (!s || !s.text) { seasonBadgeEl.textContent = 'SEASON —'; return; }
  const col = s.label === 'ALT' ? COL['--accent-amber'] : s.label === 'BTC' ? COL['--accent-primary'] : COL['--data-neutral'];
  seasonBadgeEl.textContent = s.text;
  seasonBadgeEl.style.color = col;
  seasonBadgeEl.style.borderColor = col;
  seasonBadgeEl.title = 'Season Index (' + s.window + '): ' + s.value + '/100 altcoin mengalahkan BTC — ' + s.n + ' koin, BTC ' + fmtPct(s.btc) + ' — sumber ' + s.source + ' — ' + new Date(s.ts).toLocaleString('id-ID');
  state.season = s;
  O.bus.emit('season-update', { season: s });
}

  function computeSeason(entries, btcPct, winLabel, source) {
  let beat = 0, n = 0;
  for (let i = 0; i < entries.length; i++) {
    const p = entries[i].pct;
    if (p == null || !Number.isFinite(p)) continue;
    n++;
    if (p > btcPct) beat++;
  }
  if (!n) return null;
  const value = Math.round(beat / n * 100);
  const label = value >= 75 ? 'ALT' : value <= 25 ? 'BTC' : 'MIX';
  const text = label === 'ALT' ? 'ALT SEASON [' + value + ']' : label === 'BTC' ? 'BTC SEASON [' + value + ']' : 'SEASON NETRAL [' + value + ']';
  return { value: value, label: label, text: text, window: winLabel, n: n, btc: btcPct, source: source, ts: Date.now() };
}

  async function fetchCgSeason(period) {
  const field = period === '90d' ? 'price_change_percentage_90d_in_currency' : 'price_change_percentage_30d_in_currency';
  const url = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&price_change_percentage=' + period + '&sparkline=false';
  const j = await fetchJSON(url, { timeout: 9000 });
  if (!Array.isArray(j) || !j.length) return null;
  const entries = [];
  let btc = null;
  for (let i = 0; i < j.length; i++) {
    const c = j[i];
    const sym = String(c.symbol || '').toUpperCase();
    let pct = c[field];
    if (pct == null && period === '90d' && c.price_change_percentage_30d_in_currency != null) pct = c.price_change_percentage_30d_in_currency;
    pct = pct != null ? +pct : null;
    if (sym === 'BTC') { btc = pct; continue; }
    entries.push({ sym: sym, pct: pct });
  }
  if (btc == null) return null;
  return computeSeason(entries, btc, period === '90d' ? '90 hari' : '30 hari', 'CoinGecko');
}

  async function fetchPaprikaSeason() {
  const j = await fetchJSON('https://api.coinpaprika.com/v1/tickers?quotes=USD', { timeout: 10000 });
  if (!Array.isArray(j)) return null;
  const top = j.filter(t => t && t.rank > 0 && t.rank <= 50 && t.quotes && t.quotes.USD).sort((a, b) => a.rank - b.rank);
  let btc = null;
  const entries = [];
  for (let i = 0; i < top.length; i++) {
    const t = top[i];
    const sym = String(t.symbol || '').toUpperCase();
    const pct = t.quotes.USD.percent_change_7d;
    if (sym === 'BTC') { btc = pct != null ? +pct : null; continue; }
    entries.push({ sym: sym, pct: pct != null ? +pct : null });
  }
  if (btc == null) return null;
  return computeSeason(entries, btc, '7 hari', 'CoinPaprika');
}

  async function loadSeason(force) {
  if (seasonBusy) return;
  const cached = lsGet('mb_season_v1', null);
  const now = Date.now();
  if (cached && cached.text && Number.isFinite(cached.ts)) {
    seasonApplyUI(cached);
    if (!force && now - cached.ts < 6 * 3600 * 1000) return;
  }
  seasonBusy = true;
  try {
    let s = null;
    try { s = await fetchCgSeason('90d'); } catch (e) { s = null; }
    if (!s) { try { s = await fetchCgSeason('30d'); } catch (e2) { s = null; } }
    if (!s) { try { s = await fetchPaprikaSeason(); } catch (e3) { s = null; } }
    if (s) {
      s.ts = Date.now();
      lsSet('mb_season_v1', s);
      seasonApplyUI(s);
    } else if (!cached) {
      seasonBadgeEl.textContent = 'SEASON —';
    }
  } finally {
    seasonBusy = false;
    if (seasonRetryTimer) clearTimeout(seasonRetryTimer);
    seasonRetryTimer = setTimeout(function () { seasonRetryTimer = null; loadSeason(false); }, 10 * 60 * 1000);
  }
}

  async function wbFetch(ind) {
  try {
    const url = 'https://api.worldbank.org/v2/country/USA;EMU;CHN;JPN;GBR;IDN;IND;KOR/indicator/' + ind + '?format=json&per_page=300&date=2015:2026';
    const j = await fetchJSON(url, { timeout: 8000 });
    if (!Array.isArray(j) || !Array.isArray(j[1])) return null;
    const map = {};
    for (let i = 0; i < j[1].length; i++) {
      const row = j[1][i];
      if (!row || row.value == null) continue;
      const code = String(row.countryiso3code || '').toUpperCase();
      const yr = +row.date || 0;
      if (!map[code] || yr > map[code].year) map[code] = { value: +row.value, year: yr };
    }
    return Object.keys(map).length ? map : null;
  } catch (e) { return null; }
}

  async function fetchFxRates() {
  try {
    const j = await fetchJSON('https://api.frankfurter.dev/v1/latest?base=USD', { timeout: 8000 });
    return j && j.rates ? j.rates : null;
  } catch (e) { return null; }
}

  function macroFmtGdp(v) { return v == null ? '—' : fmtCompact(v, '$'); }

  function macroFmtInfl(v) { return v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(2) + '%'; }

  function macroFmtUnemp(v) { return v == null ? '—' : v.toFixed(1) + '%'; }

  function macroFmtRate(v, cur) {
  if (v == null) return '—';
  if (cur === 'USD') return '1.00';
  return fmtPrice(v, v >= 100 ? 0 : v >= 10 ? 2 : 4);
}

  function buildMacroTable() {
  macroPanelEl.textContent = '';
  for (const k in macroRowEls) delete macroRowEls[k];
  const skeleton = !state.macroSource;
  const head = h('div', 'macro-head');
  head.appendChild(h('span', '', 'MAKRO GLOBAL'));
  head.appendChild(h('span', 'macro-src', skeleton ? 'World Bank · Frankfurter · server.py' : state.macroSource));
  macroPanelEl.appendChild(head);
  const scroll = h('div', 'macro-scroll');
  const table = h('table', 'macro-table');
  const cg = document.createElement('colgroup');
  const c0 = document.createElement('col'); c0.className = 'c-country'; cg.appendChild(c0);
  for (let i = 0; i < 4; i++) { const cc = document.createElement('col'); cc.style.width = '19%'; cg.appendChild(cc); }
  table.appendChild(cg);
  const thead = document.createElement('thead');
  const trh = document.createElement('tr');
  ['Negara', 'GDP', 'Inflasi', 'Pengangguran', 'Kurs/USD'].forEach(function (t) { trh.appendChild(h('th', '', t)); });
  thead.appendChild(trh);
  table.appendChild(thead);
  const tb = h('tbody');
  const rows = state.macroRows || MACRO_COUNTRIES.map(mc => ({ code: mc.code, gdp: null, gdpYear: null, infl: null, unemp: null, rate: null }));
  for (let i = 0; i < MACRO_COUNTRIES.length; i++) {
    const mc = MACRO_COUNTRIES[i];
    let r = null;
    for (let k = 0; k < rows.length; k++) if (rows[k] && rows[k].code === mc.code) { r = rows[k]; break; }
    if (!r) r = { code: mc.code, gdp: null, gdpYear: null, infl: null, unemp: null, rate: null };
    const open = state.macroOpenKey === mc.code;
    const tr = h('tr', 'macro-row' + (mc.code === 'IDN' ? ' idn' : '') + (open ? ' open' : ''));
    const td0 = h('td');
    td0.appendChild(h('span', 'macro-caret', '▶'));
    td0.appendChild(document.createTextNode(mc.code));
    td0.appendChild(h('span', 'macro-year', r.gdpYear ? 'GDP ' + r.gdpYear : 'GDP —'));
    tr.appendChild(td0);
    tr.appendChild(h('td', '', macroFmtGdp(r.gdp)));
    tr.appendChild(h('td', '', macroFmtInfl(r.infl)));
    tr.appendChild(h('td', '', macroFmtUnemp(r.unemp)));
    tr.appendChild(h('td', '', macroFmtRate(r.rate, mc.cur)));
    const det = h('tr', 'macro-detail');
    const td = h('td'); td.colSpan = 5;
    if (skeleton) {
      td.textContent = mc.name + ' (' + mc.code + ', ' + mc.cur + ') — data makro belum dapat dimuat. Jalankan server.py atau periksa koneksi ke World Bank / Frankfurter, lalu tekan "Coba lagi".';
    } else {
      const parts = [
        ['Negara', mc.name + ' (' + mc.code + ')'],
        ['GDP', macroFmtGdp(r.gdp) + (r.gdpYear ? ' (' + r.gdpYear + ')' : '')],
        ['Inflasi', macroFmtInfl(r.infl)],
        ['Pengangguran', macroFmtUnemp(r.unemp)],
        ['Kurs', r.rate == null ? '—' : '1 USD = ' + macroFmtRate(r.rate, mc.cur) + ' ' + mc.cur],
        ['Sumber', state.macroSource],
      ];
      parts.forEach(function (p, idx) {
        if (idx) td.appendChild(document.createTextNode(' · '));
        td.appendChild(document.createTextNode(p[0] + ': '));
        td.appendChild(h('b', '', p[1]));
      });
    }
    det.appendChild(td);
    det.hidden = !open;
    tb.appendChild(tr);
    tb.appendChild(det);
    macroRowEls[mc.code] = { row: tr, detail: det };
    (function (code) { tr.addEventListener('click', function () { toggleMacro(code); }); })(mc.code);
  }
  table.appendChild(tb);
  scroll.appendChild(table);
  macroPanelEl.appendChild(scroll);
  const note = h('div', 'macro-note' + (skeleton ? ' skel' : ''));
  note.appendChild(h('span', '', skeleton ? 'Data makro dimuat dari server.py' : 'Klik baris untuk detail · sumber: ' + state.macroSource));
  const btn = h('button', 'btn', skeleton ? 'Coba lagi' : 'Muat ulang');
  btn.type = 'button';
  btn.addEventListener('click', function () { loadMacro(); });
  note.appendChild(btn);
  macroPanelEl.appendChild(note);
}

  function toggleMacro(code, forceOpen) {
  const entry = macroRowEls[code];
  if (!entry) return;
  const willOpen = forceOpen === true ? true : !(state.macroOpenKey === code);
  if (state.macroOpenKey && state.macroOpenKey !== code) {
    const prev = macroRowEls[state.macroOpenKey];
    if (prev) { prev.row.classList.remove('open'); prev.detail.hidden = true; }
  }
  if (willOpen) { state.macroOpenKey = code; entry.row.classList.add('open'); entry.detail.hidden = false; }
  else { state.macroOpenKey = null; entry.row.classList.remove('open'); entry.detail.hidden = true; }
}

  function highlightMacro() {
  try {
    macroPanelEl.classList.remove('expand');
    void macroPanelEl.offsetWidth;
    macroPanelEl.classList.add('expand');
    setTimeout(function () { try { macroPanelEl.classList.remove('expand'); } catch (e) { /* noop */ } }, 1300);
    toggleMacro('IDN', true);
  } catch (e) { /* noop */ }
}

  async function loadMacro() {
  if (macroBusy) return;
  macroBusy = true;
  try {
    let rows = null, source = '';
    try {
      const j = await fetchJSON(API_BASE + '/api/macro', { timeout: 7000 });
      const arr = Array.isArray(j) ? j : (j && Array.isArray(j.countries) ? j.countries : (j && Array.isArray(j.data) ? j.data : null));
      if (arr && arr.length) {
        rows = MACRO_COUNTRIES.map(function (mc) {
          let r = null;
          for (let i = 0; i < arr.length; i++) {
            const x = arr[i] || {};
            const code = String(x.code || x.iso || x.iso3 || x.country || '').toUpperCase();
            if (code === mc.code || code.indexOf(mc.code) === 0) { r = x; break; }
          }
          if (!r) return { code: mc.code, gdp: null, gdpYear: null, infl: null, unemp: null, rate: null };
          const num = function (v) { return v == null || !Number.isFinite(+v) ? null : +v; };
          return {
            code: mc.code,
            gdp: num(r.gdp != null ? r.gdp : r.gdp_usd),
            gdpYear: r.gdp_year || r.year || null,
            infl: num(r.inflation != null ? r.inflation : r.inflasi),
            unemp: num(r.unemployment != null ? r.unemployment : r.pengangguran),
            rate: num(r.rate != null ? r.rate : r.kurs),
          };
        });
        source = 'server.py';
      }
    } catch (e) { rows = null; }
    if (!rows) {
      const res = await Promise.all([wbFetch('NY.GDP.MKTP.CD'), wbFetch('FP.CPI.TOTL.ZG'), wbFetch('SL.UEM.TOTL.ZS'), fetchFxRates()]);
      const gdp = res[0], infl = res[1], unemp = res[2], fx = res[3];
      if (gdp || infl || unemp) {
        rows = MACRO_COUNTRIES.map(function (mc) {
          return {
            code: mc.code,
            gdp: gdp && gdp[mc.code] ? gdp[mc.code].value : null,
            gdpYear: gdp && gdp[mc.code] ? gdp[mc.code].year : null,
            infl: infl && infl[mc.code] ? infl[mc.code].value : null,
            unemp: unemp && unemp[mc.code] ? unemp[mc.code].value : null,
            rate: fx ? (mc.cur === 'USD' ? 1 : (fx[mc.cur] != null ? +fx[mc.cur] : null)) : null,
          };
        });
        source = 'World Bank' + (fx ? ' + Frankfurter' : '');
      }
    }
    state.macroRows = rows || MACRO_COUNTRIES.map(mc => ({ code: mc.code, gdp: null, gdpYear: null, infl: null, unemp: null, rate: null }));
    state.macroSource = source || '';
    buildMacroTable();
  } catch (e) {
    state.macroRows = MACRO_COUNTRIES.map(mc => ({ code: mc.code, gdp: null, gdpYear: null, infl: null, unemp: null, rate: null }));
    state.macroSource = '';
    try { buildMacroTable(); } catch (e2) { /* noop */ }
  } finally { macroBusy = false; }
}

  function buildMarketView() {
  viewMarketEl.textContent = '';
  const bar = h('div', 'market-toolbar');
  bar.appendChild(h('span', 'mt-title', 'TOP 50 KOIN · MARKET CAP'));
  bar.appendChild(h('span', 'spacer'));
  mktSourceEl = h('span', 'mkt-tag', '—');
  bar.appendChild(mktSourceEl);
  mktUpdatedEl = h('span', 'mkt-tag', '—');
  bar.appendChild(mktUpdatedEl);
  const refreshBtn = h('button', 'btn', 'Muat ulang');
  refreshBtn.type = 'button';
  refreshBtn.addEventListener('click', function () { loadMarket(true); });
  bar.appendChild(refreshBtn);
  viewMarketEl.appendChild(bar);
  mktErrEl = h('div', 'mkt-err');
  mktErrEl.hidden = true;
  mktErrTxt = h('span', '', '');
  mktErrEl.appendChild(mktErrTxt);
  const errBtn = h('button', 'btn', 'Coba lagi');
  errBtn.type = 'button';
  errBtn.addEventListener('click', function () { loadMarket(true); });
  mktErrEl.appendChild(errBtn);
  viewMarketEl.appendChild(mktErrEl);
  const scroll = h('div', 'market-scroll');
  const table = document.createElement('table');
  table.id = 'market-table';
  const cg = document.createElement('colgroup');
  const widths = ['4.5%', '22%', '13%', '7.5%', '8%', '7.5%', '11.5%', '12%', '14%'];
  for (let i = 0; i < widths.length; i++) { const cc = document.createElement('col'); cc.style.width = widths[i]; cg.appendChild(cc); }
  table.appendChild(cg);
  const thead = document.createElement('thead');
  const trh = document.createElement('tr');
  for (const col of MARKET_COLS) {
    const th = h('th', col.sortable ? 'sortable' : '');
    th.appendChild(document.createTextNode(col.label));
    const ar = h('span', 'arrow', '');
    th.appendChild(ar);
    if (col.sortable) {
      th.title = 'Klik untuk mengurutkan';
      (function (key) { th.addEventListener('click', function () { setMarketSort(key); }); })(col.key);
      sortHeads[col.key] = { th: th, arrow: ar };
    }
    trh.appendChild(th);
  }
  thead.appendChild(trh);
  table.appendChild(thead);
  mktTbody = document.createElement('tbody');
  table.appendChild(mktTbody);
  scroll.appendChild(table);
  viewMarketEl.appendChild(scroll);
}

  function setMarketSort(key) {
  if (state.marketSort.key === key) state.marketSort.dir = -state.marketSort.dir;
  else { state.marketSort.key = key; state.marketSort.dir = key === 'rank' ? 1 : -1; }
  renderMarket();
}

  function marketSortVal(row, key) {
  const v = row[key];
  if (key === 'rank') return v != null && Number.isFinite(+v) ? +v : 1e9;
  return v != null && Number.isFinite(+v) ? +v : -Infinity;
}

  function drawSparkOn(cv, data) {
  const dpr = window.devicePixelRatio || 1;
  const W = 66, H = 18;
  const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const pts = [];
  for (let i = 0; i < data.length; i++) { const v = +data[i]; if (Number.isFinite(v)) pts.push(v); }
  if (pts.length < 2) return;
  const step = Math.max(1, Math.floor(pts.length / 40));
  const samp = [];
  for (let i = 0; i < pts.length; i += step) samp.push(pts[i]);
  if (samp[samp.length - 1] !== pts[pts.length - 1]) samp.push(pts[pts.length - 1]);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < samp.length; i++) { if (samp[i] < lo) lo = samp[i]; if (samp[i] > hi) hi = samp[i]; }
  if (!(hi > lo)) hi = lo + 1;
  const col = samp[samp.length - 1] >= samp[0] ? COL['--data-up'] : COL['--data-down'];
  const px = function (i) { return 1 + (i / (samp.length - 1)) * (W - 2); };
  const py = function (v) { return H - 2 - ((v - lo) / (hi - lo)) * (H - 4); };
  ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < samp.length; i++) { const x = px(i), y = py(samp[i]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(px(samp.length - 1), py(samp[samp.length - 1]), 1.6, 0, Math.PI * 2); ctx.fill();
}

  function priceDecimals(p) { return p < 0.01 ? 8 : p < 1 ? 6 : p < 100 ? 4 : 2; }

  function renderMarket() {
  if (!mktTbody) return;
  const sort = state.marketSort;
  for (const k in sortHeads) {
    const on = k === sort.key;
    sortHeads[k].th.classList.toggle('sorted', on);
    sortHeads[k].arrow.textContent = on ? (sort.dir > 0 ? '▲' : '▼') : '';
  }
  const rows = state.marketRows.slice().sort(function (a, b) {
    const va = marketSortVal(a, sort.key), vb = marketSortVal(b, sort.key);
    if (va === vb) return (a.rank || 0) - (b.rank || 0);
    return (va < vb ? -1 : 1) * sort.dir;
  });
  mktTbody.textContent = '';
  const frag = document.createDocumentFragment();
  const list = rows.length ? rows : Array.from({ length: 50 }, function (_, i) { return { rank: i + 1, sym: '—', name: 'Data belum tersedia', img: '', price: null, chg1: null, chg24: null, chg7: null, vol: null, mcap: null, spark: null, placeholder: true }; });
  for (let idx = 0; idx < list.length; idx++) {
    const r = list[idx];
    const tr = document.createElement('tr');
    if (!r.placeholder) {
      tr.title = 'Klik untuk membuka chart ' + r.sym + '/USDT';
      (function (sym) { tr.addEventListener('click', function () { switchCoin(sym); setCenterTab('chart'); }); })(r.sym);
    } else {
      tr.style.cursor = 'default';
    }
    tr.appendChild(h('td', '', r.rank != null ? String(r.rank) : '—'));
    const tdCoin = h('td', 'mkt-coin-cell');
    const wrap = h('div', 'mkt-coin');
    if (r.img) {
      const img = document.createElement('img');
      img.loading = 'lazy'; img.alt = ''; img.src = r.img;
      img.addEventListener('error', function () { img.style.visibility = 'hidden'; });
      wrap.appendChild(img);
    }
    wrap.appendChild(h('span', 'sym', r.sym || '—'));
    wrap.appendChild(h('span', 'nm', r.name || ''));
    tdCoin.appendChild(wrap);
    tr.appendChild(tdCoin);
    tr.appendChild(h('td', '', r.price != null && Number.isFinite(r.price) ? '$' + fmtPrice(r.price, priceDecimals(r.price)) : '—'));
    tr.appendChild(h('td', dirClass(r.chg1), fmtPct(r.chg1)));
    tr.appendChild(h('td', dirClass(r.chg24), fmtPct(r.chg24)));
    tr.appendChild(h('td', dirClass(r.chg7), fmtPct(r.chg7)));
    tr.appendChild(h('td', '', fmtCompact(r.vol)));
    tr.appendChild(h('td', '', fmtCompact(r.mcap)));
    const tdSp = document.createElement('td');
    if (r.spark && r.spark.length > 1) {
      const cv = document.createElement('canvas');
      cv.className = 'mkt-spark'; cv.width = 66; cv.height = 18;
      tdSp.appendChild(cv);
      drawSparkOn(cv, r.spark);
    } else {
      const sp = h('span', 'flat', '—');
      tdSp.appendChild(sp);
    }
    tr.appendChild(tdSp);
    frag.appendChild(tr);
  }
  mktTbody.appendChild(frag);
  if (state.leftPanel === 'market') { try { renderMarketRail(); } catch (e) { /* noop */ } }
}

  function updateMarketMeta() {
  if (!mktSourceEl) return;
  const s = state.marketSource;
  mktSourceEl.textContent = (s || '—') + (state.marketCache ? ' · CACHE' : '');
  mktSourceEl.classList.toggle('warn', !!state.marketCache || s === 'CoinPaprika');
  mktUpdatedEl.textContent = state.marketTs ? 'Diperbarui ' + fmtClock(state.marketTs / 1000) : 'Belum ada data';
  if (state.marketErr) { mktErrTxt.textContent = state.marketErr; mktErrEl.hidden = false; }
  else mktErrEl.hidden = true;
}

  function numOrNull(v) { return v != null && Number.isFinite(+v) ? +v : null; }

  function registerMarketCoins(rows) {
  if (!Array.isArray(rows)) return;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r || !r.sym) continue;
    const prev = coinMeta[r.sym] || {};
    coinMeta[r.sym] = { cg: r.cg || prev.cg || null, name: r.name || prev.name || r.sym, price: r.price != null ? r.price : prev.price };
  }
}

  function mapCgMarket(j) {
  const rows = [];
  if (!Array.isArray(j)) return rows;
  for (let i = 0; i < j.length; i++) {
    const c = j[i];
    if (!c) continue;
    const sym = String(c.symbol || '').toUpperCase();
    if (!sym) continue;
    const spark = c.sparkline_in_7d && Array.isArray(c.sparkline_in_7d.price) ? c.sparkline_in_7d.price : null;
    rows.push({
      rank: c.market_cap_rank != null ? +c.market_cap_rank : i + 1,
      sym: sym, name: c.name || sym, img: c.image || '',
      price: numOrNull(c.current_price),
      chg1: numOrNull(c.price_change_percentage_1h_in_currency),
      chg24: numOrNull(c.price_change_percentage_24h_in_currency),
      chg7: numOrNull(c.price_change_percentage_7d_in_currency),
      vol: numOrNull(c.total_volume), mcap: numOrNull(c.market_cap),
      spark: spark, cg: c.id || null,
    });
  }
  return rows.slice(0, 50);
}

  function mapPaprika(j) {
  const rows = [];
  if (!Array.isArray(j)) return rows;
  const top = j.filter(function (t) { return t && t.rank > 0 && t.quotes && t.quotes.USD; }).sort(function (a, b) { return a.rank - b.rank; }).slice(0, 50);
  for (let i = 0; i < top.length; i++) {
    const t = top[i], q = t.quotes.USD;
    const sym = String(t.symbol || '').toUpperCase();
    if (!sym) continue;
    rows.push({
      rank: +t.rank, sym: sym, name: t.name || sym, img: t.id ? 'https://static.coinpaprika.com/coin/' + t.id + '/logo.png' : '',
      price: numOrNull(q.price), chg1: numOrNull(q.percent_change_1h), chg24: numOrNull(q.percent_change_24h), chg7: numOrNull(q.percent_change_7d),
      vol: numOrNull(q.volume_24h), mcap: numOrNull(q.market_cap), spark: null, cg: null,
    });
  }
  return rows;
}

  async function loadMarket(force) {
  if (state.marketLoading) return;
  state.marketLoading = true;
  const now = Date.now();
  let cache = lsGet(MARKET_KEY, null);
  if (!cache || !Array.isArray(cache.rows) || !cache.rows.length) cache = null;
  if (!force && cache && now - cache.ts < MARKET_TTL) {
    state.marketRows = cache.rows; state.marketSource = cache.source || 'CoinGecko'; state.marketTs = cache.ts;
    state.marketCache = true; state.marketErr = '';
    registerMarketCoins(cache.rows);
    state.marketLoading = false;
    updateMarketMeta(); renderMarket();
    return;
  }
  if (!state.marketRows.length && cache) {
    state.marketRows = cache.rows; state.marketSource = cache.source || 'CoinGecko'; state.marketTs = cache.ts; state.marketCache = true;
    registerMarketCoins(cache.rows);
    updateMarketMeta(); renderMarket();
  }
  try {
    let rows = [], src = '', cacheTag = false, errMsg = '';
    try {
      const j = await fetchJSON('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&price_change_percentage=1h,24h,7d&sparkline=true', { timeout: 10000 });
      rows = mapCgMarket(j);
      if (rows.length) src = 'CoinGecko'; else errMsg = 'Respons CoinGecko kosong.';
    } catch (e) {
      errMsg = e && e.status === 429 ? 'CoinGecko membatasi laju permintaan (HTTP 429).' : 'CoinGecko gagal dimuat (' + ((e && e.message) || 'jaringan') + ').';
    }
    let usedTs = Date.now(), save = false;
    if (rows.length) {
      save = true;
    } else if (cache && cache.rows && cache.rows.length) {
      rows = cache.rows; src = cache.source || 'CoinGecko'; cacheTag = true; usedTs = cache.ts;
      errMsg = (errMsg ? errMsg + ' ' : '') + 'Menampilkan cache sebelumnya.';
    } else {
      try {
        const p = await fetchJSON('https://api.coinpaprika.com/v1/tickers?quotes=USD', { timeout: 10000 });
        const pr = mapPaprika(p);
        if (pr.length) {
          rows = pr; src = 'CoinPaprika'; cacheTag = true; save = true;
          errMsg = (errMsg ? errMsg + ' ' : '') + 'Sumber fallback: CoinPaprika (sparkline 7 hari tidak tersedia).';
        }
      } catch (e2) { /* tetap kosong */ }
    }
    if (rows.length) {
      state.marketRows = rows; state.marketSource = src; state.marketCache = cacheTag;
      state.marketTs = usedTs; state.marketErr = errMsg;
      registerMarketCoins(rows);
      if (save) { try { lsSet(MARKET_KEY, { ts: usedTs, rows: rows, source: src }); } catch (e3) { /* kuota penuh */ } }
    } else if (cache && cache.rows && cache.rows.length) {
      state.marketRows = cache.rows; state.marketSource = cache.source || 'CoinGecko'; state.marketTs = cache.ts;
      state.marketCache = true; state.marketErr = errMsg || 'Semua sumber data pasar gagal dimuat.';
      registerMarketCoins(cache.rows);
    } else {
      state.marketRows = []; state.marketSource = ''; state.marketCache = false; state.marketTs = 0;
      state.marketErr = (errMsg || 'Gagal memuat data pasar.') + ' Tekan "Coba lagi" untuk mengulang.';
    }
  } catch (e) {
    if (!state.marketRows.length) state.marketErr = 'Gagal memuat data pasar: ' + ((e && e.message) || 'jaringan') + '. Tekan "Coba lagi".';
  } finally {
    state.marketLoading = false;
    updateMarketMeta();
    renderMarket();
  }
}

  function paletteCommands(q) {
  const query = String(q || '').trim().toLowerCase();
  const out = [];
  if (query === 'news' || query.indexOf('news ') === 0) {
    const sub = query.slice(4).trim();
    for (const p of NEWS_PRESETS) {
      if (!sub || p.q.indexOf(sub) === 0 || p.label.toLowerCase().indexOf(sub) >= 0) {
        out.push({ label: p.label, hint: 'NEWS', run: function () { setNewsFilter(p.cat, p.asset); } });
      }
    }
    if (!out.length) out.push({ label: 'news ' + sub + ' — tidak dikenal (coba: btc, eth, alt, crypto, macro, indonesia, global, all)', hint: 'NEWS', run: function () { /* tidak ada aksi */ } });
    return out;
  }
  if (query === 'tf' || query.indexOf('tf ') === 0) {
    const sub = query.slice(2).trim();
    for (const t of TFS) {
      if (!sub || t.label.toLowerCase().indexOf(sub) === 0) {
        (function (label) {
          out.push({ label: 'tf ' + label + ' — ganti timeframe ke ' + label, hint: 'TF', run: function () { setCenterTab('chart'); setTF(label); } });
        })(t.label);
      }
    }
    return out;
  }
  const syms = {};
  for (const k in BASE_COINS) syms[k] = BASE_COINS[k];
  for (const k in coinMeta) if (!syms[k]) syms[k] = { sym: k, name: coinMeta[k].name || k };
  const coins = [];
  for (const s of Object.keys(syms)) {
    const hay = (s + ' ' + String(syms[s].name || '')).toLowerCase();
    if (!query || hay.indexOf(query) >= 0) coins.push(s);
  }
  coins.sort(function (a, b) {
    const qa = query ? a.toLowerCase().indexOf(query) : -1, qb = query ? b.toLowerCase().indexOf(query) : -1;
    const ra = qa === 0 ? 0 : qa > 0 ? 1 : 2, rb = qb === 0 ? 0 : qb > 0 ? 1 : 2;
    if (ra !== rb) return ra - rb;
    return a < b ? -1 : a > b ? 1 : 0;
  });
  for (const s of coins.slice(0, 10)) {
    (function (sym) {
      const c = getCoin(sym);
      out.push({ label: 'Pindah ke ' + sym + '/USDT — ' + c.name, hint: 'CHART · ' + sym, run: function () { setCenterTab('chart'); switchCoin(sym); } });
    })(s);
  }
  const cmds = [
    { keys: ['chart'], label: 'Buka view CHART', hint: 'TAB', run: function () { setCenterTab('chart'); } },
    { keys: ['market', 'mkt', 'top'], label: 'Buka view MARKET — Top 50 koin', hint: 'TAB', run: function () { setCenterTab('market'); } },
    { keys: ['season'], label: 'Buka view SEASON (Pro)', hint: 'TAB', run: function () { setCenterTab('season'); } },
    { keys: ['search', 'cari', 'symbol', 'simbol'], label: 'Cari simbol — buka pencarian simbol + watchlist', hint: 'CARI', run: function () { openSymbolSearch(); } },
    { keys: ['alert', 'alerts'], label: 'Buka modal alert harga', hint: 'ALERT', run: function () { openAlertModal(); } },
    { keys: ['paper', 'simulasi'], label: 'Tampilkan/sembunyikan panel paper trading (simulasi)', hint: 'PAPER', run: function () { togglePaper(); } },
    { keys: ['indikator', 'indicator', 'cind'], label: 'Kelola indikator kustom (INPUTS/STYLE/VISIBILITY)', hint: 'INDIKATOR', run: function () { openIndicatorManager(); } },
    { keys: ['all', 'histori', 'history'], label: 'Muat seluruh riwayat harga (ALL, maks 20.000 candle)', hint: 'DATA', run: function () { setCenterTab('chart'); loadAllHistory(); } },
    { keys: ['fs', 'fullscreen', 'layar'], label: state.fullscreen ? 'Keluar dari layar penuh chart' : 'Layar penuh chart (fullscreen)', hint: 'VIEW', run: function () { setCenterTab('chart'); setFullscreen(!state.fullscreen); } },
    { keys: ['tf', 'timeframe'], label: 'Ganti timeframe — tf 1m / 5m / 15m / 1H / 4H / 1D / 1W', hint: 'TF', keepOpen: true, run: function () { paletteInputEl.value = 'tf '; paletteSel = 0; updatePalette(); } },
    { keys: ['news', 'berita'], label: 'Filter berita — news btc / eth / alt / macro / indonesia', hint: 'NEWS', keepOpen: true, run: function () { paletteInputEl.value = 'news '; paletteSel = 0; updatePalette(); } },
    { keys: ['macro', 'makro'], label: 'Sorot matriks makro (fokus IDN)', hint: 'PANEL', run: function () { highlightMacro(); } },
    { keys: ['clear', 'reset', 'bersihkan'], label: 'Clear — bersihkan feed berita, reset filter & indikator', hint: 'RESET', run: function () { clearAll(); } },
  ];
  for (const cm of cmds) {
    let hit = !query;
    for (const k of cm.keys) { if (k.indexOf(query) === 0 || query.indexOf(k) === 0) { hit = true; break; } }
    if (hit) out.push({ label: cm.label, hint: cm.hint, keepOpen: !!cm.keepOpen, run: cm.run });
  }
  return out;
}

  function markPaletteSel() {
  const kids = paletteResultsEl.children;
  for (let i = 0; i < kids.length; i++) kids[i].classList.toggle('sel', i === paletteSel);
  const sel = kids[paletteSel];
  if (sel && sel.scrollIntoView) { try { sel.scrollIntoView({ block: 'nearest' }); } catch (e) { /* noop */ } }
}

  function updatePalette() {
  paletteItems = paletteCommands(paletteInputEl.value || '');
  if (paletteSel >= paletteItems.length) paletteSel = 0;
  if (paletteSel < 0) paletteSel = paletteItems.length - 1;
  paletteResultsEl.textContent = '';
  if (!paletteItems.length) {
    paletteResultsEl.appendChild(h('div', 'palette-empty', 'Tidak ada perintah yang cocok. Coba: btc, eth, sol, tf 15m, news btc, market, macro, clear.'));
    return;
  }
  const frag = document.createDocumentFragment();
  for (let i = 0; i < paletteItems.length; i++) {
    const it = paletteItems[i];
    const row = h('div', 'palette-item' + (i === paletteSel ? ' sel' : ''));
    row.appendChild(h('span', 'pi-label', it.label));
    row.appendChild(h('span', 'pi-hint', it.hint));
    (function (idx) {
      row.addEventListener('mouseenter', function () { if (paletteSel !== idx) { paletteSel = idx; markPaletteSel(); } });
      row.addEventListener('click', function () { runPaletteItem(idx); });
    })(i);
    frag.appendChild(row);
  }
  paletteResultsEl.appendChild(frag);
  markPaletteSel();
}

  function openPalette() {
  paletteOpen = true;
  paletteEl.hidden = false;
  paletteInputEl.value = '';
  paletteSel = 0;
  updatePalette();
  setTimeout(function () { try { paletteInputEl.focus(); } catch (e) { /* noop */ } }, 0);
}

  function closePalette() {
  if (!paletteOpen) return;
  paletteOpen = false;
  paletteEl.hidden = true;
  try { paletteInputEl.blur(); } catch (e) { /* noop */ }
}

  function runPaletteItem(idx) {
  const it = paletteItems[idx];
  if (!it) return;
  if (!it.keepOpen) closePalette();
  try { it.run(); } catch (e) { console.warn('palette run', e); }
}

  function clearAll() {
  state.newsAll.length = 0;
  newsSeen.clear();
  state.newsCat = 'ALL'; state.newsAsset = 'ALL';
  syncNewsFilterUI();
  renderNews();
  for (const k of IND_KEYS) state.ind[k] = false;
  saveInd(); syncChartControls(); rebuildIndicators();
  cinds = []; saveCinds(); renderCinds();
  if (state.fullscreen) setFullscreen(false);
  setBanner('Feed berita, filter, dan indikator telah dibersihkan.');
}

/* =====================================================================
   v3 — TOAST, PENCARIAN SIMBOL + WATCHLIST, ALERT, PAPER TRADING
   ===================================================================== */
  function toast(title, body, warn) {
  try {
    if (!toastHostEl) return;
    const el = h('div', 'toast' + (warn ? ' warn' : ''));
    el.appendChild(h('div', 't-title', title));
    if (body) el.appendChild(h('div', 't-body', body));
    toastHostEl.appendChild(el);
    while (toastHostEl.children.length > 4 && toastHostEl.firstChild) toastHostEl.removeChild(toastHostEl.firstChild);
    setTimeout(function () { try { if (el.parentNode) el.parentNode.removeChild(el); } catch (e) { /* noop */ } }, 4600);
  } catch (e) { /* noop */ }
}

  function wlKey(it) { return it.e + '|' + it.s + '|' + it.c; }

  function loadWatchlist() {
  watchlist = [];
  try { const raw = lsGet(WL_KEY, []); if (Array.isArray(raw)) for (const it of raw) if (it && it.s && it.e && it.c) watchlist.push(it); } catch (e) { watchlist = []; }
}

  function wlIndex(it) { const k = wlKey(it); for (let i = 0; i < watchlist.length; i++) if (wlKey(watchlist[i]) === k) return i; return -1; }

  function saveWatchlist() {
  lsSet(WL_KEY, watchlist.slice(0, WL_MAX));
  try { if (state.leftPanel === 'watchlist') renderWatchlistPanel(); } catch (e) { /* noop */ }
}

  function symParseBinance(j, futures) {
  const out = [];
  if (!j || !Array.isArray(j.symbols)) return out;
  for (const it of j.symbols) {
    if (!it || !it.symbol || it.status !== 'TRADING') continue;
    const q = String(it.quoteAsset || '').toUpperCase(), b = String(it.baseAsset || '').toUpperCase();
    if (!SYM_QUOTE_OK[q] || !b) continue;
    if (futures && it.contractType && it.contractType !== 'PERPETUAL') continue;
    out.push({ s: String(it.symbol).toUpperCase(), b: b, q: q, n: (coinMeta[b] && coinMeta[b].name) || b, e: 'BINANCE', c: futures ? 'FUTURES' : 'SPOT' });
  }
  return out;
}

  function symParseBybit(j, futures) {
  const out = [];
  const list = j && j.result && Array.isArray(j.result.list) ? j.result.list : [];
  for (const it of list) {
    if (!it || !it.symbol || String(it.status || '').toLowerCase() !== 'trading') continue;
    const q = String(it.quoteCoin || '').toUpperCase(), b = String(it.baseCoin || '').toUpperCase();
    if (!SYM_QUOTE_OK[q] || !b) continue;
    out.push({ s: String(it.symbol).toUpperCase(), b: b, q: q, n: (coinMeta[b] && coinMeta[b].name) || b, e: 'BYBIT', c: futures ? 'FUTURES' : 'SPOT' });
  }
  return out;
}

  function symParseOkx(j, swap) {
  const out = [];
  const list = j && Array.isArray(j.data) ? j.data : [];
  for (const it of list) {
    if (!it || !it.instId || String(it.state || '').toLowerCase() !== 'live') continue;
    const parts = String(it.instId).toUpperCase().split('-');
    const b = String(it.baseCcy || parts[0] || '').toUpperCase();
    const q = String(swap ? (it.settleCcy || parts[1] || '') : (it.quoteCcy || parts[1] || '')).toUpperCase();
    if (!b || !SYM_QUOTE_OK[q]) continue;
    out.push({ s: String(it.instId).toUpperCase(), b: b, q: q, n: (coinMeta[b] && coinMeta[b].name) || b, e: 'OKX', c: swap ? 'SWAP' : 'SPOT' });
  }
  return out;
}

  async function loadSymbols(force) {
  if (symLoading) return;
  if (!force) {
    const cache = lsGet(SYM_KEY, null);
    if (cache && cache.ts && (Date.now() - cache.ts) < SYM_TTL && Array.isArray(cache.items) && cache.items.length) {
      symAll = cache.items; symLoaded = true; symErr = '';
      symSrcTxt = 'CACHE ' + fmtClock(cache.ts / 1000);
      renderSymList(); return;
    }
  }
  symLoading = true; symErr = ''; symSrcTxt = '';
  renderSymList();
  const jobs = [
    ['BINANCE SPOT', 'https://api.binance.com/api/v3/exchangeInfo', function (j) { return symParseBinance(j, false); }],
    ['BINANCE FUTURES', 'https://fapi.binance.com/fapi/v1/exchangeInfo', function (j) { return symParseBinance(j, true); }],
    ['BYBIT SPOT', 'https://api.bybit.com/v5/market/instruments-info?category=spot', function (j) { return symParseBybit(j, false); }],
    ['BYBIT FUTURES', 'https://api.bybit.com/v5/market/instruments-info?category=linear', function (j) { return symParseBybit(j, true); }],
    ['OKX SPOT', 'https://www.okx.com/api/v5/public/instruments?instType=SPOT', function (j) { return symParseOkx(j, false); }],
    ['OKX SWAP', 'https://www.okx.com/api/v5/public/instruments?instType=SWAP', function (j) { return symParseOkx(j, true); }],
  ];
  const res = await Promise.all(jobs.map(function (jb) {
    return fetchJSON(jb[1], { timeout: 9000 }).then(function (j) { return { name: jb[0], items: jb[2](j) || [] }; }).catch(function () { return { name: jb[0], items: [], fail: true }; });
  }));
  const seen = new Set(), items = [], okSrc = [];
  for (const r of res) {
    if (!r.fail) okSrc.push(r.name);
    for (const it of r.items) {
      const key = wlKey(it);
      if (seen.has(key)) continue;
      seen.add(key); items.push(it);
    }
  }
  symLoading = false;
  if (items.length) {
    symAll = items; symLoaded = true; symErr = ''; symSrcTxt = okSrc.join(', ');
    lsSet(SYM_KEY, { ts: Date.now(), items: items });
  } else {
    symErr = 'Gagal memuat daftar simbol dari bursa (jaringan/CORS diblokir).';
  }
  if (!symModalEl.hidden) renderSymList();
}

  function symChipRow(host, label, opts, key) {
  host.textContent = '';
  host.appendChild(h('span', 'sc-label', label));
  for (const op of opts) {
    const b = h('button', 'tf-chip' + (symFilter[key] === op ? ' active' : ''), op);
    b.type = 'button';
    b.addEventListener('click', function () { symFilter[key] = op; renderSymChips(); renderSymList(); });
    host.appendChild(b);
  }
}

  function renderSymChips() {
  symChipRow(symCatEl, 'KATEGORI', SYM_CATS, 'cat');
  symChipRow(symExchEl, 'EXCHANGE', SYM_EXCHS, 'exch');
  symChipRow(symQuoteEl, 'QUOTE', SYM_QUOTES, 'quote');
}

  function symScore(it, q) {
  if (!q) return 2;
  const s = it.s.toLowerCase(), b = it.b.toLowerCase(), n = String(it.n || '').toLowerCase();
  if (s === q || b === q) return 0;
  if (s.indexOf(q) === 0 || b.indexOf(q) === 0) return 1;
  if (s.indexOf(q) >= 0 || b.indexOf(q) >= 0 || n.indexOf(q) >= 0) return 2;
  let i = 0;
  for (let k = 0; k < s.length && i < q.length; k++) if (s[k] === q[i]) i++;
  return i === q.length ? 3 : -1;
}

  function symComputeRows() {
  const q = String(symInputEl.value || '').trim().toLowerCase();
  const cat = symFilter.cat, exch = symFilter.exch, quotef = symFilter.quote;
  const wl = [], rest = [];
  for (let i = 0; i < symAll.length; i++) {
    const it = symAll[i];
    if (cat !== 'ALL' && it.c !== cat) continue;
    if (exch !== 'ALL' && it.e !== exch) continue;
    if (quotef !== 'ALL' && it.q !== quotef) continue;
    const sc = symScore(it, q);
    if (sc < 0) continue;
    const rec = { it: it, sc: sc, w: wlIndex(it) >= 0 };
    if (rec.w) wl.push(rec); else rest.push(rec);
  }
  const cmp = function (a, b) {
    if (a.sc !== b.sc) return a.sc - b.sc;
    if (a.it.c !== b.it.c) return a.it.c === 'SPOT' ? -1 : b.it.c === 'SPOT' ? 1 : 0;
    if (a.it.q !== b.it.q) return a.it.q === 'USDT' ? -1 : b.it.q === 'USDT' ? 1 : 0;
    if (a.it.b.length !== b.it.b.length) return a.it.b.length - b.it.b.length;
    return a.it.s < b.it.s ? -1 : a.it.s > b.it.s ? 1 : 0;
  };
  wl.sort(cmp); rest.sort(cmp);
  return wl.concat(rest).slice(0, SYM_MAX_ROWS);
}

  function updateSymStatus() {
  if (symLoading) { symCountEl.textContent = 'MEMUAT…'; symFootEl.textContent = 'Mengambil daftar instrumen dari bursa (cache 24 jam)…'; return; }
  symCountEl.textContent = symRows.length + ' / ' + symAll.length + ' simbol';
  symFootEl.textContent = (symErr ? symErr + ' ' : '') + (symSrcTxt ? 'Sumber: ' + symSrcTxt + ' · ' : '') + 'cache 24 jam · watchlist ' + watchlist.length + '/' + WL_MAX + ' · maks ' + SYM_MAX_ROWS + ' baris';
}

  function markSymSel() {
  for (let i = 0; i < symRowEls.length; i++) symRowEls[i].classList.toggle('sel', i === symSel);
  const sel = symRowEls[symSel];
  if (sel && sel.scrollIntoView) { try { sel.scrollIntoView({ block: 'nearest' }); } catch (e) { /* noop */ } }
}

  function renderSymList() {
  symListEl.textContent = '';
  symRows = []; symRowEls = []; symSel = -1;
  if (symLoading && !symAll.length) {
    symListEl.appendChild(h('div', 'cind-empty', 'Memuat daftar simbol dari Binance, Bybit, dan OKX…'));
    updateSymStatus(); return;
  }
  if (symErr && !symAll.length) {
    const box = h('div', 'cind-empty', symErr + ' ');
    const btn = h('button', 'btn', 'Muat Ulang'); btn.type = 'button';
    btn.addEventListener('click', function () { loadSymbols(true); });
    box.appendChild(btn);
    symListEl.appendChild(box);
    updateSymStatus(); return;
  }
  const rows = symComputeRows();
  const frag = document.createDocumentFragment();
  let wlHeader = false, resHeader = false;
  for (let i = 0; i < rows.length; i++) {
    const rec = rows[i], it = rec.it;
    if (rec.w && !wlHeader) { wlHeader = true; frag.appendChild(h('div', 'sym-sec', 'WATCHLIST (' + watchlist.length + '/' + WL_MAX + ')')); }
    if (!rec.w && !resHeader) { resHeader = true; frag.appendChild(h('div', 'sym-sec', 'HASIL')); }
    const row = h('div', 'sym-row');
    const star = h('button', 'sr-star' + (rec.w ? ' on' : ''), rec.w ? '★' : '☆');
    star.type = 'button'; star.title = rec.w ? 'Hapus dari watchlist' : 'Tambah ke watchlist';
    star.addEventListener('click', function (ev) { ev.stopPropagation(); symToggleWl(it); });
    row.appendChild(star);
    row.appendChild(h('span', 'sr-sym', it.s));
    row.appendChild(h('span', 'sr-name', (it.n && it.n !== it.b ? it.b + ' · ' + it.n : it.b) + ' / ' + it.q));
    row.appendChild(h('span', 'sr-badge ' + (it.c === 'SPOT' ? 'spot' : 'fut'), it.e + ' ' + it.c));
    row.addEventListener('click', function () { symPick(it); });
    (function (idx) {
      row.addEventListener('mousemove', function () { if (symSel !== idx) { symSel = idx; markSymSel(); } });
    })(i);
    frag.appendChild(row);
    symRows.push(rec); symRowEls.push(row);
  }
  if (!rows.length) frag.appendChild(h('div', 'cind-empty', 'Tidak ada simbol yang cocok dengan filter/pencarian.'));
  symListEl.appendChild(frag);
  updateSymStatus();
}

  function symToggleWl(it) {
  const idx = wlIndex(it);
  if (idx >= 0) { watchlist.splice(idx, 1); toast('WATCHLIST', it.s + ' dihapus dari watchlist.', true); }
  else {
    if (watchlist.length >= WL_MAX) { toast('WATCHLIST PENUH', 'Maksimal ' + WL_MAX + ' simbol di watchlist. Hapus salah satu dulu.', true); return; }
    watchlist.push({ s: it.s, b: it.b, q: it.q, n: it.n, e: it.e, c: it.c });
    toast('WATCHLIST', it.s + ' (' + it.e + ' ' + it.c + ') ditambahkan.', false);
  }
  saveWatchlist();
  renderSymList();
}

  function openSymbolSearch() {
  try { closePalette(); } catch (e) { /* noop */ }
  symModalEl.hidden = false;
  renderSymChips();
  symInputEl.value = '';
  renderSymList();
  loadSymbols(false);
  setTimeout(function () { try { symInputEl.focus(); } catch (e) { /* noop */ } }, 0);
}

  function closeSymbolSearch() {
  if (symModalEl.hidden) return;
  symModalEl.hidden = true;
  try { symInputEl.blur(); } catch (e) { /* noop */ }
}

  function symPick(it) {
  if (!it) return;
  closeSymbolSearch();
  const base = String(it.b || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!base) return;
  coinMeta[base] = Object.assign({}, coinMeta[base] || {}, { name: it.n || base });
  setCenterTab('chart');
  if (base !== state.coin) switchCoin(base);
  if (it.q !== 'USDT') {
    setBanner('ODYSSEY menampilkan chart ' + base + '/USDT untuk ' + it.s + ' (' + it.e + ' ' + it.c + ', quote ' + it.q + '). Ticker, orderbook, dan footprint ODYSSEY hanya tersedia untuk pair USDT.', false);
  } else {
    setBanner('Simbol aktif: ' + it.s + ' · ' + it.e + ' ' + it.c + ' → chart ' + base + '/USDT.', false);
  }
}

  function loadAlerts() {
  alerts = [];
  try {
    const raw = lsGet(ALERT_KEY, []);
    if (Array.isArray(raw)) for (const a of raw) {
      if (a && a.id && ALERT_LABEL[a.type]) {
        alerts.push(a);
        const n = parseInt(String(a.id).replace(/[^0-9]/g, ''), 10);
        if (Number.isFinite(n) && n >= alertSeq) alertSeq = n + 1;
      }
    }
  } catch (e) { alerts = []; }
}

  function saveAlerts() { lsSet(ALERT_KEY, alerts); }

  function beep() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') { try { audioCtx.resume(); } catch (e) { /* noop */ } }
    const t0 = audioCtx.currentTime;
    for (let i = 0; i < 2; i++) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = i ? 880 : 660;
      const ts = t0 + i * 0.18;
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.exponentialRampToValueAtTime(0.18, ts + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.16);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(ts); o.stop(ts + 0.17);
    }
  } catch (e) { /* noop */ }
}

  function openAlertModal() {
  alertModalEl.hidden = false;
  renderAlertModal();
  setTimeout(function () { try { const el = document.getElementById('alert-value'); if (el) el.focus(); } catch (e) { /* noop */ } }, 0);
}

  function renderAlertModal() {
  const c = getCoin(state.coin), price = state.livePrice;
  alertSubEl.textContent = c.sym + '/USDT · ' + (Number.isFinite(price) ? fmtPrice(price, c.dec) : '—');
  alertBodyEl.textContent = '';
  alertBodyEl.appendChild(h('p', 'note-line', 'Alert memantau harga live ' + c.sym + '/USDT (dicek 1× per detik). Crosses above/below memicu saat harga melewati level target dari sisi lain. Value memicu saat harga menyentuh target (±0,1%).'));
  const form = h('div', 'alert-form');
  const sel = document.createElement('select'); sel.id = 'alert-type'; sel.title = 'Jenis kondisi alert';
  for (const k in ALERT_LABEL) { const op = document.createElement('option'); op.value = k; op.textContent = ALERT_LABEL[k]; sel.appendChild(op); }
  const val = document.createElement('input'); val.id = 'alert-value'; val.type = 'number'; val.step = 'any'; val.min = '0'; val.placeholder = 'Harga target / nilai %';
  const msg = document.createElement('input'); msg.id = 'alert-msg'; msg.type = 'text'; msg.maxLength = 120; msg.placeholder = 'Pesan alert (opsional)';
  const add = h('button', 'btn btn-primary', 'Tambah Alert'); add.type = 'button'; add.id = 'alert-add';
  add.addEventListener('click', function () {
    const type = sel.value, value = parseFloat(val.value), message = String(msg.value || '').trim().slice(0, 120);
    if (!Number.isFinite(value) || value <= 0) { toast('ALERT', 'Masukkan nilai target yang valid (> 0).', true); try { val.focus(); } catch (e) { /* noop */ } return; }
    alerts.push({ id: 'a' + (++alertSeq), sym: c.sym, type: type, value: value, msg: message, triggered: false, triggeredAt: 0, createdAt: Date.now(), _prev: Number.isFinite(state.livePrice) ? state.livePrice : null });
    saveAlerts(); renderAlertModal();
    try { renderAlertsPanel(); } catch (e) { /* noop */ }
    toast('ALERT DITAMBAH', c.sym + '/USDT · ' + ALERT_LABEL[type] + ' ' + (type === 'pct_change' ? value + '%' : fmtPrice(value, c.dec)), false);
  });
  val.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); add.click(); } });
  msg.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); add.click(); } });
  form.appendChild(sel); form.appendChild(val); form.appendChild(msg); form.appendChild(add);
  alertBodyEl.appendChild(form);
  alertBodyEl.appendChild(h('div', 'fund-sec', 'DAFTAR ALERT · ' + c.sym + '/USDT'));
  const mine = alerts.filter(function (a) { return a.sym === c.sym; });
  const list = h('div', 'alert-list');
  if (!mine.length) list.appendChild(h('div', 'cind-empty', 'Belum ada alert untuk ' + c.sym + '/USDT.'));
  for (const a of mine) {
    const row = h('div', 'alert-row' + (a.triggered ? ' trig' : ''));
    const condTxt = a.type === 'pct_change' ? '% perubahan 24j ≥ ' + a.value + '%' : (a.type === 'value' ? 'Harga menyentuh ' : a.type === 'cross_above' ? 'Crosses above ' : 'Crosses below ') + fmtPrice(a.value, c.dec);
    const main = h('div', 'ar-main');
    main.appendChild(h('div', '', condTxt + (a.msg ? ' — ' + a.msg : '')));
    main.appendChild(h('div', 'ar-sub', a.triggered ? ('TRIGGERED · ' + new Date(a.triggeredAt).toLocaleString('id-ID')) : ('Aktif · dibuat ' + new Date(a.createdAt).toLocaleString('id-ID'))));
    row.appendChild(main);
    const tog = h('button', 'btn', a.triggered ? 'Aktifkan lagi' : 'Nonaktifkan'); tog.type = 'button';
    tog.addEventListener('click', function () {
      a.triggered = !a.triggered;
      if (!a.triggered) { a.triggeredAt = 0; a._prev = Number.isFinite(state.livePrice) ? state.livePrice : null; }
      saveAlerts(); renderAlertModal(); renderAlertsPanel();
    });
    row.appendChild(tog);
    const del = h('button', 'ar-del', '✕'); del.type = 'button'; del.title = 'Hapus alert';
    del.addEventListener('click', function () { alerts = alerts.filter(function (x) { return x.id !== a.id; }); saveAlerts(); renderAlertModal(); renderAlertsPanel(); });
    row.appendChild(del);
    list.appendChild(row);
  }
  alertBodyEl.appendChild(list);
}

  function alertsTick() {
  if (!alerts.length) return;
  const now = Date.now();
  if (now - lastAlertCheck < 1000) return;
  lastAlertCheck = now;
  const price = state.livePrice;
  if (!Number.isFinite(price) || price <= 0) return;
  let changed = false;
  for (let i = 0; i < alerts.length; i++) {
    const a = alerts[i];
    if (a.triggered || a.sym !== state.coin) continue;
    let hit = false;
    if (a.type === 'cross_above') hit = a._prev != null && a._prev < a.value && price >= a.value;
    else if (a.type === 'cross_below') hit = a._prev != null && a._prev > a.value && price <= a.value;
    else if (a.type === 'pct_change') hit = Number.isFinite(state.change24) && Math.abs(state.change24) >= a.value;
    else if (a.type === 'value') hit = a._prev != null && Math.abs(price - a.value) <= Math.abs(a.value) * 0.001;
    a._prev = price;
    if (hit) {
      a.triggered = true; a.triggeredAt = now; changed = true;
      const c = getCoin(a.sym);
      const body = a.msg ? a.msg : (c.sym + '/USDT ' + ALERT_LABEL[a.type] + ' ' + (a.type === 'pct_change' ? a.value + '%' : fmtPrice(a.value, c.dec)) + ' · harga ' + fmtPrice(price, c.dec));
      toast('ALERT TRIGGERED · ' + c.sym + '/USDT', body, true);
      setBanner('ALERT: ' + body, false);
      beep();
    }
  }
  if (changed) {
    saveAlerts();
    if (!alertModalEl.hidden) renderAlertModal();
    try { if (state.leftPanel === 'alerts') renderAlertsPanel(); } catch (e) { /* noop */ }
  }
}

  function loadPaper() {
  paper = { balance: PAPER_START, positions: [], pending: [], history: [], nextId: 1, prices: {} };
  try {
    const raw = lsGet(PAPER_KEY, null);
    if (raw && typeof raw === 'object') {
      paper.balance = Number.isFinite(+raw.balance) ? +raw.balance : PAPER_START;
      paper.positions = Array.isArray(raw.positions) ? raw.positions.filter(function (p) { return p && p.id != null && p.sym && Number.isFinite(+p.entry); }) : [];
      paper.pending = Array.isArray(raw.pending) ? raw.pending.filter(function (p) { return p && p.id != null && p.sym && Number.isFinite(+p.limit); }) : [];
      paper.history = Array.isArray(raw.history) ? raw.history.slice(0, 50) : [];
      paper.nextId = Number.isFinite(+raw.nextId) ? Math.max(1, +raw.nextId) : 1;
      paper.prices = raw.prices && typeof raw.prices === 'object' ? raw.prices : {};
    }
  } catch (e) { /* pakai default */ }
  const maxId = function (arr) { let m = 0; for (const o of arr) if (+o.id > m) m = +o.id; return m; };
  paper.nextId = Math.max(paper.nextId, maxId(paper.positions) + 1, maxId(paper.pending) + 1);
}

  function savePaper() { lsSet(PAPER_KEY, paper); }

  function money(v) { return '$' + (Number.isFinite(+v) ? +v : 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  function moneySigned(v) { const n = Number.isFinite(+v) ? +v : 0; return (n < 0 ? '-' : '+') + money(Math.abs(n)); }

  function pnum(el) { const v = parseFloat(el && el.value); return Number.isFinite(v) ? v : NaN; }

  function buildPaperPanel() {
  if (paperBuilt || !paperPanelEl) return;
  paperBuilt = true;
  paperPanelEl.textContent = '';
  const head = h('div', 'pp-head');
  head.appendChild(h('span', 'pp-title', 'PAPER TRADING'));
  head.appendChild(h('span', 'pp-sim', 'SIMULASI — BUKAN ORDER NYATA'));
  paperPanelEl.appendChild(head);
  const bal = h('div', 'pp-bal');
  const balL = h('span', '', 'Saldo tersedia ');
  const balB = h('b', 'mono', money(paper.balance)); balB.id = 'pp-balance';
  balL.appendChild(balB);
  bal.appendChild(balL);
  const reset = h('button', 'pp-reset', 'Reset'); reset.type = 'button'; reset.id = 'pp-reset'; reset.title = 'Reset saldo ke $10.000 & tutup semua posisi';
  reset.addEventListener('click', paperReset);
  bal.appendChild(reset);
  paperPanelEl.appendChild(bal);
  const grid = h('div', 'pp-grid');
  const mkIn = function (id, label, type, val, extra) {
    const lab = h('label');
    lab.appendChild(h('span', '', label));
    const inp = document.createElement('input'); inp.id = id; inp.type = type || 'number';
    if (val != null && val !== '') inp.value = String(val);
    if (extra) for (const k in extra) inp.setAttribute(k, extra[k]);
    lab.appendChild(inp);
    grid.appendChild(lab);
    return inp;
  };
  const sizeIn = mkIn('pp-size', 'SIZE (USDT)', 'number', '1000', { min: '1', step: 'any' });
  const levIn = mkIn('pp-lev', 'LEVERAGE 1–100x', 'number', '10', { min: '1', max: '100', step: '1' });
  const tpIn = mkIn('pp-tp', 'TP (harga, opsional)', 'number', '', { min: '0', step: 'any', placeholder: '—' });
  const slIn = mkIn('pp-sl', 'SL (harga, opsional)', 'number', '', { min: '0', step: 'any', placeholder: '—' });
  const kindLab = h('label'); kindLab.appendChild(h('span', '', 'TIPE ORDER'));
  const kindSel = document.createElement('select'); kindSel.id = 'pp-kind';
  const opM = document.createElement('option'); opM.value = 'market'; opM.textContent = 'Market'; kindSel.appendChild(opM);
  const opL = document.createElement('option'); opL.value = 'limit'; opL.textContent = 'Limit'; kindSel.appendChild(opL);
  kindLab.appendChild(kindSel); grid.appendChild(kindLab);
  const limIn = mkIn('pp-limit', 'HARGA LIMIT', 'number', '', { min: '0', step: 'any', placeholder: '—' });
  paperPanelEl.appendChild(grid);
  const acts = h('div', 'pp-actions');
  const buy = h('button', 'pp-btn pp-buy', 'BUY / LONG'); buy.type = 'button'; buy.id = 'pp-buy';
  const sell = h('button', 'pp-btn pp-sell', 'SELL / SHORT'); sell.type = 'button'; sell.id = 'pp-sell';
  buy.addEventListener('click', function () { paperOrder('BUY'); });
  sell.addEventListener('click', function () { paperOrder('SELL'); });
  acts.appendChild(buy); acts.appendChild(sell);
  paperPanelEl.appendChild(acts);
  const mkSec = function (title, withCount) {
    const sec = h('div', 'pp-sec');
    sec.appendChild(h('span', '', title));
    let cnt = null;
    if (withCount) { cnt = h('span', '', '0'); sec.appendChild(cnt); }
    paperPanelEl.appendChild(sec);
    return cnt;
  };
  const pendCnt = mkSec('ORDER LIMIT', true);
  const pendBox = h('div'); paperPanelEl.appendChild(pendBox);
  const posCnt = mkSec('POSISI TERBUKA', true);
  const posBox = h('div'); paperPanelEl.appendChild(posBox);
  const histCnt = mkSec('RIWAYAT (MAKS 50)', true);
  const histBox = h('div'); paperPanelEl.appendChild(histBox);
  paperRefs = { balB: balB, sizeIn: sizeIn, levIn: levIn, tpIn: tpIn, slIn: slIn, kindSel: kindSel, limIn: limIn, pendCnt: pendCnt, pendBox: pendBox, posCnt: posCnt, posBox: posBox, histCnt: histCnt, histBox: histBox };
}

  function paperCalc(p, price) {
  const dir = p.side === 'BUY' ? 1 : -1;
  const qty = p.entry > 0 ? p.size / p.entry : 0;
  const pnl = (price - p.entry) * qty * dir;
  return { pnl: pnl, pct: p.margin > 0 ? pnl / p.margin * 100 : 0 };
}

  function paperUpdateLive() {
  for (const p of paper.positions) {
    const ref = paperPosRefs[p.id]; if (!ref) continue;
    const price = paper.prices[p.sym];
    if (!Number.isFinite(price)) continue;
    const r = paperCalc(p, price);
    const cls = dirClass(r.pnl);
    ref.pnlEl.className = cls; ref.pnlEl.textContent = 'PnL ' + moneySigned(r.pnl);
    ref.pctEl.className = cls; ref.pctEl.textContent = fmtPct(r.pct);
  }
}

  function paperRender() {
  if (!paperRefs) return;
  const R = paperRefs;
  R.balB.textContent = money(paper.balance);
  R.pendCnt.textContent = String(paper.pending.length);
  R.pendBox.textContent = '';
  if (!paper.pending.length) R.pendBox.appendChild(h('div', 'pp-empty', 'Tidak ada order limit.'));
  for (const o of paper.pending) {
    const oc = getCoin(o.sym);
    const box = h('div', 'pp-pos');
    const l1 = h('div', 'pp-line');
    l1.appendChild(h('b', o.side === 'BUY' ? 'up' : 'down', o.side + ' ' + o.sym + '/USDT · ' + o.leverage + 'x'));
    const cancel = h('button', 'pp-close', 'Batal'); cancel.type = 'button';
    (function (id) { cancel.addEventListener('click', function () { paper.pending = paper.pending.filter(function (x) { return x.id !== id; }); savePaper(); paperRender(); }); })(o.id);
    l1.appendChild(cancel);
    box.appendChild(l1);
    box.appendChild(h('div', 'pp-line', 'Limit ' + fmtPrice(o.limit, oc.dec) + ' · Size ' + money(o.size)));
    R.pendBox.appendChild(box);
  }
  R.posCnt.textContent = String(paper.positions.length);
  R.posBox.textContent = '';
  paperPosRefs = {};
  if (!paper.positions.length) R.posBox.appendChild(h('div', 'pp-empty', 'Belum ada posisi terbuka.'));
  for (const p of paper.positions) {
    const c = getCoin(p.sym), dec = c.dec;
    const box = h('div', 'pp-pos');
    const l1 = h('div', 'pp-line');
    l1.appendChild(h('b', p.side === 'BUY' ? 'up' : 'down', p.side + ' ' + p.sym + '/USDT · ' + p.leverage + 'x'));
    const close = h('button', 'pp-close', 'Close'); close.type = 'button';
    (function (id) { close.addEventListener('click', function () { paperCloseManual(id); }); })(p.id);
    l1.appendChild(close);
    box.appendChild(l1);
    box.appendChild(h('div', 'pp-line', 'Entry ' + fmtPrice(p.entry, dec) + ' · Size ' + money(p.size)));
    const l3 = h('div', 'pp-line');
    const pnlEl = h('span', 'flat', 'PnL $0.00');
    const pctEl = h('span', 'flat', '0.00%');
    l3.appendChild(pnlEl); l3.appendChild(pctEl);
    box.appendChild(l3);
    box.appendChild(h('div', 'pp-line', 'TP ' + (p.tp ? fmtPrice(p.tp, dec) : '—') + ' · SL ' + (p.sl ? fmtPrice(p.sl, dec) : '—') + ' · Margin ' + money(p.margin)));
    R.posBox.appendChild(box);
    paperPosRefs[p.id] = { pnlEl: pnlEl, pctEl: pctEl };
  }
  R.histCnt.textContent = String(paper.history.length);
  R.histBox.textContent = '';
  if (!paper.history.length) R.histBox.appendChild(h('div', 'pp-empty', 'Belum ada riwayat transaksi.'));
  for (let i = 0; i < Math.min(paper.history.length, 8); i++) {
    const hs = paper.history[i], c = getCoin(hs.sym);
    const box = h('div', 'pp-pos');
    const l1 = h('div', 'pp-line');
    l1.appendChild(h('b', (hs.side === 'BUY' ? 'up ' : 'down ') + (hs.liquidated ? 'LIQUIDATED' : hs.reason) + ' ' + hs.side + ' ' + hs.sym + ' · ' + hs.leverage + 'x'));
    l1.appendChild(h('span', dirClass(hs.pnl), moneySigned(hs.pnl)));
    box.appendChild(l1);
    box.appendChild(h('div', 'pp-line', fmtPrice(hs.entry, c.dec) + ' → ' + fmtPrice(hs.exit, c.dec) + ' · ' + fmtPct(hs.pnlPct) + ' · ' + new Date(hs.closedAt).toLocaleTimeString('id-ID')));
    R.histBox.appendChild(box);
  }
  if (paper.history.length > 8) R.histBox.appendChild(h('div', 'pp-empty', '…dan ' + (paper.history.length - 8) + ' transaksi lebih lama (maks 50).'));
  paperUpdateLive();
}

  function paperOrder(side) {
  buildPaperPanel(); if (!paperRefs) return;
  const R = paperRefs;
  const size = pnum(R.sizeIn), lev = Math.round(pnum(R.levIn));
  const tp = pnum(R.tpIn), sl = pnum(R.slIn), lim = pnum(R.limIn);
  const kind = R.kindSel.value === 'limit' ? 'limit' : 'market';
  if (!(size > 0)) { toast('PAPER', 'Size harus > 0 (dalam USDT).', true); return; }
  if (!(lev >= 1 && lev <= 100)) { toast('PAPER', 'Leverage harus antara 1 dan 100x.', true); return; }
  const sym = state.coin, c = getCoin(sym);
  if (Number.isFinite(state.livePrice) && state.livePrice > 0) paper.prices[sym] = state.livePrice;
  const price = paper.prices[sym];
  const margin = size / lev;
  if (kind === 'limit') {
    if (!(lim > 0)) { toast('PAPER', 'Masukkan harga limit > 0 untuk order Limit.', true); return; }
    paper.pending.push({ id: paper.nextId++, sym: sym, side: side, size: size, leverage: lev, tp: (tp > 0 ? tp : 0), sl: (sl > 0 ? sl : 0), limit: lim, createdAt: Date.now() });
    savePaper(); paperRender();
    toast('ORDER LIMIT (SIMULASI)', side + ' ' + sym + '/USDT @ ' + fmtPrice(lim, c.dec) + ' · ' + lev + 'x · size ' + money(size) + ' — menunggu harga tercapai.', false);
    return;
  }
  if (!Number.isFinite(price) || !(price > 0)) { toast('PAPER', 'Harga live ' + sym + '/USDT belum tersedia. Coba lagi sebentar.', true); return; }
  if (margin > paper.balance + 1e-9) { toast('PAPER', 'Saldo tidak cukup. Margin dibutuhkan ' + money(margin) + ', saldo tersedia ' + money(paper.balance) + '.', true); return; }
  const tpv = tp > 0 ? tp : 0, slv = sl > 0 ? sl : 0;
  if (tpv && (side === 'BUY' ? tpv <= price : tpv >= price)) { toast('PAPER', 'TP tidak valid: untuk ' + side + ' harus ' + (side === 'BUY' ? 'di atas' : 'di bawah') + ' harga entry ' + fmtPrice(price, c.dec) + '.', true); return; }
  if (slv && (side === 'BUY' ? slv >= price : slv <= price)) { toast('PAPER', 'SL tidak valid: untuk ' + side + ' harus ' + (side === 'BUY' ? 'di bawah' : 'di atas') + ' harga entry ' + fmtPrice(price, c.dec) + '.', true); return; }
  paper.balance -= margin;
  paper.positions.push({ id: paper.nextId++, sym: sym, side: side, size: size, leverage: lev, entry: price, tp: tpv, sl: slv, margin: margin, openedAt: Date.now() });
  savePaper(); paperRender();
  toast('POSISI DIBUKA (SIMULASI)', side + ' ' + sym + '/USDT @ ' + fmtPrice(price, c.dec) + ' · ' + lev + 'x · size ' + money(size) + ' · margin ' + money(margin), false);
}

  function paperClose(id, exit, reason, liquidated) {
  const idx = paper.positions.findIndex(function (p) { return p.id === id; });
  if (idx < 0) return;
  const p = paper.positions[idx];
  const r = paperCalc(p, exit);
  const pnl = liquidated ? -p.margin : Math.max(-p.margin, r.pnl);
  const pct = p.margin > 0 ? pnl / p.margin * 100 : 0;
  const finalExit = liquidated ? p.entry * (1 + (p.side === 'BUY' ? -1 : 1) / p.leverage) : exit;
  paper.balance += p.margin + pnl;
  if (paper.balance < 0) paper.balance = 0;
  paper.positions.splice(idx, 1);
  paper.history.unshift({ sym: p.sym, side: p.side, size: p.size, leverage: p.leverage, entry: p.entry, exit: finalExit, pnl: pnl, pnlPct: pct, reason: reason, liquidated: !!liquidated, closedAt: Date.now() });
  if (paper.history.length > 50) paper.history.length = 50;
  savePaper();
  const c = getCoin(p.sym);
  if (liquidated) {
    toast('LIQUIDATED', p.side + ' ' + p.sym + '/USDT ' + p.leverage + 'x terkena likuidasi. Margin ' + money(p.margin) + ' hilang.', true);
    setBanner('LIQUIDATED: posisi ' + p.side + ' ' + p.sym + '/USDT ' + p.leverage + 'x ditutup paksa (PnL < -100% margin).', false);
  } else {
    toast('POSISI DITUTUP · ' + reason, p.side + ' ' + p.sym + '/USDT @ ' + fmtPrice(exit, c.dec) + ' · PnL ' + moneySigned(pnl) + ' (' + fmtPct(pct) + ')', pnl < 0);
  }
  paperRender();
}

  function paperCloseManual(id) {
  const p = paper.positions.find(function (x) { return x.id === id; });
  if (!p) return;
  const price = paper.prices[p.sym];
  paperClose(id, (Number.isFinite(price) && price > 0) ? price : p.entry, 'CLOSE', false);
}

  function paperTick() {
  if (!paperRefs) return;
  const now = Date.now();
  if (now - paperLastTick < 250) return;
  paperLastTick = now;
  if (Number.isFinite(state.livePrice) && state.livePrice > 0) paper.prices[state.coin] = state.livePrice;
  if (!paper.positions.length && !paper.pending.length) { paperUpdateLive(); return; }
  if (paper.pending.length) {
    const remain = [];
    let changed = false;
    for (const o of paper.pending) {
      const price = paper.prices[o.sym];
      let fill = false;
      if (Number.isFinite(price)) fill = o.side === 'BUY' ? price <= o.limit : price >= o.limit;
      if (!fill) { remain.push(o); continue; }
      const margin = o.size / o.leverage;
      if (margin > paper.balance + 1e-9) { toast('ORDER LIMIT DIBATALKAN', o.side + ' ' + o.sym + '/USDT: saldo tidak cukup saat harga limit tercapai.', true); changed = true; continue; }
      if (o.tp && (o.side === 'BUY' ? o.tp <= o.limit : o.tp >= o.limit)) { toast('ORDER LIMIT DIBATALKAN', 'TP tidak valid untuk order ' + o.side + ' ' + o.sym + '/USDT.', true); changed = true; continue; }
      if (o.sl && (o.side === 'BUY' ? o.sl >= o.limit : o.sl <= o.limit)) { toast('ORDER LIMIT DIBATALKAN', 'SL tidak valid untuk order ' + o.side + ' ' + o.sym + '/USDT.', true); changed = true; continue; }
      paper.balance -= margin;
      paper.positions.push({ id: paper.nextId++, sym: o.sym, side: o.side, size: o.size, leverage: o.leverage, entry: o.limit, tp: o.tp || 0, sl: o.sl || 0, margin: margin, openedAt: Date.now() });
      toast('ORDER LIMIT TERISI (SIMULASI)', o.side + ' ' + o.sym + '/USDT @ ' + fmtPrice(o.limit, getCoin(o.sym).dec), false);
      changed = true;
    }
    if (changed) { paper.pending = remain; savePaper(); paperRender(); }
  }
  let closedAny = false;
  const list = paper.positions.slice();
  for (const p of list) {
    const price = paper.prices[p.sym];
    if (!Number.isFinite(price) || !(price > 0)) continue;
    const r = paperCalc(p, price);
    if (r.pct <= -100) { paperClose(p.id, price, 'LIQUIDATED', true); closedAny = true; continue; }
    if (p.sl && (p.side === 'BUY' ? price <= p.sl : price >= p.sl)) { paperClose(p.id, p.sl, 'SL', false); closedAny = true; continue; }
    if (p.tp && (p.side === 'BUY' ? price >= p.tp : price <= p.tp)) { paperClose(p.id, p.tp, 'TP', false); closedAny = true; continue; }
  }
  if (!closedAny) paperUpdateLive();
}

  function paperReset() {
  paper.balance = PAPER_START; paper.positions = []; paper.pending = [];
  savePaper(); paperRender();
  toast('PAPER TRADING', 'Saldo disetel ulang ke ' + money(PAPER_START) + '. Semua posisi & order limit ditutup.', false);
}

  function togglePaper(force) {
  state.paperOpen = force == null ? !state.paperOpen : !!force;
  lsSet('odyssey.paperOpen', state.paperOpen);
  buildPaperPanel();
  if (paperPanelEl) paperPanelEl.classList.toggle('on', state.paperOpen);
  syncTypeChips();
  if (state.paperOpen) { paperRender(); paperTick(); }
}

  /* publish the declarations above into the shared slot table */
  V['buildNewsFilters'] = buildNewsFilters;
  V['syncNewsFilterUI'] = syncNewsFilterUI;
  V['setNewsFilter'] = setNewsFilter;
  V['newsPass'] = newsPass;
  V['normalizeNews'] = normalizeNews;
  V['makeNewsRow'] = makeNewsRow;
  V['makeOfflineBlock'] = makeOfflineBlock;
  V['renderNews'] = renderNews;
  V['addNews'] = addNews;
  V['newsURL'] = newsURL;
  V['connectNewsWS'] = connectNewsWS;
  V['newsDown'] = newsDown;
  V['checkBackend'] = checkBackend;
  V['resolveCg'] = resolveCg;
  V['fundShell'] = fundShell;
  V['renderFundSkeleton'] = renderFundSkeleton;
  V['renderFundError'] = renderFundError;
  V['renderFundamental'] = renderFundamental;
  V['loadFundamental'] = loadFundamental;
  V['loadFunding'] = loadFunding;
  V['fillFunding'] = fillFunding;
  V['seasonApplyUI'] = seasonApplyUI;
  V['computeSeason'] = computeSeason;
  V['fetchCgSeason'] = fetchCgSeason;
  V['fetchPaprikaSeason'] = fetchPaprikaSeason;
  V['loadSeason'] = loadSeason;
  V['wbFetch'] = wbFetch;
  V['fetchFxRates'] = fetchFxRates;
  V['macroFmtGdp'] = macroFmtGdp;
  V['macroFmtInfl'] = macroFmtInfl;
  V['macroFmtUnemp'] = macroFmtUnemp;
  V['macroFmtRate'] = macroFmtRate;
  V['buildMacroTable'] = buildMacroTable;
  V['toggleMacro'] = toggleMacro;
  V['highlightMacro'] = highlightMacro;
  V['loadMacro'] = loadMacro;
  V['buildMarketView'] = buildMarketView;
  V['setMarketSort'] = setMarketSort;
  V['marketSortVal'] = marketSortVal;
  V['drawSparkOn'] = drawSparkOn;
  V['priceDecimals'] = priceDecimals;
  V['renderMarket'] = renderMarket;
  V['updateMarketMeta'] = updateMarketMeta;
  V['numOrNull'] = numOrNull;
  V['registerMarketCoins'] = registerMarketCoins;
  V['mapCgMarket'] = mapCgMarket;
  V['mapPaprika'] = mapPaprika;
  V['loadMarket'] = loadMarket;
  V['paletteCommands'] = paletteCommands;
  V['markPaletteSel'] = markPaletteSel;
  V['updatePalette'] = updatePalette;
  V['openPalette'] = openPalette;
  V['closePalette'] = closePalette;
  V['runPaletteItem'] = runPaletteItem;
  V['clearAll'] = clearAll;
  V['toast'] = toast;
  V['wlKey'] = wlKey;
  V['loadWatchlist'] = loadWatchlist;
  V['wlIndex'] = wlIndex;
  V['saveWatchlist'] = saveWatchlist;
  V['symParseBinance'] = symParseBinance;
  V['symParseBybit'] = symParseBybit;
  V['symParseOkx'] = symParseOkx;
  V['loadSymbols'] = loadSymbols;
  V['symChipRow'] = symChipRow;
  V['renderSymChips'] = renderSymChips;
  V['symScore'] = symScore;
  V['symComputeRows'] = symComputeRows;
  V['updateSymStatus'] = updateSymStatus;
  V['markSymSel'] = markSymSel;
  V['renderSymList'] = renderSymList;
  V['symToggleWl'] = symToggleWl;
  V['openSymbolSearch'] = openSymbolSearch;
  V['closeSymbolSearch'] = closeSymbolSearch;
  V['symPick'] = symPick;
  V['loadAlerts'] = loadAlerts;
  V['saveAlerts'] = saveAlerts;
  V['beep'] = beep;
  V['openAlertModal'] = openAlertModal;
  V['renderAlertModal'] = renderAlertModal;
  V['alertsTick'] = alertsTick;
  V['loadPaper'] = loadPaper;
  V['savePaper'] = savePaper;
  V['money'] = money;
  V['moneySigned'] = moneySigned;
  V['pnum'] = pnum;
  V['buildPaperPanel'] = buildPaperPanel;
  V['paperCalc'] = paperCalc;
  V['paperUpdateLive'] = paperUpdateLive;
  V['paperRender'] = paperRender;
  V['paperOrder'] = paperOrder;
  V['paperClose'] = paperClose;
  V['paperCloseManual'] = paperCloseManual;
  V['paperTick'] = paperTick;
  V['paperReset'] = paperReset;
  V['togglePaper'] = togglePaper;
  V['renderLeftPanel'] = renderLeftPanel;
  V['setLeftPanel'] = setLeftPanel;
  V['toggleRailCollapsed'] = toggleRailCollapsed;
  V['initLeftPanels'] = initLeftPanels;
  V['renderMarketRail'] = renderMarketRail;
  V['renderWatchlistPanel'] = renderWatchlistPanel;
  V['renderAlertsPanel'] = renderAlertsPanel;
  V['calendarCountdown'] = calendarCountdown;
  V['calendarBuildEvents'] = calendarBuildEvents;
  V['calendarNfpDates'] = calendarNfpDates;
  V['renderCalendarPanel'] = renderCalendarPanel;
  V['calendarRefresh'] = calendarRefresh;
  V['loadJournal'] = loadJournal;
  V['saveJournal'] = saveJournal;
  V['renderJournalPanel'] = renderJournalPanel;
  V['flowFmtNum'] = flowFmtNum;
  V['fetchLongShort'] = fetchLongShort;
  V['computeTakerFlow'] = computeTakerFlow;
  V['clearFlowStrip'] = clearFlowStrip;
  V['renderFlowStrip'] = renderFlowStrip;
  V['flowRefresh'] = flowRefresh;
  V['flowOnCoinChange'] = flowOnCoinChange;
  V['initFlowStrip'] = initFlowStrip;

  /* ------------------------------------------------------------------ */
  /* const / let + load-time statements, in the original source order   */
  /* ------------------------------------------------------------------ */
/* =====================================================================
     NEWS WIRE — FILTER 2 TINGKAT (KATEGORI + ASET)
     ===================================================================== */
  V['NEWS_CATS'] = ['ALL', 'GLOBAL', 'CRYPTO', 'MACRO', 'INDONESIA'];
  V['NEWS_ASSETS'] = ['ALL', 'BTC', 'ETH', 'ALT'];
  V['ASSET_CAT'] = { BTC: 'CRYPTO', ETH: 'CRYPTO', ALT: 'CRYPTO', MACRO: 'MACRO', IDN: 'INDONESIA', GENERAL: 'GLOBAL' };
  V['SENT_CLASS'] = { BULLISH: 'up', BEARISH: 'down', NEUTRAL: 'flat' };
  V['TAG_CLASS'] = { BTC: 'tag-btc', ETH: 'tag-eth', ALT: 'tag-alt', MACRO: 'tag-macro', IDN: 'tag-idn', GENERAL: 'tag-general' };
  V['newsCatBtns'] = {};
  V['newsAssetBtns'] = {};
  V['assetChipsEl'] = null;
  V['newsSeen'] = new Set();
  V['newsWS'] = null;
  V['newsRetryTimer'] = null;
  V['newsAttempts'] = 0;
  V['backendOk'] = false;
/* =====================================================================
     FUNDAMENTAL (CoinGecko, cache 5 menit) + FUNDING / OPEN INTEREST
     ===================================================================== */
  V['fundCache'] = new Map();
  V['fundReq'] = 0;
  V['FUND_TTL_MS'] = 10 * 60 * 1000;
  V['FUND_RETRY_MS'] = 3000;
  V['PAPRIKA_IDS'] = { BTC: 'btc-bitcoin', ETH: 'eth-ethereum', SOL: 'sol-solana', BNB: 'bnb-binance-coin', XRP: 'xrp-xrp' };
  V['fundSleep'] = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };
  V['fundDiskGet'] = function (cg) {
    if (!cg) return null;
    try {
      const raw = localStorage.getItem('odyssey_fund_' + cg);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (o && typeof o.ts === 'number' && o.data && o.data.market_data) return o;
    } catch (e) { /* cache rusak / storage diblokir */ }
    return null;
  };
  V['fundDiskSet'] = function (cg, data) {
    if (!cg) return;
    try { localStorage.setItem('odyssey_fund_' + cg, JSON.stringify({ ts: Date.now(), data: data })); } catch (e) { /* storage penuh / diblokir */ }
  };
  V['fundingData'] = null;
  V['fundingReq'] = 0;
/* =====================================================================
     LEFT RAIL + PANEL KIRI (market ringkas, watchlist, alerts, kalender, jurnal)
     ===================================================================== */
  V['LEFT_PANELS'] = ['news', 'market', 'watchlist', 'alerts', 'calendar', 'journal'];
  V['JOURNAL_KEY'] = 'odyssey_journal_v1';
  V['JOURNAL_MAX'] = 200;
  V['FOMC_DATES'] = [
    '2026-01-27', '2026-01-28', '2026-03-17', '2026-03-18', '2026-04-28', '2026-04-29', '2026-06-16', '2026-06-17',
    '2026-07-28', '2026-07-29', '2026-09-15', '2026-09-16', '2026-10-27', '2026-10-28', '2026-12-08', '2026-12-09',
    '2027-01-26', '2027-01-27', '2027-03-16', '2027-03-17', '2027-04-27', '2027-04-28', '2027-06-15', '2027-06-16',
    '2027-07-27', '2027-07-28', '2027-09-21', '2027-09-22', '2027-11-02', '2027-11-03', '2027-12-14', '2027-12-15'
  ];
  V['CPI_DATES'] = [
    '2026-01-13', '2026-02-11', '2026-03-11', '2026-04-10', '2026-05-12', '2026-06-10', '2026-07-14', '2026-08-12', '2026-09-11', '2026-10-13', '2026-11-10', '2026-12-10',
    '2027-01-13', '2027-02-10', '2027-03-10', '2027-04-13', '2027-05-12', '2027-06-10', '2027-07-13', '2027-08-11', '2027-09-14', '2027-10-13', '2027-11-10', '2027-12-10'
  ];
  V['BI_DATES'] = [
    '2026-01-21', '2026-02-18', '2026-03-18', '2026-04-15', '2026-05-20', '2026-06-17', '2026-07-15', '2026-08-19', '2026-09-16', '2026-10-21', '2026-11-18', '2026-12-16',
    '2027-01-20', '2027-02-17', '2027-03-17', '2027-04-21', '2027-05-19', '2027-06-16', '2027-07-21', '2027-08-18', '2027-09-15', '2027-10-20', '2027-11-17', '2027-12-15'
  ];
/* =====================================================================
     FLOW STRIP — LONG/SHORT + BUY/SELL (orderbook)
     ===================================================================== */
  V['FLOW_REFRESH_MS'] = 30000;
  V['flowState'] = { req: 0, sym: '', ls: null, lsDone: false, updatedAt: 0, timer: null, bound: false };
/* =====================================================================
     SEASON INDEX — CoinGecko 90h → 30h → CoinPaprika (cache 6 jam)
     ===================================================================== */
  V['seasonBusy'] = false;
  V['seasonRetryTimer'] = null;
/* =====================================================================
     MAKRO GLOBAL — 8 negara (server.py → World Bank + Frankfurter → skeleton)
     ===================================================================== */
  V['MACRO_COUNTRIES'] = [
  { code: 'USA', name: 'Amerika Serikat', cur: 'USD' },
  { code: 'EMU', name: 'Zona Euro', cur: 'EUR' },
  { code: 'CHN', name: 'Tiongkok', cur: 'CNY' },
  { code: 'JPN', name: 'Jepang', cur: 'JPY' },
  { code: 'GBR', name: 'Inggris', cur: 'GBP' },
  { code: 'IDN', name: 'Indonesia', cur: 'IDR' },
  { code: 'IND', name: 'India', cur: 'INR' },
  { code: 'KOR', name: 'Korea Selatan', cur: 'KRW' },
];
  V['macroRowEls'] = {};
  V['macroBusy'] = false;
/* =====================================================================
     MARKET VIEW — TOP 50 KOIN (CoinGecko → cache → CoinPaprika)
     ===================================================================== */
  V['MARKET_TTL'] = 5 * 60 * 1000;
  V['MARKET_KEY'] = 'odyssey.market.v1';
  V['MARKET_COLS'] = [
  { key: 'rank', label: '#', sortable: true },
  { key: 'coin', label: 'Coin', sortable: false },
  { key: 'price', label: 'Price', sortable: true },
  { key: 'chg1', label: '1h%', sortable: false },
  { key: 'chg24', label: '24h%', sortable: true },
  { key: 'chg7', label: '7d%', sortable: false },
  { key: 'vol', label: '24h Vol', sortable: true },
  { key: 'mcap', label: 'Mkt Cap', sortable: true },
  { key: 'spark', label: '7d Sparkline', sortable: false },
];
  V['mktTbody'] = null;
  V['mktSourceEl'] = null;
  V['mktUpdatedEl'] = null;
  V['mktErrEl'] = null;
  V['mktErrTxt'] = null;
  V['sortHeads'] = {};
/* ---------- PALETTE ---------- */
  V['NEWS_PRESETS'] = [
  { q: 'btc', label: 'news btc — filter CRYPTO › BTC', cat: 'CRYPTO', asset: 'BTC' },
  { q: 'eth', label: 'news eth — filter CRYPTO › ETH', cat: 'CRYPTO', asset: 'ETH' },
  { q: 'alt', label: 'news alt — filter CRYPTO › ALT', cat: 'CRYPTO', asset: 'ALT' },
  { q: 'crypto', label: 'news crypto — filter CRYPTO › ALL', cat: 'CRYPTO', asset: 'ALL' },
  { q: 'macro', label: 'news macro — filter MACRO', cat: 'MACRO', asset: 'ALL' },
  { q: 'indonesia', label: 'news indonesia — filter INDONESIA', cat: 'INDONESIA', asset: 'ALL' },
  { q: 'idn', label: 'news idn — filter INDONESIA', cat: 'INDONESIA', asset: 'ALL' },
  { q: 'global', label: 'news global — filter GLOBAL', cat: 'GLOBAL', asset: 'ALL' },
  { q: 'all', label: 'news all — semua berita', cat: 'ALL', asset: 'ALL' },
];
  V['paletteOpen'] = false;
  V['paletteItems'] = [];
  V['paletteSel'] = 0;
/* ---------- pencarian simbol + watchlist ---------- */
  V['SYM_KEY'] = 'odyssey_symbols_v1';
  V['WL_KEY'] = 'odyssey_watchlist_v1';
  V['SYM_TTL'] = 24 * 3600 * 1000;
  V['WL_MAX'] = 50;
  V['SYM_MAX_ROWS'] = 100;
  V['SYM_CATS'] = ['ALL', 'SPOT', 'FUTURES', 'SWAP'];
  V['SYM_EXCHS'] = ['ALL', 'BINANCE', 'BYBIT', 'OKX'];
  V['SYM_QUOTES'] = ['ALL', 'USDT', 'USDC', 'BTC', 'ETH', 'IDR'];
  V['SYM_QUOTE_OK'] = { USDT: 1, USDC: 1, BTC: 1, ETH: 1, IDR: 1 };
  V['symAll'] = [];
  V['symRows'] = [];
  V['symRowEls'] = [];
  V['symLoaded'] = false;
  V['symLoading'] = false;
  V['symSrcTxt'] = '';
  V['symErr'] = '';
  V['symSel'] = -1;
  V['symFilter'] = { cat: 'ALL', exch: 'ALL', quote: 'ALL' };
  V['watchlist'] = [];
/* ---------- alert harga ---------- */
  V['ALERT_KEY'] = 'odyssey_alerts_v1';
  V['ALERT_LABEL'] = { cross_above: 'Crosses Above', cross_below: 'Crosses Below', pct_change: '% Change 24j', value: 'Value (harga menyentuh target)' };
  V['alerts'] = [];
  V['lastAlertCheck'] = 0;
  V['audioCtx'] = null;
  V['alertSeq'] = 1;
/* ---------- paper trading (SIMULASI) ---------- */
  V['PAPER_KEY'] = 'odyssey_paper_v1';
  V['PAPER_START'] = 10000;
  V['paper'] = { balance: PAPER_START, positions: [], pending: [], history: [], nextId: 1, prices: {} };
  V['paperRefs'] = null;
  V['paperPosRefs'] = {};
  V['paperLastTick'] = 0;
  V['paperBuilt'] = false;


  /* ==================================================================
     LEFT PANEL — rail vertikal + panel market/watchlist/alerts/kalender/jurnal
     ================================================================== */
  function renderLeftPanel(name) {
  const p = name || state.leftPanel;
  if (p === 'market') renderMarketRail();
  else if (p === 'watchlist') renderWatchlistPanel();
  else if (p === 'alerts') renderAlertsPanel();
  else if (p === 'calendar') renderCalendarPanel();
  else if (p === 'journal') renderJournalPanel();
}

  function setLeftPanel(name) {
  if (LEFT_PANELS.indexOf(name) < 0) name = 'news';
  state.leftPanel = name;
  lsSet('odyssey.leftPanel', name);
  // if already expanded, stay expanded when switching
  if (!state.leftPanelExpanded) {
    syncLeftPanelUI();
  }
  if (name === 'market') {
    try { setCenterTab('market'); } catch (e) { /* noop */ }
  } else if (name === 'news') {
    try { renderNews(); } catch (e) { /* noop */ }
  }
  renderLeftPanel(name);
}

  function toggleRailCollapsed() {
  state.railCollapsed = !state.railCollapsed;
  lsSet('odyssey.railCollapsed', state.railCollapsed);
  syncLeftPanelUI();
  try { chartResizeDirty = true; bookDirty = true; fbDirty = true; vpResizeDirty = true; draw.dirty = true; } catch (e) { /* noop */ }
}

  function initLeftPanels() {
  if (!leftRailEl) return;
  const btns = leftRailEl.querySelectorAll('.rail-btn[data-panel]');
  for (let i = 0; i < btns.length; i++) {
    (function (b) {
      b.addEventListener('click', function () { setLeftPanel(b.getAttribute('data-panel')); });
      b.addEventListener('dblclick', function () {
        setLeftPanel(b.getAttribute('data-panel'));
        setLeftPanelExpanded(true);
      });
    })(btns[i]);
  }
  const rc = document.getElementById('rail-collapse');
  if (rc) rc.addEventListener('click', toggleRailCollapsed);
  if (LEFT_PANELS.indexOf(state.leftPanel) < 0) state.leftPanel = 'news';
  syncLeftPanelUI();
  renderLeftPanel(state.leftPanel);
  setInterval(function () {
    if (document.hidden) return;
    if (state.leftPanel === 'calendar') { try { calendarRefresh(); } catch (e) { /* noop */ } }
    else if (state.leftPanel === 'watchlist') { try { renderWatchlistPanel(); } catch (e) { /* noop */ } }
  }, 60000);
  setInterval(function () {
    if (document.hidden) return;
    if (state.leftPanel === 'watchlist') { try { renderWatchlistPanel(); } catch (e) { /* noop */ } }
  }, 5000);
}

  function renderMarketRail() {
  const el = document.getElementById('lpanel-market');
  if (!el) return;
  el.textContent = '';
  const head = h('div', 'lp-head');
  head.appendChild(h('b', '', 'TOP 10 · KAPITALISASI PASAR'));
  const open = h('button', 'lp-btn primary', 'Buka Market');
  open.type = 'button'; open.title = 'Buka tabel lengkap 50 koin di tab MARKET (tengah)';
  open.addEventListener('click', function () { setCenterTab('market'); });
  head.appendChild(open);
  el.appendChild(head);
  el.appendChild(h('div', 'lp-note', 'Ringkasan 10 koin teratas berdasarkan kapitalisasi pasar. Tabel lengkap 50 koin + sparkline ada di tab MARKET (tengah).'));
  const scroll = h('div', 'lp-scroll');
  const rows = (state.marketRows || []).slice().sort(function (a, b) {
    const ra = a && a.rank != null && Number.isFinite(+a.rank) ? +a.rank : 1e9;
    const rb = b && b.rank != null && Number.isFinite(+b.rank) ? +b.rank : 1e9;
    return ra - rb;
  }).slice(0, 10);
  if (!rows.length) {
    scroll.appendChild(h('div', 'lp-empty', state.marketLoading ? 'Memuat data pasar…' : ((state.marketErr || 'Data pasar belum tersedia.') + ' Buka tab MARKET untuk memuat ulang.')));
  } else {
    for (const r of rows) {
      const row = h('div', 'lp-row');
      row.title = 'Buka chart ' + r.sym + '/USDT';
      row.appendChild(h('span', 'lp-sub', r.rank != null ? '#' + r.rank : '—'));
      row.appendChild(h('span', 'lp-sym', r.sym || '—'));
      const nm = h('span', 'lp-name', r.name || '');
      row.appendChild(nm);
      row.appendChild(h('span', 'lp-num', r.price != null && Number.isFinite(+r.price) ? '$' + fmtPrice(+r.price, priceDecimals(+r.price)) : '—'));
      row.appendChild(h('span', 'lp-num ' + dirClass(r.chg24), fmtPct(r.chg24)));
      (function (sym) {
        row.addEventListener('click', function () {
          setCenterTab('chart');
          if (sym && (sym !== state.coin || !state.klines.length)) switchCoin(sym);
        });
      })(r.sym);
      scroll.appendChild(row);
    }
  }
  el.appendChild(scroll);
}

  function renderWatchlistPanel() {
  const el = document.getElementById('lpanel-watchlist');
  if (!el) return;
  el.textContent = '';
  const head = h('div', 'lp-head');
  head.appendChild(h('b', '', 'WATCHLIST · ' + watchlist.length + '/' + WL_MAX));
  const kel = h('button', 'lp-btn primary', 'Kelola');
  kel.type = 'button'; kel.title = 'Buka pencarian simbol untuk menambah / menghapus watchlist';
  kel.addEventListener('click', function () { openSymbolSearch(); });
  head.appendChild(kel);
  el.appendChild(head);
  const scroll = h('div', 'lp-scroll');
  if (!watchlist.length) {
    scroll.appendChild(h('div', 'lp-empty', 'Watchlist masih kosong. Klik "Kelola" lalu tekan ☆ pada simbol untuk menambahkannya.'));
    el.appendChild(scroll);
    return;
  }
  for (const it of watchlist) {
    const sym = String(it.b || it.s || '').replace(/\/.*$/, '');
    const row = h('div', 'lp-row');
    row.title = 'Buka chart ' + sym + '/USDT (' + it.e + ' ' + it.c + ')';
    const star = h('button', 'sr-star on', '★');
    star.type = 'button'; star.title = 'Hapus dari watchlist';
    star.addEventListener('click', function (ev) {
      ev.stopPropagation();
      const idx = wlIndex(it);
      if (idx >= 0) { watchlist.splice(idx, 1); saveWatchlist(); toast('WATCHLIST', it.s + ' dihapus dari watchlist.', true); }
      renderWatchlistPanel();
    });
    row.appendChild(star);
    row.appendChild(h('span', 'lp-sym', sym || it.s || '—'));
    row.appendChild(h('span', 'lp-sub', String(it.e || '') + ' ' + String(it.c || '')));
    let price = null, chg = null;
    const meta = coinMeta[sym] || {};
    if (sym === state.coin && Number.isFinite(state.livePrice)) { price = state.livePrice; chg = state.change24; }
    if (price == null && meta.price != null) price = meta.price;
    if (price == null) {
      for (const mr of state.marketRows) {
        if (mr && mr.sym === sym) { price = mr.price; chg = chg == null ? mr.chg24 : chg; break; }
      }
    }
    row.appendChild(h('span', 'lp-num', price != null && Number.isFinite(+price) ? '$' + fmtPrice(+price, priceDecimals(+price)) : '—'));
    row.appendChild(h('span', 'lp-num ' + dirClass(chg), fmtPct(chg)));
    (function (s2) {
      row.addEventListener('click', function () {
        if (!s2) return;
        setCenterTab('chart');
        if (s2 !== state.coin) switchCoin(s2);
      });
    })(sym);
    scroll.appendChild(row);
  }
  el.appendChild(scroll);
}

  function renderAlertsPanel() {
  const el = document.getElementById('lpanel-alerts');
  if (!el) return;
  el.textContent = '';
  const head = h('div', 'lp-head');
  head.appendChild(h('b', '', 'ALERTS · ' + alerts.length));
  const add = h('button', 'lp-btn primary', '+ Buat Alert');
  add.type = 'button'; add.title = 'Buka modal alert harga untuk ' + state.coin + '/USDT';
  add.addEventListener('click', function () { openAlertModal(); });
  head.appendChild(add);
  el.appendChild(head);
  const scroll = h('div', 'lp-scroll');
  if (!alerts.length) {
    scroll.appendChild(h('div', 'lp-empty', 'Belum ada alert. Klik "+ Buat Alert" untuk memantau level harga ' + state.coin + '/USDT.'));
    el.appendChild(scroll);
    return;
  }
  const groups = {}, order = [];
  for (const a of alerts) {
    if (!groups[a.sym]) { groups[a.sym] = []; order.push(a.sym); }
    groups[a.sym].push(a);
  }
  for (const sym of order) {
    const g = h('div', 'lp-alert-group');
    g.appendChild(h('div', 'lp-alert-sym', sym + '/USDT · ' + groups[sym].length + ' alert'));
    for (const a of groups[sym]) {
      const c = getCoin(sym);
      const condTxt = a.type === 'pct_change' ? 'Δ24j ≥ ' + a.value + '%'
        : (a.type === 'value' ? 'Sentuh ' : a.type === 'cross_above' ? 'Tembus ↑ ' : 'Tembus ↓ ') + fmtPrice(a.value, c.dec);
      const row = h('div', 'lp-row' + (a.triggered ? ' trig' : ''));
      row.title = 'Buka chart ' + sym + '/USDT';
      const info = h('div', 'lp-info');
      info.appendChild(h('div', 'lp-cond', condTxt + (a.msg ? ' — ' + a.msg : '')));
      info.appendChild(h('div', 'lp-sub', a.triggered ? ('TRIGGERED · ' + new Date(a.triggeredAt).toLocaleString('id-ID')) : ('Aktif · dibuat ' + new Date(a.createdAt).toLocaleString('id-ID'))));
      row.appendChild(info);
      const del = h('button', 'lp-btn danger', 'Hapus');
      del.type = 'button'; del.title = 'Hapus alert';
      del.addEventListener('click', function (ev) {
        ev.stopPropagation();
        alerts = alerts.filter(function (x) { return x.id !== a.id; });
        saveAlerts();
        renderAlertsPanel();
        try { if (alertModalEl && !alertModalEl.hidden) renderAlertModal(); } catch (e2) { /* noop */ }
        toast('ALERT', 'Alert ' + sym + '/USDT dihapus.', true);
      });
      row.appendChild(del);
      (function (s2) {
        row.addEventListener('click', function () {
          setCenterTab('chart');
          if (s2 !== state.coin) switchCoin(s2);
        });
      })(sym);
      g.appendChild(row);
    }
    scroll.appendChild(g);
  }
  el.appendChild(scroll);
}

  function calendarCountdown(ts, now) {
  const diff = ts - (now == null ? Date.now() : now);
  if (diff <= 0) return 'SELESAI';
  const totalMin = Math.floor(diff / 60000);
  const d = Math.floor(totalMin / 1440), h = Math.floor((totalMin % 1440) / 60), m = totalMin % 60;
  if (d > 0) return d + 'h ' + h + 'j';
  if (h > 0) return h + 'j ' + m + 'm';
  return Math.max(1, m) + 'm';
}

  function calendarBuildEvents() {
  const ev = [];
  const addIso = function (list, hh, mm, flag, name) {
    for (const ds of list) {
      const p = String(ds).split('-');
      const y = +p[0], mo = +p[1], d = +p[2];
      if (!y || !mo || !d) continue;
      ev.push({ ts: Date.UTC(y, mo - 1, d, hh - 7, mm), flag: flag, name: name });
    }
  };
  addIso(FOMC_DATES, 14, 0, '🇺🇸', 'FOMC — Keputusan Suku Bunga The Fed');
  addIso(CPI_DATES, 20, 30, '🇺🇸', 'US CPI — Inflasi Konsumen');
  addIso(BI_DATES, 14, 0, '🇮🇩', 'BI Rate — Rapat Dewan Gubernur BI');
  for (const n of calendarNfpDates()) ev.push(n);
  ev.sort(function (a, b) { return a.ts - b.ts; });
  return ev;
}

  function calendarNfpDates() {
  const out = [];
  const y = new Date().getFullYear();
  for (let yy = y - 1; yy <= y + 1; yy++) {
    for (let m = 1; m <= 12; m++) {
      const first = new Date(Date.UTC(yy, m - 1, 1));
      const dow = first.getUTCDay();
      const day = 1 + ((5 - dow + 7) % 7);
      out.push({ ts: Date.UTC(yy, m - 1, day, 13, 30), flag: '🇺🇸', name: 'US Non-Farm Payrolls (NFP)' });
    }
  }
  return out;
}

  function renderCalendarPanel() {
  const el = document.getElementById('lpanel-calendar');
  if (!el) return;
  el.textContent = '';
  const head = h('div', 'lp-head');
  head.appendChild(h('b', '', 'JADWAL EKONOMI'));
  head.appendChild(h('span', 'lp-sub', 'WIB'));
  el.appendChild(head);
  el.appendChild(h('div', 'lp-note', 'JADWAL EKONOMI (perkiraan terjadwal). Tanggal FOMC/CPI/BI adalah jadwal resmi; NFP dihitung otomatis (Jumat pertama tiap bulan).'));
  const scroll = h('div', 'lp-scroll');
  const now = Date.now();
  const all = calendarBuildEvents();
  const upcoming = all.filter(function (e) { return e.ts > now; });
  const past = all.filter(function (e) { return e.ts <= now; }).reverse();
  const seen = {};
  const uniq = [];
  for (const e of upcoming.concat(past)) {
    const key = e.ts + '|' + e.name;
    if (seen[key]) continue;
    seen[key] = 1; uniq.push(e);
  }
  const refs = [];
  const mkRow = function (e) {
    const row = h('div', 'cal-row' + (e.ts <= now ? ' past' : ''));
    const dt = new Date(e.ts);
    const ds = dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', timeZone: 'Asia/Jakarta' });
    const yr = dt.toLocaleDateString('id-ID', { year: '2-digit', timeZone: 'Asia/Jakarta' });
    row.appendChild(h('span', 'cal-date', ds + ' ' + yr));
    row.appendChild(h('span', 'cal-flag', e.flag || '•'));
    row.appendChild(h('span', 'cal-name', e.name));
    const cd = h('span', 'cal-cd', calendarCountdown(e.ts, now));
    row.appendChild(cd);
    row.title = e.name + ' · ' + dt.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB';
    refs.push({ row: row, cd: cd, ts: e.ts });
    return row;
  };
  if (!uniq.length) scroll.appendChild(h('div', 'lp-empty', 'Belum ada jadwal ekonomi.'));
  for (const e of uniq) scroll.appendChild(mkRow(e));
  el.appendChild(scroll);
  el._calRefs = refs;
}

  function calendarRefresh() {
  const el = document.getElementById('lpanel-calendar');
  if (!el || !el._calRefs) return;
  const now = Date.now();
  let crossed = false;
  for (const r of el._calRefs) {
    const past = r.ts <= now;
    if (past && !r.row.classList.contains('past')) crossed = true;
    r.row.classList.toggle('past', past);
    const txt = calendarCountdown(r.ts, now);
    if (r.cd.textContent !== txt) r.cd.textContent = txt;
  }
  if (crossed) renderCalendarPanel();
}

  function loadJournal() {
  try {
    const raw = lsGet(JOURNAL_KEY, []);
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const n of raw) {
      if (n && typeof n.text === 'string' && n.text.trim()) out.push({ id: n.id || ('j' + (+n.ts || 0)), ts: +n.ts || 0, text: n.text.slice(0, 4000) });
    }
    out.sort(function (a, b) { return b.ts - a.ts; });
    return out.slice(0, JOURNAL_MAX);
  } catch (e) { return []; }
}

  function saveJournal(list) {
  try { lsSet(JOURNAL_KEY, (Array.isArray(list) ? list : []).slice(0, JOURNAL_MAX)); } catch (e) { /* storage penuh / diblokir */ }
}

  function renderJournalPanel() {
  const el = document.getElementById('lpanel-journal');
  if (!el) return;
  const prevTa = document.getElementById('journal-input');
  const draft = prevTa ? prevTa.value : '';
  el.textContent = '';
  const notes = loadJournal();
  const head = h('div', 'lp-head');
  head.appendChild(h('b', '', 'JURNAL TRADING'));
  head.appendChild(h('span', 'lp-sub', notes.length + '/' + JOURNAL_MAX));
  el.appendChild(head);
  const form = h('div', 'jr-form');
  const ta = document.createElement('textarea');
  ta.id = 'journal-input';
  ta.placeholder = 'Tulis catatan trading, rencana, atau evaluasi…';
  ta.maxLength = 4000;
  ta.value = draft;
  ta.spellcheck = false;
  form.appendChild(ta);
  const btnRow = h('div', 'jr-btn-row');
  btnRow.appendChild(h('span', 'lp-sub', 'Lokal · Ctrl+Enter simpan'));
  const save = h('button', 'lp-btn primary', 'Simpan');
  save.type = 'button'; save.id = 'journal-save';
  const doSave = function () {
    const text = String(ta.value || '').trim();
    if (!text) { toast('JURNAL', 'Catatan masih kosong.', true); try { ta.focus(); } catch (e) { /* noop */ } return; }
    const list = loadJournal();
    list.unshift({ id: 'j' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(), text: text.slice(0, 4000) });
    saveJournal(list.slice(0, JOURNAL_MAX));
    ta.value = '';
    renderJournalPanel();
    toast('JURNAL', 'Catatan tersimpan (' + Math.min(list.length, JOURNAL_MAX) + '/' + JOURNAL_MAX + ').', false);
    const inp = document.getElementById('journal-input'); if (inp) { try { inp.focus(); } catch (e) { /* noop */ } }
  };
  save.addEventListener('click', doSave);
  ta.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); doSave(); } });
  btnRow.appendChild(save);
  form.appendChild(btnRow);
  el.appendChild(form);
  const scroll = h('div', 'lp-scroll');
  if (!notes.length) {
    scroll.appendChild(h('div', 'lp-empty', 'Belum ada catatan. Tulis di atas lalu klik "Simpan".'));
  } else {
    for (const n of notes) {
      const box = h('div', 'jr-note');
      const meta = h('div', 'jr-meta');
      meta.appendChild(h('span', 'jr-ts', new Date(n.ts).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' })));
      const del = h('button', 'lp-btn danger', 'Hapus');
      del.type = 'button'; del.title = 'Hapus catatan ini';
      del.addEventListener('click', function () {
        const list = loadJournal().filter(function (x) { return x.id !== n.id; });
        saveJournal(list);
        renderJournalPanel();
        toast('JURNAL', 'Catatan dihapus.', true);
      });
      meta.appendChild(del);
      box.appendChild(meta);
      box.appendChild(h('div', 'jr-text', n.text));
      scroll.appendChild(box);
    }
  }
  el.appendChild(scroll);
}

  /* ==================================================================
     FLOW STRIP — LONG/SHORT (Binance Futures → Bybit → OKX) + BUY/SELL taker
     ================================================================== */
  function flowFmtNum(v, dec) {
  if (v == null || !Number.isFinite(+v)) return '—';
  const n = +v, a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return (n / 1e3).toFixed(2) + 'K';
  const d = dec == null ? 2 : dec;
  return n.toFixed(d);
}

  async function fetchLongShort(sym) {
  const pair = sym + 'USDT';
  try {
    const j = await fetchJSON('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=' + pair + '&period=5m&limit=1', { timeout: 6000 });
    const it = Array.isArray(j) && j.length ? j[j.length - 1] : null;
    if (it && Number.isFinite(+it.longAccount) && Number.isFinite(+it.shortAccount) && (+it.longAccount + +it.shortAccount) > 0) {
      const la = +it.longAccount, sa = +it.shortAccount;
      return { longPct: la * 100, shortPct: sa * 100, longAcc: null, shortAcc: null, src: 'BINANCE FUTURES' };
    }
  } catch (e) { /* coba Bybit */ }
  try {
    const j = await fetchJSON('https://api.bybit.com/v5/market/account-ratio?category=linear&symbol=' + pair + '&period=5min&limit=1', { timeout: 6000 });
    const it = j && j.result && Array.isArray(j.result.list) && j.result.list.length ? j.result.list[0] : null;
    if (it && Number.isFinite(+it.buyRatio) && Number.isFinite(+it.sellRatio) && (+it.buyRatio + +it.sellRatio) > 0) {
      return { longPct: +it.buyRatio * 100, shortPct: +it.sellRatio * 100, longAcc: null, shortAcc: null, src: 'BYBIT' };
    }
  } catch (e2) { /* coba OKX */ }
  try {
    const j = await fetchJSON('https://www.okx.com/api/v5/rubik/stat/contracts/long-short-account-ratio?ccy=' + encodeURIComponent(sym) + '&period=5m', { timeout: 6000 });
    const it = j && Array.isArray(j.data) && j.data.length ? j.data[0] : null;
    const ratio = it ? +it[1] : NaN;
    if (Number.isFinite(ratio) && ratio >= 0) {
      const longPct = (ratio / (1 + ratio)) * 100;
      return { longPct: longPct, shortPct: 100 - longPct, longAcc: null, shortAcc: null, src: 'OKX' };
    }
  } catch (e3) { /* tidak tersedia */ }
  return null;
}

  function computeTakerFlow(kl) {
  if (!Array.isArray(kl) || !kl.length) return null;
  const n = Math.min(24, kl.length);
  let buy = 0, sell = 0, est = false;
  for (let i = kl.length - n; i < kl.length; i++) {
    const k = kl[i];
    if (!k) continue;
    const vol = Number.isFinite(+k.volume) ? Math.max(0, +k.volume) : 0;
    if (k.takerBuy != null && Number.isFinite(+k.takerBuy)) {
      const tb = Math.min(vol, Math.max(0, +k.takerBuy));
      buy += tb; sell += Math.max(0, vol - tb);
    } else {
      est = true;
      if (+k.close >= +k.open) buy += vol; else sell += vol;
    }
  }
  const tot = buy + sell;
  if (!(tot > 0)) return null;
  return { buyPct: (buy / tot) * 100, sellPct: (sell / tot) * 100, buyVol: buy, sellVol: sell, est: est, n: n, unit: getCoin(state.coin).sym };
}

  function clearFlowStrip() {
  flowState.ls = null; flowState.lsDone = false; flowState.sym = ''; flowState.updatedAt = 0;
  const setTxt = function (id, t) { const e = document.getElementById(id); if (e) e.textContent = t; };
  setTxt('fs-long', '—'); setTxt('fs-short', '—'); setTxt('fs-buy', '—'); setTxt('fs-sell', '—');
  const bl = document.getElementById('fs-long-bar'), bb = document.getElementById('fs-buy-bar');
  if (bl) { bl.style.width = '50%'; bl.className = 'up'; }
  if (bb) { bb.style.width = '50%'; bb.className = 'up'; }
  const strip = document.getElementById('flow-strip');
  if (strip) { strip.classList.remove('fs-empty'); strip.title = ''; }
  const tag = document.getElementById('fs-tag'); if (tag) tag.hidden = true;
  const rows = strip ? strip.querySelectorAll('.fs-row') : [];
  for (let i = 0; i < rows.length; i++) rows[i].title = '';
}

  function renderFlowStrip() {
  const strip = document.getElementById('flow-strip');
  if (!strip) return;
  const sym = state.coin;
  const ls = flowState.sym === sym ? flowState.ls : null;
  const lsDone = flowState.sym === sym && !!flowState.lsDone;
  const tk = computeTakerFlow(state.klines);
  const hasLs = !!(ls && Number.isFinite(ls.longPct) && Number.isFinite(ls.shortPct));
  const noDeriv = lsDone && !hasLs;
  const hasTk = !!(tk && Number.isFinite(tk.buyPct) && Number.isFinite(tk.sellPct));
  const setTxt = function (id, t) { const e = document.getElementById(id); if (e && e.textContent !== t) e.textContent = t; };
  const setBar = function (id, pct, up) {
    const e = document.getElementById(id);
    if (!e) return;
    e.style.width = clamp(Number.isFinite(pct) ? pct : 50, 0, 100).toFixed(1) + '%';
    const cls = up ? 'up' : 'down';
    if (e.className !== cls) e.className = cls;
  };
  const showLs = hasLs && !noDeriv;
  setTxt('fs-long', showLs ? ls.longPct.toFixed(1) + '%' : '—');
  setTxt('fs-short', showLs ? ls.shortPct.toFixed(1) + '%' : '—');
  setTxt('fs-buy', hasTk ? tk.buyPct.toFixed(1) + '%' : '—');
  setTxt('fs-sell', hasTk ? tk.sellPct.toFixed(1) + '%' : '—');
  setBar('fs-long-bar', showLs ? ls.longPct : 50, showLs ? ls.longPct >= 50 : true);
  setBar('fs-buy-bar', hasTk ? tk.buyPct : 50, hasTk ? tk.buyPct >= 50 : true);
  const tag = document.getElementById('fs-tag');
  if (tag) tag.hidden = !(hasTk && tk.est);
  const note = document.getElementById('fs-note');
  if (!hasLs) {
    strip.classList.toggle('fs-empty', !hasTk);
    if (note) note.textContent = hasTk
      ? 'Rasio LONG/SHORT tidak tersedia untuk ' + sym + ' — baris BUY/SELL dari taker volume.'
      : 'Data LONG/SHORT & taker volume tidak tersedia untuk ' + sym;
  } else {
    strip.classList.remove('fs-empty');
  }
  const rows = strip.querySelectorAll('.fs-row');
  if (rows.length >= 2) {
    rows[0].title = showLs
      ? ('Long ' + ls.longPct.toFixed(1) + '% akun · Short ' + ls.shortPct.toFixed(1) + '% akun · rasio L/S ' + (ls.shortPct > 0 ? (ls.longPct / ls.shortPct).toFixed(2) : '∞') + ' · ' + ls.src)
      : '';
    rows[1].title = hasTk
      ? ('Buy ' + flowFmtNum(tk.buyVol) + ' ' + tk.unit + ' · Sell ' + flowFmtNum(tk.sellVol) + ' ' + tk.unit + (tk.est ? ' · ESTIMASI (close ≥ open)' : '') + ' · ' + tk.n + ' candle terakhir')
      : '';
  }
  strip.title = rows.length >= 2 ? (rows[0].title || rows[1].title || '') : '';
}

  async function flowRefresh() {
  const sym = state.coin;
  const req = ++flowState.req;
  if (flowState.sym !== sym) { flowState.sym = sym; flowState.ls = null; flowState.lsDone = false; }
  let ls = null;
  try { ls = await fetchLongShort(sym); } catch (e) { ls = null; }
  if (req !== flowState.req || state.coin !== sym) return;
  flowState.ls = ls;
  flowState.lsDone = true;
  flowState.updatedAt = Date.now();
  try { renderFlowStrip(); } catch (e2) { /* noop */ }
}

  function flowOnCoinChange() {
  clearFlowStrip();
  flowState.sym = state.coin; flowState.ls = null; flowState.lsDone = false;
  try { renderFlowStrip(); } catch (e) { /* noop */ }
  flowRefresh().catch(function () { /* noop */ });
}

  function initFlowStrip() {
  if (!document.getElementById('flow-strip')) return;
  flowState.sym = state.coin; flowState.ls = null; flowState.lsDone = false;
  try { renderFlowStrip(); } catch (e) { /* noop */ }
  flowRefresh().catch(function () { /* noop */ });
  if (flowState.timer) { try { clearInterval(flowState.timer); } catch (e) { /* noop */ } }
  flowState.timer = setInterval(function () {
    if (document.hidden) return;
    flowRefresh().catch(function () { /* noop */ });
  }, FLOW_REFRESH_MS);
  if (!flowState.bound) {
    flowState.bound = true;
    O.bus.on('coin-change', function () { try { flowOnCoinChange(); } catch (e) { /* noop */ } });
    O.bus.on('klines', function () { try { renderFlowStrip(); } catch (e) { /* noop */ } });
  }
}

  /* O.panels - public surface of this module */
  var __ns = O.panels = O.panels || {};
  [
        ['NEWS_CATS', 'NEWS_CATS'],
        ['NEWS_ASSETS', 'NEWS_ASSETS'],
        ['ASSET_CAT', 'ASSET_CAT'],
        ['SENT_CLASS', 'SENT_CLASS'],
        ['TAG_CLASS', 'TAG_CLASS'],
        ['newsCatBtns', 'newsCatBtns'],
        ['newsAssetBtns', 'newsAssetBtns'],
        ['assetChipsEl', 'assetChipsEl'],
        ['newsSeen', 'newsSeen'],
        ['buildNewsFilters', 'buildNewsFilters'],
        ['initLeftPanels', 'initLeftPanels'],
        ['setLeftPanel', 'setLeftPanel'],
        ['toggleRailCollapsed', 'toggleRailCollapsed'],
        ['renderLeftPanel', 'renderLeftPanel'],
        ['initFlowStrip', 'initFlowStrip'],
        ['flowRefresh', 'flowRefresh'],
        ['flowOnCoinChange', 'flowOnCoinChange'],
        ['clearFlowStrip', 'clearFlowStrip'],
        ['renderFlowStrip', 'renderFlowStrip'],
        ['computeTakerFlow', 'computeTakerFlow'],
        ['fetchLongShort', 'fetchLongShort'],
        ['renderCalendarPanel', 'renderCalendarPanel'],
        ['renderJournalPanel', 'renderJournalPanel'],
        ['renderWatchlistPanel', 'renderWatchlistPanel'],
        ['renderAlertsPanel', 'renderAlertsPanel'],
        ['renderMarketRail', 'renderMarketRail'],
        ['syncNewsFilterUI', 'syncNewsFilterUI'],
        ['setNewsFilter', 'setNewsFilter'],
        ['newsPass', 'newsPass'],
        ['normalizeNews', 'normalizeNews'],
        ['makeNewsRow', 'makeNewsRow'],
        ['makeOfflineBlock', 'makeOfflineBlock'],
        ['renderNews', 'renderNews'],
        ['addNews', 'addNews'],
        ['newsWS', 'newsWS'],
        ['newsRetryTimer', 'newsRetryTimer'],
        ['newsAttempts', 'newsAttempts'],
        ['newsURL', 'newsURL'],
        ['connectNewsWS', 'connectNewsWS'],
        ['newsDown', 'newsDown'],
        ['backendOk', 'backendOk'],
        ['checkBackend', 'checkBackend'],
        ['fundCache', 'fundCache'],
        ['fundReq', 'fundReq'],
        ['fundingData', 'fundingData'],
        ['fundingReq', 'fundingReq'],
        ['resolveCg', 'resolveCg'],
        ['fundShell', 'fundShell'],
        ['renderFundSkeleton', 'renderFundSkeleton'],
        ['renderFundError', 'renderFundError'],
        ['renderFundamental', 'renderFundamental'],
        ['loadFundamental', 'loadFundamental'],
        ['loadFunding', 'loadFunding'],
        ['fillFunding', 'fillFunding'],
        ['seasonBusy', 'seasonBusy'],
        ['seasonRetryTimer', 'seasonRetryTimer'],
        ['seasonApplyUI', 'seasonApplyUI'],
        ['computeSeason', 'computeSeason'],
        ['fetchCgSeason', 'fetchCgSeason'],
        ['fetchPaprikaSeason', 'fetchPaprikaSeason'],
        ['loadSeason', 'loadSeason'],
        ['MACRO_COUNTRIES', 'MACRO_COUNTRIES'],
        ['macroRowEls', 'macroRowEls'],
        ['macroBusy', 'macroBusy'],
        ['wbFetch', 'wbFetch'],
        ['fetchFxRates', 'fetchFxRates'],
        ['macroFmtGdp', 'macroFmtGdp'],
        ['macroFmtInfl', 'macroFmtInfl'],
        ['macroFmtUnemp', 'macroFmtUnemp'],
        ['macroFmtRate', 'macroFmtRate'],
        ['buildMacroTable', 'buildMacroTable'],
        ['toggleMacro', 'toggleMacro'],
        ['highlightMacro', 'highlightMacro'],
        ['loadMacro', 'loadMacro'],
        ['MARKET_TTL', 'MARKET_TTL'],
        ['MARKET_KEY', 'MARKET_KEY'],
        ['MARKET_COLS', 'MARKET_COLS'],
        ['mktTbody', 'mktTbody'],
        ['mktSourceEl', 'mktSourceEl'],
        ['mktUpdatedEl', 'mktUpdatedEl'],
        ['mktErrEl', 'mktErrEl'],
        ['mktErrTxt', 'mktErrTxt'],
        ['sortHeads', 'sortHeads'],
        ['buildMarketView', 'buildMarketView'],
        ['setMarketSort', 'setMarketSort'],
        ['marketSortVal', 'marketSortVal'],
        ['drawSparkOn', 'drawSparkOn'],
        ['priceDecimals', 'priceDecimals'],
        ['renderMarket', 'renderMarket'],
        ['updateMarketMeta', 'updateMarketMeta'],
        ['numOrNull', 'numOrNull'],
        ['registerMarketCoins', 'registerMarketCoins'],
        ['mapCgMarket', 'mapCgMarket'],
        ['mapPaprika', 'mapPaprika'],
        ['loadMarket', 'loadMarket'],
        ['NEWS_PRESETS', 'NEWS_PRESETS'],
        ['paletteOpen', 'paletteOpen'],
        ['paletteItems', 'paletteItems'],
        ['paletteSel', 'paletteSel'],
        ['paletteCommands', 'paletteCommands'],
        ['markPaletteSel', 'markPaletteSel'],
        ['updatePalette', 'updatePalette'],
        ['openPalette', 'openPalette'],
        ['closePalette', 'closePalette'],
        ['runPaletteItem', 'runPaletteItem'],
        ['clearAll', 'clearAll'],
        ['toast', 'toast'],
        ['SYM_KEY', 'SYM_KEY'],
        ['WL_KEY', 'WL_KEY'],
        ['SYM_TTL', 'SYM_TTL'],
        ['WL_MAX', 'WL_MAX'],
        ['SYM_MAX_ROWS', 'SYM_MAX_ROWS'],
        ['SYM_CATS', 'SYM_CATS'],
        ['SYM_EXCHS', 'SYM_EXCHS'],
        ['SYM_QUOTES', 'SYM_QUOTES'],
        ['SYM_QUOTE_OK', 'SYM_QUOTE_OK'],
        ['symAll', 'symAll'],
        ['symRows', 'symRows'],
        ['symRowEls', 'symRowEls'],
        ['symLoaded', 'symLoaded'],
        ['symLoading', 'symLoading'],
        ['symSrcTxt', 'symSrcTxt'],
        ['symErr', 'symErr'],
        ['symSel', 'symSel'],
        ['symFilter', 'symFilter'],
        ['watchlist', 'watchlist'],
        ['wlKey', 'wlKey'],
        ['loadWatchlist', 'loadWatchlist'],
        ['wlIndex', 'wlIndex'],
        ['saveWatchlist', 'saveWatchlist'],
        ['symParseBinance', 'symParseBinance'],
        ['symParseBybit', 'symParseBybit'],
        ['symParseOkx', 'symParseOkx'],
        ['loadSymbols', 'loadSymbols'],
        ['symChipRow', 'symChipRow'],
        ['renderSymChips', 'renderSymChips'],
        ['symScore', 'symScore'],
        ['symComputeRows', 'symComputeRows'],
        ['updateSymStatus', 'updateSymStatus'],
        ['markSymSel', 'markSymSel'],
        ['renderSymList', 'renderSymList'],
        ['symToggleWl', 'symToggleWl'],
        ['openSymbolSearch', 'openSymbolSearch'],
        ['closeSymbolSearch', 'closeSymbolSearch'],
        ['symPick', 'symPick'],
        ['ALERT_KEY', 'ALERT_KEY'],
        ['ALERT_LABEL', 'ALERT_LABEL'],
        ['alerts', 'alerts'],
        ['lastAlertCheck', 'lastAlertCheck'],
        ['audioCtx', 'audioCtx'],
        ['alertSeq', 'alertSeq'],
        ['loadAlerts', 'loadAlerts'],
        ['saveAlerts', 'saveAlerts'],
        ['beep', 'beep'],
        ['openAlertModal', 'openAlertModal'],
        ['renderAlertModal', 'renderAlertModal'],
        ['alertsTick', 'alertsTick'],
        ['PAPER_KEY', 'PAPER_KEY'],
        ['PAPER_START', 'PAPER_START'],
        ['paper', 'paper'],
        ['paperRefs', 'paperRefs'],
        ['paperPosRefs', 'paperPosRefs'],
        ['paperLastTick', 'paperLastTick'],
        ['paperBuilt', 'paperBuilt'],
        ['loadPaper', 'loadPaper'],
        ['savePaper', 'savePaper'],
        ['money', 'money'],
        ['moneySigned', 'moneySigned'],
        ['pnum', 'pnum'],
        ['buildPaperPanel', 'buildPaperPanel'],
        ['paperCalc', 'paperCalc'],
        ['paperUpdateLive', 'paperUpdateLive'],
        ['paperRender', 'paperRender'],
        ['paperOrder', 'paperOrder'],
        ['paperClose', 'paperClose'],
        ['paperCloseManual', 'paperCloseManual'],
        ['paperTick', 'paperTick'],
        ['paperReset', 'paperReset'],
        ['togglePaper', 'togglePaper']
  ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true,
      configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
  /* ------------------------------------------------------------------ */
  /* bus listener - orderbook flags are set by the depth stream         */
  /* ------------------------------------------------------------------ */
  O.bus.on('depth', function () { bookDirty = true; });

})();
