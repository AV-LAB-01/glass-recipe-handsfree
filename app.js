/**
 * Glass Recipe Hands-Free — core logic (step viewer, per-step timers,
 * keyboard/tap navigation, repeat, history).
 *
 * Pure module: no DOM, no timers, no microphone, no storage mutation. Safe to
 * `require('./app.js')` from Node tests. Browser exposes window.RecipeHF (UMD).
 * Lifestyle / food guidance — NOT medical advice. (Voice commands are M2.)
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RecipeHF = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DEFAULT_STEPS = [
    { text: 'Toast 2 slices of bread.', timer: 0 },
    { text: 'Mash 1 ripe avocado with lime and salt.', timer: 0 },
    { text: 'Spread avocado evenly on the toast.', timer: 0 },
    { text: 'Top with chili flakes and a soft-poached egg.', timer: 0 },
    { text: 'Rest simmering water, then poach the egg for 3 minutes.', timer: 180 }
  ];

  function pad2(n) { return String(n).padStart(2, '0'); }

  function formatStepTime(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60);
  }

  function formatProgress(i, total) {
    return String(Number(i) || 0) + ' / ' + String(Number(total) || 0);
  }

  function formatHM(epochSec) {
    var d = new Date(Math.floor(Number(epochSec) || 0) * 1000);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  // Map a keyboard key to a navigation action (M1 nav only; voice is M2).
  function keyToNav(key) {
    if (!key) return null;
    if (key === ' ' || key === 'Spacebar') return 'toggle';
    if (key === 'ArrowRight' || key === 'ArrowDown') return 'next';
    if (key === 'ArrowLeft' || key === 'ArrowUp') return 'prev';
    if (key === 'r' || key === 'R') return 'repeat';
    if (key === 'Escape') return 'reset';
    if (key === 'Enter') return 'toggle';
    return null;
  }

  function defaultClock() { return { now: function () { return Date.now() / 1000; } }; }
  function manualClock(startSeconds) {
    var t = Number(startSeconds) || 0;
    return { now: function () { return t; }, advance: function (s) { t += Number(s) || 0; return t; } };
  }

  function createPlayer(steps, opts, clock) {
    var list = (Array.isArray(steps) && steps.length) ? steps.map(function (s) { return { text: String(s.text || ''), timer: Number.isFinite(Number(s.timer)) ? Math.max(0, Number(s.timer)) : 0 }; }) : DEFAULT_STEPS.slice();
    opts = opts || {};
    var autoAdvance = !!opts.autoAdvance;
    var clk = clock || defaultClock();

    var st = { index: 0, status: 'idle', stepDue: 0, remaining: 0, expired: false, history: [] };

    function stepTimer() {
      var s = list[st.index];
      return s ? (s.timer > 0 ? s.timer : 0) : 0;
    }
    function scheduleStep() {
      var t = stepTimer();
      st.remaining = t; st.expired = false;
      st.stepDue = t ? clk.now() + t : 0;
      return st.stepDue;
    }
    function clampIndex(i) {
      i = Number.isFinite(i) ? Math.trunc(i) : 0;
      var n = list.length - 1;
      return Math.max(0, Math.min(i, n));
    }

    var api = {
      steps: list,
      clock: clk,
      get autoAdvance() { return autoAdvance; },
      get status() { return st.status; },
      get index() { return st.index; },
      get history() { return st.history; },

      current: function () { return list[st.index] || null; },
      total: function () { return list.length; },
      isFirst: function () { return st.index === 0; },
      isLast: function () { return st.index >= list.length - 1; },

      start: function () {
        if (st.status === 'active') return api;
        if (st.status === 'idle') scheduleStep();
        else if (st.status === 'paused') st.stepDue = clk.now() + st.remaining;
        st.status = 'active';
        return api;
      },
      pause: function () {
        if (st.status === 'active') { st.remaining = Math.max(0, st.stepDue - clk.now()); st.status = 'paused'; }
        return api;
      },
      reset: function () {
        st.index = 0; st.status = 'idle'; st.stepDue = 0; st.remaining = 0; st.expired = false; st.history = [];
        return api;
      },
      next: function () { st.index = clampIndex(st.index + 1); scheduleStep(); return api; },
      prev: function () { st.index = clampIndex(st.index - 1); scheduleStep(); return api; },
      goTo: function (i) { st.index = clampIndex(i); scheduleStep(); return api; },
      repeat: function () { scheduleStep(); return api; },
      reanchor: function () { if (st.status === 'active') scheduleStep(); return api; },

      setAutoAdvance: function (v) { autoAdvance = !!v; return api; },

      // Drive one tick. Returns what happened.
      tick: function () {
        if (st.status !== 'active') return { expired: false };
        var t = stepTimer();
        if (!t || st.expired) return { expired: false, remaining: 0, fraction: st.expired ? 1 : 0 };
        var now = clk.now();
        var remaining = Math.max(0, st.stepDue - now);
        if (remaining <= 0) {
          st.history = st.history.concat([{ i: st.index, t: now, text: list[st.index].text }]);
          var advanced = false;
          if (autoAdvance && st.index < list.length - 1) { st.index = clampIndex(st.index + 1); scheduleStep(); advanced = true; }
          else { st.stepDue = now; st.remaining = 0; st.expired = true; } // stay; user must advance (repeat restarts)
          return { expired: true, auto: advanced, remaining: 0, fraction: 1 };
        }
        return { expired: false, remaining: remaining, fraction: (t - remaining) / t };
      },

      currentRest: function () {
        if (st.status === 'idle') return { remaining: 0, total: 0, fraction: 0 };
        var t = stepTimer();
        if (!t) return { remaining: 0, total: 0, fraction: 0 };
        var now = clk.now();
        var remaining = st.status === 'paused' ? st.remaining : Math.max(0, st.stepDue - now);
        var fraction = t ? (t - remaining) / t : 0;
        if (fraction > 1) fraction = 1;
        return { remaining: remaining, total: t, fraction: fraction };
      },

      toState: function () {
        return { index: st.index, status: st.status, stepDue: st.stepDue, remaining: st.status === 'paused' ? st.remaining : Math.max(0, st.stepDue - clk.now()), expired: st.expired, history: st.history.slice(), autoAdvance: autoAdvance };
      },
      fromState: function (obj) {
        if (!obj) return api;
        st.index = typeof obj.index === 'number' ? clampIndex(obj.index) : 0;
        st.status = ['idle', 'active', 'paused'].includes(obj.status) ? obj.status : 'idle';
        st.stepDue = Number.isFinite(obj.stepDue) ? Math.max(0, obj.stepDue) : 0;
        st.remaining = Number.isFinite(obj.remaining) ? Math.max(0, Math.min(stepTimer(), obj.remaining)) : stepTimer();
        st.expired = obj.expired === true;
        st.history = Array.isArray(obj.history) ? obj.history.filter(function (h) { return h && typeof h.text === 'string' && Number.isFinite(h.t); }).slice() : [];
        if (typeof obj.autoAdvance === 'boolean') autoAdvance = obj.autoAdvance;
        return api;
      }
    };
    return api;
  }


  // --- M2: voice command parser (mic-consent gated by an explicit VOICE tap in the HUD) ---
  var VOICE_COMMANDS = [
    { action: 'start',  keys: ['start', 'begin', 'let us begin', 'lets begin'] },
    { action: 'pause', keys: ['pause', 'stop'] },
    { action: 'start', keys: ['resume', 'continue', 'go'] },
    { action: 'next',   keys: ['next', 'step', 'onward'] },
    { action: 'prev',   keys: ['back', 'previous', 'last step', 'go back'] },
    { action: 'repeat', keys: ['repeat', 'again', 'one more time'] },
    { action: 'reset',  keys: ['reset', 'restart', 'start over', 'from the top'] }
  ];
  function normalizeVoice(text) {
    return String(text == null ? '' : text).toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // Returns { action, match, raw } (action is null for non-commands). Pure.
  // Uses longest-key-wins so multi-word commands (e.g. "start over") win over
  // single-word prefixes (e.g. "start").
  function parseVoiceCommand(text) {
    var norm = normalizeVoice(text);
    if (!norm) return { action: null, match: '', raw: '' };
    var best = null;
    for (var i = 0; i < VOICE_COMMANDS.length; i++) {
      var c = VOICE_COMMANDS[i];
      for (var j = 0; j < c.keys.length; j++) {
        if ((' ' + norm + ' ').indexOf(' ' + c.keys[j] + ' ') >= 0 && (!best || c.keys[j].length > best.match.length)) {
          best = { action: c.action, match: c.keys[j], raw: norm };
        }
      }
    }
    return best || { action: null, match: '', raw: norm };
  }
  function isVoiceCommand(text) { return parseVoiceCommand(text).action !== null; }
  var PRIVACY_NOTE = 'Lifestyle recipe guide, not medical advice. Voice is optional; your browser may send speech to its recognition service. Recipe state stays on your device.';

  return {
    DEFAULT_STEPS: DEFAULT_STEPS,
    PRIVACY_NOTE: PRIVACY_NOTE,
    formatStepTime: formatStepTime,
    formatProgress: formatProgress,
    keyToNav: keyToNav,
    defaultClock: defaultClock,
    manualClock: manualClock,
    createPlayer: createPlayer,
    formatHM: formatHM,
    VOICE_COMMANDS: VOICE_COMMANDS,
    normalizeVoice: normalizeVoice,
    parseVoiceCommand: parseVoiceCommand,
    isVoiceCommand: isVoiceCommand
  };
});
