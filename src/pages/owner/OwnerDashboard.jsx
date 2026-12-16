import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { getLocale } from '../../i18n'
import OwnerOrders from './OwnerOrders'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export default function OwnerDashboard({ overview, orders, setSection }) {
  const { restaurant, summary } = overview
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(interval)
  }, [])
  const sales = orders.filter((order) => order.payment_status === 'paid' && order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total, 0)
  const dailySales = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (6 - index))
    const nextDate = new Date(date)
    nextDate.setDate(nextDate.getDate() + 1)
    const dayOrders = orders.filter((order) => {
      const createdAt = new Date(order.created_at).getTime()
      return createdAt >= date.getTime() && createdAt < nextDate.getTime()
    })
    const revenue = dayOrders
      .filter((order) => order.payment_status === 'paid' && order.status !== 'cancelled')
      .reduce((sum, order) => sum + Number(order.total || 0), 0)
    return {
      label: date.toLocaleDateString(getLocale(), { weekday: 'short' }),
      date: date.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' }),
      revenue,
      orderCount: dayOrders.length,
    }
  })
  const maxDailySales = Math.max(1, ...dailySales.map((day) => day.revenue))
  const statusList = [
    ['pending', 'Pending'],
    ['confirmed', 'Confirmed'],
    ['preparing', 'Preparing'],
    ['ready', 'Ready'],
    ['completed', 'Completed'],
    ['cancelled', 'Cancelled'],
  ].map(([status, label]) => ({
    status,
    label,
    count: orders.filter((order) => order.status === status).length,
  })).filter((item) => item.count > 0)
  const maxStatusCount = Math.max(1, ...statusList.map((item) => item.count))
  const channelStats = [
    { label: 'Online store', count: orders.filter((order) => order.source === 'store').length },
    { label: 'POS counter', count: orders.filter((order) => order.source !== 'store').length },
  ]
  const maxChannelCount = Math.max(1, ...channelStats.map((item) => item.count))
  const currentDay = overview.analytics?.usageDay || new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(now))
  const liveOrder = orders
    .filter((order) => order.order_day === currentDay
      && !['completed', 'cancelled'].includes(order.status)
      && (!order.scheduled_at || new Date(order.scheduled_at).getTime() <= now))
    .sort((first, second) => Number(first.daily_serial ?? first.order_number) - Number(second.daily_serial ?? second.order_number))[0]
  const liveOrderStatus = liveOrder
    ? ({ pending: 'Awaiting confirmation', confirmed: 'Next to prepare', preparing: 'Now preparing', ready: 'Ready for pickup or delivery' }[liveOrder.status] || liveOrder.status)
    : ''
  const expiry = restaurant.subscription_expires_at ? new Date(restaurant.subscription_expires_at).getTime() : 0
  const daysUntilExpiry = expiry ? Math.ceil((expiry - now) / (24 * 60 * 60 * 1000)) : null
  const expirySoon = restaurant.subscription_status === 'active' && daysUntilExpiry !== null && daysUntilExpiry >= 0 && daysUntilExpiry <= 5
  return (
    <section className="owner-page">
      {expirySoon && <div className="notice-banner warning subscription-expiry-notice"><strong>Renew before {displayDate(restaurant.subscription_expires_at)}</strong><span>{daysUntilExpiry === 0 ? 'Your subscription expires today.' : `Your subscription expires in ${daysUntilExpiry} day${daysUntilExpiry === 1 ? '' : 's'}.`} Renew now to keep your store open and accepting orders.</span><button className="text-button" onClick={() => setSection('subscription')}>Renew subscription <ArrowUpRight size={14} /></button></div>}
      {restaurant.subscription_status !== 'active' && <div className="notice-banner warning">Your store is not public yet. Choose a monthly plan and request admin approval to start accepting customer orders.<button className="text-button" onClick={() => setSection('subscription')}>View plans <ArrowUpRight size={14} /></button></div>}
      <section className={`dashboard-live-serial${liveOrder?.status === 'ready' ? ' is-ready' : ''}`} aria-label="Live order serial">
        <div className="dashboard-live-serial-copy">
          <span><i /> LIVE SERIAL · TODAY’S QUEUE</span>
          <h2>{liveOrder?.status === 'ready' ? 'Order ready' : liveOrder?.status === 'preparing' ? 'Now preparing' : 'Next order'}</h2>
          <p>{liveOrder ? `${liveOrderStatus}${liveOrder.customer_name ? ` · ${liveOrder.customer_name}` : ''}` : 'No active orders in today’s queue'}</p>
        </div>
        <strong className="dashboard-live-serial-number">{liveOrder ? `#${liveOrder.daily_serial ?? liveOrder.order_number}` : '—'}</strong>
      </section>
      <div className="stats-grid">
        <Stat label="Recorded sales" value={money(sales)} note="Paid orders, excluding cancellations" />
        <Stat label="All orders" value={summary.order_count} note={`${summary.pending_orders} awaiting a response`} />
        <Stat label="Menu products" value={overview.menuCount} note="Across all menu categories" />
        <Stat label="Subscription" value={restaurant.subscription_status} note={restaurant.subscription_expires_at ? `Until ${displayDate(restaurant.subscription_expires_at)}` : 'Awaiting platform admin approval'} />
      </div>
      <div className="traffic-grid">
        <TrafficStat label="Orders today" value={overview.analytics?.ordersToday || 0} note={overview.analytics?.usageDay || 'Bangladesh time'} />
        <TrafficStat label="Daily order quota" value={overview.analytics?.dailyOrderLimit ? overview.analytics.dailyOrderLimit.toLocaleString(getLocale()) : 'Unlimited'} note={overview.analytics?.orderLimitReached ? 'Daily capacity reached; online orders paused' : 'Customer visits remain unlimited'} limited={overview.analytics?.orderLimitReached} />
        <TrafficStat label="Live visitors" value={overview.analytics?.liveVisitors || 0} note="Visitors active in the last minute" />
      </div>
      <div className="dashboard-graphs">
        <article className="dashboard-graph dashboard-sales-graph">
          <div className="dashboard-graph-heading">
            <div><span>SALES OVERVIEW</span><h2>Last 7 days</h2></div>
            <strong>{money(dailySales.reduce((sum, day) => sum + day.revenue, 0))}</strong>
          </div>
          <div className="dashboard-bar-chart" role="img" aria-label="Sales collected during the last seven days">
            {dailySales.map((day) => (
              <div className="dashboard-bar-column" key={`${day.label}-${day.date}`} title={`${day.date}: ${money(day.revenue)} · ${day.orderCount} orders`}>
                <div className="dashboard-bar-track">
                  <span style={{ height: `${day.revenue ? Math.max(8, (day.revenue / maxDailySales) * 100) : 3}%` }} />
                </div>
                <b>{day.label}</b>
                <small>{day.orderCount}</small>
              </div>
            ))}
          </div>
        </article>
        <article className="dashboard-graph">
          <div className="dashboard-graph-heading">
            <div><span>ORDER STATUS</span><h2>Current queue</h2></div>
            <strong>{summary.order_count}</strong>
          </div>
          <div className="dashboard-status-bars">
            {statusList.length ? statusList.map((item) => (
              <div className={`dashboard-status-row status-${item.status}`} key={item.status}>
                <div><span>{item.label}</span><strong>{item.count}</strong></div>
                <div className="dashboard-status-track"><span style={{ width: `${Math.max(5, (item.count / maxStatusCount) * 100)}%` }} /></div>
              </div>
            )) : <p className="dashboard-graph-empty">No orders yet.</p>}
          </div>
        </article>
        <article className="dashboard-graph dashboard-channel-graph">
          <div className="dashboard-graph-heading">
            <div><span>SALES CHANNEL</span><h2>Order sources</h2></div>
          </div>
          <div className="dashboard-channel-bars">
            {channelStats.map((item) => (
              <div className="dashboard-channel-row" key={item.label}>
                <div><span>{item.label}</span><strong>{item.count}</strong></div>
                <div className="dashboard-channel-track"><span style={{ width: `${item.count ? Math.max(5, (item.count / maxChannelCount) * 100) : 0}%` }} /></div>
              </div>
            ))}
          </div>
        </article>
      </div>
      <div className="section-heading"><div><h2>Latest orders</h2><p>Customer requests and counter sales</p></div><button className="secondary-button" onClick={() => setSection('orders')}>Manage orders</button></div>
      <OwnerOrders orders={orders.slice(0, 5)} compact />
    </section>
  )
}

function Stat({ label, value, note }) {
  return <article className="stat-card"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

function TrafficStat({ label, value, note, limited = false }) {
  return <article className={`traffic-stat${limited ? ' is-limited' : ''}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

