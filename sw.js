// VERSION y FILES los escribe tools/build.js
const VERSION = 'uoe-2e5ef8517076'
const FILES = ["./","index.html","style.css","app.js","sync.js","manifest.webmanifest","data/accepted.js","data/guide.js","data/official.js","data/parser.js","data/part1.js","data/part1b.js","data/part2.js","data/part2b.js","data/part3.js","data/part3b.js","data/part4.js","data/part4b.js","data/types.js","icons/192.png","icons/512.png","icons/maskable.png"]

self.addEventListener('install', event => {
  const fresh = FILES.map(file => new Request(file, { cache: 'reload' }))
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(fresh)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  const old = keys => keys.filter(key => key.startsWith('uoe-') && key !== VERSION)
  event.waitUntil(caches.keys().then(keys => Promise.all(old(keys).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return
  event.respondWith(caches.open(VERSION).then(cache => cache.match(event.request, { ignoreSearch: true })).then(hit => hit ?? fetch(event.request)))
})
