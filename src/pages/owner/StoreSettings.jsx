import { lazy, Suspense, useState } from 'react'
import { Clock3, MapPin, Save, Store, WalletCards } from 'lucide-react'
import LanguageControl from '../../components/LanguageControl'
import { districtsByDivision, divisions, reverseGeocodeBangladesh } from '../../locationData'
import { compressImageFile } from '../../imageCompression'

const StoreQrCard = lazy(() => import('../../components/StoreQrCard'))

export default function StoreSettings({ restaurant, paymentMethods, onSavePaymentMethod, onSubmit, busy, language, onChangeLanguage }) {
  const [preview, setPreview] = useState(restaurant.logo_path ? `${window.location.origin}${restaurant.logo_path}` : '')
  const [error, setError] = useState('')
  const [division, setDivision] = useState(restaurant.division || '')
  const [district, setDistrict] = useState(restaurant.district || '')
  const [detailLocation, setDetailLocation] = useState(restaurant.detail_location || restaurant.address || '')
  const [coordinates, setCoordinates] = useState({ latitude: restaurant.latitude || '', longitude: restaurant.longitude || '' })
  const [locationBusy, setLocationBusy] = useState(false)
  const [scheduleMode, setScheduleMode] = useState(() => {
    try { return JSON.parse(restaurant.opening_schedule || '{}').mode || 'always' } catch { return 'always' }
  })
  const [weeklySchedule, setWeeklySchedule] = useState(() => {
    try { return JSON.parse(restaurant.opening_schedule || '{}').weekly || {} } catch { return {} }
  })
  const [manualOpen, setManualOpen] = useState(Boolean(restaurant.is_store_open))
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const updateDay = (day, field, value) => setWeeklySchedule((current) => ({
    ...current,
    [day]: { open: '09:00', close: '22:00', enabled: true, ...(current[day] || {}), [field]: value },
  }))
  const submit = async (event) => {
    setError('')
    try { await onSubmit(event) } catch (submitError) { setError(submitError.message) }
  }
  const fillCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location access is not supported by this browser.')
      return
    }
    setLocationBusy(true)
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      setCoordinates({ latitude: String(coords.latitude), longitude: String(coords.longitude) })
      try {
        const location = await reverseGeocodeBangladesh(coords.latitude, coords.longitude)
        if (!location.division || !location.district) throw new Error('Could not identify the division and district. Please select them manually.')
        setDivision(location.division)
        setDistrict(location.district)
        setDetailLocation(location.detailLocation)
        setError('')
      } catch (locationError) {
        setError(locationError.message)
      } finally {
        setLocationBusy(false)
      }
    }, () => {
      setError('Location permission was not granted. Enter the store address manually.')
      setLocationBusy(false)
    }, { enableHighAccuracy: false, timeout: 10000 })
  }
  return (
    <section className="owner-page store-settings-page">
      <header className="store-settings-hero">
        <div className="store-settings-hero-icon"><Store size={23} aria-hidden="true" /></div>
        <div className="store-settings-hero-copy">
          <span className="eyebrow">STORE CONTROL CENTER</span>
          <h2>Make your store yours</h2>
          <p>Manage the details, opening hours and payment options customers see.</p>
        </div>
        <div className={`store-settings-status${manualOpen ? ' is-open' : ''}`}>
          <span className="store-status-dot" />
          <span>{manualOpen ? 'Manually open' : 'Manually closed'}</span>
        </div>
      </header>
      <div className="language-settings-card"><div><strong>Language</strong><small>Choose the language used across FoodWell on this device.</small></div><LanguageControl language={language} onChange={onChangeLanguage} /></div>
      <form className="settings-form" onSubmit={submit}>
        <div className="section-heading"><div><span className="eyebrow">YOUR STOREFRONT</span><h2>Public store details</h2><p>Customers see these details on your online restaurant store.</p></div></div>
        <div className="settings-fields">
          <label>Restaurant name<input name="name" required maxLength="100" defaultValue={restaurant.name} /></label>
          <label>Store URL slug<input name="slug" required maxLength="50" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" defaultValue={restaurant.slug} /><small>Public link: /store/{restaurant.slug}</small></label>
          <label>Contact phone<input name="phone" maxLength="40" defaultValue={restaurant.phone} /></label>
          <div className="form-columns">
            <label>Division<select name="division" required value={division} onChange={(event) => { setDivision(event.target.value); setDistrict('') }}><option value="" disabled>Select division</option>{divisions.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>District<select name="district" required value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!division}><option value="" disabled>Select district</option>{(districtsByDivision[division] || []).map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <label>Detailed location / address<textarea name="detailLocation" rows="2" maxLength="500" value={detailLocation} onChange={(event) => setDetailLocation(event.target.value)} /></label>
          <input type="hidden" name="latitude" value={coordinates.latitude} />
          <input type="hidden" name="longitude" value={coordinates.longitude} />
          <button type="button" className="secondary-button store-locate-button" onClick={fillCurrentLocation} disabled={locationBusy}><MapPin size={16} aria-hidden="true" />{locationBusy ? 'Getting your location…' : 'Use current location to fill address'}</button>
          <small>Location lookup sends coordinates to OpenStreetMap only after you grant permission.</small>
          <label>Order fulfillment<select name="fulfillmentMode" defaultValue={restaurant.fulfillment_mode}><option value="pickup_delivery">Pickup and delivery</option><option value="pickup_only">Pickup only</option></select><small>Customers can choose only the services you offer.</small></label>
          <label>Default preparation time (minutes)<input name="preparationTimeMinutes" type="number" min="5" max="240" step="1" required defaultValue={restaurant.preparation_time_minutes || 20} /><small>Customers see this estimate. The ready-time clock starts when you mark an order as preparing.</small></label>
          <label>Maximum seats per dine-in order<input name="maxSeatsPerOrder" type="number" min="1" max="100" step="1" required defaultValue={restaurant.max_seats_per_order || 1} /><small>Customers, POS, and waiters can reserve up to this many available seats in one order.</small></label>
          <label className="full-span">Store description<textarea name="description" rows="3" maxLength="700" defaultValue={restaurant.description} /></label>
          <label className="full-span">Store promotion<textarea name="promotionText" rows="2" maxLength="300" defaultValue={restaurant.promotion_text || ''} placeholder="Example: Weekend offer · 10% off family meals" /><small>This promotion appears on your customer storefront and premium menu card.</small></label>
        </div>
        <label className="upload-field">Restaurant logo<input name="logo" type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
          const file = event.target.files?.[0]
          if (!file) return
          try {
            const compressed = await compressImageFile(file)
            const transfer = new DataTransfer()
            transfer.items.add(compressed)
            event.target.files = transfer.files
            setPreview(URL.createObjectURL(compressed))
          } catch (compressionError) { setError(compressionError.message) }
        }} /><small>JPEG, PNG or WebP. Images are automatically compressed to 500 KB or less.</small>{preview && <img className="logo-preview" src={preview} alt="Restaurant logo preview" />}</label>
        <div className="store-prepayment-settings">
          <div className="section-heading"><div><span className="eyebrow">ORDER & PAYMENT POLICY</span><h2>Scheduled orders and payments</h2><p>Choose whether customers can schedule ahead and when they need to pay.</p></div><WalletCards size={21} aria-hidden="true" /></div>
          <ToggleSwitch name="scheduledOrdersEnabled" label="Accept scheduled orders" description="When enabled, customers can choose a future time for pickup, dine-in, or delivery at checkout." defaultChecked={Boolean(restaurant.scheduled_orders_enabled ?? true)} />
          <ToggleSwitch name="prepaymentRequired" label="Require payment before online orders" description="Customers must submit payment details before placing standard orders." defaultChecked={Boolean(restaurant.prepayment_required)} />
          <ToggleSwitch name="scheduledPrepaymentRequired" label="Require advance payment for scheduled orders" description="Scheduled orders need payment up front before they are sent to your team." defaultChecked={Boolean(restaurant.scheduled_prepayment_required)} />
          <small>Select this only after adding at least one active receiving account below.</small>
        </div>
        <div className="store-hours-settings">
          <div className="section-heading"><div><span className="eyebrow">OPENING HOURS</span><h2>Store availability</h2><p>Your storefront stays visible when closed; only new orders are paused.</p></div><Clock3 size={21} aria-hidden="true" /></div>
          <input type="hidden" name="openingSchedule" value={JSON.stringify({ mode: scheduleMode, weekly: weeklySchedule })} />
          <ToggleSwitch name="isStoreOpen" label="Manual store status" description="Turn ordering on or off now. Your storefront remains available either way." checked={manualOpen} onChange={setManualOpen} />
          <label>Automatic schedule<select value={scheduleMode} onChange={(event) => setScheduleMode(event.target.value)}><option value="always">Always open unless manually closed</option><option value="weekly">Use weekly opening hours</option></select></label>
          {scheduleMode === 'weekly' && <div className="store-weekly-schedule">
            {dayNames.map((day, dayIndex) => {
              const schedule = weeklySchedule[String(dayIndex)] || {}
              return <div className="store-day-row" key={day}>
                <ToggleSwitch label={day} checked={Boolean(schedule.enabled)} onChange={(enabled) => updateDay(String(dayIndex), 'enabled', enabled)} />
                <label>Opens<input type="time" value={schedule.open || '09:00'} disabled={!schedule.enabled} onChange={(event) => updateDay(String(dayIndex), 'open', event.target.value)} /></label>
                <label>Closes<input type="time" value={schedule.close || '22:00'} disabled={!schedule.enabled} onChange={(event) => updateDay(String(dayIndex), 'close', event.target.value)} /></label>
              </div>
            })}
          </div>}
        </div>
        <p className="subtle-copy">The public store is visible only after a platform admin activates your subscription.</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-button store-save-button" disabled={busy}><Save size={16} aria-hidden="true" />{busy ? 'Saving your store…' : 'Save store details'}</button>
      </form>
      <div className="store-payment-account-section">
        <div className="section-heading"><div><span className="eyebrow">GET PAID</span><h2>Store payment accounts</h2><p>Choose the MFS providers you accept and set the receiving number customers should pay.</p></div></div>
        {paymentMethods.length ? <div className="store-payment-method-list">{paymentMethods.map((method) => (
          <form className="store-payment-method-card" key={method.id} onSubmit={(event) => { event.preventDefault(); onSavePaymentMethod(method.id, event.currentTarget) }}>
            <strong>{method.name}</strong>
            <label>Receiving number<input name="receiveNumber" type="tel" required maxLength="40" defaultValue={method.store_receive_number || ''} placeholder="Your store's wallet/mobile number" /></label>
            <ToggleSwitch name="isActive" value="on" label="Accept payments" defaultChecked={Boolean(method.store_is_active)} />
            <button className="secondary-button small-button store-account-save" disabled={busy}><Save size={14} aria-hidden="true" />Save account</button>
          </form>
        ))}</div> : <div className="empty-state">No MFS providers are enabled by the platform administrator yet.</div>}
      </div>
      <div className="store-qr-section"><div className="section-heading"><div><span className="eyebrow">SHARE YOUR STORE</span><h2>Branded store QR card</h2><p>Download and display this code so customers can open your store directly.</p></div></div><Suspense fallback={<div className="store-qr-loading" aria-busy="true">Preparing your branded QR card…</div>}><StoreQrCard restaurant={restaurant} /></Suspense></div>
    </section>
  )
}

function ToggleSwitch({ label, description, checked, defaultChecked = false, onChange, name, value = 'true' }) {
  const [internalChecked, setInternalChecked] = useState(defaultChecked)
  const isChecked = checked === undefined ? internalChecked : checked
  const toggle = () => {
    const nextChecked = !isChecked
    if (checked === undefined) setInternalChecked(nextChecked)
    onChange?.(nextChecked)
  }
  return (
    <div className="store-toggle">
      {name && <input type="hidden" name={name} value={value} disabled={!isChecked} />}
      <span className="store-toggle-copy"><strong>{label}</strong>{description && <small>{description}</small>}</span>
      <span className="store-toggle-control">
        <span className={`store-toggle-state${isChecked ? ' is-on' : ''}`}>{isChecked ? 'On' : 'Off'}</span>
        <button className="store-toggle-switch" type="button" role="switch" aria-label={label} aria-checked={isChecked} onClick={toggle}>
          <span className="store-toggle-thumb" />
        </button>
      </span>
    </div>
  )
}
