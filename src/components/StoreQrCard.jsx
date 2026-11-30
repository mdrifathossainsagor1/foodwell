import { useRef, useState } from 'react'
import { Download, QrCode } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

export default function StoreQrCard({ restaurant }) {
  const qrRef = useRef(null)
  const [error, setError] = useState('')
  const storeUrl = `${window.location.origin}/store/${encodeURIComponent(restaurant.slug)}`

  const downloadCard = async () => {
    setError('')
    let svgUrl = ''
    let downloadUrl = ''
    try {
      const svg = qrRef.current?.querySelector('svg')
      if (!svg) throw new Error('The store QR code is not ready yet.')
      const serialized = new XMLSerializer().serializeToString(svg)
      svgUrl = URL.createObjectURL(new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' }))
      const qrImage = new Image()
      qrImage.src = svgUrl
      await new Promise((resolve, reject) => {
        qrImage.onload = resolve
        qrImage.onerror = () => reject(new Error('The QR code image could not be prepared.'))
      })
      let logoImage = null
      if (restaurant.logo_path) {
        logoImage = new Image()
        logoImage.src = new URL(restaurant.logo_path, window.location.origin).href
        await new Promise((resolve) => {
          logoImage.onload = resolve
          logoImage.onerror = () => resolve()
        })
      }

      const canvas = document.createElement('canvas')
      canvas.width = 540
      canvas.height = 700
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Image download is not supported in this browser.')
      context.fillStyle = '#0c3428'
      context.fillRect(0, 0, canvas.width, canvas.height)
      drawRoundedRect(context, 20, 20, 500, 660, 22, '#f7f6ef')
      drawRoundedRect(context, 20, 20, 500, 155, 22, '#155b42')
      context.fillStyle = '#155b42'
      context.fillRect(20, 145, 500, 30)
      context.strokeStyle = '#c9ad6a'
      context.lineWidth = 2
      context.strokeRect(38, 38, 464, 624)
      context.fillStyle = '#d8c28c'
      context.font = '700 12px Arial, sans-serif'
      context.textAlign = 'center'
      context.fillText('FOODWELL  ·  YOUR DIGITAL MENU', 270, 70)
      context.fillStyle = '#ffffff'
      context.font = '700 26px Arial, sans-serif'
      context.fillText(restaurant.name.slice(0, 30), 270, 112, 430)
      context.fillStyle = '#d8e6dc'
      context.font = '12px Arial, sans-serif'
      context.fillText('GOOD FOOD IS JUST A SCAN AWAY', 270, 140)
      if (logoImage?.naturalWidth) {
        context.save()
        context.beginPath()
        context.arc(270, 204, 24, 0, Math.PI * 2)
        context.clip()
        context.drawImage(logoImage, 246, 180, 48, 48)
        context.restore()
      }
      drawRoundedRect(context, 72, 245, 396, 344, 18, '#ffffff')
      context.drawImage(qrImage, 155, 268, 230, 230)
      context.fillStyle = '#155b42'
      context.font = '700 15px Arial, sans-serif'
      context.fillText('SCAN WITH YOUR PHONE CAMERA', 270, 535)
      context.fillStyle = '#65736a'
      context.font = '12px Arial, sans-serif'
      context.fillText('Browse the menu · Order in seconds', 270, 558)
      context.fillStyle = '#155b42'
      context.font = '700 14px Arial, sans-serif'
      context.fillText(restaurant.fulfillment_mode === 'pickup_only' ? 'PICKUP ORDERS' : 'PICKUP  ·  DELIVERY', 270, 620)
      context.fillStyle = '#65736a'
      context.font = '11px Arial, sans-serif'
      context.fillText(storeUrl, 270, 642, 420)

      const png = await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('The QR card could not be downloaded.')), 'image/png')
      })
      downloadUrl = URL.createObjectURL(png)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = `${restaurant.slug}-qr-card.png`
      link.click()
    } catch (downloadError) {
      setError(downloadError.message)
    } finally {
      if (downloadUrl) window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
      if (svgUrl) URL.revokeObjectURL(svgUrl)
    }
  }

  return (
    <article className="store-qr-card">
      <div className="store-qr-preview">
        <div className="store-qr-banner"><span>FOODWELL · YOUR DIGITAL MENU</span><strong>GOOD FOOD IS JUST A SCAN AWAY</strong></div>
        <div className="store-qr-title">
          <span className="store-qr-logo">{restaurant.logo_path ? <img src={restaurant.logo_path} alt="" /> : <QrCode size={22} />}</span>
          <div><strong>{restaurant.name}</strong><small>Browse the menu · Order in seconds</small></div>
        </div>
        <div className="store-qr-code" ref={qrRef}><QRCodeSVG value={storeUrl} size={160} level="M" includeMargin /></div>
        <div className="store-qr-footer"><strong>{restaurant.fulfillment_mode === 'pickup_only' ? 'PICKUP ORDERS' : 'PICKUP · DELIVERY'}</strong><small>{storeUrl}</small></div>
      </div>
      <button className="secondary-button" type="button" onClick={downloadCard}><Download size={15} /> Download branded QR card</button>
      {error && <span className="form-error" role="alert">{error}</span>}
    </article>
  )
}

function drawRoundedRect(context, x, y, width, height, radius, color) {
  context.fillStyle = color
  context.beginPath()
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
  context.closePath()
  context.fill()
}
