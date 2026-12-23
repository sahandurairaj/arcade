/* Sahan's arcade: cloud saves (Firebase, free Spark plan).
   Offline-first: games always save on the device as before. When there is internet
   and this profile is linked to a Google account, the saves below are copied to the
   cloud and back. Per save, the newest copy wins; a copy that gets replaced is kept
   in a backup on this device.
   Firebase's code (fb-*.js) is only loaded when it's needed and there is internet. */
(function () {
  'use strict';
  var CFG = {
    apiKey: 'AIzaSyDr2qohpR7Y1Ca5mmoHpNQFQRJVGxedjYI',
    authDomain: 'arcade-9dfd2.firebaseapp.com',
    projectId: 'arcade-9dfd2',
    storageBucket: 'arcade-9dfd2.firebasestorage.app',
    messagingSenderId: '193674547701',
    appId: '1:193674547701:web:3a0c9e8aadf509ea4510bc'
  };
  // What gets synced (save names, as each game stores them).
  function synced(k) {
    return /^spacebot-/.test(k) ||                                   // Spacebot: 3 slots + progress
      /^arcade-(fav|stats|ach|recent)-v1$/.test(k) ||                // favourites, XP/stats, achievements, Continue playing
      /^arcade-controller-v1(:[a-z]+)?$/.test(k);                    // controller settings
  }
  var LINK = 'arcade-cloud-v1', META = 'arcade-sync-meta-v1', BACKUP = 'arcade-sync-backup-v1', MAXV = 200000;
  var fb = null, loading = null, busy = false, lastErr = '', lastSync = 0;
  var listeners = [];
  function emit() { listeners.forEach(function (f) { try { f(api.status()); } catch (e) {} }); }

  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36) + ':' + s.length; }

  // This profile's save names (profile.js keeps each profile's saves apart).
  function localKeys() {
    var pre = window.ArcadeProfiles ? ArcadeProfiles.prefix() : '', out = [];
    var raw = []; try { for (var i = 0; i < localStorage.length; i++) raw.push(localStorage.key(i)); } catch (e) {}
    raw.forEach(function (r) {
      if (!r) return;
      var k = pre ? (r.indexOf(pre) === 0 ? r.slice(pre.length) : null) : (r.indexOf('arcade-p-') === 0 ? null : r);
      if (k && synced(k)) out.push(k);
    });
    return out;
  }
  // Note every save that changed since we last looked, with the time we saw it change.
  function scan() {
    var meta = jget(META, {}), now = Date.now(), changed = false;
    localKeys().forEach(function (k) {
      var v = localStorage.getItem(k); if (v == null) return;
      var h = hash(v);
      if (!meta[k] || meta[k].h !== h) { meta[k] = { h: h, t: now }; changed = true; }
    });
    if (changed) jset(META, meta);
    return meta;
  }

  function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('Could not load ' + src)); }; document.head.appendChild(s); }); }
  function ready() {
    if (window.__ArcadeCloudTest) return Promise.resolve(window.__ArcadeCloudTest);
    if (fb) return Promise.resolve(fb);
    if (!navigator.onLine) return Promise.reject(new Error('offline'));
    loading = loading || loadScript('fb-app.js').then(function () { return loadScript('fb-auth.js'); }).then(function () { return loadScript('fb-store.js'); }).then(function () {
      firebase.initializeApp(CFG);
      var auth = firebase.auth(), db = firebase.firestore();
      return new Promise(function (res) { var u = auth.onAuthStateChanged(function () { u(); res(); }); }).then(function () {
        fb = {
          user: function () { return auth.currentUser; },
          signIn: function () {
            var p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
            return auth.signInWithPopup(p).then(function (r) { return r.user; });
          },
          signOut: function () { return auth.signOut(); },
          get: function (uid) { return db.collection('saves').doc(uid).get().then(function (d) { return d.exists ? (d.data().data || {}) : {}; }); },
          put: function (uid, upd) { return db.collection('saves').doc(uid).set({ data: upd, updated: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }); }
        };
        return fb;
      });
    });
    loading.catch(function () { loading = null; });
    return loading;
  }

  function link() { return jget(LINK, null); }

  function sync(reason) {
    var L = link();
    if (!L) return Promise.resolve('not linked');
    if (!navigator.onLine) { lastErr = 'offline'; emit(); return Promise.resolve('offline'); }
    if (busy) return Promise.resolve('busy');
    busy = true; lastErr = ''; emit();
    var meta = scan();
    return ready().then(function (F) {
      var u = F.user();
      if (!u || u.uid !== L.uid) { lastErr = 'signin'; return 'signin'; }
      return F.get(L.uid).then(function (cloud) {
        var pulled = 0, backup = jget(BACKUP, {}), upd = {}, pushed = 0;
        Object.keys(cloud).forEach(function (k) {
          var c = cloud[k]; if (!synced(k) || !c || typeof c.v !== 'string' || typeof c.t !== 'number') return;
          var m = meta[k];
          if (!m || c.t > m.t) {
            var cur = localStorage.getItem(k);
            if (cur !== c.v) {
              if (cur != null) backup[k] = { v: cur, t: m ? m.t : 0, saved: Date.now() };
              try { localStorage.setItem(k, c.v); pulled++; } catch (e) {}
            }
            meta[k] = { h: hash(c.v), t: c.t };
          }
        });
        Object.keys(meta).forEach(function (k) {
          if (!synced(k)) return;
          var c = cloud[k], v = localStorage.getItem(k);
          if (v == null || v.length > MAXV) return;
          if (!c || meta[k].t > c.t) { upd[k] = { v: v, t: meta[k].t }; pushed++; }
        });
        jset(META, meta); if (pulled) jset(BACKUP, backup);
        return (pushed ? F.put(L.uid, upd) : Promise.resolve()).then(function () {
          lastSync = Date.now(); jset(LINK, Object.assign({}, L, { last: lastSync }));
          return { pulled: pulled, pushed: pushed };
        });
      });
    }).catch(function (e) {
      lastErr = (e && e.code) || (e && e.message) || 'error'; return 'error';
    }).then(function (r) { busy = false; emit(); return r; });
  }

  var api = window.ArcadeCloud = {
    synced: synced,
    linked: function () { return link(); },
    status: function () { var L = link(); return { linked: !!L, email: L && L.email, last: (L && L.last) || lastSync || 0, busy: busy, error: lastErr, online: navigator.onLine }; },
    onChange: function (f) { listeners.push(f); },
    linkAccount: function () {
      if (!navigator.onLine) return Promise.reject(new Error('You need internet to link your Google account.'));
      return ready().then(function (F) { return F.signIn(); }).then(function (u) {
        jset(LINK, { uid: u.uid, email: u.email || '', name: u.displayName || '', since: Date.now() });
        emit(); return sync('link');
      });
    },
    signInAgain: function () { return api.linkAccount(); },
    unlink: function () {
      try { localStorage.removeItem(LINK); } catch (e) {}
      lastErr = ''; emit();
      return ready().then(function (F) { return F.signOut(); }).catch(function () {});
    },
    sync: sync
  };
  addEventListener('online', function () { setTimeout(function () { sync('online'); }, 1500); });
})();
