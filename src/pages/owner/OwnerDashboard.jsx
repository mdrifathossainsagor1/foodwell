import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { getLocale } from '../../i18n'
import OwnerOrders from './OwnerOrders'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export default function OwnerDashboard({ overview, orders, setSection }) {
  const { restaurant, summary } = overview
  const [now] = useState(() => Date.now())
  const sales = orders.filter((order) => order.payment_status === 'paid' && order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total, 0)
  const expiry = restaurant.subscription_expires_at ? new Date(restaurant.subscription_expires_at).getTime() : 0
  const daysUntilExpiry = expiry ? Math.ceil((expiry - now) / (24 * 60 * 60 * 1000)) : null
  const expirySoon = restaurant.subscription_status === 'active' && daysUntilExpiry !== null && daysUntilExpiry >= 0 && daysUntilExpiry <= 5
  return (
    <section className="owner-page">
      {expirySoon && <div className="notice-banner warning subscription-expiry-notice"><strong>Renew before {displayDate(restaurant.subscription_expires_at)}</strong><span>{daysUntilExpiry === 0 ? 'Your subscription expires today.' : `Your subscription expires in ${daysUntilExpiry} day${daysUntilExpiry === 1 ? '' : 's'}.`} Renew now to keep your store open and accepting orders.</span><button className="text-button" onClick={() => setSection('subscription')}>Renew subscription <ArrowUpRight size={14} /></button></div>}
      {restaurant.subscription_status !== 'active' && <div className="notice-banner warning">Your store is not public yet. Choose a monthly plan and request admin approval to start accepting customer orders.<button className="text-button" onClick={() => setSection('subscription')}>View plans <ArrowUpRight size={14} /></button></div>}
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

