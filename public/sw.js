const CACHE_NAME = 'riderouter-shell-v4'
const SHELL_FILES = [
  '/',
  '/riderouter_v11.html',
  '/riderouter_patch.js',
  '/parking.js',
  '/parking.css',
  '/manifest.webmanifest',
  '/icon.svg',
  '/apple-icon.png',
  '/riderouter-logo.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    await Promise.all(SHELL_FILES.map(async (path) => {
      try {
        const response = await fetch(path, { cache: 'reload' })
        if (response.ok) await cache.put(path, response)
      } catch {}
    }))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith('riderouter-shell-') && name !== CACHE_NAME).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/riderouter_v11.html')) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'no-store' })
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME)
          await cache.put(url.pathname, response.clone())
        }
        return response
      } catch {
        return (await caches.match(url.pathname)) || (await caches.match('/')) || new Response('RideRouter offline shell is unavailable.', { status: 503 })
      }
    })())
    return
  }

  if (SHELL_FILES.includes(url.pathname) || url.pathname.startsWith('/_next/static/')) {
    event.respondWith((async () => {
      const cached = await caches.match(request)
      if (cached && !url.pathname.endsWith('.html')) return cached
      const response = await fetch(request, { cache: 'no-store' })
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME)
        await cache.put(request, response.clone())
      }
      return response
    })())
  }
})
