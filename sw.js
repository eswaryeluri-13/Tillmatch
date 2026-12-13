// Only cache the public app shell. Imported files and decisions never pass through the worker.
const prefix = 'tillmatch-shell-'
const version = prefix + '2.0.0'
const home = self.registration.scope
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version)
    await cache.addAll([home, './manifest.webmanifest', './mark-192.png', './mark-512.png'])
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const path = new URL(req.url)
  path.search = ''
  path.hash = ''
  const isApp = path.href === home || path.href === home + 'index.html'
  if (!isApp && !['manifest.webmanifest', 'mark-192.png', 'mark-512.png'].some(name => path.href === home + name)) return
  const key = isApp ? home : path.href
  event.respondWith((async () => {
    const cache = await caches.open(version)
    try {
      const response = await fetch(req)
      if (response.ok && !response.redirected) {
        await cache.put(key, response.clone()).catch(() => {})
        return response
      }
      return await cache.match(key) || response
    } catch (error) {
      return await cache.match(key) || Response.error()
    }
  })())
})
