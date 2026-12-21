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

  function defaults() { return { map: BUTTONS.map(function (_, i) { return i; }), invertY: false, swapSticks: false }; }

  function load() {
    var s = defaults();
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && Array.isArray(d.map) && d.map.length === BUTTONS.length) s.map = d.map.map(function (v, i) { return Number.isInteger(v) && v >= 0 && v < 32 ? v : i; });
      if (d) { s.invertY = !!d.invertY; s.swapSticks = !!d.swapSticks; }
    } catch (e) {}
    return s;
  }
  function isDefault(s) { return !s.invertY && !s.swapSticks && s.map.every(function (v, i) { return v === i; }); }

  var settings = load(), active = !isDefault(settings);
  addEventListener('storage', function (e) { if (e.key === null || (e.key && e.key.slice(-KEY.length) === KEY)) { settings = load(); active = !isDefault(settings); } });

  var EMPTY = { pressed: false, touched: false, value: 0 };
  function remap(p, s) {
    var buttons = s.map.map(function (src) { return p.buttons[src] || EMPTY; });
    for (var i = BUTTONS.length; i < p.buttons.length; i++) buttons.push(p.buttons[i]); // extra buttons pass through
    var axes = Array.prototype.slice.call(p.axes);
    if (s.swapSticks && axes.length >= 4) axes = [axes[2], axes[3], axes[0], axes[1]].concat(axes.slice(4));
    if (s.invertY && axes.length >= 4) axes[3] = -axes[3];
    return {
      id: p.id, index: p.index, connected: p.connected, mapping: p.mapping, timestamp: p.timestamp,
      buttons: buttons, axes: axes,
      vibrationActuator: p.vibrationActuator, hapticActuators: p.hapticActuators
    };
  }
  function apply(s) {
    var list = raw(), out = [];
    for (var i = 0; i < list.length; i++) out.push(list[i] ? remap(list[i], s) : null);
    return out;
  }

  try {
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true, writable: true,
      value: function () { return active ? apply(settings) : raw(); }
    });
  } catch (e) {}

  // Used by the arcade's Controllers panel.
  window.ArcadePad = {
    BUTTONS: BUTTONS, KEY: KEY,
    raw: raw, load: load, defaults: defaults, isDefault: isDefault,
    preview: apply,
    save: function (s) {
      try { if (isDefault(s)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
      settings = load(); active = !isDefault(settings);
    }
  };
})();
