import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Minus, Plus, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import { getLocale } from '../i18n'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDhakaTime = (date) => date ? new Date(date).toLocaleTimeString(getLocale(), { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }) : ''
const formatCountdown = (date, now) => {
  const remaining = Math.max(0, Math.ceil((new Date(date).getTime() - now) / 1000))
  const hours = Math.floor(remaining / 3600)
  const minutes = Math.floor((remaining % 3600) / 60)
  const seconds = remaining % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':')
}
const visitorIds = new Map()
const orderStatuses = {
  pending: 'Awaiting restaurant confirmation',
  confirmed: 'Confirmed',
  preparing: 'Being prepared',
  ready: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export default function Storefront({ request }) {
  const { slug } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const storeContext = searchParams.toString()
  const [loadResult, setLoadResult] = useState({ slug: '', record: null, error: '' })
  const [cart, setCart] = useState([])
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [orderError, setOrderError] = useState('')
  const [success, setSuccess] = useState(null)
  const [busy, setBusy] = useState(false)
  const [fulfillmentChoice, setFulfillmentChoice] = useState('delivery')
  const [selectedTableId, setSelectedTableId] = useState('')
  const [customer, setCustomer] = useState(null)
  const [customerOrders, setCustomerOrders] = useState([])
  const [accountMode, setAccountMode] = useState('login')
  const [accountError, setAccountError] = useState('')
  const [accountBusy, setAccountBusy] = useState(false)

  useEffect(() => {
    let active = true
    const query = storeContext ? `?${storeContext}` : ''
    request(`/api/store/${encodeURIComponent(slug)}${query}`)
      .then((result) => { if (active) setLoadResult({ slug, record: result, error: '' }) })
      .catch((requestError) => { if (active) setLoadResult({ slug, record: null, error: requestError.message }) })
    return () => { active = false }
  }, [request, slug, storeContext])

  const record = loadResult.slug === slug ? loadResult.record : null
  const storeError = loadResult.slug === slug ? loadResult.error : ''
  const customerId = customer?.id
  useEffect(() => {
    if (!record) return undefined
    let active = true
    const loadCustomer = async () => {
      try {
        const result = await request(`/api/store/${encodeURIComponent(slug)}/customer/me`)
        if (!active) return
        setCustomer(result.customer)
        if (result.customer) {
          const history = await request(`/api/store/${encodeURIComponent(slug)}/customer/orders`)
          if (active) setCustomerOrders(history.orders)
        } else {
          setCustomerOrders([])
        }
      } catch (error) {
        if (active) setAccountError(error.message)
      }
    }
    loadCustomer()
    return () => { active = false }
  }, [record, request, slug])
  useEffect(() => {
    if (!record || !customerId) return undefined
    let active = true
    let loading = false
    const refreshOrders = async () => {
      if (loading) return
      loading = true
      try {
        const history = await request(`/api/store/${encodeURIComponent(slug)}/customer/orders`)
        if (active) {
          setCustomerOrders(history.orders)
          setAccountError('')
        }
      } catch (error) {
        if (active) setAccountError(error.message)
      } finally {
        loading = false
      }
    }
    refreshOrders()
    const timer = window.setInterval(refreshOrders, 15000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [customerId, record, request, slug])
  useEffect(() => {
    if (!record) return undefined
    let active = true
    const visitorId = getVisitorId(slug)
    const heartbeat = () => request(`/api/store/${encodeURIComponent(slug)}/presence`, {
      method: 'POST',
      body: { visitorId },
    }).catch((error) => {
      if (active) console.error('Unable to update live store presence:', error)
    })
    heartbeat()
    const timer = window.setInterval(heartbeat, 20000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [record, request, slug])

  const unavailableMessage = storeError === 'This restaurant store is not available.'
    ? 'This store address may be incorrect, or the restaurant subscription has not been approved yet.'
    : storeError
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const taxRate = Number(record?.restaurant.tax_rate) || 0
  const tax = Math.round(subtotal * taxRate / 100)
  const categories = useMemo(() => ['All', ...new Set((record?.menu || []).map((item) => item.category))], [record?.menu])
  const visibleMenu = (record?.menu || []).filter((item) =>
    (category === 'All' || category === item.category)
    && `${item.name} ${item.category} ${item.description}`.toLowerCase().includes(search.toLowerCase()),
  )

  const addItem = (item) => setCart((current) => {
    const existing = current.find((entry) => entry.id === item.id)
    return existing
      ? current.map((entry) => entry.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry)
      : [...current, { ...item, quantity: 1 }]
  })

  const changeQuantity = (id, difference) => setCart((current) => current
    .map((item) => item.id === id ? { ...item, quantity: item.quantity + difference } : item)
    .filter((item) => item.quantity > 0))

  const submitOrder = async (event) => {
    event.preventDefault()
    if (!cart.length) return
    const form = event.currentTarget
    setBusy(true)
    setOrderError('')
    const formData = new FormData(form)
    try {
      const requestBody = {
        customerName: formData.get('customerName'),
        customerPhone: formData.get('customerPhone'),
        customerPin: formData.get('customerPin'),
        fulfillmentType: formData.get('fulfillmentType'),
        deliveryAddress: formData.get('deliveryAddress'),
        notes: formData.get('notes'),
        paymentReference: formData.get('paymentReference'),
        paymentMethodId: formData.get('paymentMethodId'),
        paymentSenderNumber: formData.get('paymentSenderNumber'),
        branchId: record.selectedBranch?.id,
        tableId: fulfillment === 'dine_in' ? selectedTableId || record.selectedTable?.id : null,
        items: cart.map((item) => ({ id: item.id, quantity: item.quantity })),
      }
      const result = await request(`/api/store/${encodeURIComponent(slug)}/orders`, { method: 'POST', body: requestBody })
      setSuccess(result.order)
      setCustomer(result.customer)
      setCart([])
      form.reset()
      setFulfillmentChoice(restaurant.fulfillment_mode === 'pickup_only' ? 'pickup' : 'delivery')
      setSelectedTableId('')
      request(`/api/store/${encodeURIComponent(slug)}/customer/orders`)
        .then((history) => setCustomerOrders(history.orders))
        .catch((historyError) => setAccountError(historyError.message))
    } catch (requestError) {
      setOrderError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const submitCustomerAccount = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    setAccountBusy(true)
    setAccountError('')
    try {
      const action = accountMode === 'register' ? 'register' : 'login'
      const result = await request(`/api/store/${encodeURIComponent(slug)}/customer/${action}`, {
        method: 'POST',
        body: {
          ...(accountMode === 'register' ? { name: formData.get('accountName') } : {}),
          phone: formData.get('accountPhone'),
          pin: formData.get('accountPin'),
        },
      })
      setCustomer(result.customer)
      const history = await request(`/api/store/${encodeURIComponent(slug)}/customer/orders`)
      setCustomerOrders(history.orders)
      form.reset()
    } catch (error) {
      setAccountError(error.message)
    } finally {
      setAccountBusy(false)
    }
  }

  const signOutCustomer = async () => {
    setAccountBusy(true)
    setAccountError('')
    try {
      await request(`/api/store/${encodeURIComponent(slug)}/customer/logout`, { method: 'POST', body: {} })
      setCustomer(null)
      setCustomerOrders([])
    } catch (error) {
      setAccountError(error.message)
    } finally {
      setAccountBusy(false)
    }
  }

  const submitOrderReview = async (order, feedback) => {
    await request(`/api/store/${encodeURIComponent(slug)}/customer/orders/${order.id}/review`, {
      method: 'POST',
      body: feedback,
    })
    setCustomerOrders((current) => current.map((item) => item.id === order.id ? { ...item, has_review: 1 } : item))
  }

  if (!record && !storeError) return <main className="store-loading">Loading restaurant store…</main>
  if (storeError && !record) return <main className="store-unavailable"><BrandLogo className="store-unavailable-logo" /><h1>Store unavailable</h1><p>{unavailableMessage}</p><a href="/">Restaurant platform</a></main>

  const { restaurant } = record
  const fulfillment = record.selectedTable
    ? 'dine_in'
    : restaurant.fulfillment_mode === 'pickup_only' ? 'pickup' : fulfillmentChoice
  const orderUsage = record.orderUsage
  const orderLimitReached = Boolean(orderUsage?.orderLimitReached)
  const isQrTable = Boolean(record.selectedTable)
  return (
    <main className="public-store">
      <header className="store-header">
        <div className="store-brand">
          <span className="store-logo-wrap"><BrandLogo className="store-logo-brand-fallback" />{restaurant.logo_path && <img src={restaurant.logo_path} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />}</span>
          <div><h1>{restaurant.name}</h1><small>{restaurant.address || 'Restaurant · Online ordering'}</small></div>
        </div>
        {restaurant.phone && <a className="store-phone" href={`tel:${restaurant.phone}`}>Call {restaurant.phone}</a>}
      </header>
      <section className="store-intro">
        <div className="store-intro-content">
          <span className="eyebrow">WELCOME TO {restaurant.name.toLocaleUpperCase()}</span>
          <h2>Freshly made. Ready when you are.</h2>
          <p>{restaurant.description || 'Explore our menu and send your order directly to the restaurant.'}</p>
          {restaurant.promotion_text && <strong className="store-promotion-banner">{restaurant.promotion_text}</strong>}
          <span className="store-branch-context"><UtensilsCrossed size={14} /> {record.selectedBranch?.name || 'Main branch'}{record.selectedTable ? ` · Table ${record.selectedTable.table_number}` : ''}</span>
        </div>
        <div className="store-intro-decoration"><span>ORDER</span><strong>GOOD<br />FOOD</strong><small>made with care</small></div>
      </section>
      {orderLimitReached && <section className="store-quota-notice" role="status"><strong>Online orders are temporarily paused</strong><span>This restaurant has reached its monthly order capacity. You can still browse the menu; please contact the restaurant directly for assistance.</span></section>}

      <section className="public-store-layout">
        <div className="store-menu">
          <div className="store-menu-heading"><div><span className="eyebrow">MADE FRESH FOR YOU</span><h2>Explore the menu</h2><p>{record.menu.length} dishes · Choose your favourites</p></div><label className="search-field"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search dishes" /></label></div>
          <div className="store-categories">{categories.map((item) => <button key={item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
          {visibleMenu.length ? <div className="public-menu-grid">{visibleMenu.map((item) => <article className="public-product" key={item.id}>
            <PublicImage path={item.image_path} />
            <div className="public-product-details"><small>{item.category}</small><h3>{item.name}</h3>{item.promotion_label && <span className="public-product-promotion">{item.promotion_label}</span>}{item.description && <p>{item.description}</p>}<div><strong>{money(item.price)}</strong><button onClick={() => addItem(item)} aria-label={`Add ${item.name}`}><Plus size={17} /> Add</button></div></div>
          </article>)}</div> : <div className="empty-state">No matching menu items.</div>}
        </div>

        <aside className="store-checkout">
          <CustomerAccount
            customer={customer}
            orders={customerOrders}
            mode={accountMode}
            setMode={setAccountMode}
            error={accountError}
            busy={accountBusy}
            onSubmit={submitCustomerAccount}
            onSignOut={signOutCustomer}
            onReview={submitOrderReview}
          />
          {success ? (
            <div className="order-success"><span><ShoppingBag size={26} /></span><h2>Order received!</h2><p>Your request is with {restaurant.name}. Call the restaurant if you need to update it.</p><small className="serial-label">TODAY'S ORDER SERIAL</small><strong className="order-serial">#{success.serial}</strong><b>Order #{success.number} · {money(success.total)}</b><div className="prep-time-note"><strong>Estimated preparation: about {success.preparationTimeMinutes || restaurant.preparation_time_minutes || 20} minutes</strong><span>The estimate starts when the restaurant begins preparing your order. You’ll see an expected ready time and status updates in your account.</span></div>{success.activeOrdersAhead > 0 && <span>{success.activeOrdersAhead} active orders ahead of yours.</span>}{success.paymentReceiverNumber && <div className="payment-instructions"><strong>Payment details submitted for verification</strong><p>{success.paymentMethod}: {money(success.total)} · Transaction {success.paymentReference} · From {success.paymentSenderNumber} to {success.paymentReceiverNumber}</p></div>}<button className="primary-button full-button" onClick={() => setSuccess(null)}>Place another order</button></div>
          ) : (
            <form onSubmit={submitOrder}>
              <div className="store-checkout-heading"><span className="eyebrow">YOUR ORDER</span><h2>Checkout</h2></div>
              <div className="store-cart-items">
                {cart.length ? cart.map((item) => <div className="store-cart-row" key={item.id}><span>{item.name}<small>{money(item.price)} each</small></span><div><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button type="button" aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1)}><Plus size={13} /></button></div><strong>{money(item.price * item.quantity)}</strong></div>) : <div className="store-cart-empty"><ShoppingBag size={24} /><span>Your cart is empty</span></div>}
              </div>
              <div className="store-cart-total"><span>Subtotal</span><b>{money(subtotal)}</b><span>Tax ({taxRate}%)</span><b>{money(tax)}</b><strong>Total</strong><strong>{money(subtotal + tax)}</strong></div>
              <div className="prep-time-note"><strong>Typical preparation: about {restaurant.preparation_time_minutes || 20} minutes</strong><span>The restaurant will confirm your order before preparation starts.</span></div>
              <div className="store-customer-fields">
                {customer ? <><input type="hidden" name="customerName" value={customer.name} /><input type="hidden" name="customerPhone" value={customer.phone} /><div className="signed-in-order">Ordering as <strong>{customer.name}</strong> · {customer.phone}</div></> : <><label>Your name<input name="customerName" autoComplete="name" required maxLength="100" /></label><label>Phone number<input name="customerPhone" type="tel" autoComplete="tel" required maxLength="40" /></label><label>Customer PIN<input name="customerPin" type="password" inputMode="numeric" pattern="[0-9]{6,12}" minLength="6" maxLength="12" autoComplete="new-password" required /><small>Set a private 6–12 digit PIN for secure order history access.</small></label></>}
                <label>Restaurant branch<select value={record.selectedBranch?.id || ''} disabled={record.branches.length <= 1} onChange={(event) => {
                  setSelectedTableId('')
                  const nextParams = new URLSearchParams(searchParams)
                  nextParams.set('branch', event.target.value)
                  nextParams.delete('table')
                  setSearchParams(nextParams)
                }}>{record.branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>
                <label>Order type<select name="fulfillmentType" value={fulfillment} onChange={(event) => { setFulfillmentChoice(event.target.value); setSelectedTableId(record.selectedTable?.id || '') }}>{restaurant.fulfillment_mode !== 'pickup_only' && <><option value="delivery">Delivery</option><option value="dine_in">Dine in</option></>}<option value="pickup">Pickup</option></select></label>
                {fulfillment === 'dine_in' && <label>Dining table{isQrTable ? <input value={`${record.selectedTable.table_number}${record.selectedTable.name ? ` · ${record.selectedTable.name}` : ''}`} readOnly /> : <select required value={selectedTableId} onChange={(event) => setSelectedTableId(event.target.value)}><option value="" disabled>Choose your table</option>{record.tables.map((table) => <option key={table.id} value={table.id}>Table {table.table_number}{table.name ? ` · ${table.name}` : ''} · up to {table.capacity}</option>)}</select>}</label>}
                {fulfillment === 'delivery' && <label>Delivery address<input name="deliveryAddress" required maxLength="500" autoComplete="street-address" /></label>}
                <label>Order note (optional)<textarea name="notes" rows="2" maxLength="500" /></label>
                {Boolean(restaurant.prepayment_required) && <><div className="store-payment-instructions"><strong>Pay before sending your order</strong><p>Choose an MFS number configured by this restaurant, then enter the transaction ID and the phone number you paid from.</p></div><label>Payment provider<select name="paymentMethodId" required defaultValue=""><option value="" disabled>Choose a provider</option>{record.paymentMethods.map((method) => <option value={method.id} key={method.id}>{method.name} · {method.receive_number}</option>)}</select></label><label>Number you paid from<input name="paymentSenderNumber" type="tel" required maxLength="40" placeholder="Your MFS sender number" /></label><label>Transaction ID<input name="paymentReference" required maxLength="100" placeholder="Enter the transfer transaction ID" /></label></>}
              </div>
              {orderError && <div className="form-error" role="alert">{orderError}</div>}
              <div className="request-payment-note">{restaurant.prepayment_required ? 'Your order will remain pending until the restaurant verifies your payment.' : 'This submits an order request. The restaurant will contact you to confirm availability and payment.'}</div>
              <button className="primary-button full-button" disabled={!cart.length || busy || orderLimitReached || (fulfillment === 'dine_in' && !record.selectedTable && !selectedTableId)}>{busy ? 'Sending order…' : orderLimitReached ? 'Online ordering paused' : `Send order request · ${money(subtotal + tax)}`}</button>
            </form>
          )}
        </aside>
      </section>
      <footer className="store-footer">{restaurant.name} · <span className="store-powered-by"><BrandLogo className="store-footer-logo" /> Powered by Foodwell</span></footer>
    </main>
  )
}

function CustomerAccount({ customer, orders, mode, setMode, error, busy, onSubmit, onSignOut, onReview }) {
  const [now, setNow] = useState(() => Date.now())
  const hasPendingCountdown = orders.some((order) => order.status === 'preparing'
    && order.estimated_ready_at
    && new Date(order.estimated_ready_at).getTime() > now)

  useEffect(() => {
    if (!hasPendingCountdown) return undefined
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [hasPendingCountdown])

  return (
    <section className="customer-account-panel">
      <div className="customer-account-heading"><div><span className="eyebrow">CUSTOMER ACCOUNT</span><h2>{customer ? `Hello, ${customer.name}` : 'Track your orders'}</h2></div>{customer && <button className="text-button" disabled={busy} onClick={onSignOut}>Sign out</button>}</div>
      {customer ? orders.length ? <div className="customer-order-history">{orders.map((order) => <article className="customer-order-card" key={order.id}>
        <div><strong>Serial #{order.daily_serial ?? order.order_number}</strong><span className={`customer-order-status ${order.status}`}>{orderStatuses[order.status] || order.status}</span></div>
        {order.status === 'ready' && <div className="customer-ready-alert" role="status"><strong>Your food is ready!</strong><span>{order.fulfillment_type === 'delivery' ? 'Your order is ready for delivery.' : 'Please come and pick it up.'}</span></div>}
        {order.status === 'preparing' && order.estimated_ready_at && <div className="prep-time-note"><strong>{new Date(order.estimated_ready_at).getTime() > now ? `Food ready in ${formatCountdown(order.estimated_ready_at, now)}` : 'Estimated ready time reached'}</strong><span>Expected ready around {displayDhakaTime(order.estimated_ready_at)} · Bangladesh time</span></div>}
        {!['ready', 'completed', 'cancelled'].includes(order.status) && !order.estimated_ready_at && <div className="prep-time-note"><strong>Estimated preparation: about {order.preparation_time_minutes || 20} minutes</strong><span>The estimate starts when the restaurant begins preparing your order.</span></div>}
        <b>{money(order.total)}</b><small>{new Date(order.created_at).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' })}</small>
        <small>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(' · ')}</small>
        {!['completed', 'cancelled'].includes(order.status) && <span className="customer-queue-position">{order.active_orders_ahead ? `${order.active_orders_ahead} active orders ahead` : 'You are next in the queue'}</span>}
        {order.payment_status !== 'paid' && <span className="customer-payment-status">Payment: {order.payment_status}</span>}
        {order.status === 'completed' && (order.has_review
          ? <span className="review-thanks">Thanks — your feedback has been sent to the restaurant.</span>
          : <OrderReviewForm order={order} onSubmit={onReview} />)}
      </article>)}</div> : <p className="customer-history-empty">Your past and current orders will appear here.</p> : <><p className="customer-account-copy">Sign in to find your order status and place future orders faster. New customers can create an account here or securely during checkout.</p><div className="customer-account-tabs"><button type="button" className={mode === 'login' ? 'selected' : ''} onClick={() => setMode('login')}>Sign in</button><button type="button" className={mode === 'register' ? 'selected' : ''} onClick={() => setMode('register')}>Create account</button></div><form className="customer-account-form" onSubmit={onSubmit}>{mode === 'register' && <label>Your name<input name="accountName" required maxLength="100" autoComplete="name" /></label>}<label>Phone number<input name="accountPhone" type="tel" required maxLength="40" autoComplete="tel" /></label><label>Private PIN<input name="accountPin" type="password" inputMode="numeric" pattern="[0-9]{6,12}" minLength="6" maxLength="12" required autoComplete="current-password" /><small>Use the 6–12 digit PIN you set when registering.</small></label><button className="secondary-button full-button" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in and view orders'}</button></form></>}
      {error && <div className="form-error" role="alert">{error}</div>}
    </section>
  )
}

function OrderReviewForm({ order, onSubmit }) {
  const products = [...new Map(order.items.filter((item) => item.id).map((item) => [item.id, item])).values()]
  const [serviceRating, setServiceRating] = useState(5)
  const [productRatings, setProductRatings] = useState(() => Object.fromEntries(products.map((item) => [item.id, 5])))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit(order, {
        serviceRating,
        note,
        productRatings: products.map((item) => ({ productId: item.id, rating: productRatings[item.id] })),
      })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="customer-review-form" onSubmit={submit}>
      <strong>How was your order?</strong>
      <RatingInput label="Restaurant service" value={serviceRating} onChange={setServiceRating} />
      {products.map((item) => <RatingInput key={item.id} label={item.name} value={productRatings[item.id]} onChange={(rating) => setProductRatings((current) => ({ ...current, [item.id]: rating }))} />)}
      <label>Note or advice (optional)<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength="1000" rows="2" /></label>
      {error && <span className="form-error" role="alert">{error}</span>}
      <button className="secondary-button full-button" disabled={busy}>{busy ? 'Sending feedback…' : 'Send private feedback'}</button>
      <small>Your ratings and note are visible only to the restaurant owner and platform administrator.</small>
    </form>
  )
}

function RatingInput({ label, value, onChange }) {
  return (
    <div className="customer-rating-input">
      <span>{label}</span>
      <div role="group" aria-label={`${label} rating`}>
        {[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" className={rating <= value ? 'selected' : ''} aria-label={`${rating} out of 5`} aria-pressed={rating === value} onClick={() => onChange(rating)}>★</button>)}
      </div>
    </div>
  )
}

function getVisitorId(slug) {
  if (visitorIds.has(slug)) return visitorIds.get(slug)
  const key = `foodwell-live-visitor:${slug}`
  let visitorId
  try {
    visitorId = window.sessionStorage.getItem(key)
  } catch (error) {
    console.warn('Session storage is unavailable for live visitor tracking:', error)
  }
  if (!visitorId || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(visitorId)) {
    visitorId = window.crypto.randomUUID()
    try {
      window.sessionStorage.setItem(key, visitorId)
    } catch (error) {
      console.warn('Unable to persist the live visitor id for this tab:', error)
    }
  }
  visitorIds.set(slug, visitorId)
  return visitorId
}

function PublicImage({ path }) {
  return <div className={`public-product-image ${path ? '' : 'empty-image'}`}>
    <UtensilsCrossed className="product-image-fallback" size={25} />
    {path && <img src={path} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />}
  </div>
}
