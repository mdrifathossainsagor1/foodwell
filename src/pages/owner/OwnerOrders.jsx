import { ExternalLink } from 'lucide-react'
import { getLocale } from '../../i18n'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const displayDhakaTime = (date) => date ? new Date(date).toLocaleTimeString(getLocale(), { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }) : '—'
const displayScheduledTime = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }) : ''
const statusLabels = {
  pending: 'New request', confirmed: 'Confirmed', preparing: 'Preparing',
  ready: 'Ready for pickup', completed: 'Completed', cancelled: 'Cancelled',
}

export default function OwnerOrders({ orders, onChange, compact = false }) {
  if (!orders.length) return <div className="empty-state"><strong>No orders yet</strong><span>Customer orders from your public store appear here.</span></div>
  return (
    <div className="owner-order-list">
      {orders.map((order) => (
        <article className="owner-order-card" key={order.id}>
          <div className="owner-order-head"><div><strong>Order serial #{order.daily_serial ?? order.order_number}</strong><span className={`status-chip ${order.status}`}>{statusLabels[order.status] || order.status}</span></div><b>{money(order.total)}</b></div>
          <div className="owner-order-customer">
            <div><small>CUSTOMER</small><strong>{order.customer_name || 'Customer'}</strong></div>
            <div><small>PHONE</small><a href={`tel:${order.customer_phone || ''}`}>{order.customer_phone || 'No phone'}</a></div>
            <div><small>PLACED</small><span>{displayDate(order.created_at)}</span></div>
          </div>
          {order.scheduled_at && <div className="owner-order-scheduled"><strong>Scheduled order</strong><span>{displayScheduledTime(order.scheduled_at)} · Bangladesh time</span></div>}
          <div className="owner-order-meta"><span>{order.branch_name ? `Branch: ${order.branch_name}` : 'Main branch'}{order.table_number ? ` · Table ${order.table_number}` : ''}{order.seat_numbers?.length ? ` · Seats ${order.seat_numbers.join(', ')}` : ''}</span></div>
          {order.fulfillment_type === 'delivery' && <div className="owner-order-address"><strong>Delivery address</strong><span>{order.delivery_address || 'No delivery address provided'}</span>{order.delivery_address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.delivery_address)}`} target="_blank" rel="noreferrer">Open in Maps <ExternalLink size={13} /></a>}</div>}
          <div className="owner-order-items"><small>ORDER ITEMS</small><strong>{order.items.map((item) => `${item.item_name} × ${item.quantity}`).join(' · ')}</strong></div>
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
