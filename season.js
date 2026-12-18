/* =====================================================================
   ODYSSEY - season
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
  function buildSeasonPage() {
  viewSeasonEl.textContent = '';
  const page = h('div', 'season-page');
  try {
    const head = h('div', 'season-head');
    head.appendChild(h('div', 'season-title', 'ALTCOIN SEASON INDEX'));
    head.appendChild(h('div', 'season-sub', 'dihitung dari 50 koin teratas · Binance daily'));
    const per = h('div', 'season-period');
    for (const p of [['90d', '90 HARI'], ['30d', '30 HARI'], ['1y', '1 TAHUN']]) { const b = h('button', 'sp-chip', p[1]); b.type = 'button'; b.dataset.p = p[0]; b.addEventListener('click', function () { seasonSetPeriod(p[0]); }); per.appendChild(b); }
    head.appendChild(per);
    page.appendChild(head);
    const status = h('div', 'season-status'); status.id = 'season-status'; status.hidden = true;
    page.appendChild(status);
    const grid = h('div', 'season-grid');
    grid.appendChild(seasonBlockGauge());
    grid.appendChild(seasonBlockStats());
    page.appendChild(grid);
    grid.appendChild(seasonBlockCalendar());
    page.appendChild(seasonNote());
    viewSeasonEl.appendChild(page);
    seasonPageEl = page;
    if (state.tab === 'season') onSeasonShown();
  } catch (e) { viewSeasonEl.appendChild(h('div', 'season-empty', 'Gagal menyusun halaman Season. Coba muat ulang.')); console.warn('seasonPage', e); }
}

  function seasonNote() { const n = h('div', 'season-note'); n.textContent = 'Definisi: Altcoin Season = index ≥ 75 · Bitcoin Season = index ≤ 25 · Netral = 26–74. Riwayat dihitung dari return 90 hari tiap koin terhadap Bitcoin, memakai kline harian Binance (cache 24 jam). Klik kotak kalender untuk melompat ke chart pada timeframe 1D.'; return n; }

  function seasonBlockGauge() {
  const card = h('div', 'season-card');
  card.appendChild(h('div', 'sc-title', 'KONDISI SAAT INI'));
  const score = h('div', 'gauge-score', '—'); score.id = 'season-score';
  card.appendChild(score);
  const st = h('div', 'gauge-status', 'Menghitung…'); st.id = 'season-gstatus';
  card.appendChild(st);
  const bar = h('div', 'gauge-bar');
  const marker = h('div', 'gauge-marker'); marker.id = 'season-marker'; marker.style.left = '1%';
  bar.appendChild(marker);
  card.appendChild(bar);
  const labels = h('div', 'gauge-labels'); labels.appendChild(h('span', '', 'BITCOIN SEASON')); labels.appendChild(h('span', '', 'ALTCOIN SEASON'));
  card.appendChild(labels);
  const ticks = h('div', 'gauge-ticks'); ticks.appendChild(h('span', '', '0')); ticks.appendChild(h('span', '', '25')); ticks.appendChild(h('span', '', '50')); ticks.appendChild(h('span', '', '75')); ticks.appendChild(h('span', '', '100'));
  card.appendChild(ticks);
  const meta = h('div', 'gauge-meta', '—'); meta.id = 'season-meta';
  card.appendChild(meta);
  return card;
}

  function seasonBlockStats() {
  const card = h('div', 'season-card');
  card.appendChild(h('div', 'sc-title', 'STATISTIK'));
  const tbl = h('table', 'season-table');
  const thead = h('thead'); const tr = h('tr'); tr.appendChild(h('th', '', 'Metrik')); tr.appendChild(h('th', 'alt', 'Altcoin')); tr.appendChild(h('th', 'btc', 'Bitcoin')); thead.appendChild(tr); tbl.appendChild(thead);
  const tbody = h('tbody'); tbody.id = 'season-stats';
  const rows = [['Hari sejak Season terakhir', 'daysSince'], ['Rata-rata hari antar Season', 'avgGap'], ['Streak terpanjang tanpa Season', 'maxStreak'], ['Rata-rata panjang Season (hari)', 'avgLen'], ['Season terpanjang (hari)', 'maxLen'], ['Total hari Season', 'totalDays']];
  for (const r of rows) { const trr = h('tr'); trr.appendChild(h('td', '', r[0])); const ta = h('td', 'alt', '—'); ta.id = 'st-alt-' + r[1]; const tb = h('td', 'btc', '—'); tb.id = 'st-btc-' + r[1]; trr.appendChild(ta); trr.appendChild(tb); tbody.appendChild(trr); }
  tbl.appendChild(tbody); card.appendChild(tbl);
  const note = h('div', 'season-note'); note.id = 'season-stats-note'; note.textContent = 'Statistik historis sedang dikumpulkan.';
  card.appendChild(note);
  return card;
}

  function seasonBlockCalendar() {
  const card = h('div', 'season-card');
  card.appendChild(h('div', 'sc-title', 'FLIP CALENDAR — RIWAYAT MUSIM'));
  const legend = h('div', 'cal-legend');
  legend.appendChild(makeLegend('var(--data-up)', 'Altcoin Season (≥75)'));
  legend.appendChild(makeLegend('var(--data-neutral)', 'Netral (26–74)'));
  legend.appendChild(makeLegend('var(--accent-amber)', 'Bitcoin Season (≤25)'));
  legend.appendChild(makeLegend('var(--bg-hover)', 'Tanpa data'));
  card.appendChild(legend);
  const scroll = h('div', 'cal-scroll');
  const grid = h('div', 'cal-grid'); grid.id = 'season-cal';
  scroll.appendChild(grid); card.appendChild(scroll);
  return card;
}

  function makeLegend(color, label) { const lg = h('div', 'cal-lg'); const sw = h('div', 'cal-sw'); sw.style.background = color; lg.appendChild(sw); lg.appendChild(h('span', '', label)); return lg; }

  function seasonSetPeriod(p) {
  seasonPeriod = p;
  const chips = viewSeasonEl.querySelectorAll('.sp-chip');
  for (const c of chips) c.classList.toggle('active', c.dataset.p === p);
  seasonPaint();
}

  function seasonComputeAndRender() { seasonPaint(); }

  function seasonPaint() {
  const sc = document.getElementById('season-score'); const st = document.getElementById('season-gstatus');
  const meta = document.getElementById('season-meta'); const marker = document.getElementById('season-marker');
  if (seasonLoading) {
    if (sc) sc.textContent = '…'; if (st) st.textContent = 'Memuat data historis…'; seasonStatusShow('⏳ ' + (seasonProgress || 'Menghitung kembali Altcoin Season Index…'), false);
    return;
  }
  if (!seasonHist || !Array.isArray(seasonHist.values) || !seasonHist.values.length) {
    if (sc) sc.textContent = '—'; if (st) st.textContent = 'Data belum tersedia';
    seasonStatusShow('Data historis sedang dikumpulkan dari Binance (50 koin teratas). Refres otomatis maksimal 1× per 24 jam. Ini mungkin perlu beberapa detik.', true);
    return;
  }
  const v = seasonHist.values; const idx = v.length - 1; const cur = v[idx];
  if (sc) { sc.textContent = String(cur); const small = h('small'); small.textContent = ' / 100'; sc.appendChild(small); }
  if (st) { st.textContent = seasonLabel(cur); st.style.color = seasonColor(cur); }
  if (marker) marker.style.left = Math.max(0, Math.min(100, cur)) + '%';
  if (meta) meta.textContent = '';
  if (meta) { meta.textContent = (seasonHist.dates ? new Date(seasonHist.dates[idx] * 1000).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '') + ' · n=' + (seasonHist.n || 0) + ' koin · BTC ref ' + (seasonHist.btcPct != null ? (seasonHist.btcPct.toFixed(1) + '%') : '—'); }
  seasonStats();
}

  function seasonColor(v) { return v >= 75 ? 'var(--data-up)' : v <= 25 ? 'var(--accent-amber)' : 'var(--data-neutral)'; }

  function seasonLabel(v) { return v >= 75 ? 'Ini Altcoin Season!' : v <= 25 ? 'Ini BUKAN Altcoin Season!' : 'Pasar Netral'; }

  function seasonStatusShow(msg, warn) { const el = document.getElementById('season-status'); if (!el) return; el.textContent = msg; el.classList.toggle('warn', warn); el.hidden = false; }

  function seasonStats() {
  const v = seasonHist ? seasonHist.values : null;
  const tb = document.getElementById('season-stats'); if (!tb || !v || !v.length) return;
  const alt = makeBoolArr(v, 75, 'gt'); const btc = makeBoolArr(v, 25, 'lt');
  const fill = function (id, val) { const el = document.getElementById(id); if (el) el.textContent = val == null ? '—' : String(val); };
  const altStats = seasonComputeStats(alt, v); const btcStats = seasonComputeStats(btc, v);
  fill('st-alt-daysSince', altStats.daysSince); fill('st-alt-avgGap', altStats.avgGap); fill('st-alt-maxStreak', altStats.maxStreak); fill('st-alt-avgLen', altStats.avgLen); fill('st-alt-maxLen', altStats.maxLen); fill('st-alt-totalDays', altStats.totalDays);
  fill('st-btc-daysSince', btcStats.daysSince); fill('st-btc-avgGap', btcStats.avgGap); fill('st-btc-maxStreak', btcStats.maxStreak); fill('st-btc-avgLen', btcStats.avgLen); fill('st-btc-maxLen', btcStats.maxLen); fill('st-btc-totalDays', btcStats.totalDays);
  const note = document.getElementById('season-stats-note'); if (note) { note.textContent = 'Season Altcoin = hari index ≥ 75 · Season Bitcoin = hari index ≤ 25. Dihitung dari rentang yang tampil.'; }
  seasonRenderCalendar();
}

  function makeBoolArr(v, thr, dir) { return v.map(function (x) { return dir === 'gt' ? x >= thr : x <= thr; }); }

  function seasonComputeStats(boolArr, v) {
  const n = boolArr.length;
  let lastTrue = -1, total = 0, maxStreak = 0, streak = 0, curLen = 0, maxLen = 0;
  let runs = [];
  let daysSince = -1; const lastIdx = n - 1;
  for (let i = n - 1; i >= 0; i--) { if (boolArr[i]) { daysSince = lastIdx - i; break; } }
  for (let i = 0; i < n; i++) { if (boolArr[i]) { total++; curLen++; streak++; if (streak > maxStreak) maxStreak = streak; if (curLen > maxLen) maxLen = curLen; } else { if (curLen) runs.push(curLen); curLen = 0; streak = 0; } }
  if (curLen) runs.push(curLen);
  const avgLen = runs.length ? Math.round(runs.reduce(function (a, b) { return a + b; }, 0) / runs.length) : 0;
  const trueIdx = []; for (let i = 0; i < n; i++) if (boolArr[i]) trueIdx.push(i);
  const gaps = []; for (let i = 1; i < trueIdx.length; i++) gaps.push(trueIdx[i] - trueIdx[i - 1]);
  const avgGap = gaps.length ? Math.round(gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length) : 0;
  return { daysSince: daysSince >= 0 ? daysSince : null, avgGap: gaps.length ? avgGap : null, maxStreak: maxStreak, avgLen: avgLen, maxLen: maxLen, totalDays: total };
}

  function seasonRenderCalendar() {
  const grid = document.getElementById('season-cal'); if (!grid || !seasonHist) return;
  grid.textContent = '';
  const values = seasonHist.values, dates = seasonHist.dates || [];
  let tip = document.getElementById('cal-tip');
  if (!tip) { tip = h('div', 'cal-tip'); tip.id = 'cal-tip'; document.body.appendChild(tip); }
  if (!values.length) { grid.appendChild(h('div', 'season-empty', 'Data historis belum tersedia. Kalender kosong.')); return; }
  const years = {}; let minDate = Infinity, maxDate = -Infinity;
  for (let i = 0; i < values.length; i++) { const d = new Date(dates[i] * 1000); const y = d.getFullYear(); (years[y] = years[y] || []).push(i); if (d < minDate) minDate = d; if (d > maxDate) maxDate = d; }
  const yearsArr = Object.keys(years).map(Number).sort(function (a, b) { return b - a; });
  const corner = h('div', 'cal-corner', 'TAHUN / BULAN');
  grid.appendChild(corner);
  const monthsRow = h('div', 'cal-months-row');
  for (let m = 0; m < 12; m++) { monthsRow.appendChild(h('div', 'cal-month-lbl', monthShort(m))); }
  grid.appendChild(monthsRow);
  for (const y of yearsArr) {
    const yl = h('div', 'cal-year', String(y)); grid.appendChild(yl);
    const yr = h('div', 'cal-months-row');
    for (let m = 0; m < 12; m++) {
      const mon = h('div', 'cal-month');
      const days = daysInMonth(y, m);
      const firstDow = new Date(y, m, 1).getDay();
      for (let pad = 0; pad < firstDow; pad++) { const e = h('span', 'cal-day nodata', ''); e.style.background = 'transparent'; mon.appendChild(e); }
      for (let d = 1; d <= days; d++) {
        const ts = Math.floor(new Date(y, m, d).getTime() / 1000);
        const cell = h('button', 'cal-day'); cell.type = 'button';
        const sIdx = dateToSeasonIdx(ts, dates, values);
        if (sIdx == null) { cell.classList.add('nodata'); }
        else { const val = values[sIdx]; if (val <= 25) cell.classList.add('btc'); else if (val >= 75) cell.classList.add('alt'); else cell.classList.add('neu'); }
        cell.title = '';
        cell.addEventListener('mouseenter', function () { seasonShowTip(cell, ts, sIdx); });
        cell.addEventListener('mouseleave', function () { seasonHideTip(); });
        cell.addEventListener('click', function () { if (sIdx != null) seasonJumpToDay(ts); });
        mon.appendChild(cell);
      }
      yr.appendChild(mon);
    }
    grid.appendChild(yr);
  }
}

  function monthShort(m) { return ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][m]; }

  function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }

  function dateToSeasonIdx(ts, dates, values) { const d = new Date(ts * 1000); d.setHours(0, 0, 0, 0); const key = Math.floor(d.getTime() / 1000); let lo = 0, hi = dates.length - 1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (dates[mid] === key) return mid; if (dates[mid] < key) lo = mid + 1; else hi = mid - 1; } const close = dates[lo]; return close != null && Math.abs(close - key) <= 86400 * 2 ? lo : null; }

  function seasonShowTip(cell, ts, sIdx) { const tip = document.getElementById('cal-tip'); if (!tip) return; if (sIdx == null) { tip.classList.remove('on'); return; } const val = seasonHist.values[sIdx]; const d = new Date(ts * 1000); tip.textContent = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ' · Index ' + val + ' · ' + seasonLabel(val); tip.classList.add('on'); const r = cell.getBoundingClientRect(); tip.style.left = (r.left + r.width / 2) + 'px'; tip.style.top = (r.bottom + 6) + 'px'; }

  function seasonHideTip() { const tip = document.getElementById('cal-tip'); if (tip) tip.classList.remove('on'); }

  function seasonJumpToDay(ts) {
  setCenterTab('chart');
  state.tf = '1D'; lsSet('odyssey.tf', '1D'); syncChartControls();
  try { if (worker) worker.postMessage({ type: 'tf', tfMs: 86400000 }); } catch (e) { /* noop */ }
  loadKlines();
  toast('SEASON', 'Beralih ke chart ' + state.coin + '/USDT · 1D. Gunakan slider/bidang waktu untuk ke tanggal ' + new Date(ts * 1000).toLocaleDateString('id-ID') + '.');
}

  async function onSeasonShown() {
  if (seasonHistBusy) return;
  seasonHistBusy = true;
  const cached = lsGet(SEASON_KEY, null);
  if (cached && cached.ts && (Date.now() - cached.ts) < 86400000 && Array.isArray(cached.values) && cached.values.length) {
    seasonHist = cached; seasonPaint(); seasonHistBusy = false; return;
  }
  try {
    seasonStatusShow('Mengambil 50 koin teratas dari CoinGecko…', false);
    seasonProgress = 'Memuat daftar koin…';
    const mk = await fetchJSON('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&sparkline=false', { timeout: 15000 });
    const stables = SEASON_STABLES;
    let coins = [];
    if (Array.isArray(mk)) coins = mk.filter(function (c) { return c && c.symbol && stables.indexOf(String(c.symbol).toUpperCase()) < 0; });
    if (!coins.length) throw new Error('Daftar koin kosong.');
    const closesByCoin = {};
    const datesSet = new Set();
    cbTotal = coins.length;
    const batches = []; while (coins.length) batches.push(coins.splice(0, 10));
    let processed = 0;
    for (let bi = 0; bi < batches.length; bi++) {
      const batch = batches[bi];
      if (bi > 0) { seasonStatusShow('Menarik kline Binance… ' + processed + '/' + cbTotal + ' koin', false); await new Promise(r => setTimeout(r, 250)); }
      await Promise.all(batch.map(async function (c) {
        const sym = String(c.symbol).toUpperCase();
        if (!/^[A-Z0-9]+$/.test(sym)) return;
        const pair = sym + 'USDT';
        try {
          const j = await fetchJSON('https://api.binance.com/api/v3/klines?symbol=' + pair + '&interval=1d&limit=400', { timeout: 9000 });
          if (!Array.isArray(j)) return;
          const closes = [], dts = [];
          for (const k of j) { if (Array.isArray(k) && +k[6]) { dts.push(Math.floor(+k[0] / 1000)); closes.push(+k[4]); } }
          if (closes.length >= 90) { closesByCoin[sym] = { closes: closes, dts: dts }; for (const d of dts) datesSet.add(d); }
        } catch (e) { /* SKIP koin */ }
      }));
      processed += batch.length; seasonProgress = 'Memuat ' + processed + ' koin…';
      seasonStatusShow('Memuat ' + processed + ' dari ' + cbTotal + ' koin…', false);
    }
    const btc = closesByCoin['BTC'];
    if (!btc) throw new Error('Data BTC tidak tersedia.');
    const allDates = Array.from(datesSet).sort(function (a, b) { return a - b; });
    const closesByDate = {}; for (const sym in closesByCoin) { closesByDate[sym] = mapClosesToDates(closesByCoin[sym], allDates); }
    const values = [];
    for (let i = 90; i < allDates.length; i++) {
      let btcRet = null; const b = closesByDate['BTC'] && closesByDate['BTC'][i];
      if (b != null && b[i - 90] != null) btcRet = b[i] / b[i - 90] - 1;
      let cnt = 0, n = 0;
      for (const sym in closesByDate) { const arr = closesByDate[sym]; const lo = arr[i], lo90 = arr[i - 90]; if (lo != null && lo90 != null && lo90 > 0) { n++; if (btcRet != null && (lo / lo90 - 1) > btcRet) cnt++; else if (btcRet == null && (lo / lo90 - 1) > 0) cnt++; } }
      values.push(n ? Math.round(cnt / n * 100) : 0);
    }
    const outDates = allDates.slice(90);
    const res = { values: values, dates: outDates, n: Object.keys(closesByCoin).length, ts: Date.now(), btcPct: calcBtcPct(closesByDate, allDates.length - 1) };
    seasonHist = res; seasonSaveHist(res);
    seasonPaint(); seasonHistBusy = false;
  } catch (e) { seasonStatusShow('Gagal memuat data historis: ' + ((e && e.message) || 'jaringan').slice(0, 80) + '. Menampilkan skor saat ini saja.', true); seasonHistBusy = false; seasonFallbackOnly(); }
}

  function calcBtcPct(cl, idx) { const b = cl['BTC'] && cl['BTC'][idx]; const p = cl['BTC'] && cl['BTC'][idx - 90]; if (b != null && p != null && p > 0) return (b / p - 1) * 100; return null; }

  function mapClosesToDates(cd, allDates) { const out = []; const dts = cd.dts, cls = cd.closes; let j = 0; for (let i = 0; i < allDates.length; i++) { while (j + 1 < dts.length && dts[j + 1] <= allDates[i]) j++; out.push(dts[j] === allDates[i] ? cls[j] : null); } return out; }

  function seasonSaveHist(res) { try { lsSet(SEASON_KEY, res); } catch (e) { /* noop */ } }

  function seasonFallbackOnly() {
  const bp = getCoin(state.coin);
  seasonHist = { values: [], dates: [], n: 0 };
  seasonPaint();
  void bp;
}

  /* publish the declarations above into the shared slot table */
  V['buildSeasonPage'] = buildSeasonPage;
  V['seasonNote'] = seasonNote;
  V['seasonBlockGauge'] = seasonBlockGauge;
  V['seasonBlockStats'] = seasonBlockStats;
  V['seasonBlockCalendar'] = seasonBlockCalendar;
  V['makeLegend'] = makeLegend;
  V['seasonSetPeriod'] = seasonSetPeriod;
  V['seasonComputeAndRender'] = seasonComputeAndRender;
  V['seasonPaint'] = seasonPaint;
  V['seasonColor'] = seasonColor;
  V['seasonLabel'] = seasonLabel;
  V['seasonStatusShow'] = seasonStatusShow;
  V['seasonStats'] = seasonStats;
  V['makeBoolArr'] = makeBoolArr;
  V['seasonComputeStats'] = seasonComputeStats;
  V['seasonRenderCalendar'] = seasonRenderCalendar;
  V['monthShort'] = monthShort;
  V['daysInMonth'] = daysInMonth;
  V['dateToSeasonIdx'] = dateToSeasonIdx;
  V['seasonShowTip'] = seasonShowTip;
  V['seasonHideTip'] = seasonHideTip;
  V['seasonJumpToDay'] = seasonJumpToDay;
  V['onSeasonShown'] = onSeasonShown;
  V['calcBtcPct'] = calcBtcPct;
  V['mapClosesToDates'] = mapClosesToDates;
  V['seasonSaveHist'] = seasonSaveHist;
  V['seasonFallbackOnly'] = seasonFallbackOnly;

  /* ------------------------------------------------------------------ */
  /* const / let + load-time statements, in the original source order   */
  /* ------------------------------------------------------------------ */
  V['seasonBadgeEl'] = document.getElementById('season-badge');
  V['SEASON_KEY'] = 'odyssey_season_history_v1';
  V['SEASON_STABLES'] = ['USDT', 'USDC', 'DAI', 'FDUSD', 'TUSD', 'USDE', 'PYUSD', 'USDS', 'USDD'];
/* =====================================================================
     v4 — MODUL B: SEASON FULL PAGE
     ===================================================================== */
  V['seasonHist'] = null;
  V['seasonStatus'] = null;
  V['seasonLoading'] = false;
  V['seasonProgress'] = '';
  V['seasonPageEl'] = null;
  V['seasonPeriod'] = '90d';
  V['seasonHistBusy'] = false;
  V['cbTotal'] = 0;
  V['seasonProgressCache'] = '';


  /* O.season - public surface of this module */
  var __ns = O.season = O.season || {};
  [
        ['build', 'buildSeasonPage'],
        ['paint', 'seasonPaint'],
        ['onShown', 'onSeasonShown'],
        ['setPeriod', 'seasonSetPeriod'],
        ['jumpToDay', 'seasonJumpToDay'],
        ['seasonBadgeEl', 'seasonBadgeEl'],
        ['SEASON_KEY', 'SEASON_KEY'],
        ['SEASON_STABLES', 'SEASON_STABLES'],
        ['seasonHist', 'seasonHist'],
        ['seasonStatus', 'seasonStatus'],
        ['seasonLoading', 'seasonLoading'],
        ['seasonProgress', 'seasonProgress'],
        ['buildSeasonPage', 'buildSeasonPage'],
        ['seasonPageEl', 'seasonPageEl'],
        ['seasonPeriod', 'seasonPeriod'],
        ['seasonNote', 'seasonNote'],
        ['seasonBlockGauge', 'seasonBlockGauge'],
        ['seasonBlockStats', 'seasonBlockStats'],
        ['seasonBlockCalendar', 'seasonBlockCalendar'],
        ['makeLegend', 'makeLegend'],
        ['seasonSetPeriod', 'seasonSetPeriod'],
        ['seasonComputeAndRender', 'seasonComputeAndRender'],
        ['seasonPaint', 'seasonPaint'],
        ['seasonColor', 'seasonColor'],
        ['seasonLabel', 'seasonLabel'],
        ['seasonStatusShow', 'seasonStatusShow'],
        ['seasonStats', 'seasonStats'],
        ['makeBoolArr', 'makeBoolArr'],
        ['seasonComputeStats', 'seasonComputeStats'],
        ['seasonRenderCalendar', 'seasonRenderCalendar'],
        ['monthShort', 'monthShort'],
        ['daysInMonth', 'daysInMonth'],
        ['dateToSeasonIdx', 'dateToSeasonIdx'],
        ['seasonShowTip', 'seasonShowTip'],
        ['seasonHideTip', 'seasonHideTip'],
        ['seasonJumpToDay', 'seasonJumpToDay'],
        ['seasonHistBusy', 'seasonHistBusy'],
        ['onSeasonShown', 'onSeasonShown'],
        ['cbTotal', 'cbTotal'],
        ['seasonProgressCache', 'seasonProgressCache'],
        ['calcBtcPct', 'calcBtcPct'],
        ['mapClosesToDates', 'mapClosesToDates'],
        ['seasonSaveHist', 'seasonSaveHist'],
        ['seasonFallbackOnly', 'seasonFallbackOnly']
  ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true,
      configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
  /* ------------------------------------------------------------------ */
  /* bus listener - the season tab asks for history when it is shown    */
  /* ------------------------------------------------------------------ */
  O.bus.on('tab-change', function (d) {
    if (d && d.tab === 'season') { try { onSeasonShown(); } catch (e) { console.warn('season view', e); } }
  });

})();
