/* Котики 2048 — офлайн-кэш.
   Работает только когда игра открыта по http(s).
   Локальный файл (file://) service worker не регистрирует — это нормально.
   Новая версия ЖДЁТ активации и просит страницу показать «Есть обновление». */

const CACHE = 'kotiki2048-v10';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-512-maskable.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .catch(() => {})
  );
});

// страница присылает SKIP_WAITING, когда игрок нажал «Обновить»
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  // навигация: сначала сеть, при отсутствии — кэш
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put('index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('index.html').then(hit => hit || caches.match('./')))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(hit => {
      if (hit) {
        // обновляем кэш в фоне, но отдаём сохранённое сразу
        fetch(e.request)
          .then(res => {
            if (res && res.ok) caches.open(CACHE).then(c => c.put(e.request, res));
          })
          .catch(() => {});
        return hit;
      }
      return fetch(e.request)
        .then(res => {
          if (res && res.ok && e.request.url.startsWith(self.location.origin)) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => undefined);
    })
  );
});
