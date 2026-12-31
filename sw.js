const CACHE_NAME = 'ontap-hh-v11';
const CORE_ASSETS = [
  './',
  './index.html',
  './game.html',
  './manifest.webmanifest',
  './icon.svg',
  'https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js',
  './lbt_imgs/LBT_100.png', './lbt_imgs/LBT_125.png', './lbt_imgs/LBT_131.png', './lbt_imgs/LBT_136.png', './lbt_imgs/LBT_150.png', './lbt_imgs/LBT_163.png', './lbt_imgs/LBT_169.png', './lbt_imgs/LBT_192.png', './lbt_imgs/LBT_201.png', './lbt_imgs/LBT_203.png', './lbt_imgs/LBT_212.png', './lbt_imgs/LBT_219.png', './lbt_imgs/LBT_229.png', './lbt_imgs/LBT_239.png', './lbt_imgs/LBT_255.png', './lbt_imgs/LBT_265.png', './lbt_imgs/LBT_268.png', './lbt_imgs/LBT_73.png', './lbt_imgs/LBT_87.png', './lbt_imgs/LBT_88.png', './lbt_imgs/LBT_93.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(CORE_ASSETS.map(url => cache.add(url)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const isDoc = req.mode === 'navigate' || req.destination === 'document';
  if (isDoc) {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE_NAME).then(c => c.put(req, copy));
      return res;
    }))
  );
});
