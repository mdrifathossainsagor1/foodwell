import { useState } from 'react'
import { ClipboardList, ExternalLink } from 'lucide-react'
import { getLocale } from '../../i18n'

// Intl formatters are slow to create, so each one is built once per language and reused.
const formatterCache = new Map()
const formatter = (key, options) => {
  const locale = getLocale()
  const cacheKey = `${locale}|${key}`
  if (!formatterCache.has(cacheKey)) formatterCache.set(cacheKey, new Intl.DateTimeFormat(locale, options))
  return formatterCache.get(cacheKey)
}
const moneyFormatter = () => {
  const locale = getLocale()
  const cacheKey = `${locale}|money`
  if (!formatterCache.has(cacheKey)) formatterCache.set(cacheKey, new Intl.NumberFormat(locale))
  return formatterCache.get(cacheKey)
}

const money = (amount) => `৳${moneyFormatter().format(Number(amount || 0))}`
const displayDate = (date) => date ? formatter('date', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date)) : '—'
const displayDhakaTime = (date) => date ? formatter('dhaka-time', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }).format(new Date(date)) : '—'
const displayScheduledTime = (date) => date ? formatter('scheduled', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(date)) : ''
const statusLabels = {
  pending: 'New request', confirmed: 'Confirmed', preparing: 'Preparing',
  ready: 'Ready for pickup', completed: 'Completed', cancelled: 'Cancelled',
}
const PAGE_SIZE = 30

const orderStyles = `
.owner-order-list{display:grid;gap:14px}
.owner-order-list .owner-order-card{position:relative;overflow:hidden;padding:18px 20px 18px 24px;border:1px solid #e5ebe6;border-radius:16px;background:#fff;box-shadow:0 1px 2px rgba(14,58,39,.04),0 12px 28px -18px rgba(14,58,39,.16);content-visibility:auto;contain-intrinsic-size:auto 230px}
.owner-order-card::before{content:"";position:absolute;inset:0 auto 0 0;width:5px;background:#c9d3cb}
.owner-order-card.is-pending::before{background:#f2b24c}
.owner-order-card.is-confirmed::before{background:#5b9bc2}
.owner-order-card.is-preparing::before{background:#e48a3a}
.owner-order-card.is-ready::before{background:#3f7fd1}
.owner-order-card.is-completed::before{background:#15744a}
.owner-order-card.is-cancelled::before{background:#cf5a51}

.owner-order-list .owner-order-head{align-items:flex-start;gap:12px}
.owner-order-list .owner-order-head>div{flex-wrap:wrap;gap:8px 12px}
.owner-order-list .owner-order-head strong{font-size:17px;font-weight:800;letter-spacing:-.01em;color:#14261c}
.owner-order-list .owner-order-head>b{font-size:20px;font-weight:800;color:#0e3a27;letter-spacing:-.01em}
.owner-order-list .status-chip{padding:5px 11px;font-size:12px;font-weight:700;background:#fff4e1;color:#93651f}
.owner-order-list .status-chip.confirmed{background:#eaf3f9;color:#3b6f8c}
.owner-order-list .status-chip.preparing{background:#fdf0e1;color:#a5601f}
.owner-order-list .status-chip.ready{background:#e9f1fc;color:#2f64ad}
.owner-order-list .status-chip.completed{background:#e8f4ed;color:#15744a}
.owner-order-list .status-chip.cancelled{background:#fdecea;color:#b4372b}

.owner-order-list .owner-order-customer{display:flex;flex-wrap:wrap;gap:6px 26px;margin:14px 0 6px;grid-template-columns:none}
.owner-order-list .owner-order-customer>div{display:flex;flex-direction:row;align-items:baseline;gap:8px;padding:0;border:0;background:none}
.owner-order-list .owner-order-customer small{font-size:12px;font-weight:600;letter-spacing:0;color:#7b887f}
.owner-order-list .owner-order-customer strong{font-size:14.5px;font-weight:700}
.owner-order-list .owner-order-customer a{font-size:14.5px;font-weight:700;color:#15744a}
.owner-order-list .owner-order-customer span{font-size:13px;font-weight:500;color:#4e5d53}

.owner-order-list .owner-order-scheduled{margin:10px 0;padding:10px 14px;border-radius:12px;font-size:13px}
.owner-order-list .owner-order-scheduled span{font-size:13px}
.owner-order-list .owner-order-meta{margin:6px 0 0;font-size:12.5px;color:#7b887f}
.owner-order-list .owner-order-address{margin:12px 0;padding:12px 14px;border-radius:12px;font-size:13px}

.owner-order-list .owner-order-items{display:grid;gap:9px;margin:14px 0 10px;padding:14px 16px;border:0;border-radius:12px;background:#f5f8f5}
.owner-order-list .owner-order-items small{font-size:12px;font-weight:600;letter-spacing:0;color:#7b887f}
.order-item-list{display:flex;flex-wrap:wrap;gap:7px}
.order-item-pill{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border:1px solid #e1e9e2;border-radius:999px;background:#fff;color:#22382b;font-size:13.5px;font-weight:600}
.order-item-pill b{color:#15744a;font-weight:800}

.owner-order-list .order-preparation-estimate{margin-top:10px;gap:4px 16px;font-size:12.5px;color:#6a776e}
.owner-order-list .order-payment-proof{margin-top:12px;padding:13px 14px;border-radius:12px;font-size:13px}
.owner-order-list .order-payment-proof>strong{font-size:14px}
.owner-order-list .order-payment-proof small{font-size:12px}

.owner-order-list .owner-order-controls{margin-top:16px;padding-top:16px;border-top:1px solid #eef2ee;align-items:flex-end;gap:12px}
.owner-order-list .owner-order-controls label{font-size:12px;font-weight:600;color:#6a776e}
.owner-order-list .owner-order-controls select{min-height:38px;padding:0 10px;border-radius:10px;font-size:13px}
.owner-order-list .order-payment-method{font-size:12.5px}
.owner-order-list .order-status-actions{margin-left:auto;gap:8px}
.owner-order-list .order-status-actions .primary-button{min-height:38px;padding:0 16px;border-radius:10px;font-size:13px}
.owner-order-list .order-status-actions .text-danger{min-height:38px;padding:0 14px;border:1px solid #f0d7d4;border-radius:10px;background:#fff8f7;font-size:13px;font-weight:700}

.owner-orders-more{width:100%;min-height:44px}
.owner-order-empty{padding:48px 24px;border-radius:16px;gap:6px}
.owner-order-empty>svg{margin:0 auto 6px;color:#9ab8a5}
.owner-order-empty strong{font-size:15px}

@media (max-width:650px){
  .owner-order-list .owner-order-card{padding:16px 16px 16px 20px}
  .owner-order-list .owner-order-head>b{font-size:18px}
  .owner-order-list .owner-order-customer{flex-direction:column;gap:6px}
  .owner-order-list .owner-order-controls{flex-direction:column;align-items:stretch}
  .owner-order-list .owner-order-controls label,.owner-order-list .owner-order-controls select{width:100%}
  .owner-order-list .order-status-actions{width:100%;margin-left:0}
  .owner-order-list .order-status-actions button{flex:1 1 auto;min-height:44px}
}
`

function OrderCard({ order, onChange, compact }) {
  const status = order.status
  return (
    <article className={`owner-order-card is-${status}`}>
      <div className="owner-order-head">
        <div>
          <strong>Order serial #{order.daily_serial ?? order.order_number}</strong>
          <span className={`status-chip ${status}`}>{statusLabels[status] || status}</span>
        </div>
        <b>{money(order.total)}</b>
      </div>

      <div className="owner-order-customer">
        <div><small>Customer</small><strong>{order.customer_name || 'Customer'}</strong></div>
        <div><small>Phone</small><a href={`tel:${order.customer_phone || ''}`}>{order.customer_phone || 'No phone'}</a></div>
        <div><small>Placed</small><span>{displayDate(order.created_at)}</span></div>
      </div>

      {order.scheduled_at && <div className="owner-order-scheduled"><strong>Scheduled order</strong><span>{displayScheduledTime(order.scheduled_at)} · Bangladesh time</span></div>}
      <div className="owner-order-meta"><span>{order.branch_name ? `Branch: ${order.branch_name}` : 'Main branch'}{order.table_number ? ` · Table ${order.table_number}` : ''}{order.seat_numbers?.length ? ` · Seats ${order.seat_numbers.join(', ')}` : ''}</span></div>
      {order.fulfillment_type === 'delivery' && <div className="owner-order-address"><strong>Delivery address</strong><span>{order.delivery_address || 'No delivery address provided'}</span>{order.delivery_address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.delivery_address)}`} target="_blank" rel="noreferrer">Open in Maps <ExternalLink size={13} /></a>}</div>}

      <div className="owner-order-items">
        <small>Order items</small>
        <div className="order-item-list">
          {order.items.map((item, index) => <span className="order-item-pill" key={`${item.item_name}-${index}`}>{item.item_name} <b>×{item.quantity}</b></span>)}
        </div>
      </div>

      <div className="order-preparation-estimate"><span>Prep estimate: about {order.preparation_time_minutes || 20} min</span>{order.estimated_ready_at && <span>Expected ready around {displayDhakaTime(order.estimated_ready_at)} · Bangladesh time</span>}</div>
      {order.requires_prepayment ? <div className="order-payment-proof"><strong>Customer payment · {order.payment_method || 'MFS'}</strong><span>Transaction ID: {order.payment_reference || 'Not provided'}</span><span>Sender: {order.payment_sender_number || '—'} · Received at: {order.payment_receiver_number || '—'}</span><small>Verify the transfer against your MFS account before confirming the order.</small></div> : null}

      {!compact && <div className="owner-order-controls">
        <label>Payment<select value={order.payment_status} onChange={(event) => onChange(order, { paymentStatus: event.target.value, paymentMethod: event.target.value === 'paid' ? (order.payment_method || 'Cash') : order.payment_method })}><option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select></label>
        {order.payment_method && <span className="order-payment-method">{order.payment_method}</span>}
        <div className="order-status-actions">
          {status === 'pending' && <button className="primary-button small-button" onClick={() => onChange(order, order.requires_prepayment && order.payment_status !== 'paid'
            ? { status: 'confirmed', paymentStatus: 'paid' }
            : { status: 'confirmed' })}>{order.requires_prepayment && order.payment_status !== 'paid' ? 'Verify payment & confirm' : 'Confirm order'}</button>}
          {status === 'confirmed' && <button className="primary-button small-button" onClick={() => onChange(order, { status: 'preparing' })}>Start preparing</button>}
          {status === 'preparing' && <button className="primary-button small-button" onClick={() => onChange(order, { status: 'ready' })}>Mark ready</button>}
          {status === 'ready' && <button className="primary-button small-button" onClick={() => onChange(order, { status: 'completed' })}>Complete order</button>}
          {!['completed', 'cancelled'].includes(status) && <button className="text-danger" onClick={() => onChange(order, { status: 'cancelled' })}>Cancel order</button>}
        </div>
      </div>}
    </article>
  )
}

export default function OwnerOrders({ orders, onChange, compact = false }) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  if (!orders.length) {
    return (
      <div className="empty-state owner-order-empty">
        <style>{orderStyles}</style>
        <ClipboardList size={28} />
        <strong>No orders yet</strong>
        <span>Customer orders from your public store appear here.</span>
      </div>
    )
  }
  // Only the first 30 orders are drawn; the rest load on request, so long histories stay fast.
  const visibleOrders = compact ? orders : orders.slice(0, visibleCount)
  return (
    <>
      <style>{orderStyles}</style>
      <div className="owner-order-list">
        {visibleOrders.map((order) => <OrderCard key={order.id} order={order} onChange={onChange} compact={compact} />)}
        {!compact && orders.length > visibleCount && (
          <button className="secondary-button owner-orders-more" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
            Show more orders ({orders.length - visibleCount} left)
          </button>
        )}
      </div>
    </>
  )
}