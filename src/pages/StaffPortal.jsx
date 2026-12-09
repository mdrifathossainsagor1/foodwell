import { useCallback, useEffect, useState } from 'react'
import { Check, LogOut, Minus, Plus, RefreshCw, UtensilsCrossed } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import SeatPicker from '../components/SeatPicker'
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

export default function StaffPortal({ request, setCsrfToken, language, onChangeLanguage }) {
  const [staff, setStaff] = useState(null)
  const [orders, setOrders] = useState([])
  const [serviceData, setServiceData] = useState(null)
  const [selectedTableId, setSelectedTableId] = useState('')
  const [selectedSeatNumbers, setSelectedSeatNumbers] = useState([])
  const [cart, setCart] = useState([])
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const roleLabels = { manager: 'Manager', cashier: 'Cashier', kitchen: 'Kitchen', waiter: 'Waiter' }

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
    if (!staff || staff.role !== 'waiter') return undefined
    let active = true
    request('/api/staff/service-data')
      .then((result) => {
        if (active) setServiceData(result)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
    return () => { active = false }
  }, [request, staff])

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
      setServiceData(null)
      setSelectedTableId('')
      setCart([])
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

  const changeCartQuantity = (id, difference) => setCart((current) => current
    .map((item) => item.id === id
      ? { ...item, quantity: Math.min(99, item.quantity + difference) }
      : item)
    .filter((item) => item.quantity > 0))

  const addMenuItem = (menuItem) => setCart((current) => {
    const existing = current.find((item) => item.id === menuItem.id)
    return existing
      ? current.map((item) => item.id === menuItem.id
        ? { ...item, quantity: Math.min(99, item.quantity + 1) }
        : item)
      : [...current, { ...menuItem, quantity: 1 }]
  })

  const submitTableOrder = async (event) => {
    event.preventDefault()
    if (!cart.length || !selectedTableId) return
    const form = event.currentTarget
    const formData = new FormData(form)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await request('/api/staff/orders', {
        method: 'POST',
        body: {
          customerName: 'Table order',
          fulfillmentType: 'dine_in',
          tableId: selectedTableId,
          seatNumbers: selectedSeatNumbers,
          notes: formData.get('notes'),
          items: cart.map((item) => ({ id: item.id, quantity: item.quantity })),
        },
      })
      setNotice(`Table order #${result.order.daily_serial} sent to kitchen.`)
      setServiceData((current) => current ? {
        ...current,
        tables: current.tables.map((table) => table.id === selectedTableId
          ? { ...table, reserved_seats: [...new Set([...(table.reserved_seats || []), ...selectedSeatNumbers])] }
          : table),
      } : current)
      setCart([])
      form.reset()
      setSelectedTableId('')
      setSelectedSeatNumbers([])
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
      setServiceData(null)
      setCart([])
      setNotice('')
      const session = await request('/api/auth/csrf')
      setCsrfToken(session.csrfToken)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const tax = Math.round(subtotal * Number(serviceData?.taxRate || 0) / 100)

  if (!staff) {
    return (
      <main className="staff-login-page">
        <form className="staff-login-card" onSubmit={login}>
          <div className="staff-login-topbar"><a className="staff-brand" href="/"><BrandLogo /><span>FoodWell<small>STAFF PORTAL</small></span></a><LanguageControl language={language} onChange={onChangeLanguage} compact /></div>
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
        <a className="staff-brand" href="/"><BrandLogo /><span>FoodWell<small>STAFF PORTAL</small></span></a>
        <LanguageControl language={language} onChange={onChangeLanguage} compact />
        <div><strong>{staff.name}</strong><span>{roleLabels[staff.role] || staff.role}</span><small>{staff.phone}</small></div>
        <button className="secondary-button" disabled={busy} onClick={logout}><LogOut size={15} /> Sign out</button>
      </header>
      <section className="staff-orders">
        <div className="section-heading"><div><span className="eyebrow">{`${(roleLabels[staff.role] || staff.role).toUpperCase()} WORKSPACE`}</span><h1>Branch order queue</h1><p>Only orders assigned to your branch are shown.</p></div><button className="secondary-button" disabled={busy} onClick={loadOrders}><RefreshCw size={14} /> Refresh</button></div>
        {error && <div className="notice-banner error" role="alert">{error}</div>}
        {notice && <div className="notice-banner success" role="status">{notice}</div>}
        {staff.role === 'waiter' && <section className="staff-order-composer">
          <div className="staff-composer-heading"><div><h2>Waiter POS · Take a table order</h2><p>Select the table and add the customer’s items.</p></div></div>
          {!serviceData ? <p className="staff-service-loading">Loading tables and menu…</p> : serviceData.tables.length ? (
            <form onSubmit={submitTableOrder}>
              <label>Dining table<select value={selectedTableId} onChange={(event) => { setSelectedTableId(event.target.value); setSelectedSeatNumbers([]) }} required>
                <option value="">Choose a table</option>
                {serviceData.tables.map((table) => <option value={table.id} key={table.id}>{table.name || `Table ${table.table_number}`}</option>)}
              </select></label>
              {serviceData.tables.find((table) => table.id === selectedTableId) && <SeatPicker
                table={serviceData.tables.find((table) => table.id === selectedTableId)}
                limit={serviceData.maxSeatsPerOrder || 1}
                selected={selectedSeatNumbers}
                onChange={setSelectedSeatNumbers}
              />}
              <div className="staff-menu-picker"><strong>Available menu</strong>{serviceData.menuItems.length ? <div>
                {serviceData.menuItems.map((item) => <button type="button" className="staff-menu-item" key={item.id} disabled={busy || cart.some((cartItem) => cartItem.id === item.id && cartItem.quantity >= 99)} onClick={() => addMenuItem(item)}>
                  <span><b>{item.name}</b><small>{item.category}</small></span><strong>{money(item.price)} <Plus size={14} /></strong>
                </button>)}
              </div> : <p className="staff-service-loading">No available menu items. Ask the owner to add menu items.</p>}</div>
              {cart.length > 0 && <div className="staff-table-cart">
                <strong>Current order</strong>
                {cart.map((item) => <div className="staff-cart-item" key={item.id}>
                  <span>{item.name}<small>{money(item.price * item.quantity)}</small></span>
                  <div><button type="button" aria-label="Remove one" disabled={busy} onClick={() => changeCartQuantity(item.id, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button type="button" aria-label="Add one" disabled={busy || item.quantity >= 99} onClick={() => changeCartQuantity(item.id, 1)}><Plus size={13} /></button></div>
                </div>)}
                <label>Order note (optional)<textarea name="notes" maxLength="500" rows="2" /></label>
                <div className="staff-cart-total"><span>Subtotal</span><b>{money(subtotal)}</b></div>
                {tax > 0 && <div className="staff-cart-total"><span>Tax</span><b>{money(tax)}</b></div>}
                <div className="staff-cart-total"><strong>Total</strong><strong>{money(subtotal + tax)}</strong></div>
                <small>Payment will remain unpaid until collected by the restaurant.</small>
                <button className="primary-button full-button" disabled={busy || !selectedTableId || !selectedSeatNumbers.length}>{busy ? 'Sending order…' : 'Send order to kitchen'}</button>
              </div>}
            </form>
          ) : <p className="staff-service-loading">No active dining tables are assigned to your branch. Ask the owner to add tables.</p>}
        </section>}
        {!orders.length ? <div className="empty-state"><UtensilsCrossed size={26} /><strong>No active orders</strong><span>New requests for your branch will appear here.</span></div> : <div className="staff-order-list">{orders.filter((order) => !['completed', 'cancelled'].includes(order.status)).map((order) => <article className="staff-order-card" key={order.id}>
          <header><div><span className={`status-chip ${order.status}`}>{statuses[order.status] || order.status}</span><strong>#{order.daily_serial ?? order.order_number}</strong></div><b>{money(order.total)}</b></header>
          <p>{order.customer_name || 'Customer'} · {order.customer_phone || '—'}{order.table_number ? ` · Table ${order.table_number}` : ''}{order.seat_numbers?.length ? ` · Seats ${order.seat_numbers.join(', ')}` : ''}</p>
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
