const AUDIO_VERSION = 'audio6';
const CACHE_NAME = 'konbini-checkout-v11';
const PAGE_ITEM_COUNTS = [4, 6, 4, 5, 4, 6];
const audioBases = [
  ...PAGE_ITEM_COUNTS.flatMap((count, pageIdx) =>
    Array.from({ length: count }, (_, itemIdx) => `./audio/p${pageIdx + 1}-${itemIdx + 1}`)
  ),
  ...PAGE_ITEM_COUNTS.map((_, pageIdx) => `./audio/lesson-${pageIdx + 1}`)
];
const AUDIO_ASSETS = audioBases.map((base) => `${base}.mp3?v=${AUDIO_VERSION}`);
const ASSETS = [
  './',
  './index.html',
  `./styles.css?v=${AUDIO_VERSION}`,
  `./data.js?v=${AUDIO_VERSION}`,
  `./app.js?v=${AUDIO_VERSION}`,
  `./favicon.svg?v=${AUDIO_VERSION}`,
  `./manifest.webmanifest?v=${AUDIO_VERSION}`
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll([...ASSETS, ...AUDIO_ASSETS])));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});
