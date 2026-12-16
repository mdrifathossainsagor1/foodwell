import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import OrderTrackingTimeline from '../components/OrderTrackingTimeline'
import { getLocale } from '../i18n'

const statusLabels = {
  pending: 'Awaiting restaurant confirmation',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

function formatOrderDate(value) {
  return new Date(value).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' })
}

function formatMoney(value) {
  return `৳${Number(value || 0).toLocaleString(getLocale())}`
}

function safeStoreReturnTo(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return ''
  try {
    const destination = new URL(value, window.location.origin)
    const hashDestination = destination.hash.startsWith('#/')
      ? new URL(destination.hash.slice(1), window.location.origin)
      : null
    const storeRoute = destination.pathname.startsWith('/store/')
      || (destination.pathname === '/' && hashDestination?.origin === window.location.origin && hashDestination.pathname.startsWith('/store/'))
    if (destination.origin !== window.location.origin || !storeRoute) return ''
    return `${destination.pathname}${destination.search}${destination.hash}`
  } catch {
    return ''
  }
}

export default function CustomerProfilePage({ request, setCsrfToken, language, onChangeLanguage }) {
  const [customer, setCustomer] = useState(null)
  const [pendingProfile, setPendingProfile] = useState(null)
  const [orders, setOrders] = useState([])
  const [googleEnabled, setGoogleEnabled] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [historyFilter, setHistoryFilter] = useState('active')
  const [now, setNow] = useState(() => Date.now())
  const [error, setError] = useState(() => {
    const code = new URLSearchParams(window.location.search).get('oauthError')
    return code === 'cancelled'
      ? 'Google sign-in was cancelled.'
      : code === 'staff_not_configured'
        ? 'This account does not have a customer profile. Choose the customer Google sign-in option.'
        : code ? 'Google sign-in could not be completed. Please try again.' : ''
  })
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const navigate = useNavigate()
  const searchParams = new URLSearchParams(window.location.search)
  const returnTo = safeStoreReturnTo(searchParams.get('returnTo'))
  const returnRoute = returnTo.startsWith('/#/') ? returnTo.slice(2) : returnTo
  const isGoogleSetup = searchParams.get('google') === 'complete'

  useEffect(() => {
    let active = true
    request('/api/auth/google/status')
      .then(({ enabled }) => { if (active) setGoogleEnabled(Boolean(enabled)) })
      .catch(() => { if (active) setGoogleEnabled(false) })

    const loadProfile = async () => {
      try {
        const result = await request('/api/customer/me')
        if (!active) return
        if (result.customer) {
          setCustomer(result.customer)
          const history = await request('/api/customer/history')
          if (active) setOrders(history.orders || [])
        } else if (isGoogleSetup) {
          const pending = await request('/api/customer/google/pending')
          if (active) {
            setPendingProfile(pending.profile)
            setName(pending.profile.name)
            setPhone(pending.profile.phone || '')
          }
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadProfile()
    return () => { active = false }
  }, [request, isGoogleSetup])

  useEffect(() => {
    const hasPreparingOrder = orders.some((order) => order.status === 'preparing' && order.estimated_ready_at)
    if (!hasPreparingOrder) return undefined
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [orders])

  const activeOrders = orders.filter((order) => !['completed', 'cancelled'].includes(order.status))
  const inactiveOrders = orders.filter((order) => ['completed', 'cancelled'].includes(order.status))
  const visibleOrders = historyFilter === 'active' ? activeOrders : [...activeOrders, ...inactiveOrders]

  const finishGoogleSignup = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = await request('/api/customer/google/complete', {
        method: 'POST',
        body: {
          name: formData.get('name'),
          phone: formData.get('phone'),
        },
      })
      setCsrfToken(result.csrfToken)
      setCustomer(result.customer)
      setPendingProfile(null)
      const history = await request('/api/customer/history')
      setOrders(history.orders || [])
      navigate(returnRoute || '/customer/profile', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const signOut = async () => {
    setBusy(true)
    setError('')
    try {
      await request('/api/customer/logout', { method: 'POST', body: {} })
      setCustomer(null)
      setOrders([])
      navigate('/customer/profile', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="customer-profile-page">
      <header className="customer-profile-header">
        <Link className="customer-profile-brand" to="/"><BrandLogo /><strong>FoodWell</strong></Link>
        <div><LanguageControl language={language} onChange={onChangeLanguage} compact /><Link className="customer-profile-back" to={returnRoute || '/'} aria-label={returnTo ? 'Return to checkout' : 'Browse restaurants'} title={returnTo ? 'Return to checkout' : 'Browse restaurants'}><ArrowLeft size={16} /><span>{returnTo ? 'Return to checkout' : 'Browse restaurants'}</span></Link></div>
      </header>
      <section className="customer-profile-content">
        {loading ? <div className="customer-profile-state" role="status">Loading your profile…</div> : customer ? (
          <>
            <div className="customer-profile-heading">
              <div><span className="eyebrow">MY PROFILE</span><h1>Hello, {customer.name}</h1><p>Your FoodWell account and restaurant orders from the last 30 days.</p></div>
              <button className="secondary-button" type="button" disabled={busy} onClick={signOut}>Sign out</button>
            </div>
            <section className="customer-history-section">
              <div className="customer-history-heading"><div><span className="eyebrow">LIVE TRACKING</span><h2>Order history</h2><p>Follow active orders and review your recent purchases.</p></div><span>{visibleOrders.length} {visibleOrders.length === 1 ? 'order' : 'orders'}</span></div>
              <div className="customer-history-tabs" aria-label="Filter orders">
                <button type="button" className={historyFilter === 'active' ? 'is-selected' : ''} onClick={() => setHistoryFilter('active')}>In progress <b>{activeOrders.length}</b></button>
                <button type="button" className={historyFilter === 'all' ? 'is-selected' : ''} onClick={() => setHistoryFilter('all')}>All orders</button>
              </div>
              {visibleOrders.length ? <div className="customer-history-list">{visibleOrders.map((order) => (
                <article className="customer-history-card" key={order.id}>
                  <div className="customer-history-top"><div><Link to={`/store/${order.restaurant_slug}`}><strong>{order.restaurant_name}</strong></Link><small>{[order.branch_name, order.restaurant_address, order.district, order.division].filter(Boolean).join(' · ')}</small></div><span className={`customer-history-status ${order.status}`}>{statusLabels[order.status] || order.status}</span></div>
                  <OrderTrackingTimeline order={order} now={now} />
                  <div className="customer-history-items">{order.items.map((item, index) => <span key={`${order.id}-${index}`}>{item.name} × {item.quantity}</span>)}</div>
                  <div className="customer-history-bottom"><time dateTime={order.created_at}>{formatOrderDate(order.created_at)}</time><span>{order.fulfillment_type === 'dine_in' ? 'Dine in' : order.fulfillment_type === 'pickup' ? 'Pickup' : 'Delivery'}</span><strong>{formatMoney(order.total)}</strong></div>
                </article>
              ))}</div> : <div className="customer-profile-empty"><h3>{historyFilter === 'active' ? 'No active orders right now' : 'No orders in the last 30 days'}</h3><p>{historyFilter === 'active' ? 'When you place an order, its live progress will appear here.' : 'Your recent orders from restaurants will appear here.'}</p><Link className="primary-button" to="/">Find a restaurant</Link></div>}
            </section>
            <section className="customer-profile-card" aria-label="Profile details">
              <h2>Profile details</h2>
              <dl><div><dt>Name</dt><dd>{customer.name}</dd></div><div><dt>Google account</dt><dd>{customer.email}</dd></div><div><dt>Phone</dt><dd>{customer.phone}</dd></div></dl>
            </section>
          </>
        ) : pendingProfile ? (
          <section className="customer-profile-auth-card">
            <span className="eyebrow">FINISH CUSTOMER PROFILE</span><h1>Welcome, {pendingProfile.name}</h1>
            <p>Your Google email is verified. Add a phone number to place and track orders.</p>
            <form onSubmit={finishGoogleSignup}>
              <label>Name<input name="name" required maxLength="100" value={name} onChange={(event) => setName(event.target.value)} /></label>
              <label>Google email<input type="email" value={pendingProfile.email} readOnly /></label>
              <label>Phone number<input name="phone" type="tel" required maxLength="40" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
              <small>Older order history is not linked automatically. Contact FoodWell support if you need help recovering an older profile.</small>
              {error && <div className="form-error" role="alert">{error}</div>}
              <button className="primary-button full-button" disabled={busy}>{busy ? 'Saving profile…' : 'Continue to my profile'}</button>
            </form>
          </section>
        ) : (
          <section className="customer-profile-auth-card">
            <span className="eyebrow">CUSTOMER ACCOUNT</span><h1>Sign in to your profile</h1>
            <p>Use your Google account to view orders from all FoodWell restaurants from the last 30 days.</p>
            {error && <div className="form-error" role="alert">{error}</div>}
            {googleEnabled && <a className="auth-google-button" href={`/api/auth/google/start?flow=customer${returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ''}`}><span className="auth-google-mark" aria-hidden="true">G</span>Continue with Google</a>}
            {googleEnabled === false && <p className="auth-google-setup-note">Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the project .env, add the local callback URI in Google Console, then restart npm run dev.</p>}
          </section>
        )}
        {customer && error && <div className="form-error customer-profile-error" role="alert">{error}</div>}
      </section>
    </main>
  )
}
