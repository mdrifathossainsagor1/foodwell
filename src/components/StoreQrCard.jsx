import { useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import BrandLogo from './BrandLogo'
import { getSavedLanguage } from '../i18n'

const PRINT_PNG_WIDTH = 3000
const PRINT_PNG_HEIGHT = 4200

export default function StoreQrCard({ restaurant }) {
  const qrRef = useRef(null)
  const [error, setError] = useState('')
  const [downloadingFormat, setDownloadingFormat] = useState('')
  const storeUrl = `${window.location.origin}/store/${encodeURIComponent(restaurant.slug)}`

  const downloadCard = async (format) => {
    setError('')
    setDownloadingFormat(format)
    let renderUrl = ''
    try {
      const qr = qrRef.current?.querySelector('svg')
      if (!qr) throw new Error('The store QR code is not ready yet.')

      const brandLogo = await fetchDataUrl('/foodwell-icon.svg?v=2')
      let storeLogo = brandLogo
      if (restaurant.logo_path) {
        try {
          storeLogo = await fetchDataUrl(new URL(restaurant.logo_path, window.location.origin).href)
        } catch {
          throw new Error('The restaurant logo could not be loaded. Please try again or upload the logo again.')
        }
      }

      const qrSvg = qr.cloneNode(true)
      qrSvg.setAttribute('x', '125')
      qrSvg.setAttribute('y', '278')
      qrSvg.setAttribute('width', '250')
      qrSvg.setAttribute('height', '250')
      const qrMarkup = new XMLSerializer().serializeToString(qrSvg)
      const cardSvg = createCardSvg({
        width: PRINT_PNG_WIDTH,
        height: PRINT_PNG_HEIGHT,
        language: getSavedLanguage(),
        restaurantName: restaurant.name,
        fulfillmentMode: restaurant.fulfillment_mode,
        storeUrl,
        brandLogo,
        storeLogo,
        qrMarkup,
      })

      if (format === 'svg') {
        downloadBlob(new Blob([cardSvg], { type: 'image/svg+xml;charset=utf-8' }), `${restaurant.slug}-qr-card-vector.svg`)
        return
      }

      renderUrl = URL.createObjectURL(new Blob([cardSvg], { type: 'image/svg+xml;charset=utf-8' }))
      const printImage = new Image()
      await new Promise((resolve, reject) => {
        printImage.onload = resolve
        printImage.onerror = () => reject(new Error('The high-resolution card could not be prepared.'))
        printImage.src = renderUrl
      })
      const canvas = document.createElement('canvas')
      canvas.width = PRINT_PNG_WIDTH
      canvas.height = PRINT_PNG_HEIGHT
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Image download is not supported in this browser.')
      context.drawImage(printImage, 0, 0, PRINT_PNG_WIDTH, PRINT_PNG_HEIGHT)
      const png = await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('The high-resolution card could not be downloaded.')), 'image/png')
      })
      downloadBlob(png, `${restaurant.slug}-qr-card-3000x4200.png`)
    } catch (downloadError) {
      setError(downloadError.message || 'The QR card could not be downloaded.')
    } finally {
      if (renderUrl) URL.revokeObjectURL(renderUrl)
      setDownloadingFormat('')
    }
  }

  return (
    <article className="store-qr-card">
      <div className="store-qr-preview">
        <div className="store-qr-banner"><div className="store-qr-banner-brand"><BrandLogo className="store-qr-brand-logo" /><span>FOODWELL</span></div><strong>SCAN TO OPEN STORE</strong></div>
        <div className="store-qr-title">
          <span className="store-qr-logo"><BrandLogo className="store-qr-logo-brand-fallback" />{restaurant.logo_path && <img src={restaurant.logo_path} alt="" />}</span>
          <div><strong>{restaurant.name}</strong><small>Browse the menu · Order in seconds</small></div>
        </div>
        <div className="store-qr-tagline">লাইনে না দাঁড়িয়ে<br />অর্ডার করুন এখানে</div>
        <div className="store-qr-code" ref={qrRef}><QRCodeSVG value={storeUrl} size={160} level="M" includeMargin /></div>
        <div className="store-qr-footer"><strong>{restaurant.fulfillment_mode === 'pickup_only' ? 'PICKUP ORDERS' : 'PICKUP · DELIVERY'}</strong><small>{storeUrl}</small></div>
      </div>
      <div className="store-qr-download-actions">
        <button className="primary-button" type="button" disabled={Boolean(downloadingFormat)} onClick={() => downloadCard('svg')}>
          <Download size={15} /> {downloadingFormat === 'svg' ? 'Preparing vector card…' : 'Download vector SVG · Best for large prints'}
        </button>
        <button className="secondary-button" type="button" disabled={Boolean(downloadingFormat)} onClick={() => downloadCard('png')}>
          <Download size={15} /> {downloadingFormat === 'png' ? 'Preparing high-resolution PNG…' : `Download high-resolution PNG · ${PRINT_PNG_WIDTH} × ${PRINT_PNG_HEIGHT}`}
        </button>
      </div>
      <small className="store-qr-print-note">The vector SVG stays sharp at any print size. The PNG is 3000 × 4200 pixels; photo logo detail depends on the uploaded image.</small>
      {error && <span className="form-error" role="alert">{error}</span>}
    </article>
  )
}

async function fetchDataUrl(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('An image required for the card could not be loaded.')
  const blob = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('An image required for the card could not be embedded.'))
    reader.readAsDataURL(blob)
  })
}

function createCardSvg({ width, height, language, restaurantName, fulfillmentMode, storeUrl, brandLogo, storeLogo, qrMarkup }) {
  const name = String(restaurantName).slice(0, 30)
  const url = escapeXml(storeUrl)
  const isBangla = language === 'bn'
  const fulfillment = fulfillmentMode === 'pickup_only'
    ? (isBangla ? 'শুধু পিকআপ' : 'PICKUP ORDERS')
    : (isBangla ? 'পিকআপ  ·  ডেলিভারি' : 'PICKUP  ·  DELIVERY')
  const taglineFirst = isBangla ? 'লাইনে না দাঁড়িয়ে' : 'Order without waiting'
  const taglineSecond = isBangla ? 'অর্ডার করুন এখানে' : 'Order here'
  const taglineFontSize = isBangla ? '30' : '24'
  const scanLabel = isBangla ? 'স্টোর খুলতে স্ক্যান করুন' : 'SCAN TO OPEN STORE'
  const browseLabel = isBangla ? 'মেনু দেখুন · দ্রুত অর্ডার করুন' : 'Browse the menu · Order in seconds'
  const nameFit = name.length > 23 ? ' textLength="325" lengthAdjust="spacingAndGlyphs"' : ''
  const urlFit = storeUrl.length > 60 ? ' textLength="420" lengthAdjust="spacingAndGlyphs"' : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 500 700">
  <defs><clipPath id="store-logo-clip"><circle cx="78" cy="85" r="32"/></clipPath></defs>
  <rect width="500" height="700" fill="#f1f4f1"/>
  <rect x="20" y="20" width="460" height="660" rx="22" fill="#fff"/>
  <rect x="20" y="20" width="460" height="130" rx="22" fill="#155b42"/>
  <rect x="20" y="128" width="460" height="24" fill="#155b42"/>
  <image href="${storeLogo}" x="46" y="53" width="64" height="64" preserveAspectRatio="xMidYMid slice" clip-path="url(#store-logo-clip)"/>
  <image href="${brandLogo}" x="132" y="48" width="18" height="18"/>
  <text x="155" y="62" fill="#b8d5c3" font-family="Arial,sans-serif" font-size="10" font-weight="700" letter-spacing="1">FOODWELL</text>
  <text x="132" y="104" fill="#fff" font-family="Nirmala UI,Noto Sans Bengali,Arial,sans-serif" font-size="25" font-weight="700"${nameFit}>${escapeXml(name)}</text>
  <text x="250" y="207" fill="#155b42" font-family="Nirmala UI,Noto Sans Bengali,Arial,sans-serif" font-size="${taglineFontSize}" font-weight="700" text-anchor="middle">${escapeXml(taglineFirst)}</text>
  <text x="250" y="247" fill="#155b42" font-family="Nirmala UI,Noto Sans Bengali,Arial,sans-serif" font-size="${taglineFontSize}" font-weight="700" text-anchor="middle">${escapeXml(taglineSecond)}</text>
  ${qrMarkup}
  <text x="250" y="558" fill="#155b42" font-family="Nirmala UI,Noto Sans Bengali,Arial,sans-serif" font-size="14" font-weight="700" text-anchor="middle" letter-spacing=".4">${escapeXml(scanLabel)}</text>
  <text x="250" y="580" fill="#65736a" font-family="Nirmala UI,Noto Sans Bengali,Arial,sans-serif" font-size="12" text-anchor="middle">${escapeXml(browseLabel)}</text>
  <text x="250" y="614" fill="#155b42" font-family="Arial,sans-serif" font-size="12" font-weight="700" text-anchor="middle" letter-spacing=".6">${fulfillment}</text>
  <text x="250" y="638" fill="#65736a" font-family="Arial,sans-serif" font-size="10" text-anchor="middle"${urlFit}>${url}</text>
</svg>`
}

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character])
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
