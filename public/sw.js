// Garde l'écran de l'application disponible hors connexion.
// Les données (Supabase, taux de change) ne passent jamais par ce cache.
const CACHE = 'cap-budget-v1'

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['./', './logo.svg'])))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return

  const save = (response, key) => {
    if (response.ok) {
      const copy = response.clone()
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)))
    }
    return response
  }

  if (request.mode === 'navigate') {
    // Réseau d'abord, pour recevoir les mises à jour.
    event.respondWith(fetch(request).then((r) => save(r, './')).catch(() => caches.match('./')))
  } else if (url.pathname.includes('/assets/')) {
    // Les noms de ces fichiers changent à chaque version : le cache suffit.
    event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then((r) => save(r, request))))
  }
})
