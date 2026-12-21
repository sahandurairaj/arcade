/* Sahan's arcade: profiles.
   Load this FIRST, before controller-remap.js and before a game's own script.
   Each profile keeps its own saves, recently played list and controller settings.
   The first profile ("main") uses the normal save names, so saves made before
   profiles existed stay with it. Profiles live only on this device. */
(function () {
  'use strict';
  var LIST = 'arcade-profiles-v1', CUR = 'arcade-profile-current';
  var LS; try { LS = window.localStorage; } catch (e) { return; }
  if (!LS) return;
  var P = Storage.prototype, get = P.getItem, set = P.setItem, del = P.removeItem, key = P.key;
  var COLORS = ['#4fd1ff', '#ff6b4a', '#7bd65a', '#ffd23f', '#c9b6ff', '#ff5ea8', '#2fd6b0', '#ff9f1c'];

  function rawGet(k) { try { return get.call(LS, k); } catch (e) { return null; } }
  function rawSet(k, v) { try { set.call(LS, k, v); } catch (e) {} }
  function isGlobal(k) { return typeof k === 'string' && (k === LIST || k === CUR); }

  function list() {
    var l = null;
    try { l = JSON.parse(rawGet(LIST) || 'null'); } catch (e) {}
    if (!Array.isArray(l) || !l.length || !l.some(function (p) { return p && p.id === 'main'; })) {
      l = [{ id: 'main', name: 'Player 1', color: COLORS[0] }].concat(Array.isArray(l) ? l.filter(function (p) { return p && p.id && p.id !== 'main'; }) : []);
    }
    return l.map(function (p) { var o = { id: String(p.id), name: String(p.name || 'Player').slice(0, 16), color: COLORS.indexOf(p.color) >= 0 ? p.color : COLORS[0] }; if (typeof p.pin === 'string' && typeof p.salt === 'string') { o.pin = p.pin; o.salt = p.salt; } return o; });
  }
  function current() { var id = rawGet(CUR) || 'main', l = list(); return l.find(function (p) { return p.id === id; }) || l[0]; }
  function prefix() { var c = current(); return c.id === 'main' ? '' : 'arcade-p-' + c.id + ':'; }
  function k2(k) { return isGlobal(k) ? k : prefix() + k; }

  // Each profile sees its own copy of every save.
  P.getItem = function (k) { return this === LS ? get.call(this, k2(String(k))) : get.call(this, k); };
  P.setItem = function (k, v) { return this === LS ? set.call(this, k2(String(k)), v) : set.call(this, k, v); };
  P.removeItem = function (k) { return this === LS ? del.call(this, k2(String(k))) : del.call(this, k); };

  // PINs are stored only as a salted hash, never as the digits themselves.
  function hash(salt, pin) {
    var txt = salt + ':' + pin;
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)).then(function (b) {
        return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      });
    }
    var h = 2166136261; for (var i = 0; i < 2000; i++) for (var j = 0; j < txt.length; j++) { h ^= txt.charCodeAt(j); h = Math.imul(h, 16777619) >>> 0; }
    return Promise.resolve('f' + h.toString(16));
  }
  function update(id, fn) { var l = list().map(function (p) { return p.id === id ? fn(p) : p; }); rawSet(LIST, JSON.stringify(l)); }

  window.ArcadeProfiles = {
    hasPin: function (id) { var p = list().find(function (x) { return x.id === id; }); return !!(p && p.pin); },
    checkPin: function (id, pin) {
      var p = list().find(function (x) { return x.id === id; });
      if (!p || !p.pin) return Promise.resolve(true);
      return hash(p.salt, String(pin)).then(function (h) { return h === p.pin; });
    },
    setPin: function (id, pin) {
      var a = new Uint8Array(12); try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 12; i++) a[i] = Math.random() * 256; }
      var salt = Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      return hash(salt, String(pin)).then(function (h) { update(id, function (p) { p.pin = h; p.salt = salt; return p; }); });
    },
    clearPin: function (id) { update(id, function (p) { delete p.pin; delete p.salt; return p; }); },
    COLORS: COLORS, LIST: LIST, CUR: CUR,
    list: list, current: current, prefix: prefix,
    // Read or write another profile's own copy of a save (used for Player 2).
    getFor: function (id, k) { return rawGet((id === 'main' ? '' : 'arcade-p-' + id + ':') + k); },
    setFor: function (id, k, v) { rawSet((id === 'main' ? '' : 'arcade-p-' + id + ':') + k, v); },
    use: function (id) { if (list().some(function (p) { return p.id === id; })) rawSet(CUR, id); },
    save: function (l) { rawSet(LIST, JSON.stringify(l)); },
    add: function (name, color) {
      var l = list(); if (l.length >= 8) return null;
      var p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name).slice(0, 16), color: color };
      l.push(p); rawSet(LIST, JSON.stringify(l)); return p;
    },
    remove: function (id) {
      if (id === 'main') return false;
      var pre = 'arcade-p-' + id + ':', doomed = [];
      try { for (var i = 0; i < LS.length; i++) { var k = key.call(LS, i); if (k && k.indexOf(pre) === 0) doomed.push(k); } } catch (e) {}
      doomed.forEach(function (k) { try { del.call(LS, k); } catch (e) {} });
      rawSet(LIST, JSON.stringify(list().filter(function (p) { return p.id !== id; })));
      if ((rawGet(CUR) || 'main') === id) rawSet(CUR, 'main');
      return true;
    }
  };
})();
