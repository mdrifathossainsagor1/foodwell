import { useCallback, useEffect, useState } from 'react'
import { Check, LogOut, RefreshCw, UtensilsCrossed } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import { getLocale } from '../i18n'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const statuses = {
  pending: 'New request',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export default function StaffPortal({ request, setCsrfToken }) {
  const [staff, setStaff] = useState(null)
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const loadOrders = useCallback(async () => {
    try {
      const result = await request('/api/staff/orders')
      setOrders(result.orders)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [request])

  useEffect(() => {
    let active = true
    request('/api/staff/me')
      .then((result) => {
        if (!active) return
        setStaff(result.staff)
        return request('/api/staff/orders').then((ordersResult) => {
          if (active) setOrders(ordersResult.orders)
        })
      })
      .catch((requestError) => {
        if (active && !requestError.message.toLowerCase().includes('sign in')) setError(requestError.message)
      })
    return () => { active = false }
  }, [request])

  useEffect(() => {
    if (!staff) return undefined
    let active = true
    let loading = false
    const refreshOrders = async () => {
      if (!active || loading || document.visibilityState === 'hidden') return
      loading = true
      try {
        const result = await request('/api/staff/orders')
        if (active) {
          setOrders(result.orders)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        loading = false
      }
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshOrders()
    }
    const timer = window.setInterval(refreshOrders, 8000)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [request, staff])

  const login = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = await request('/api/staff/login', {
        method: 'POST',
        body: {
          store: formData.get('store'),
          phone: formData.get('phone'),
          pin: formData.get('pin'),
        },
      })
      setCsrfToken(result.csrfToken)
      setStaff(result.staff)
      await loadOrders()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const updateStatus = async (order, status) => {
    setBusy(true)
    setError('')
    try {
      await request(`/api/staff/orders/${order.id}`, { method: 'PATCH', body: { status } })
      await loadOrders()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const logout = async () => {
    setBusy(true)
    setError('')
    try {
      await request('/api/staff/logout', { method: 'POST' })
      setStaff(null)
      setOrders([])
      const session = await request('/api/auth/csrf')
      setCsrfToken(session.csrfToken)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  if (!staff) {
    return (
      <main className="staff-login-page">
        <form className="staff-login-card" onSubmit={login}>
          <a className="staff-brand" href="/"><BrandLogo /><span>Foodwell<small>STAFF PORTAL</small></span></a>
          <h1>Sign in to your shift</h1>
          <p>Use your restaurant address, registered phone number and private staff PIN.</p>
          <label>Restaurant address<input name="store" required maxLength="50" placeholder="your-restaurant" autoComplete="organization" /></label>
          <label>Phone number<input name="phone" type="tel" required maxLength="40" autoComplete="tel" /></label>
          <label>Staff PIN<input name="pin" type="password" inputMode="numeric" pattern="[0-9]{6,12}" minLength="6" maxLength="12" required autoComplete="current-password" /></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button full-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <a className="staff-owner-link" href="/login">Restaurant owner sign in</a>
        </form>
      </main>
    )
  }

  return (
    <main className="staff-workspace">
      <header className="staff-header">
        <a className="staff-brand" href="/"><BrandLogo /><span>Foodwell<small>STAFF PORTAL</small></span></a>
        <div><strong>{staff.name}</strong><span>{staff.role} · {staff.phone}</span></div>
        <button className="secondary-button" disabled={busy} onClick={logout}><LogOut size={15} /> Sign out</button>
      </header>
      <section className="staff-orders">
        <div className="section-heading"><div><span className="eyebrow">{staff.role.toUpperCase()} WORKSPACE</span><h1>Branch order queue</h1><p>Only orders assigned to your branch are shown.</p></div><button className="secondary-button" disabled={busy} onClick={loadOrders}><RefreshCw size={14} /> Refresh</button></div>
        {error && <div className="notice-banner error" role="alert">{error}</div>}
        {!orders.length ? <div className="empty-state"><UtensilsCrossed size={26} /><strong>No active orders</strong><span>New requests for your branch will appear here.</span></div> : <div className="staff-order-list">{orders.filter((order) => !['completed', 'cancelled'].includes(order.status)).map((order) => <article className="staff-order-card" key={order.id}>
          <header><div><span className={`status-chip ${order.status}`}>{statuses[order.status] || order.status}</span><strong>#{order.daily_serial ?? order.order_number}</strong></div><b>{money(order.total)}</b></header>
          <p>{order.customer_name || 'Customer'} · {order.customer_phone || '—'}{order.table_number ? ` · Table ${order.table_number}` : ''}</p>
          <div className="staff-order-items">{(order.items || []).map((item) => `${item.item_name} × ${item.quantity}`).join(' · ')}</div>
          <small>{new Date(order.created_at).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' })} · {order.fulfillment_type}</small>
          <div className="staff-order-actions">
            {staff.role === 'manager' && order.status === 'pending' && <button className="primary-button small-button" disabled={busy} onClick={() => updateStatus(order, 'confirmed')}>Confirm</button>}
            {staff.role === 'manager' && order.status === 'confirmed' && <button className="primary-button small-button" disabled={busy} onClick={() => updateStatus(order, 'preparing')}>Start preparing</button>}
            {['manager', 'kitchen'].includes(staff.role) && order.status === 'preparing' && <button className="primary-button small-button" disabled={busy} onClick={() => updateStatus(order, 'ready')}><Check size={14} /> Mark ready</button>}
            {['manager', 'kitchen'].includes(staff.role) && order.status === 'ready' && <button className="secondary-button small-button" disabled={busy} onClick={() => updateStatus(order, 'completed')}>Complete</button>}
          </div>
        </article>)}</div>}
      </section>
    </main>
  )
}
