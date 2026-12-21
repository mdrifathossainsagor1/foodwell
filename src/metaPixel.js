const pixelId = import.meta.env.VITE_META_PIXEL_ID?.trim() || '4685940798311535'
let initializedPixelId = ''
let lastTrackedPath = ''

if (pixelId && !/^\d+$/.test(pixelId)) {
  console.error('VITE_META_PIXEL_ID must contain only the numeric Facebook Pixel ID.')
}

export function trackMetaPageView(pathname) {
  if (!pixelId || !/^\d+$/.test(pixelId) || lastTrackedPath === pathname) return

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

    const script = document.createElement('script')
    script.async = true
    script.src = 'https://connect.facebook.net/en_US/fbevents.js'
    document.head.appendChild(script)
  }

  if (initializedPixelId !== pixelId) {
    window.fbq('init', pixelId)
    initializedPixelId = pixelId
  }

  window.fbq('track', 'PageView')
  lastTrackedPath = pathname
}
