import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { getSavedLanguage } from '../i18n'

const PRINT_PNG_WIDTH = 3000
const PRINT_PNG_HEIGHT = 4200
const QR_SIZE = 204
const CARD_FONT = 'Nirmala UI,Noto Sans Bengali,Arial,sans-serif'

/* The preview is the exact same artwork that gets downloaded, so what the owner sees is what they print. */
const CSS = `
.sqc-stage{display:grid;place-items:center;padding:clamp(20px,6vw,36px);border-radius:28px;background:#f4f6f3}
.sqc-frame{width:min(100%,340px);aspect-ratio:5/7;border-radius:18px;overflow:hidden;background:#0f3a2b;box-shadow:0 34px 60px -34px rgba(8,34,25,.6),0 10px 22px -12px rgba(8,34,25,.35)}
.sqc-frame img{display:block;width:100%;height:100%}
.sqc-frame.loading{background:linear-gradient(100deg,#e4e9e3 30%,#f4f6f3 50%,#e4e9e3 70%);background-size:200% 100%;animation:sqcShim 1.3s linear infinite}
@keyframes sqcShim{to{background-position:-200% 0}}
.sqc-miss{display:grid;place-items:center;height:100%;padding:24px;color:#e6cf94;text-align:center;font-size:.88rem;line-height:1.6}
.sqc-actions{display:grid;gap:10px;margin-top:20px}
.sqc-actions button{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:54px;border-radius:999px}
.sqc-note{display:block;margin-top:16px;color:#667169;font-size:.78rem;line-height:1.65}
@media(prefers-reduced-motion:reduce){.sqc-frame.loading{animation:none}}
`

export default function StoreQrCard({ restaurant }) {
  const qrRef = useRef(null)
  const [error, setError] = useState('')
  const [downloadingFormat, setDownloadingFormat] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewFailed, setPreviewFailed] = useState(false)
  const storeUrl = `${window.location.origin}/store/${encodeURIComponent(restaurant.slug)}`
  const language = getSavedLanguage()

  // Builds the full card artwork. `strict` makes a missing store logo an error (downloads);
  // the preview quietly falls back to the FoodWell icon instead.
  const buildCardSvg = async (strict) => {
    const qr = qrRef.current?.querySelector('svg')
    if (!qr) throw new Error('The store QR code is not ready yet.')

    const brandLogo = await fetchDataUrl('/foodwell-icon.svg?v=2')
    let storeLogo = brandLogo
    if (restaurant.logo_path) {
      try {
        storeLogo = await fetchDataUrl(new URL(restaurant.logo_path, window.location.origin).href)
      } catch {
        if (strict) throw new Error('The restaurant logo could not be loaded. Please try again or upload the logo again.')
      }
    }

    const qrSvg = qr.cloneNode(true)
    qrSvg.setAttribute('x', '148')
    qrSvg.setAttribute('y', '336')
    qrSvg.setAttribute('width', String(QR_SIZE))
    qrSvg.setAttribute('height', String(QR_SIZE))
    return createCardSvg({
      width: PRINT_PNG_WIDTH,
      height: PRINT_PNG_HEIGHT,
      language,
      restaurantName: restaurant.name,
      fulfillmentMode: restaurant.fulfillment_mode,
      storeUrl,
      brandLogo,
      storeLogo,
      qrMarkup: new XMLSerializer().serializeToString(qrSvg),
    })
  }

  useEffect(() => {
    let alive = true
    let objectUrl = ''
    setPreviewUrl('')
    setPreviewFailed(false)
    buildCardSvg(false)
      .then((svg) => {
        if (!alive) return
        objectUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
        setPreviewUrl(objectUrl)
      })
      .catch(() => { if (alive) setPreviewFailed(true) })
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurant.slug, restaurant.name, restaurant.logo_path, restaurant.fulfillment_mode, storeUrl, language])

  const downloadCard = async (format) => {
    setError('')
    setDownloadingFormat(format)
    let renderUrl = ''
    try {
      const cardSvg = await buildCardSvg(true)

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
      <style>{CSS}</style>

      {/* Source QR for the artwork. Kept off-screen; the card above is built from it. */}
      <div ref={qrRef} aria-hidden="true" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
        <QRCodeSVG value={storeUrl} size={QR_SIZE} level="Q" includeMargin={false} fgColor="#0b2c21" bgColor="#ffffff" />
      </div>

      <div className="sqc-stage">
        <div className={`sqc-frame${previewUrl || previewFailed ? '' : ' loading'}`}>
          {previewUrl && <img src={previewUrl} width="500" height="700" alt={`QR card for ${restaurant.name}`} decoding="async" />}
          {previewFailed && <div className="sqc-miss">The card preview could not be loaded. You can still try downloading it.</div>}
        </div>
      </div>

      <div className="sqc-actions">
        <button className="primary-button" type="button" disabled={Boolean(downloadingFormat)} onClick={() => downloadCard('svg')}>
          <Download size={16} /> {downloadingFormat === 'svg' ? 'Preparing vector card…' : 'Download vector SVG · Best for large prints'}
        </button>
        <button className="secondary-button" type="button" disabled={Boolean(downloadingFormat)} onClick={() => downloadCard('png')}>
          <Download size={16} /> {downloadingFormat === 'png' ? 'Preparing high-resolution PNG…' : `Download high-resolution PNG · ${PRINT_PNG_WIDTH} × ${PRINT_PNG_HEIGHT}`}
        </button>
      </div>
      <small className="sqc-note store-qr-print-note">The vector SVG stays sharp at any print size. The PNG is 3000 × 4200 pixels; photo logo detail depends on the uploaded image.</small>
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

/*
  Print artwork, 500 × 700 units.
  Deep green full-bleed card, thin gold keyline, store logo in a gold ring,
  and one white plate for the QR code with corner brackets that say "scan here".
*/
function createCardSvg({ width, height, language, restaurantName, fulfillmentMode, storeUrl, brandLogo, storeLogo, qrMarkup }) {
  const isBangla = language === 'bn'
  const name = String(restaurantName).slice(0, 30)
  const nameSize = name.length > 26 ? 20 : name.length > 20 ? 23 : 27
  const url = escapeXml(storeUrl)
  const urlSize = storeUrl.length > 70 ? 8 : storeUrl.length > 56 ? 9 : 10
  const spacing = (value) => (isBangla ? '0' : value)

  const fulfillment = fulfillmentMode === 'pickup_only'
    ? (isBangla ? 'শুধু পিকআপ' : 'PICKUP ORDERS')
    : (isBangla ? 'পিকআপ  ·  ডেলিভারি' : 'PICKUP  ·  DELIVERY')
  const taglineFirst = isBangla ? 'লাইনে না দাঁড়িয়ে' : 'Order without waiting'
  const taglineSecond = isBangla ? 'অর্ডার করুন এখানে' : 'Order here'
  const tagFirstSize = isBangla ? 19 : 17
  const tagSecondSize = isBangla ? 29 : 27
  const scanLabel = isBangla ? 'স্টোর খুলতে স্ক্যান করুন' : 'SCAN TO OPEN STORE'
  const browseLabel = isBangla ? 'মেনু দেখুন · দ্রুত অর্ডার করুন' : 'Browse the menu · Order in seconds'

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 500 700">
  <defs>
    <linearGradient id="card-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0c2f23"/><stop offset=".55" stop-color="#0f3a2b"/><stop offset="1" stop-color="#082219"/>
    </linearGradient>
    <radialGradient id="card-glow" cx="250" cy="110" r="300" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#c9a24f" stop-opacity=".28"/><stop offset="1" stop-color="#c9a24f" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="store-logo-clip"><circle cx="250" cy="106" r="40"/></clipPath>
  </defs>
  <rect width="500" height="700" fill="url(#card-bg)"/>
  <rect width="500" height="700" fill="url(#card-glow)"/>
  <rect x="16" y="16" width="468" height="668" rx="20" fill="none" stroke="#c9a24f" stroke-opacity=".5" stroke-width="1.2"/>

  <image href="${brandLogo}" x="196" y="35" width="16" height="16"/>
  <text x="219" y="47.5" fill="#e6cf94" font-family="Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="3">FOODWELL</text>

  <circle cx="250" cy="106" r="44" fill="#fff" stroke="#c9a24f" stroke-width="2.5"/>
  <image href="${storeLogo}" x="210" y="66" width="80" height="80" preserveAspectRatio="xMidYMid slice" clip-path="url(#store-logo-clip)"/>

  <text x="250" y="184" fill="#fff" font-family="${CARD_FONT}" font-size="${nameSize}" font-weight="700" text-anchor="middle">${escapeXml(name)}</text>
  <text x="250" y="206" fill="#b9d3c3" font-family="${CARD_FONT}" font-size="12" text-anchor="middle">${escapeXml(browseLabel)}</text>
  <rect x="232" y="222" width="36" height="2" rx="1" fill="#c9a24f"/>

  <text x="250" y="252" fill="#cfe3d6" font-family="${CARD_FONT}" font-size="${tagFirstSize}" text-anchor="middle">${escapeXml(taglineFirst)}</text>
  <text x="250" y="284" fill="#e6cf94" font-family="${CARD_FONT}" font-size="${tagSecondSize}" font-weight="700" text-anchor="middle">${escapeXml(taglineSecond)}</text>

  <g fill="none" stroke="#c9a24f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M120 336V320Q120 308 132 308H148"/>
    <path d="M352 308H368Q380 308 380 320V336"/>
    <path d="M120 540V556Q120 568 132 568H148"/>
    <path d="M380 540V556Q380 568 368 568H352"/>
  </g>
  <rect x="130" y="318" width="240" height="240" rx="22" fill="#fff"/>
  ${qrMarkup}

  <text x="250" y="600" fill="#fff" font-family="${CARD_FONT}" font-size="15" font-weight="700" text-anchor="middle" letter-spacing="${spacing('.8')}">${escapeXml(scanLabel)}</text>
  <rect x="150" y="614" width="200" height="28" rx="14" fill="#c9a24f"/>
  <text x="250" y="632.5" fill="#0b2c21" font-family="${CARD_FONT}" font-size="12" font-weight="700" text-anchor="middle" letter-spacing="${spacing('.6')}">${escapeXml(fulfillment)}</text>
  <text x="250" y="670" fill="#8fb3a0" font-family="Arial,sans-serif" font-size="${urlSize}" text-anchor="middle">${url}</text>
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