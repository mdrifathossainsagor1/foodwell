import { useMemo, useState } from 'react'
import { ArrowLeft, Minus, Plus, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { demoRequest, getDemoStoreData } from '../demoApi'
import OwnerApp from './OwnerApp'

const money = (amount) => `৳${Number(amount || 0).toLocaleString('en-BD')}`

export function DemoWorkspace() {
  const navigate = useNavigate()
  return <OwnerApp
    request={demoRequest}
    user={{ name: 'Demo Store Owner', role: 'owner' }}
    onLogout={() => navigate('/for-store-owners')}
    isDemo
  />
}

export function DemoStorefront() {
  const { restaurant, menu } = getDemoStoreData()
  const [cart, setCart] = useState([])
  const [receipt, setReceipt] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [fulfillmentType, setFulfillmentType] = useState('pickup')
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const total = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart])
  const addItem = (item) => {
    setReceipt(false)
    setCart((current) => {
      const existing = current.find((entry) => entry.id === item.id)
      return existing
        ? current.map((entry) => entry.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry)
        : [...current, { ...item, quantity: 1 }]
    })
  }
  const updateQuantity = (itemId, difference) => setCart((current) => current
    .map((item) => item.id === itemId ? { ...item, quantity: item.quantity + difference } : item)
    .filter((item) => item.quantity > 0))
  const placeOrder = async () => {
    setCheckoutBusy(true)
    setCheckoutError('')
    try {
      await demoRequest('/api/demo/store/orders', {
        method: 'POST',
        body: { customerName: 'Demo customer', fulfillmentType, items: cart.map((item) => ({ id: item.id, quantity: item.quantity })) },
      })
      setReceipt(true)
    } catch (error) {
      setCheckoutError(error.message)
    } finally {
      setCheckoutBusy(false)
    }
  }

  return (
    <main className="demo-store-page">
      <header className="demo-store-topbar">
        <Link className="secondary-button" to="/demo"><ArrowLeft size={15} /> Owner dashboard</Link>
        <span className="demo-store-label">CUSTOMER STORE PREVIEW · DEMO ONLY</span>
      </header>
      <section className="demo-store-hero">
        <span className="eyebrow">FOODWELL ONLINE STORE</span>
        <h1>{restaurant.name}</h1>
        <p>{restaurant.description}</p>
        <span className="demo-store-open"><i /> Open · Pickup and delivery</span>
      </section>
      <div className="demo-store-content">
        <section>
          <div className="section-heading"><div><span className="eyebrow">TODAY'S MENU</span><h2>Fresh from our kitchen</h2><p>{restaurant.promotion_text}</p></div></div>
          <div className="demo-store-menu">
            {menu.map((item) => (
              <article className="demo-store-item" key={item.id}>
                <span className="demo-store-item-icon"><UtensilsCrossed size={20} /></span>
                <div><small>{item.category}</small><h3>{item.name}</h3><p>{item.description}</p><strong>{money(item.price)}</strong></div>
                <button className="primary-button" onClick={() => addItem(item)}><Plus size={15} /> Add</button>
              </article>
            ))}
          </div>
        </section>
        <aside className="demo-store-cart">
          <div className="section-heading"><div><span className="eyebrow">YOUR ORDER</span><h2><ShoppingBag size={18} /> Basket</h2></div></div>
          {receipt ? <div className="demo-store-receipt" role="status"><strong>Demo order placed!</strong><p>Your sample order is confirmed. No real order or payment was submitted.</p><button className="secondary-button" onClick={() => { setReceipt(false); setCart([]) }}>Start another order</button></div> : <>
            <div className="demo-store-cart-items">
              {cart.map((item) => <div className="demo-store-cart-item" key={item.id}><span>{item.name}<small>{money(item.price)} each</small></span><div><button aria-label={`Remove one ${item.name}`} onClick={() => updateQuantity(item.id, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button aria-label={`Add one ${item.name}`} onClick={() => updateQuantity(item.id, 1)}><Plus size={13} /></button></div><strong>{money(item.price * item.quantity)}</strong></div>)}
              {!cart.length && <p className="empty-cart">Add a dish to preview the checkout experience.</p>}
            </div>
            <div className="demo-store-total"><span>Subtotal</span><strong>{money(total)}</strong><span>Estimated tax</span><strong>{money(Math.round(total * Number(restaurant.tax_rate || 0) / 100))}</strong><b>Total</b><b>{money(total + Math.round(total * Number(restaurant.tax_rate || 0) / 100))}</b></div>
            <label className="demo-store-fulfillment">Order type<select value={fulfillmentType} onChange={(event) => setFulfillmentType(event.target.value)}><option value="pickup">Pickup</option><option value="delivery">Delivery</option></select></label>
            {checkoutError && <p className="form-error" role="alert">{checkoutError}</p>}
            <button className="primary-button full-button" disabled={!cart.length || checkoutBusy} onClick={placeOrder}>{checkoutBusy ? 'Placing demo order…' : 'Place demo order'}</button>
            <small className="demo-store-disclaimer">Checkout is simulated. No customer data or payment is collected.</small>
          </>}
        </aside>
      </div>
      <footer className="demo-store-footer">FoodWell · Interactive demo storefront</footer>
    </main>
  )
}
