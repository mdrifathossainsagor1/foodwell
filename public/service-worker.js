self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith('foodwell-'))
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin) return
  event.respondWith(fetch(event.request, { cache: 'no-store' }))
})

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data?.json() || {}
  } catch (error) {
    console.error('Unable to parse FoodWell push notification:', error)
  }
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const visibleClient = windows.find((client) => client.visibilityState === 'visible')
    if (visibleClient) {
      visibleClient.postMessage({ type: 'foodwell-push' })
      return
    }
    const title = typeof payload.title === 'string' ? payload.title : 'FoodWell update'
    const options = {
      body: typeof payload.body === 'string' ? payload.body : 'You have a new update.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: typeof payload.tag === 'string' ? payload.tag : undefined,
      data: { url: typeof payload.data?.url === 'string' ? payload.data.url : '/' },
    }
    await self.registration.showNotification(title, options)
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil((async () => {
    let targetUrl = new URL('/', self.location.origin)
    try {
      const requestedUrl = new URL(event.notification.data?.url || '/', self.location.origin)
      if (requestedUrl.origin === self.location.origin) targetUrl = requestedUrl
    } catch (error) {
      console.error('Unable to open the FoodWell notification destination:', error)
    }
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && 'focus' in client) {
        await client.navigate(targetUrl.href)
        return client.focus()
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(targetUrl.href)
    return undefined
  })())
})
