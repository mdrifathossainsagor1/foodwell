const pixelId = import.meta.env.VITE_META_PIXEL_ID?.trim() || '4685940798311535'
let initializedPixelId = ''
let lastTrackedPath = ''

if (pixelId && !/^\d+$/.test(pixelId)) {
  console.error('VITE_META_PIXEL_ID must contain only the numeric Facebook Pixel ID.')
}

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : ''
}

function ensureFbCookies() {
  if (!readCookie('_fbp')) {
    document.cookie = `_fbp=fb.1.${Date.now()}.${Math.floor(Math.random() * 1e16)}; max-age=7776000; path=/; SameSite=Lax`
  }
  const fbclid = new URLSearchParams(window.location.search).get('fbclid')
  if (fbclid && !readCookie('_fbc')) {
    document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; max-age=7776000; path=/; SameSite=Lax`
  }
}

function sendServerEvent(eventName, eventId) {
  const payload = JSON.stringify({
    eventName,
    eventId,
    eventSourceUrl: window.location.href,
    fbp: readCookie('_fbp'),
    fbc: readCookie('_fbc'),
  })
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/meta-event', new Blob([payload], { type: 'application/json' }))
      return
    }
  } catch {
    // Fall through to fetch below.
  }
  fetch('/api/meta-event', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: payload,
    keepalive: true,
  }).catch(() => {})
}

export function trackMetaPageView(pathname) {
  if (!pixelId || !/^\d+$/.test(pixelId) || lastTrackedPath === pathname) return
  lastTrackedPath = pathname
  ensureFbCookies()

  const eventId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`

  if (typeof window.fbq !== 'function') {
    const fbq = (...args) => {
      if (fbq.callMethod) fbq.callMethod.apply(fbq, args)
      else fbq.queue.push(args)
    }
    fbq.push = fbq
    fbq.loaded = true
    fbq.version = '2.0'
    fbq.queue = []
    window.fbq = fbq
    if (!window._fbq) window._fbq = fbq

    const script = document.createElement('script')
    script.async = true
    script.src = 'https://connect.facebook.net/en_US/fbevents.js'
    document.head.appendChild(script)
  }

  if (initializedPixelId !== pixelId) {
    window.fbq('init', pixelId)
    initializedPixelId = pixelId
  }

  window.fbq('track', 'PageView', {}, { eventID: eventId })
  sendServerEvent('PageView', eventId)
}
