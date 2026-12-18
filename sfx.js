/* =====================================================================
    ODYSSEY - sfx
    Classic script (no modules / no build step). Registers onto
    window.ODYSSEY.sfx. Load order: core, indicators, chart, drawing,
    panels, season, macro, app, sfx.
    ===================================================================== */
(function () {
  'use strict';

  var O = window.ODYSSEY = window.ODYSSEY || {};
  var V = O._v || (O._v = {});

  /* ---- function declarations ---- */

  function sfxInit() {
    if (V.sfxState.ready) return;
    try {
      var ctx = window.AudioContext ? new AudioContext() : new (window.webkitAudioContext || window.AudioContext)();
      V.sfxState.ctx = ctx;
      V.sfxState.master = ctx.createGain();
      V.sfxState.master.gain.value = 0;
      V.sfxState.master.connect(ctx.destination);
      V.sfxState.ready = true;
    } catch (e) {
      /* Web Audio unavailable – silently do nothing */
      V.sfxState.ready = true;
    }
  }

  function sfxResume() {
    if (!V.sfxState.ctx) { sfxInit(); return; }
    try {
      if (V.sfxState.ctx.state === 'suspended') {
        V.sfxState.ctx.resume();
      }
    } catch (e) {
      /* ignore */
    }
  }

  function sfxSetVolume(v) {
    try {
      var vol = Math.max(0, Math.min(100, +v));
      V.sfxState.volume = vol;
      if (V.sfxState.muted) {
        V.sfxState.master.gain.value = 0;
      } else {
        V.sfxState.master.gain.value = (vol / 100) * 0.3;
      }
      lsSet('odyssey_sfx', { volume: vol, muted: V.sfxState.muted, enabled: V.sfxState.enabled });
    } catch (e) { /* noop */ }
  }

  function sfxSetMuted(b) {
    try {
      V.sfxState.muted = !!b;
      if (V.sfxState.muted) {
        V.sfxState.master.gain.value = 0;
      } else {
        V.sfxState.master.gain.value = (V.sfxState.volume / 100) * 0.3;
      }
      lsSet('odyssey_sfx', { volume: V.sfxState.volume, muted: V.sfxState.muted, enabled: V.sfxState.enabled });
    } catch (e) { /* noop */ }
  }

  function sfxTone(freq, dur, wave, gain, when) {
    if (!V.sfxState.ready || !V.sfxState.ctx) return;
    try {
      var ctx = V.sfxState.ctx;
      var osc = ctx.createOscillator();
      var gainNode = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = wave;
      gainNode.gain.value = gain || 0.05;
      gainNode.connect(V.sfxState.master);
      osc.connect(gainNode);
      osc.start(ctx.currentTime + (when || 0));
      osc.stop(ctx.currentTime + (when || 0) + (dur || 0.1));
    } catch (e) {
      /* ignore */
    }
  }

  function sfxPlay(id) {
    if (!V.sfxState.ready) sfxInit();
    if (!V.sfxState.enabled) return;
    try {
      if (!V.sfxState.enabled[id]) return;
    } catch (e) {
      /* if enabled obj missing, play anyway */
    }
    var last = V.sfxState.lastPlay || {};
    var now = Date.now();
    if (last[id] && now - last[id] < 1500) return; // cooldown 1500ms
    var cfg = { chime: [523.25, 783.99, 0.12, 0.45], tick: [880, 0.05, 0.1], ping: [659.25, 987.77, 0.10, 0.5], warn: [440, 329.63, 0.10, 0.4] }[id];
    if (!cfg) return;
    var baseFreq = cfg[0], extraFreq = cfg[1] || null, gain = cfg[2], decay = cfg[3] / 1000;
    if (extraFreq) {
      sfxTone(baseFreq, decay * 1000, 'sine', gain, 0);
      sfxTone(extraFreq, decay * 1000, 'sine', gain, 0.12);
    } else {
      sfxTone(baseFreq, decay * 1000, 'sine', gain, 0);
    }
    V.sfxState.lastPlay = { id: id, t: now };
  }

  function sfxRenderUI(host) {
    if (!host) return;
    var s = lsGet('odyssey_sfx') || { volume: 60, muted: false, enabled: { chime: true, tick: true, ping: true, warn: true } };
    V.sfxState.volume = s.volume !== undefined ? s.volume : 60;
    V.sfxState.muted = s.muted !== undefined ? s.muted : false;
    V.sfxState.enabled = s.enabled || { chime: true, tick: true, ping: true, warn: true };
    V.sfxState.master = V.sfxState.master || null;

    // create dropdown panel
    var btn = h('button', 'sfx-btn-badge', '🔊');
    btn.type = 'button';
    btn.title = 'Pengaturan suara';

    var panel = h('div', 'sfx-panel');
    panel.style.position = 'absolute';
    panel.style.right = 0;
    panel.style.top = btn.offsetTop + btn.offsetHeight + 'px';
    panel.style.minWidth = '200px';
    panel.style.background = 'var(--bg-card)';
    panel.style.border = '1px solid var(--border-strong)';
    panel.style.borderRadius = '4px';
    panel.style.padding = '8px';
    panel.style.zIndex = 100;
    panel.style.maxHeight = 'calc(100vh - 100px)';
    panel.style.overflowY = 'auto';

    // close button
    var closeBtn = h('span', 'sfx-close', '✕');
    closeBtn.style.cursor = 'pointer';
    closeBtn.style.fontSize = '12px';
    closeBtn.style.float = 'right';

    // volume slider
    var volLabel = h('div', '', 'Volume: ' + s.volume + '%');
    var volInput = h('input', 'sfx-vol-slider', '');
    volInput.type = 'range';
    volInput.min = 0;
    volInput.max = 100;
    volInput.value = s.volume;
    volInput.style.width = '100%';
    volInput.style.margin = '6px 0';

    volInput.addEventListener('input', function () {
      var v = this.value;
      volLabel.textContent = 'Volume: ' + v + '%';
      sfxSetVolume(v);
      sfxPlay('tick'); // preview
    });

    // mute checkbox
    var muteInput = h('input', 'sfx-mute', '');
    muteInput.type = 'checkbox';
    muteInput.checked = s.muted;
    muteInput.style.marginRight = '6px';
    var muteLabel = h('label', '', 'Bisukan semua');
    muteLabel.style.marginRight = '20px';
    muteInput.addEventListener('change', function () {
      sfxSetMuted(this.checked);
    });

    // per-sound toggles
    var enabled = V.sfxState.enabled;
    var toggleRows = '';
    toggleRows += '<div style="margin:6px 0;"><span style="color:var(--text-muted);font-size:9px;">Per suara:</span>';
    toggleRows += '<div style="margin-top:4px;"><input type="checkbox" ' + (enabled.chime ? 'checked' : '') + ' id="sfx-chime">' +
      '<label for="sfx-chime" style="margin-left:4px;font-size:9px;color:var(--text-muted)">Chime</label></div>';
    toggleRows += '<div><input type="checkbox" ' + (enabled.tick ? 'checked' : '') + ' id="sfx-tick">' +
      '<label for="sfx-tick" style="margin-left:4px;font-size:9px;color:var(--text-muted)">Tick</label></div>';
    toggleRows += '<div><input type="checkbox" ' + (enabled.ping ? 'checked' : '') + ' id="sfx-ping">' +
      '<label for="sfx-ping" style="margin-left:4px;font-size:9px;color:var(--text-muted)">Ping</label></div>';
    toggleRows += '<div><input type="checkbox" ' + (enabled.warn ? 'checked' : '') + ' id="sfx-warn">' +
      '<label for="sfx-warn" style="margin-left:4px;font-size:9px;color:var(--text-muted)">Warn</label></div>';
    toggleRows += '</div>';

    var testRows = '';
    testRows += '<div style="margin:6px 0;"><span style="color:var(--text-muted);font-size:9px;">Tes:</span>';
    testRows += '<button style="margin-right:4px;padding:2px 6px;font-size:8.5px" onclick="O.sfxPlay(\'chime\')">Chime</button>';
    testRows += '<button style="margin-right:4px;padding:2px 6px;font-size:8.5px" onclick="O.sfxPlay(\'tick\')">Tick</button>';
    testRows += '<button style="margin-right:4px;padding:2px 6px;font-size:8.5px" onclick="O.sfxPlay(\'ping\')">Ping</button>';
    testRows += '<button style="padding:2px 6px;font-size:8.5px" onclick="O.sfxPlay(\'warn\')">Warn</button>';
    testRows += '</div>';

    panel.innerHTML = '<div style="padding-bottom:6px;border-bottom:1px solid var(--border-subtle)">' + toggleRows + '</div>' +
      '<div style="padding:6px 0;border-bottom:1px solid var(--border-subtle)">' + testRows + '</div>' +
      '<div style="padding-top:6px;margin-top:6px;border-top:1px solid var(--border-subtle);font-size:9px;color:var(--text-muted)">' +
      '<span>Disimpan di localStorage</span>' +
      '</div>';

    host.appendChild(btn);
    host.appendChild(panel);

    // close on outside click
    document.addEventListener('click', function (e) {
      if (!btn.contains(e.target) && !panel.contains(e.target)) {
        panel.hidden = true;
      }
    });

    // ESC to close
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) { panel.hidden = true; }
    });
  }

  /* ---- publish block ---- */
  V['sfxInit'] = sfxInit;
  V['sfxResume'] = sfxResume;
  V['sfxSetVolume'] = sfxSetVolume;
  V['sfxSetMuted'] = sfxSetMuted;
  V['sfxPlay'] = sfxPlay;
  V['sfxTone'] = sfxTone;
  V['sfxRenderUI'] = sfxRenderUI;
  V['sfxTogglePanel'] = function () { sfxRenderUI(document.body); };

  /* ---- load-time / const ---- */
  V['sfxState'] = { ctx: null, master: null, volume: 60, muted: false, ready: false };

  /* ---- namespace ---- */
  var __ns = O.sfx = O.sfx || {};
  [ ['init', 'sfxInit'], ['resume', 'sfxResume'], ['setVolume', 'sfxSetVolume'],
    ['setMuted', 'sfxSetMuted'], ['play', 'sfxPlay'], ['tone', 'sfxTone'],
    ['renderUI', 'sfxRenderUI'], ['togglePanel', 'sfxTogglePanel'],
    ['state', 'sfxState'] ].forEach(function (p) {
    Object.defineProperty(__ns, p[0], {
      enumerable: true, configurable: true,
      get: function () { return V[p[1]]; },
      set: function (v) { V[p[1]] = v; }
    });
  });
})();