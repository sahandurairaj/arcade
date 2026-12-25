/* Sahan's arcade: controller settings.
   Load this BEFORE a game's own script. It applies the button layout chosen
   in the arcade's "Controllers" panel to every game, without changing the game.
   With no custom settings it does nothing at all. */
(function () {
  'use strict';
  if (!navigator.getGamepads) return;

  var KEY = 'arcade-controller-v1';
  var raw = navigator.getGamepads.bind(navigator);

  // Standard controller layout (the W3C "standard" mapping all three games use).
  var BUTTONS = [
    { xbox: 'A', ps: 'Cross ✕' }, { xbox: 'B', ps: 'Circle ○' },
    { xbox: 'X', ps: 'Square □' }, { xbox: 'Y', ps: 'Triangle △' },
    { xbox: 'LB', ps: 'L1' }, { xbox: 'RB', ps: 'R1' },
    { xbox: 'LT', ps: 'L2' }, { xbox: 'RT', ps: 'R2' },
    { xbox: 'View', ps: 'Share / Create' }, { xbox: 'Menu', ps: 'Options' },
    { xbox: 'Left stick click', ps: 'L3' }, { xbox: 'Right stick click', ps: 'R3' },
    { xbox: 'D-pad up', ps: 'D-pad up' }, { xbox: 'D-pad down', ps: 'D-pad down' },
    { xbox: 'D-pad left', ps: 'D-pad left' }, { xbox: 'D-pad right', ps: 'D-pad right' },
    { xbox: 'Xbox button', ps: 'PS button' }
  ];

  function defaults() { return { map: BUTTONS.map(function (_, i) { return i; }), invertY: false, swapSticks: false, dz: 0, sens: 1 }; }
  // Which game is this page? Each game can have its own settings; otherwise the "All games" ones apply.
  var GAMES = ['craftbuild', 'bounty', 'spacebot', 'bowling', 'ninjabop', 'bigboot', 'bolt'];
  var m = /([a-z]+)\.html$/i.exec(location.pathname || ''), HERE = m && GAMES.indexOf(m[1].toLowerCase()) >= 0 ? m[1].toLowerCase() : '';
  function keyFor(scope) { return scope ? KEY + ':' + scope : KEY; }

  function parse(str) {
    var s = defaults();
    try {
      var d = JSON.parse(str || 'null');
      if (d && Array.isArray(d.map) && d.map.length === BUTTONS.length) s.map = d.map.map(function (v, i) { return Number.isInteger(v) && v >= 0 && v < 32 ? v : i; });
      if (d) { s.invertY = !!d.invertY; s.swapSticks = !!d.swapSticks; s.dz = Math.min(.3, Math.max(0, +d.dz || 0)); s.sens = Math.min(2, Math.max(.5, +d.sens || 1)); }
    } catch (e) {}
    return s;
  }
  function rawFor(scope) { try { return localStorage.getItem(keyFor(scope)); } catch (e) { return null; } }
  function loadFor(scope) { return parse(rawFor(scope)); }
  function hasOwn(scope) { return !!scope && rawFor(scope) !== null; }
  function load() { return HERE && hasOwn(HERE) ? loadFor(HERE) : loadFor(''); }

  // Player 2: the second controller can belong to another profile (or a guest).
  function p2() { try { var d = JSON.parse(sessionStorage.getItem('arcade-p2') || 'null'); return d && typeof d === 'object' ? d : null; } catch (e) { return null; } }
  var p2Cache = { key: '', s: null };
  function p2Settings() {
    var d = p2(); if (!d) return null;
    var k = d.id || 'guest';
    if (p2Cache.key !== k) {
      var str = null;
      if (d.id && window.ArcadeProfiles && ArcadeProfiles.getFor) { str = HERE ? ArcadeProfiles.getFor(d.id, keyFor(HERE)) : null; if (str === null) str = ArcadeProfiles.getFor(d.id, KEY); }
      p2Cache = { key: k, s: parse(str) };
    }
    return p2Cache.s;
  }
  function isDefault(s) { return !s.invertY && !s.swapSticks && !s.dz && s.sens === 1 && s.map.every(function (v, i) { return v === i; }); }

  var settings = load(), active = !isDefault(settings);
  addEventListener('storage', function (e) { if (e.key === null || (e.key && e.key.indexOf(KEY) >= 0)) { settings = load(); active = !isDefault(settings); p2Cache.key = ''; } });

  var EMPTY = { pressed: false, touched: false, value: 0 };
  var DEF = defaults();
  function remap(p, s) {
    var buttons = s.map.map(function (src) { return p.buttons[src] || EMPTY; });
    for (var i = BUTTONS.length; i < p.buttons.length; i++) buttons.push(p.buttons[i]); // extra buttons pass through
    var axes = Array.prototype.slice.call(p.axes);
    if (s.swapSticks && axes.length >= 4) axes = [axes[2], axes[3], axes[0], axes[1]].concat(axes.slice(4));
    if (s.invertY && axes.length >= 4) axes[3] = -axes[3];
    if (axes.length >= 4 && (s.dz || s.sens !== 1)) {
      for (var k = 0; k < 4; k += 2) {           // dead zone, measured round each stick
        var x = axes[k], y = axes[k + 1], mag = Math.sqrt(x * x + y * y);
        if (mag < s.dz) { axes[k] = 0; axes[k + 1] = 0; }
        else if (s.dz) { var f = (mag - s.dz) / (1 - s.dz) / mag; axes[k] = x * f; axes[k + 1] = y * f; }
      }
      if (s.sens !== 1) { axes[2] = Math.max(-1, Math.min(1, axes[2] * s.sens)); axes[3] = Math.max(-1, Math.min(1, axes[3] * s.sens)); } // look sensitivity: right stick
    }
    return {
      id: p.id, index: p.index, connected: p.connected, mapping: p.mapping, timestamp: p.timestamp,
      buttons: buttons, axes: axes,
      vibrationActuator: p.vibrationActuator, hapticActuators: p.hapticActuators
    };
  }
  function apply(s, s2) {
    var list = raw(), out = [], n = 0;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (!p || !p.connected) { out.push(p ? remap(p, s) : null); continue; }
      n++; // first connected controller is Player 1, second is Player 2 (same order the games use)
      out.push(remap(p, n === 2 ? (s2 || DEF) : s)); // controller 2 uses Player 2's layout, or the normal one until someone signs in
    }
    return out;
  }

  try {
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true, writable: true,
      value: function () { var s2 = p2Settings(); return active || (s2 && !isDefault(s2)) ? apply(settings, s2) : raw(); } // with only default layouts nothing is changed
    });
  } catch (e) {}

  // Used by the arcade's Controllers panel.
  window.ArcadePad = {
    BUTTONS: BUTTONS, KEY: KEY,
    raw: raw, load: load, defaults: defaults, isDefault: isDefault, p2: p2, GAMES: GAMES,
    loadFor: loadFor, hasOwn: hasOwn, parse: parse,
    saveFor: function (scope, s) {
      try { if (isDefault(s) && !scope) localStorage.removeItem(keyFor('')); else localStorage.setItem(keyFor(scope), JSON.stringify(s)); } catch (e) {}
      settings = load(); active = !isDefault(settings);
    },
    clearFor: function (scope) { try { localStorage.removeItem(keyFor(scope)); } catch (e) {} settings = load(); active = !isDefault(settings); },
    resetP2: function () { p2Cache.key = ''; },
    preview: apply,
    save: function (s) {
      try { if (isDefault(s)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
      settings = load(); active = !isDefault(settings);
    }
  };
})();
