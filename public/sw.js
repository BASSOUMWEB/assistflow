// Kill switch: unregisters any previously installed service worker and
// wipes its caches. A service worker registered during `npm run dev` can
// keep serving a stale cached bundle even after the source code is fixed,
// which looks like a permanently broken/blank page. This version replaces
// the old one and removes itself so the browser goes back to fetching
// fresh content normally.
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll())
      .then((clients) => clients.forEach((client) => client.navigate(client.url)))
  )
})
