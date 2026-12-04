import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight, BarChart3, Check, ClipboardList, CreditCard, ExternalLink, LayoutDashboard,
  LogOut, Minus, Plus, Search, ShoppingBag, Store, Users,
  Trash2, UtensilsCrossed, X,
} from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import ReportsPanel from '../components/ReportsPanel'
import StoreQrCard from '../components/StoreQrCard'
import { getLocale } from '../i18n'

const ownerSections = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos', label: 'POS', icon: ShoppingBag },
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'store', label: 'My store', icon: Store },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
]
const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const displayDhakaTime = (date) => date ? new Date(date).toLocaleTimeString(getLocale(), { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }) : '—'
const statusLabels = {
  pending: 'New request', confirmed: 'Confirmed', preparing: 'Preparing',
  ready: 'Ready for pickup', completed: 'Completed', cancelled: 'Cancelled',
}

export default function OwnerApp({ request, user, onLogout }) {
  const [section, setSection] = useState('dashboard')
  const [overview, setOverview] = useState(null)
  const [menu, setMenu] = useState([])
  const [orders, setOrders] = useState([])
  const [customers, setCustomers] = useState([])
  const [customersLoading, setCustomersLoading] = useState(false)
  const [customersError, setCustomersError] = useState('')
  const [plans, setPlans] = useState([])
  const [paymentMethods, setPaymentMethods] = useState([])
  const [storePaymentMethods, setStorePaymentMethods] = useState([])
  const [subscriptionPayments, setSubscriptionPayments] = useState([])
  const [report, setReport] = useState(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [cart, setCart] = useState([])
  const [query, setQuery] = useState('')
  const [menuDraft, setMenuDraft] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [posReceipt, setPosReceipt] = useState(null)

  const loadData = useCallback(async () => {
    setError('')
    let nextOverview
    try {
      nextOverview = await request('/api/owner/overview')
      setOverview(nextOverview)
    } catch (requestError) {
      setError(requestError.message)
      return
    }

    const endpoints = [
      { path: '/api/owner/menu', load: request('/api/owner/menu'), onSuccess: (result) => setMenu(result.menu) },
      { path: '/api/owner/orders', load: request('/api/owner/orders'), onSuccess: (result) => setOrders(result.orders) },
      {
        path: '/api/owner/plans',
        load: request('/api/owner/plans'),
        onSuccess: (result) => {
          setPlans(result.plans)
          setPaymentMethods(result.paymentMethods || [])
          setStorePaymentMethods(result.storePaymentMethods || [])
          setSubscriptionPayments(result.subscriptionPayments || [])
        },
      },
    ]
    const requestErrors = await Promise.all(endpoints.map(async ({ path, load, onSuccess }) => {
      try {
        onSuccess(await load)
        return ''
      } catch (requestError) {
        return `${path}: ${requestError.message}`
      }
    }))
    const failedRequests = requestErrors.filter(Boolean)
    if (failedRequests.length) setError(`Some workspace data could not be loaded. ${failedRequests.join(' · ')}`)
  }, [request])

  const loadCustomers = useCallback(async () => {
    setCustomersLoading(true)
    setCustomersError('')
    try {
      const result = await request('/api/owner/customers')
      setCustomers(result.customers)
    } catch (requestError) {
      setCustomersError(requestError.message)
    } finally {
      setCustomersLoading(false)
    }
  }, [request])

  const loadReport = useCallback(async ({ startDate, endDate, page = 1 } = {}) => {
    setReportLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page) })
      if (startDate) params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)
      const result = await request(`/api/owner/reports?${params}`)
      setReport(result)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
      setNotice('')
    } finally {
      setReportLoading(false)
    }
  }, [request])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) return loadData() })
    return () => { active = false }
  }, [loadData])

  useEffect(() => {
    let active = true
    if (section === 'reports') Promise.resolve().then(() => { if (active) return loadReport() })
    return () => { active = false }
  }, [section, loadReport])

  useEffect(() => {
    let active = true
    if (section === 'customers') Promise.resolve().then(() => { if (active) return loadCustomers() })
    return () => { active = false }
  }, [section, loadCustomers])

  useEffect(() => {
    if (section !== 'dashboard') return undefined
    let active = true
    const refreshAnalytics = async () => {
      try {
        const result = await request('/api/owner/analytics')
        if (active) setOverview((current) => current ? { ...current, analytics: result.analytics } : current)
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }
    refreshAnalytics()
    const timer = window.setInterval(refreshAnalytics, 20000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [request, section])

  const restaurant = overview?.restaurant
  const activeMenu = menu.filter((item) => item.is_available)
  const filteredMenu = useMemo(() => activeMenu.filter((item) =>
    `${item.name} ${item.category}`.toLowerCase().includes(query.toLowerCase()),
  ), [activeMenu, query])
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const cartTax = Math.round(cartTotal * (Number(restaurant?.tax_rate) || 0) / 100)
  const canTakeOrders = restaurant?.is_active && restaurant?.subscription_status === 'active'

  const reportError = (requestError) => {
    setError(requestError.message)
    setNotice('')
  }

  const addToCart = (item) => setCart((current) => {
    const existing = current.find((entry) => entry.id === item.id)
    return existing
      ? current.map((entry) => entry.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry)
      : [...current, { ...item, quantity: 1 }]
  })

  const changeCartQty = (id, difference) => setCart((current) => current
    .map((item) => item.id === id ? { ...item, quantity: item.quantity + difference } : item)
    .filter((item) => item.quantity > 0))

  const submitPosOrder = async (event) => {
    event.preventDefault()
    if (!cart.length) return
    setBusy(true)
    setError('')
    try {
      const result = await request('/api/owner/orders', {
        method: 'POST',
        body: {
          customerName: 'Walk-in customer',
          fulfillmentType: 'dine_in',
          paymentMethod: 'Cash',
          items: cart.map((item) => ({ id: item.id, quantity: item.quantity })),
        },
      })
      setPosReceipt(result.order)
      setNotice(`POS order serial #${result.order.daily_serial} recorded.`)
      setCart([])
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const submitMenu = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const path = menuDraft.id ? `/api/owner/menu/${menuDraft.id}` : '/api/owner/menu'
      await request(path, { method: menuDraft.id ? 'PATCH' : 'POST', body: formData })
      setMenuDraft(null)
      setNotice(menuDraft.id ? 'Menu item updated.' : 'Menu item added.')
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const deleteMenuItem = async (item) => {
    if (!window.confirm(`Permanently remove ${item.name} from this restaurant menu?`)) return
    try {
      await request(`/api/owner/menu/${item.id}`, { method: 'DELETE' })
      setNotice('Menu item removed.')
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    }
  }

  const updateAvailability = async (item) => {
    const formData = new FormData()
    formData.set('name', item.name)
    formData.set('category', item.category)
    formData.set('description', item.description || '')
    formData.set('price', item.price)
    formData.set('isAvailable', item.is_available ? 'false' : 'true')
    try {
      await request(`/api/owner/menu/${item.id}`, { method: 'PATCH', body: formData })
      setNotice(item.is_available ? 'Item hidden from the public menu.' : 'Item is available in the public menu.')
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    }
  }

  const saveStore = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = await request('/api/owner/restaurant', { method: 'PATCH', body: formData })
      setOverview((current) => current ? { ...current, restaurant: result.restaurant, publicStorePath: `/store/${result.restaurant.slug}` } : current)
      setNotice('Restaurant details saved.')
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const saveStorePaymentMethod = async (providerId, form) => {
    const formData = new FormData(form)
    setBusy(true)
    setError('')
    try {
      const result = await request(`/api/owner/payment-methods/${providerId}`, {
        method: 'PUT',
        body: { receiveNumber: formData.get('receiveNumber'), isActive: formData.get('isActive') === 'on' },
      })
      setStorePaymentMethods(result.methods)
      setNotice('Store payment account saved.')
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const requestSubscription = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await request('/api/owner/subscription/request', {
        method: 'POST',
        body: {
          planId: formData.get('planId'),
          months: Number(formData.get('months')),
          paymentMethodId: formData.get('paymentMethodId'),
          senderNumber: formData.get('senderNumber'),
          transactionId: formData.get('transactionId'),
          note: formData.get('note'),
        },
      })
      setNotice('Subscription payment submitted. The platform admin will verify the transaction.')
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const startFreeTrial = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = await request('/api/owner/subscription/start-trial', {
        method: 'POST',
        body: { planId: formData.get('planId') },
      })
      setNotice(`${result.trialDays}-day free trial started.`)
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const changeOrder = async (order, updates) => {
    try {
      await request(`/api/owner/orders/${order.id}`, {
        method: 'PATCH',
        body: { status: order.status, paymentStatus: order.payment_status, paymentMethod: order.payment_method, ...updates },
      })
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    }
  }

  const blockCustomer = async (customer, reason) => {
    setBusy(true)
    setError('')
    try {
      await request(`/api/owner/customers/${customer.id}/block`, { method: 'POST', body: { reason } })
      setNotice(`${customer.full_name} is blocked from placing online orders.`)
      await loadCustomers()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const unblockCustomer = async (customer) => {
    setBusy(true)
    setError('')
    try {
      await request(`/api/owner/customers/${customer.id}/block`, { method: 'DELETE' })
      setNotice(`${customer.full_name} can place online orders again.`)
      await loadCustomers()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  if (!overview) {
    return <main className="loading-view">{error || 'Loading restaurant workspace…'}{error && <button className="secondary-button" onClick={loadData}>Try again</button>}</main>
  }

  return (
    <div className="workspace">
      <aside className="workspace-sidebar">
        <div className="workspace-brand"><BrandLogo className="brand-mark" /><span><strong>Foodwell</strong><small>RESTAURANT ADMIN</small></span></div>
        <div className="workspace-restaurant"><RestaurantLogo path={restaurant.logo_path} /><span><strong>{restaurant.name}</strong><small>/{restaurant.slug}</small></span></div>
        <nav className="workspace-nav" aria-label="Restaurant admin">
          {ownerSections.map(({ id, label, icon: Icon }) => <button key={id} className={section === id ? 'selected' : ''} aria-label={label} title={label} onClick={() => { setSection(id); setError(''); setNotice('') }}><Icon size={18} /><span>{label}</span></button>)}
        </nav>
        <button className="workspace-logout" aria-label="Sign out" title="Sign out" onClick={onLogout}><LogOut size={17} /> Sign out <small>{user.name}</small></button>
      </aside>

      <main className="workspace-main">
        <header className="workspace-header">
          <div><span className="eyebrow">{restaurant.name}</span><h1>{ownerSections.find((item) => item.id === section)?.label}</h1></div>
          <div className="header-tools">
            <span className={`subscription-chip ${restaurant.subscription_status}`}>{restaurant.subscription_status}</span>
            <a className="secondary-button" href={`${window.location.origin}${overview.publicStorePath}`} target="_blank" rel="noreferrer">View public store <ExternalLink size={15} /></a>
          </div>
        </header>
        {(error || notice) && <div className={error ? 'notice-banner error' : 'notice-banner success'} role={error ? 'alert' : 'status'}>{error || notice}<button onClick={() => { setError(''); setNotice('') }} aria-label="Dismiss"><X size={15} /></button></div>}

        {section === 'dashboard' && <OwnerDashboard overview={overview} orders={orders} setSection={setSection} />}
        {section === 'pos' && (
          <section className="owner-page pos-page">
            {posReceipt && <div className="pos-serial-highlight"><div><small>TODAY'S ORDER SERIAL</small><strong>#{posReceipt.daily_serial}</strong><span>Order recorded · {money(posReceipt.total)}</span></div><button className="secondary-button small-button" onClick={() => setPosReceipt(null)}>Dismiss</button></div>}
            {!canTakeOrders && <div className="notice-banner warning">POS is locked until the platform administrator activates your monthly subscription. You can still build your menu and store profile.</div>}
            <div className="pos-menu-area">
              <div className="page-toolbar"><label className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your menu" /></label><span>{filteredMenu.length} items</span></div>
              <div className="owner-menu-grid">{filteredMenu.map((item) => <button key={item.id} className="owner-product" disabled={!canTakeOrders} onClick={() => addToCart(item)}><ImageThumb path={item.image_path} /><span><small>{item.category}</small><strong>{item.name}</strong><b>{money(item.price)}</b></span><i><Plus size={16} /></i></button>)}</div>
            </div>
            <form className="pos-cart" onSubmit={submitPosOrder}>
              <div className="section-title"><div><span className="eyebrow">COUNTER SALE</span><h2>New order</h2></div><button type="button" className="text-button" disabled={!cart.length} onClick={() => setCart([])}>Clear</button></div>
              <div className="pos-cart-items">{cart.map((item) => <div className="pos-cart-row" key={item.id}><span>{item.name}<small>{money(item.price)} each</small></span><div><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => changeCartQty(item.id, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button type="button" aria-label={`Add one ${item.name}`} onClick={() => changeCartQty(item.id, 1)}><Plus size={13} /></button></div><strong>{money(item.price * item.quantity)}</strong></div>)}
                {!cart.length && <div className="empty-cart">Add a menu item to begin this order.</div>}
              </div>
              <div className="pos-total"><span>Subtotal</span><b>{money(cartTotal)}</b><span>Tax ({restaurant.tax_rate}%)</span><b>{money(cartTax)}</b><strong>Total</strong><strong>{money(cartTotal + cartTax)}</strong></div>
              <button className="primary-button full-button" disabled={!canTakeOrders || !cart.length || busy}><Check size={17} /> {busy ? 'Recording…' : 'Record cash sale'}</button>
              <small className="subtle-copy">Use this only after you have collected cash at the counter.</small>
            </form>
          </section>
        )}
        {section === 'orders' && <OwnerOrders orders={orders} onChange={changeOrder} />}
        {section === 'customers' && <CustomerManagement customers={customers} loading={customersLoading} error={customersError} onRetry={loadCustomers} onBlock={blockCustomer} onUnblock={unblockCustomer} busy={busy} />}
        {section === 'reports' && (report
          ? <ReportsPanel
            report={report}
            loading={reportLoading}
            onFilter={(startDate, endDate) => loadReport({ startDate, endDate, page: 1 })}
            onPage={(page) => loadReport({ ...report.range, page })}
          />
          : <section className="owner-page"><div className="empty-state">Full restaurant reports are loading…{error && <button className="secondary-button" onClick={() => loadReport()}>Try again</button>}</div></section>)}
        {section === 'menu' && (
          <section className="owner-page">
            <div className="section-heading"><div><h2>Menu items</h2><p>{menu.length} of {restaurant.plan_max_products ? restaurant.plan_max_products : 'unlimited'} products · Daily view cap: {restaurant.plan_daily_view_limit ? restaurant.plan_daily_view_limit.toLocaleString(getLocale()) : 'unlimited'}. Photos are uploaded from your device.</p></div><button className="primary-button" disabled={Boolean(restaurant.plan_max_products && menu.length >= restaurant.plan_max_products)} onClick={() => setMenuDraft({ name: '', category: '', price: '', description: '' })}><Plus size={16} /> Add menu item</button></div>
            <div className="owner-menu-list">{menu.map((item) => <article className="owner-menu-row" key={item.id}><ImageThumb path={item.image_path} /><span className="menu-row-info"><strong>{item.name}</strong><small>{item.category} · {money(item.price)} · {item.is_available ? 'Available' : 'Hidden'}</small></span><button className="secondary-button small-button" onClick={() => setMenuDraft(item)}>Edit</button><button className="secondary-button small-button" onClick={() => updateAvailability(item)}>{item.is_available ? 'Hide' : 'Show'}</button><button className="icon-danger" aria-label={`Delete ${item.name}`} onClick={() => deleteMenuItem(item)}><Trash2 size={16} /></button></article>)}
              {!menu.length && <div className="empty-state">No menu items yet. Add your first product and upload its photo.</div>}
            </div>
          </section>
        )}
        {section === 'store' && <StoreSettings restaurant={restaurant} paymentMethods={storePaymentMethods} onSavePaymentMethod={saveStorePaymentMethod} onSubmit={saveStore} busy={busy} />}
        {section === 'subscription' && <SubscriptionPage restaurant={restaurant} plans={plans} paymentMethods={paymentMethods} payments={subscriptionPayments} onSubmit={requestSubscription} onStartTrial={startFreeTrial} busy={busy} />}
      </main>

      {menuDraft && <MenuEditor item={menuDraft} onSubmit={submitMenu} onClose={() => setMenuDraft(null)} busy={busy} />}
    </div>
  )
}

function OwnerDashboard({ overview, orders, setSection }) {
  const { restaurant, summary } = overview
  const sales = orders.filter((order) => order.payment_status === 'paid' && order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total, 0)
  return (
    <section className="owner-page">
      {restaurant.subscription_status !== 'active' && <div className="notice-banner warning">Your store is not public yet. Choose a monthly plan and request admin approval to start accepting customer orders.<button className="text-button" onClick={() => setSection('subscription')}>View plans <ArrowUpRight size={14} /></button></div>}
      <div className="stats-grid">
        <Stat label="Recorded sales" value={money(sales)} note="Paid orders, excluding cancellations" />
        <Stat label="All orders" value={summary.order_count} note={`${summary.pending_orders} awaiting a response`} />
        <Stat label="Menu products" value={overview.menuCount} note="Across all menu categories" />
        <Stat label="Subscription" value={restaurant.subscription_status} note={restaurant.subscription_expires_at ? `Until ${displayDate(restaurant.subscription_expires_at)}` : 'Awaiting platform admin approval'} />
      </div>
      <div className="traffic-grid">
        <TrafficStat label="Store views today" value={overview.analytics?.viewsToday || 0} note="Resets at midnight Bangladesh time" />
        <TrafficStat label="Live visitors" value={overview.analytics?.liveVisitors || 0} note="Visitors active in the last minute" />
        <TrafficStat label="Daily view limit" value={overview.analytics?.dailyViewLimit ? overview.analytics.dailyViewLimit.toLocaleString(getLocale()) : 'Unlimited'} note={overview.analytics?.limitReached ? 'Store is currently blocked for new visits' : 'Set by the platform administrator'} limited={overview.analytics?.limitReached} />
      </div>
      <div className="section-heading"><div><h2>Latest orders</h2><p>Customer requests and counter sales</p></div><button className="secondary-button" onClick={() => setSection('orders')}>Manage orders</button></div>
      <OwnerOrders orders={orders.slice(0, 5)} compact />
    </section>
  )
}

function OwnerOrders({ orders, onChange, compact = false }) {
  if (!orders.length) return <div className="empty-state"><ClipboardList size={28} /><strong>No orders yet</strong><span>Customer orders from your public store appear here.</span></div>
  return (
    <div className="owner-order-list">
      {orders.map((order) => (
        <article className="owner-order-card" key={order.id}>
          <div className="owner-order-head"><div><strong>Order serial #{order.daily_serial ?? order.order_number}</strong><span className={`status-chip ${order.status}`}>{statusLabels[order.status] || order.status}</span></div><b>{money(order.total)}</b></div>
          <div className="owner-order-meta"><span>{order.customer_name || 'Customer'} · {order.customer_phone || 'No phone'}</span><span>{displayDate(order.created_at)}</span></div>
          <div className="owner-order-items">{order.items.map((item) => `${item.item_name} × ${item.quantity}`).join(' · ')}</div>
          <div className="order-preparation-estimate"><span>Prep estimate: about {order.preparation_time_minutes || 20} min</span>{order.estimated_ready_at && <span>Expected ready around {displayDhakaTime(order.estimated_ready_at)} · Bangladesh time</span>}</div>
          {order.requires_prepayment ? <div className="order-payment-proof"><strong>Customer payment · {order.payment_method || 'MFS'}</strong><span>Transaction ID: {order.payment_reference || 'Not provided'}</span><span>Sender: {order.payment_sender_number || '—'} · Received at: {order.payment_receiver_number || '—'}</span><small>Verify the transfer against your MFS account before confirming the order.</small></div> : null}
          {!compact && <div className="owner-order-controls">
            <label>Payment<select value={order.payment_status} onChange={(event) => onChange(order, { paymentStatus: event.target.value, paymentMethod: event.target.value === 'paid' ? (order.payment_method || 'Cash') : order.payment_method })}><option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select></label>
            {order.payment_method && <span className="order-payment-method">{order.payment_method}</span>}
            <div className="order-status-actions">
              {order.status === 'pending' && <button className="primary-button small-button" onClick={() => onChange(order, order.requires_prepayment && order.payment_status !== 'paid'
                ? { status: 'confirmed', paymentStatus: 'paid' }
                : { status: 'confirmed' })}>{order.requires_prepayment && order.payment_status !== 'paid' ? 'Verify payment & confirm' : 'Confirm order'}</button>}
              {order.status === 'confirmed' && <button className="primary-button small-button" onClick={() => onChange(order, { status: 'preparing' })}>Start preparing</button>}
              {order.status === 'preparing' && <button className="primary-button small-button" onClick={() => onChange(order, { status: 'ready' })}>Mark ready</button>}
              {order.status === 'ready' && <button className="primary-button small-button" onClick={() => onChange(order, { status: 'completed' })}>Complete order</button>}
              {!['completed', 'cancelled'].includes(order.status) && <button className="text-danger" onClick={() => onChange(order, { status: 'cancelled' })}>Cancel order</button>}
            </div>
          </div>}
        </article>
      ))}
    </div>
  )
}

function CustomerManagement({ customers, loading, error, onRetry, onBlock, onUnblock, busy }) {
  if (loading) return <section className="owner-page"><div className="section-heading"><div><h2>Customers</h2><p>Customer accounts are created when customers order or register on your public store.</p></div></div><div className="empty-state">Loading customer accounts…</div></section>
  if (error) return <section className="owner-page"><div className="section-heading"><div><h2>Customers</h2><p>Customer-management API request failed; the rest of the owner workspace remains available.</p></div></div><div className="notice-banner error" role="alert">{error}<button className="secondary-button small-button" onClick={onRetry}>Retry</button></div></section>
  if (!customers.length) return <section className="owner-page"><div className="section-heading"><div><h2>Customers</h2><p>Customer accounts are created when customers order or register on your public store.</p></div></div><div className="empty-state">No customers yet.</div></section>
  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>Store customers</h2><p>Review each customer’s past orders and control who may place new online orders.</p></div><span className="customer-count">{customers.length} customers</span></div>
      <div className="customer-list">{customers.map((customer) => <CustomerRow key={customer.id} customer={customer} onBlock={onBlock} onUnblock={onUnblock} busy={busy} />)}</div>
    </section>
  )
}

function CustomerRow({ customer, onBlock, onUnblock, busy }) {
  const [reason, setReason] = useState('')
  return (
    <article className="customer-card">
      <div className="customer-card-heading"><div><strong>{customer.full_name}</strong><span>{customer.phone}</span></div><span className={`customer-block-chip${customer.blocked_reason ? ' blocked' : ''}`}>{customer.blocked_reason ? 'Blocked' : 'Active'}</span></div>
      <div className="customer-card-stats"><span>{customer.order_count} orders</span><span>Last order: {displayDate(customer.latest_order_at)}</span><span>Account created: {displayDate(customer.created_at)}</span></div>
      {customer.blocked_reason ? <div className="customer-block-reason"><strong>Block reason</strong><p>{customer.blocked_reason}</p><button className="secondary-button small-button" disabled={busy} onClick={() => onUnblock(customer)}>Unblock customer</button></div> : <form className="customer-block-form" onSubmit={(event) => { event.preventDefault(); onBlock(customer, reason) }}><label>Reason for blocking<input value={reason} onChange={(event) => setReason(event.target.value)} maxLength="300" required placeholder="Explain why this customer cannot place online orders" /></label><button className="secondary-button small-button" disabled={busy || !reason.trim()}>Block online orders</button></form>}
    </article>
  )
}

function StoreSettings({ restaurant, paymentMethods, onSavePaymentMethod, onSubmit, busy }) {
  const [preview, setPreview] = useState(restaurant.logo_path ? `${window.location.origin}${restaurant.logo_path}` : '')
  const [error, setError] = useState('')
  const submit = async (event) => {
    setError('')
    try { await onSubmit(event) } catch (submitError) { setError(submitError.message) }
  }
  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>Public store details</h2><p>Customers see these details on your online restaurant store.</p></div></div>
      <form className="settings-form" onSubmit={submit}>
        <div className="settings-fields">
          <label>Restaurant name<input name="name" required maxLength="100" defaultValue={restaurant.name} /></label>
          <label>Store URL slug<input name="slug" required maxLength="50" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" defaultValue={restaurant.slug} /><small>Public link: /store/{restaurant.slug}</small></label>
          <label>Contact phone<input name="phone" maxLength="40" defaultValue={restaurant.phone} /></label>
          <label>Address<input name="address" maxLength="500" defaultValue={restaurant.address} /></label>
          <label>Order fulfillment<select name="fulfillmentMode" defaultValue={restaurant.fulfillment_mode}><option value="pickup_delivery">Pickup and delivery</option><option value="pickup_only">Pickup only</option></select><small>Customers can choose only the services you offer.</small></label>
          <label>Default preparation time (minutes)<input name="preparationTimeMinutes" type="number" min="5" max="240" step="1" required defaultValue={restaurant.preparation_time_minutes || 20} /><small>Customers see this estimate. The ready-time clock starts when you mark an order as preparing.</small></label>
          <label className="full-span">Store description<textarea name="description" rows="3" maxLength="700" defaultValue={restaurant.description} /></label>
        </div>
        <label className="upload-field">Restaurant logo<input name="logo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPreview(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : '')} /><small>JPEG, PNG or WebP; maximum 5 MB.</small>{preview && <img className="logo-preview" src={preview} alt="Restaurant logo preview" />}</label>
        <div className="store-prepayment-settings">
          <label className="checkbox-label"><input type="checkbox" name="prepaymentRequired" value="true" defaultChecked={Boolean(restaurant.prepayment_required)} /> Require customers to pay before placing online orders</label>
          <small>Select this only after adding at least one active receiving account below.</small>
        </div>
        <p className="subtle-copy">The public store is visible only after a platform admin activates your subscription.</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-button" disabled={busy}><Check size={16} /> Save store details</button>
      </form>
      <div className="store-payment-account-section">
        <div className="section-heading"><div><h2>Store payment accounts</h2><p>Choose the MFS providers you accept and set the receiving number customers should pay.</p></div></div>
        {paymentMethods.length ? <div className="store-payment-method-list">{paymentMethods.map((method) => (
          <form className="store-payment-method-card" key={method.id} onSubmit={(event) => { event.preventDefault(); onSavePaymentMethod(method.id, event.currentTarget) }}>
            <strong>{method.name}</strong>
            <label>Receiving number<input name="receiveNumber" type="tel" required maxLength="40" defaultValue={method.store_receive_number || ''} placeholder="Your store's wallet/mobile number" /></label>
            <label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(method.store_is_active)} /> Accept this provider</label>
            <button className="secondary-button small-button" disabled={busy}>Save account</button>
          </form>
        ))}</div> : <div className="empty-state">No MFS providers are enabled by the platform administrator yet.</div>}
      </div>
      <div className="store-qr-section"><div className="section-heading"><div><h2>Branded store QR card</h2><p>Download and display this code so customers can open your store directly.</p></div></div><StoreQrCard restaurant={restaurant} /></div>
    </section>
  )
}

function SubscriptionPage({ restaurant, plans, paymentMethods, payments, onSubmit, onStartTrial, busy }) {
  const [selectedPlanId, setSelectedPlanId] = useState(restaurant.plan_id || '')
  const [selectedMonths, setSelectedMonths] = useState(1)
  const [selectedMethodId, setSelectedMethodId] = useState(paymentMethods[0]?.id || '')
  const isActiveSubscription = restaurant.is_active && restaurant.subscription_status === 'active'
  const activeMethodId = paymentMethods.some((method) => method.id === selectedMethodId) ? selectedMethodId : paymentMethods[0]?.id || ''
  const currentPlan = plans.find((plan) => plan.id === restaurant.plan_id)
  const availablePlans = isActiveSubscription
    ? plans.filter((plan) => plan.id === restaurant.plan_id || Number(plan.monthly_price) > Number(restaurant.monthly_price || 0))
    : plans
  const activePlanId = availablePlans.some((plan) => plan.id === selectedPlanId)
    ? selectedPlanId
    : availablePlans.find((plan) => plan.id === restaurant.plan_id)?.id || availablePlans[0]?.id || ''
  const trialPlans = plans.filter((plan) => plan.trial_days > 0)
  const selectedPlan = availablePlans.find((plan) => plan.id === activePlanId)
  const selectedMethod = paymentMethods.find((method) => method.id === activeMethodId)
  const pendingPayment = payments.some((payment) => payment.status === 'pending')
  const monthlyAmount = isActiveSubscription && selectedPlan && selectedPlan.id !== restaurant.plan_id
    ? Number(selectedPlan.monthly_price) - Number(restaurant.monthly_price || 0)
    : Number(selectedPlan?.monthly_price || 0)
  const amountDue = monthlyAmount * selectedMonths
  const quotaDescription = (plan) => `${plan.max_products ? `${plan.max_products} products` : 'Unlimited products'} · ${plan.daily_view_limit ? `${plan.daily_view_limit.toLocaleString(getLocale())} daily views` : 'Unlimited views'}`
  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>Monthly subscription</h2><p>Choose a plan. The platform administrator reviews requests and confirms payments manually.</p></div></div>
      <div className="subscription-summary"><span className={`subscription-chip ${restaurant.subscription_status}`}>{restaurant.subscription_status}</span><strong>{currentPlan ? `${currentPlan.name} · ${money(currentPlan.monthly_price)}/month` : 'No plan assigned'}</strong><span>{currentPlan ? quotaDescription(currentPlan) : 'Plan quotas are set by the platform administrator.'}</span><span>{restaurant.subscription_expires_at ? `Expires ${displayDate(restaurant.subscription_expires_at)}` : 'No active subscription period'}</span></div>
      {restaurant.trial_started_at ? <div className="info-card trial-status-card"><strong>Free trial already used</strong><p>Started {displayDate(restaurant.trial_started_at)}. A restaurant account can use one free trial.</p></div> : trialPlans.length && restaurant.subscription_status !== 'active' && restaurant.subscription_status !== 'suspended' ? <form className="trial-start-form" onSubmit={onStartTrial}><div><strong>Start your free trial</strong><small>One free trial per restaurant; access starts immediately.</small></div><label>Choose a plan<select name="planId" required defaultValue={trialPlans.find((plan) => plan.id === currentPlan?.id)?.id || trialPlans[0].id}>{trialPlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {plan.trial_days} free days · {quotaDescription(plan)}</option>)}</select></label><button className="primary-button" disabled={busy}><CreditCard size={16} /> {busy ? 'Starting…' : 'Start free trial'}</button></form> : null}
      {availablePlans.length ? (
        <form className="plan-request-form" onSubmit={onSubmit}>
          <label>Available plan<select name="planId" required value={activePlanId} onChange={(event) => setSelectedPlanId(event.target.value)}><option value="" disabled>Select a plan</option>{availablePlans.map((plan) => <option value={plan.id} key={plan.id}>{plan.name}{isActiveSubscription && plan.id === restaurant.plan_id ? ' · renew current plan' : isActiveSubscription ? ` · upgrade (+${money(Number(plan.monthly_price) - Number(restaurant.monthly_price || 0))}/month)` : ''} — {money(plan.monthly_price)} / month · {quotaDescription(plan)}</option>)}</select></label>
          <label>Subscription period<select name="months" value={selectedMonths} onChange={(event) => setSelectedMonths(Number(event.target.value))}><option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option></select></label>
          {paymentMethods.length ? <>
            <label>Pay with<select name="paymentMethodId" required value={activeMethodId} onChange={(event) => setSelectedMethodId(event.target.value)}>{paymentMethods.map((method) => <option key={method.id} value={method.id}>{method.name}</option>)}</select></label>
            {selectedMethod && <div className="subscription-receiving-account"><span>Send {money(amountDue)} to {selectedMethod.name}</span><strong>{selectedMethod.platform_receive_number}</strong></div>}
            {isActiveSubscription && <div className="subscription-charge-note">{selectedPlan?.id !== restaurant.plan_id ? `Upgrade charge: (${money(selectedPlan?.monthly_price)} − ${money(restaurant.monthly_price)}) × ${selectedMonths} month${selectedMonths === 1 ? '' : 's'} = ${money(amountDue)}.` : `Renewal charge: ${money(selectedPlan?.monthly_price)}/month × ${selectedMonths} month${selectedMonths === 1 ? '' : 's'} = ${money(amountDue)}.`} Admin verification applies the selected plan and adds the purchased months after your current expiry date.</div>}
            <label>Number you paid from<input name="senderNumber" type="tel" required maxLength="40" placeholder="Your MFS sender number" /></label>
            <label>Transaction ID<input name="transactionId" required maxLength="100" placeholder="Enter the payment transaction ID" /></label>
            <label>Payment note (optional)<input name="note" maxLength="300" placeholder="Optional note for the administrator" /></label>
            {pendingPayment && <div className="notice-banner warning">A subscription payment is already waiting for verification.</div>}
            <button className="primary-button" disabled={busy || pendingPayment || !selectedPlan || !selectedMethod}><CreditCard size={16} /> {busy ? 'Sending…' : 'Submit payment for verification'}</button>
          </> : <div className="empty-state">The platform administrator has not configured a payment method yet.</div>}
        </form>
      ) : <div className="empty-state">{plans.length ? 'No eligible renewal or upgrade plans are available. Contact the platform administrator.' : 'The platform administrator has not published a subscription plan yet.'}</div>}
      {!!payments.length && <div className="subscription-payment-history"><div className="section-heading"><div><h2>Subscription payment history</h2><p>Payment details and verification status.</p></div></div>{payments.map((payment) => <article className="subscription-payment-row" key={payment.id}><div><strong>{payment.plan_name} · {payment.months} month{payment.months === 1 ? '' : 's'}</strong><small>{payment.provider_name} · transaction {payment.transaction_id}</small><small>From {payment.sender_number} to {payment.receiver_number} · {displayDate(payment.created_at)}</small>{payment.review_note && <small>Admin note: {payment.review_note}</small>}</div><b>{money(payment.amount)}</b><span className={`subscription-chip ${payment.status === 'accepted' ? 'active' : payment.status === 'cancelled' ? 'expired' : ''}`}>{payment.status}</span></article>)}</div>}
    </section>
  )
}

function MenuEditor({ item, onSubmit, onClose, busy }) {
  const [preview, setPreview] = useState(item.image_path ? `${window.location.origin}${item.image_path}` : '')
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form className="edit-modal" onSubmit={onSubmit} onMouseDown={(event) => event.stopPropagation()}>
        <div className="section-heading"><div><span className="eyebrow">RESTAURANT MENU</span><h2>{item.id ? 'Edit menu item' : 'Add menu item'}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <label>Item name<input name="name" required maxLength="100" defaultValue={item.name} /></label>
        <label>Category<input name="category" required maxLength="50" defaultValue={item.category} placeholder="Burger, Drinks…" /></label>
        <label>Description<input name="description" maxLength="300" defaultValue={item.description} /></label>
        <label>Price (৳)<input name="price" type="number" min="1" max="10000000" step="1" required defaultValue={item.price} /></label>
        <label className="upload-field">Product photo<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPreview(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : preview)} /><small>Choose a file from your device. JPEG, PNG or WebP, max 5 MB. No image URL.</small>{preview && <img className="product-preview" src={preview} alt="Selected product preview" />}</label>
        {item.id &&         <label className="checkbox-label"><input type="hidden" name="isAvailable" value={item.is_available ? 'true' : 'false'} /><input type="checkbox" checked={Boolean(item.is_available)} onChange={(event) => { event.currentTarget.form.elements.namedItem('isAvailable').value = String(event.currentTarget.checked) }} /> Available in public store</label>}
        <div className="modal-buttons"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy}><Check size={16} /> Save item</button></div>
      </form>
    </div>
  )
}

function RestaurantLogo({ path }) {
  return <span className="workspace-logo-wrap">
    <BrandLogo className="workspace-logo-fallback-brand" />
    {path && <img className="workspace-logo" src={path} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />}
  </span>
}

function ImageThumb({ path }) {
  return <span className="menu-thumb menu-thumb-empty"><UtensilsCrossed size={18} />{path && <img src={path} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />}</span>
}

function Stat({ label, value, note }) {
  return <article className="stat-card"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

function TrafficStat({ label, value, note, limited = false }) {
  return <article className={`traffic-stat${limited ? ' limit-reached' : ''}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}
