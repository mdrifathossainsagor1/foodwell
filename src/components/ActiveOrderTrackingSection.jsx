import { Link } from 'react-router-dom'
import { MapPin, UtensilsCrossed } from 'lucide-react'
import OrderTrackingTimeline from './OrderTrackingTimeline'

export default function ActiveOrderTrackingSection({ orders, now }) {
  const activeOrders = orders.filter((order) => !['completed', 'cancelled'].includes(order.status))
  if (!activeOrders.length) return null

  return (
    <section className="active-order-tracking" aria-label="Orders in progress">
      <div className="active-order-tracking-heading">
        <div>
          <span>YOUR ORDERS · LIVE TRACKING</span>
          <h2>Orders in progress</h2>
        </div>
        <strong>{activeOrders.length}</strong>
      </div>
      <div className="active-order-tracking-list">
        {activeOrders.map((order) => (
          <article className="active-order-tracking-card" key={order.id}>
            <div className="active-order-tracking-store">
              <span><UtensilsCrossed size={17} /></span>
              <div>
                <Link to={`/store/${order.restaurant_slug}`}><strong>{order.restaurant_name}</strong></Link>
                <small><MapPin size={12} />{[order.branch_name, order.restaurant_address, order.district, order.division].filter(Boolean).join(' · ') || 'Restaurant order'}</small>
              </div>
              <b>Serial #{order.daily_serial ?? order.order_number}</b>
            </div>
            <OrderTrackingTimeline order={order} now={now} />
          </article>
        ))}
      </div>
    </section>
  )
}
