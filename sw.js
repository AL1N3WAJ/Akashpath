/**
 * sw.js — Offline-first Service Worker for Akashpath (আকাশপথ)
 */

const CACHE_NAME = 'akashpath-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './map.html',
  './lesson.html',
  './profile.html',
  './review.html',
  './capstone.html',
  './masters-guide.html',
  './games/daily.html',
  './games/build-a-star/index.html',
  './games/mission/index.html',
  './css/design.css',
  './js/store.js',
  './js/nav.js',
  './js/i18n.js',
  './js/progress.js',
  './js/map.js',
  './js/lesson.js',
  './js/daily.js',
  './js/review.js',
  './js/capstone.js',
  './data/curriculum.json',
  './data/badges.json',
  './data/daily.json',
  './data/ui-bn.json',
  './manifest.json',
  './assets/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.status === 200 && event.request.url.startsWith(self.location.origin)) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return resp;
      }).catch(() => cached);
    })
  );
});
