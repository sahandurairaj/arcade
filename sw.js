// Saves the whole arcade on the phone so it plays offline.
// When you change any game, bump VERSION so phones download the new files.
const VERSION = 'arcade-v3';
const FILES = [
  "./",
  "apple-touch-icon.png",
  "bounty.html",
  "controller-remap.js",
  "craftbuild.html",
  "fonts.css",
  "fredoka-latin-500-normal.woff2",
  "fredoka-latin-600-normal.woff2",
  "fredoka-latin-700-normal.woff2",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable.png",
  "index.html",
  "lilita-one-latin-400-normal.woff2",
  "manifest.webmanifest",
  "nunito-latin-600-normal.woff2",
  "nunito-latin-800-normal.woff2",
  "pixelify-sans-latin-500-normal.woff2",
  "pixelify-sans-latin-700-normal.woff2",
  "rubik-latin-400-normal.woff2",
  "rubik-latin-500-normal.woff2",
  "rubik-latin-600-normal.woff2",
  "russo-one-latin-400-normal.woff2",
  "spacebot.html",
  "three.min.js",
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // paid games' sign-in goes to the internet as normal
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request)));
});
