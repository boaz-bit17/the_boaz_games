// The game's service worker (2026-12-20): it keeps the game's big files (the engine and the game pack, about
// 20 MB) on the phone, so after the first visit the game opens from the phone like an app, even with no signal.
// When the page opens it asks version.json (a tiny file) whether there is a new version; only then does it
// throw the kept files away and fetch the new ones.
var KEEP = 'surf3d-files';
var META = 'surf3d-meta';
var BIG = /\/index\.(wasm|pck|js|audio\.worklet\.js|audio\.position\.worklet\.js|png|icon\.png|apple-touch-icon\.png)$/;

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

function scopeUrl(p) { return new URL(p, self.registration.scope).href; }

// the site's version now, and the one the kept files belong to; if they differ the kept files go
function checkVersion() {
  return fetch(scopeUrl('version.json') + '?t=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.text() : null; })
    .then(function (now) {
      if (!now) return;
      return caches.open(META).then(function (m) {
        return m.match('v').then(function (old) { return old ? old.text() : null; }).then(function (was) {
          if (was === now) return;
          return caches.delete(KEEP).then(function () { return m.put('v', new Response(now)); });
        });
      });
    })
    .catch(function () {});   // no signal: keep what we have
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/version\.json$/.test(url.pathname)) return;
  if (req.mode === 'navigate') {
    // the page: check the version first, then the page itself from the network (the kept copy with no signal)
    e.respondWith(checkVersion().then(function () {
      return fetch(req).then(function (res) {
        if (res.ok) { var c = res.clone(); caches.open(KEEP).then(function (k) { k.put('page', c); }); }
        return res;
      }).catch(function () {
        return caches.open(KEEP).then(function (k) { return k.match('page'); });
      });
    }));
    return;
  }
  if (!BIG.test(url.pathname)) return;
  // the big files: from the phone if we have them, otherwise from the network and kept for next time
  e.respondWith(caches.open(KEEP).then(function (k) {
    return k.match(url.pathname).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res.ok) k.put(url.pathname, res.clone());
        return res;
      });
    });
  }));
});
