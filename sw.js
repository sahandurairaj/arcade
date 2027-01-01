// Saves the whole arcade on the phone so it plays offline.
// When you change any game, bump VERSION so phones download the new files.
const VERSION = 'arcade-v43';
const FILES = [
  './',
  'apple-touch-icon.png',
  'bigboot.html',
  'bolt.html',
  'bounty.html',
  'bowling.html',
  'cloud.js',
  'controller-remap.js',
  'craftbuild.html',
  'fonts.css',
  'fredoka-latin-500-normal.woff2',
  'fredoka-latin-600-normal.woff2',
  'fredoka-latin-700-normal.woff2',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable.png',
  'index.html',
  'inter-latin-400-normal.woff2',
  'inter-latin-600-normal.woff2',
  'kaisei-tokumin-latin-500-normal.woff2',
  'kaisei-tokumin-latin-800-normal.woff2',
  'lilita-one-latin-400-normal.woff2',
  'manifest.webmanifest',
  'mqtt.min.js',
  'music.js',
  'ninjabop.html',
  'nunito-latin-600-normal.woff2',
  'nunito-latin-700-normal.woff2',
  'nunito-latin-800-normal.woff2',
  'nunito-latin-900-normal.woff2',
  'peerjs.min.js',
  'pixelify-sans-latin-500-normal.woff2',
  'pixelify-sans-latin-700-normal.woff2',
  'press-start-2p-latin-400-normal.woff2',
  'profile.js',
  'rubik-latin-400-normal.woff2',
  'rubik-latin-500-normal.woff2',
  'rubik-latin-600-normal.woff2',
  'russo-one-latin-400-normal.woff2',
  'shot-bigboot.webp',
  'shot-bolt.webp',
  'shot-bounty.webp',
  'shot-bowling.webp',
  'shot-craftbuild.webp',
  'shot-featured.webp',
  'shot-light.webp',
  'shot-ninjabop.webp',
  'shot-spacebot.webp',
  'shot-ultra.webp',
  'shot2-bigboot.webp',
  'shot2-bolt.webp',
  'shot2-bowling.webp',
  'shot2-craftbuild.webp',
  'shot2-light.webp',
  'shot2-ninjabop.webp',
  'shot2-spacebot.webp',
  'shot2-ultra.webp',
  'spacebot.html',
  'three.min.js',
  'zen-kaku-gothic-new-latin-500-normal.woff2',
  'zen-kaku-gothic-new-latin-700-normal.woff2'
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
  if (/\.mp4$/i.test(url.pathname)) return; // trailers stream from the internet and aren't saved for offline
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request)));
});
