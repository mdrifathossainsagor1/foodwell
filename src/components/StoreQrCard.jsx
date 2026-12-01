import { useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import BrandLogo from './BrandLogo'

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
      const brandImage = new Image()
      await new Promise((resolve) => {
        brandImage.onload = resolve
        brandImage.onerror = resolve
        brandImage.src = new URL('/foodwell-icon.svg?v=2', window.location.origin).href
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
      canvas.width = 500
      canvas.height = 700
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Image download is not supported in this browser.')
      context.fillStyle = '#f1f4f1'
      context.fillRect(0, 0, canvas.width, canvas.height)
      drawRoundedRect(context, 20, 20, 460, 660, 22, '#ffffff')
      drawRoundedRect(context, 20, 20, 460, 130, 22, '#155b42')
      context.fillStyle = '#155b42'
      context.fillRect(20, 128, 460, 24)
      if (logoImage?.naturalWidth || brandImage.naturalWidth) {
        context.save()
        context.beginPath()
        context.arc(78, 85, 32, 0, Math.PI * 2)
        context.clip()
        context.drawImage(logoImage?.naturalWidth ? logoImage : brandImage, 46, 53, 64, 64)
        context.restore()
      } else {
        drawRoundedRect(context, 46, 53, 64, 64, 16, '#28775a')
        context.fillStyle = '#ffffff'
        context.font = '700 19px Arial, sans-serif'
        context.textAlign = 'center'
        context.fillText('FW', 78, 91)
      }
      context.fillStyle = '#b8d5c3'
      context.font = '700 10px Arial, sans-serif'
      context.textAlign = 'left'
      if (brandImage.naturalWidth) context.drawImage(brandImage, 132, 48, 18, 18)
      context.fillText('FOODWELL', 155, 62)
      context.fillStyle = '#ffffff'
      context.font = '700 25px "Nirmala UI", "Noto Sans Bengali", Arial, sans-serif'
      context.fillText(restaurant.name.slice(0, 30), 132, 104, 325)
      context.textAlign = 'center'
      context.fillStyle = '#155b42'
      context.font = '700 30px "Nirmala UI", "Noto Sans Bengali", sans-serif'
      context.fillText('লাইনে না দাঁড়িয়ে', 250, 207)
      context.fillText('অর্ডার করুন এখানে', 250, 247)
      context.drawImage(qrImage, 125, 278, 250, 250)
      context.fillStyle = '#155b42'
      context.font = '700 14px Arial, sans-serif'
      context.fillText('SCAN TO OPEN STORE', 250, 558)
      context.fillStyle = '#65736a'
      context.font = '12px Arial, sans-serif'
      context.fillText('Browse the menu · Order in seconds', 250, 580)
      context.fillStyle = '#155b42'
      context.font = '700 12px Arial, sans-serif'
      context.fillText(restaurant.fulfillment_mode === 'pickup_only' ? 'PICKUP ORDERS' : 'PICKUP  ·  DELIVERY', 250, 614)
      context.fillStyle = '#65736a'
      context.font = '10px Arial, sans-serif'
      context.fillText(storeUrl, 250, 638, 420)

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
        <div className="store-qr-banner"><div className="store-qr-banner-brand"><BrandLogo className="store-qr-brand-logo" /><span>FOODWELL</span></div><strong>SCAN TO OPEN STORE</strong></div>
        <div className="store-qr-title">
          <span className="store-qr-logo"><BrandLogo className="store-qr-logo-brand-fallback" />{restaurant.logo_path && <img src={restaurant.logo_path} alt="" />}</span>
          <div><strong>{restaurant.name}</strong><small>Browse the menu · Order in seconds</small></div>
        </div>
        <div className="store-qr-tagline">লাইনে না দাঁড়িয়ে<br />অর্ডার করুন এখানে</div>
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
