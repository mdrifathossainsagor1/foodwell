import { useCallback, useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

const PNG_WIDTH = 3000
const PNG_HEIGHT = 4200

export default function TableQrCard({ restaurant, table, url }) {
  const qrRef = useRef(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const tableLabel = table.name || `Table ${table.table_number}`

  const buildSvg = useCallback(() => {
    const qr = qrRef.current?.querySelector('svg')
    if (!qr) throw new Error('The table QR code is not ready yet.')
    const qrMarkup = qr.cloneNode(true)
    qrMarkup.setAttribute('x', '130')
    qrMarkup.setAttribute('y', '238')
    qrMarkup.setAttribute('width', '240')
    qrMarkup.setAttribute('height', '240')
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${PNG_WIDTH}" height="${PNG_HEIGHT}" viewBox="0 0 500 700">
      <defs><linearGradient id="table-bg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0c2f23"/><stop offset=".55" stop-color="#0f3a2b"/><stop offset="1" stop-color="#082219"/></linearGradient><radialGradient id="table-glow" cx="250" cy="110" r="300" gradientUnits="userSpaceOnUse"><stop stop-color="#c9a24f" stop-opacity=".28"/><stop offset="1" stop-color="#c9a24f" stop-opacity="0"/></radialGradient></defs>
      <rect width="500" height="700" fill="url(#table-bg)"/><rect width="500" height="700" fill="url(#table-glow)"/><rect x="16" y="16" width="468" height="668" rx="20" fill="none" stroke="#c9a24f" stroke-opacity=".55" stroke-width="1.2"/>
      <circle cx="250" cy="76" r="25" fill="#c9a24f"/><text x="250" y="82" fill="#0b2c21" font-family="Arial,sans-serif" font-size="16" font-weight="800" text-anchor="middle">FW</text>
      <text x="250" y="122" fill="#e6cf94" font-family="Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="3" text-anchor="middle">FOODWELL</text>
      <text x="250" y="166" fill="#fff" font-family="Arial,sans-serif" font-size="23" font-weight="700" text-anchor="middle">${xmlEscape(restaurant.name.slice(0, 30))}</text>
      <text x="250" y="192" fill="#b9d3c3" font-family="Arial,sans-serif" font-size="13" text-anchor="middle">${xmlEscape(table.branch_name || 'Restaurant branch')}</text>
      <g fill="none" stroke="#c9a24f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M120 256V240Q120 228 132 228H148"/><path d="M352 228H368Q380 228 380 240V256"/><path d="M120 460V476Q120 488 132 488H148"/><path d="M380 460V476Q380 488 368 488H352"/></g>
      <rect x="130" y="238" width="240" height="240" rx="22" fill="#fff"/>${new XMLSerializer().serializeToString(qrMarkup)}
      <text x="250" y="526" fill="#cfe3d6" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2" text-anchor="middle">SCAN TO VIEW MENU &amp; ORDER</text>
      <rect x="116" y="548" width="268" height="61" rx="18" fill="#c9a24f"/><text x="250" y="588" fill="#0b2c21" font-family="Arial,sans-serif" font-size="26" font-weight="800" text-anchor="middle">${xmlEscape(tableLabel.slice(0, 25))}</text>
      <text x="250" y="650" fill="#8fb3a0" font-family="Arial,sans-serif" font-size="10" text-anchor="middle">${xmlEscape(url)}</text>
    </svg>`
  }, [restaurant.name, table.branch_name, tableLabel, url])

  useEffect(() => {
    let active = true
    let objectUrl = ''
    const frame = window.requestAnimationFrame(() => {
      try {
        const svg = buildSvg()
        objectUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
        if (active) setPreviewUrl(objectUrl)
      } catch (previewError) {
        if (active) setError(previewError.message)
      }
    })
    return () => {
      active = false
      window.cancelAnimationFrame(frame)
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [buildSvg])

  const download = async (format) => {
    setBusy(format)
    setError('')
    let objectUrl = ''
    try {
      const svg = buildSvg()
      let blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
      if (format === 'png') {
        objectUrl = URL.createObjectURL(blob)
        const image = new Image()
        await new Promise((resolve, reject) => {
          image.onload = resolve
          image.onerror = () => reject(new Error('The high-resolution table card could not be prepared.'))
          image.src = objectUrl
        })
        const canvas = document.createElement('canvas')
        canvas.width = PNG_WIDTH
        canvas.height = PNG_HEIGHT
        const context = canvas.getContext('2d')
        if (!context) throw new Error('Image download is not supported in this browser.')
        context.drawImage(image, 0, 0, PNG_WIDTH, PNG_HEIGHT)
        blob = await new Promise((resolve, reject) => {
          canvas.toBlob((result) => result ? resolve(result) : reject(new Error('The high-resolution table card could not be downloaded.')), 'image/png')
        })
      }
      const safeTable = String(table.table_number).replace(/[^a-z0-9-]/gi, '-')
      downloadBlob(blob, `${restaurant.slug}-table-${safeTable}-qr.${format}`)
    } catch (downloadError) {
      setError(downloadError.message || 'The table QR card could not be downloaded.')
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      setBusy('')
    }
  }

  return (
    <article className="table-qr-card">
      <div ref={qrRef} aria-hidden="true" className="table-qr-source"><QRCodeSVG value={url} size={240} level="Q" includeMargin={false} fgColor="#0b2c21" bgColor="#ffffff" /></div>
      {previewUrl && <img className="table-qr-preview" src={previewUrl} alt={`Premium QR card for ${restaurant.name}, ${tableLabel}`} />}
      <div className="table-qr-downloads">
        <button type="button" className="secondary-button small-button" disabled={Boolean(busy)} onClick={() => download('svg')}>{busy === 'svg' ? 'Preparing…' : <><Download size={12} /> Download SVG</>}</button>
        <button type="button" className="primary-button small-button" disabled={Boolean(busy)} onClick={() => download('png')}>{busy === 'png' ? 'Preparing…' : <><Download size={12} /> Download PNG</>}</button>
      </div>
      {error && <span className="form-error" role="alert">{error}</span>}
    </article>
  )
}

function xmlEscape(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
  })[character])
}

function downloadBlob(blob, filename) {
  const downloadUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = downloadUrl
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
}
