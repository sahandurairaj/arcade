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
      /^arcade-controller-v1(:[a-z]+)?$/.test(k) ||                  // controller settings
      /^cubeworks-(worlds|settings|name|skins)$/.test(k) ||                      // Craftbuild: world list, settings
      /^bowl-/.test(k) ||                                            // Holiday bowling: best scores, level, theme
      /^ninjabop\./.test(k) ||
      /^bbf-/.test(k) ||
      /^bolt-/.test(k);
  }
  // Craftbuild worlds are big, so each is stored as several cloud parts.
  function big(k) { return /^cubeworks-save(-[A-Za-z0-9_-]+)?$/.test(k); }
  var PART = 700000;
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
      if (k && (synced(k) || big(k))) out.push(k);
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
          get: function (uid) { return db.collection('saves').doc(uid).get().then(function (d) { var x = d.exists ? d.data() : {}; return { data: x.data || {}, big: x.big || {} }; }); },
          put: function (uid, upd, bigUpd) { var o = { updated: firebase.firestore.FieldValue.serverTimestamp() }; if (upd) o.data = upd; if (bigUpd) o.big = bigUpd; return db.collection('saves').doc(uid).set(o, { merge: true }); },
          getPart: function (uid, name) { return db.collection('saves').doc(uid).collection('parts').doc(name).get().then(function (d) { return d.exists ? d.data().c : null; }); },
          putPart: function (uid, name, str) { return db.collection('saves').doc(uid).collection('parts').doc(name).set({ c: str }); },
          delPart: function (uid, name) { return db.collection('saves').doc(uid).collection('parts').doc(name).delete(); }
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
    var st = document.getElementById('stage'); if (st && st.classList.contains('on')) return Promise.resolve('playing');
    busy = true; lastErr = ''; emit();
    var meta = scan();
    return ready().then(function (F) {
      var u = F.user();
      if (!u || u.uid !== L.uid) { lastErr = 'signin'; return 'signin'; }
      return F.get(L.uid).then(function (doc) {
        var cloud = doc.data || {}, cbig = doc.big || {};
        var pulled = 0, backup = jget(BACKUP, {}), upd = {}, pushed = 0, bigPull = [], bigPush = [];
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
        // worlds: the newer copy wins, part by part
        Object.keys(cbig).forEach(function (k) {
          var c = cbig[k]; if (!big(k) || !c || typeof c.t !== 'number' || !(c.parts > 0)) return;
          var m = meta[k]; if (!m || c.t > m.t) bigPull.push(k);
        });
        Object.keys(meta).forEach(function (k) {
          if (!big(k)) return; var c = cbig[k], v = localStorage.getItem(k);
          if (v != null && (!c || meta[k].t > c.t)) bigPush.push(k);
        });
        Object.keys(meta).forEach(function (k) {
          if (!synced(k)) return;
          var c = cloud[k], v = localStorage.getItem(k);
          if (v == null || v.length > MAXV) return;
          if (!c || meta[k].t > c.t) { upd[k] = { v: v, t: meta[k].t }; pushed++; }
        });
        jset(META, meta); if (pulled) jset(BACKUP, backup);
        // download newer worlds
        var chain = Promise.resolve();
        bigPull.forEach(function (k) {
          chain = chain.then(function () {
            var c = cbig[k], names = []; for (var i = 0; i < c.parts; i++) names.push(k + '~' + i);
            return Promise.all(names.map(function (n) { return F.getPart(L.uid, n); })).then(function (bits) {
              if (bits.some(function (b) { return typeof b !== 'string'; })) return;      // incomplete upload: skip for now
              var v = bits.join(''); if (hash(v) !== c.h) return;                          // damaged: skip
              try { localStorage.setItem(k, v); meta[k] = { h: c.h, t: c.t }; pulled++; jset(META, meta); }
              catch (e) { lastErr = 'This device is out of space for that Craftbuild world'; }
            });
          });
        });
        // upload changed worlds: parts first, then the list that points at them
        var bigUpd = {};
        bigPush.forEach(function (k) {
          chain = chain.then(function () {
            var v = localStorage.getItem(k), n = Math.ceil(v.length / PART), old = cbig[k] ? cbig[k].parts : 0, ps = [];
            for (var i = 0; i < n; i++) ps.push(F.putPart(L.uid, k + '~' + i, v.slice(i * PART, (i + 1) * PART)));
            return Promise.all(ps).then(function () {
              var dels = []; for (var j = n; j < old; j++) dels.push(F.delPart(L.uid, k + '~' + j).catch(function () {}));
              bigUpd[k] = { t: meta[k].t, parts: n, h: hash(v) }; pushed++;
              return Promise.all(dels);
            });
          });
        });
        return chain.then(function () {
          var anyBig = Object.keys(bigUpd).length;
          return (Object.keys(upd).length || anyBig) ? F.put(L.uid, Object.keys(upd).length ? upd : null, anyBig ? bigUpd : null) : null;
        }).then(function () {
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
