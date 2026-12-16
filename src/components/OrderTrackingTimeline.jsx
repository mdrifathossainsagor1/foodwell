import { Check, ChefHat, CircleCheck, CircleX, PackageCheck, ShoppingBag } from 'lucide-react'

const stages = [
  { status: 'pending', label: 'Received', icon: ShoppingBag },
  { status: 'confirmed', label: 'Confirmed', icon: Check },
  { status: 'preparing', label: 'Preparing', icon: ChefHat },
  { status: 'ready', label: 'Ready', icon: PackageCheck },
  { status: 'completed', label: 'Completed', icon: CircleCheck },
]

const statusIndex = {
  pending: 0,
  confirmed: 1,
  preparing: 2,
  ready: 3,
  completed: 4,
  cancelled: -1,
}

export default function OrderTrackingTimeline({ order, now = 0, compact = false }) {
  const currentIndex = statusIndex[order.status] ?? 0
  const cancelled = order.status === 'cancelled'
  const estimatedTime = order.estimated_ready_at ? new Date(order.estimated_ready_at).getTime() : 0
  const remaining = estimatedTime && now ? Math.max(0, Math.ceil((estimatedTime - now) / 1000)) : 0
  const countdown = estimatedTime && now
    ? remaining > 0
      ? [Math.floor(remaining / 3600), Math.floor((remaining % 3600) / 60), remaining % 60].map((part) => String(part).padStart(2, '0')).join(':')
      : 'Ready time reached'
    : ''

  if (cancelled) {
    return (
      <div className={`order-tracking cancelled${compact ? ' is-compact' : ''}`} role="status">
        <div className="order-tracking-cancelled"><CircleX size={18} /><div><strong>Order cancelled</strong><span>This order is no longer being prepared.</span></div></div>
      </div>
    )
  }

  return (
    <div className={`order-tracking${compact ? ' is-compact' : ''}`} aria-label={`Order status: ${stages[currentIndex]?.label || order.status}`}>
      <div className="order-tracking-status">
        <div>
          <span>LIVE ORDER STATUS</span>
          <strong>{stages[currentIndex]?.label || order.status}</strong>
        </div>
        {currentIndex < 4 && <span className="order-tracking-live"><i /> Live</span>}
      </div>
      {countdown && order.status === 'preparing' && (
        <div className="order-tracking-countdown">
          <span>Estimated ready in</span>
          <strong>{countdown}</strong>
        </div>
      )}
      <div className="order-tracking-timeline">
        {stages.map((stage, index) => {
          const Icon = stage.icon
          const complete = index < currentIndex
          const active = index === currentIndex
          return (
            <div className={`order-tracking-step${complete ? ' is-complete' : ''}${active ? ' is-active' : ''}`} key={stage.status}>
              <span className="order-tracking-line" aria-hidden="true" />
              <span className="order-tracking-node" aria-hidden="true">{complete ? <Check size={13} /> : <Icon size={15} />}</span>
              <span className="order-tracking-label">{stage.label}</span>
            </div>
          )
        })}
      </div>
      {!compact && order.status === 'ready' && <p className="order-tracking-ready">Your order is ready. {order.fulfillment_type === 'delivery' ? 'It is now ready for delivery.' : 'Please come and collect it.'}</p>}
      {order.active_orders_ahead != null && currentIndex < 4 && (
        <p className="order-tracking-queue">{Number(order.active_orders_ahead) > 0 ? `${order.active_orders_ahead} active ${Number(order.active_orders_ahead) === 1 ? 'order' : 'orders'} ahead of yours` : 'You are next in the queue'}</p>
      )}
    </div>
  )
}
