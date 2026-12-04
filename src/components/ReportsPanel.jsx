import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getLocale } from '../i18n'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const dayLabel = (date) => new Date(`${date}T00:00:00`).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' })
const statusLabel = (status) => status.replaceAll('_', ' ')
const statusClass = (status) => `report-status ${status.replaceAll('_', '-')}`

export default function ReportsPanel({ report, loading, platform = false, onFilter, onPage }) {
  const maxDailyRevenue = Math.max(1, ...report.daily.map((day) => day.paid_revenue))
  const { summary, pagination } = report

  return (
    <section className="owner-page reports-page">
      <form className="report-filters" onSubmit={(event) => {
        event.preventDefault()
        const values = new FormData(event.currentTarget)
        onFilter(values.get('startDate'), values.get('endDate'))
      }}>
        <div><strong>Report period</strong><small>All amounts are shown in BDT. Revenue includes paid, non-cancelled orders only.</small></div>
        <label>From<input type="date" name="startDate" defaultValue={report.range.startDate} required /></label>
        <label>To<input type="date" name="endDate" defaultValue={report.range.endDate} required /></label>
        <button className="primary-button" disabled={loading}>Apply dates</button>
      </form>

      <div className={`report-content${loading ? ' is-loading' : ''}`} aria-busy={loading}>
        <div className="stats-grid report-stats">
          <ReportStat label="Collected revenue" value={money(summary.paid_revenue)} note="Paid, excluding cancelled orders" />
          <ReportStat label="Total orders" value={summary.order_count} note={`${summary.customer_orders} online · ${summary.pos_orders} POS`} />
          <ReportStat label="Outstanding" value={money(summary.unpaid_amount)} note="Unpaid order requests, excluding cancellations" />
          <ReportStat label="Average order" value={money(summary.average_order_value)} note={`${summary.completed_orders} completed · ${summary.cancelled_orders} cancelled`} />
        </div>

        <div className="report-financial-strip">
          <span><small>Subtotal (non-cancelled)</small><strong>{money(summary.subtotal)}</strong></span>
          <span><small>Tax recorded</small><strong>{money(summary.tax)}</strong></span>
          <span><small>Order value (non-cancelled)</small><strong>{money(summary.order_value)}</strong></span>
          <span><small>Refunded</small><strong>{money(summary.refunded_amount)}</strong></span>
        </div>

        <div className="report-grid">
          <section className="report-card report-trend-card">
            <div className="report-card-heading"><div><h2>Daily collected revenue</h2><p>{dayLabel(report.range.startDate)} — {dayLabel(report.range.endDate)}</p></div></div>
            {report.daily.length ? (
              <div className="report-chart" role="img" aria-label="Daily collected revenue bar chart">
                {report.daily.map((day) => (
                  <div className="report-chart-day" key={day.date} title={`${day.date}: ${money(day.paid_revenue)} · ${day.order_count} orders`}>
                    <div className="report-chart-track"><span style={{ height: `${Math.max(3, (day.paid_revenue / maxDailyRevenue) * 100)}%` }} /></div>
                    <small>{dayLabel(day.date)}</small>
                  </div>
                ))}
              </div>
            ) : <div className="report-empty">No orders in this date range.</div>}
          </section>

          <section className="report-card">
            <div className="report-card-heading"><div><h2>Order status</h2><p>Order count and total value by status</p></div></div>
            {report.statuses.length ? <div className="report-breakdown">
              {report.statuses.map((item) => <div className="report-breakdown-row" key={item.status}><span className={statusClass(item.status)}>{statusLabel(item.status)}</span><strong>{item.order_count}</strong><small>{money(item.order_value)}</small></div>)}
            </div> : <div className="report-empty">No orders in this date range.</div>}
          </section>

          <section className="report-card">
            <div className="report-card-heading"><div><h2>Sales channel</h2><p>Paid and outstanding order totals</p></div></div>
            {report.sources.length ? <div className="report-breakdown">
              {report.sources.map((item) => <div className="report-channel-row" key={item.source}><strong>{item.source === 'store' ? 'Online store' : 'POS counter'}</strong><span>{item.order_count} orders</span><small>Paid {money(item.paid_revenue)} · Unpaid {money(item.unpaid_amount)}</small></div>)}
            </div> : <div className="report-empty">No orders in this date range.</div>}
          </section>

          <section className="report-card">
            <div className="report-card-heading"><div><h2>Best-selling items</h2><p>Quantity and item value, excluding cancelled orders</p></div></div>
            {report.topItems.length ? <div className="report-table-wrap compact-report-table"><table><thead><tr><th>Item</th>{platform && <th>Restaurant</th>}<th>Qty</th><th>Item value</th></tr></thead><tbody>
              {report.topItems.map((item, index) => <tr key={`${item.restaurant_id}-${item.menu_item_id || item.item_name}-${index}`}><td>{item.item_name}</td>{platform && <td>{item.restaurant_name}</td>}<td>{item.quantity_sold}</td><td>{money(item.item_value)}</td></tr>)}
            </tbody></table></div> : <div className="report-empty">No item sales in this date range.</div>}
          </section>
        </div>

        {platform && <section className="report-card report-restaurant-card">
          <div className="report-card-heading"><div><h2>Restaurant performance</h2><p>Sales, subscriptions and owner contact details for the selected dates</p></div></div>
          {report.restaurants.length ? <div className="report-table-wrap"><table><thead><tr><th>Restaurant / owner</th><th>Subscription</th><th>Orders</th><th>Collected</th><th>Outstanding</th><th>Contact / address</th></tr></thead><tbody>
            {report.restaurants.map((restaurant) => <tr key={restaurant.id}>
              <td><strong>{restaurant.name}</strong><small>{restaurant.owner_name} · {restaurant.owner_email}</small><small><a href={`/store/${restaurant.slug}`} target="_blank" rel="noreferrer">/store/{restaurant.slug}</a></small></td>
              <td><span className={statusClass(restaurant.subscription_status)}>{statusLabel(restaurant.subscription_status)}</span><small>{restaurant.plan_name || 'No plan'} · {restaurant.subscription_expires_at ? displayDate(restaurant.subscription_expires_at) : 'No expiry'}</small></td>
              <td>{restaurant.order_count}</td><td>{money(restaurant.paid_revenue)}</td><td>{money(restaurant.unpaid_amount)}</td>
              <td>{restaurant.phone || '—'}<small>{restaurant.address || 'No address'}</small></td>
            </tr>)}
          </tbody></table></div> : <div className="report-empty">No restaurant accounts to report.</div>}
        </section>}

        <section className="report-card report-orders-card">
          <div className="report-card-heading"><div><h2>Detailed order report</h2><p>{pagination.totalOrders} orders · page {pagination.page} of {Math.max(1, pagination.totalPages)} · 50 per page</p></div>
            <span className="report-page-controls">
              <button type="button" className="secondary-button small-button" disabled={loading || pagination.page <= 1} onClick={() => onPage(pagination.page - 1)} aria-label="Previous report page"><ChevronLeft size={15} /> Previous</button>
              <button type="button" className="secondary-button small-button" disabled={loading || pagination.page >= pagination.totalPages} onClick={() => onPage(pagination.page + 1)} aria-label="Next report page">Next <ChevronRight size={15} /></button>
            </span>
          </div>
          {report.orders.length ? <div className="report-table-wrap"><table><thead><tr><th>Order / time</th>{platform && <th>Restaurant</th>}<th>Customer / fulfillment</th><th>Items</th><th>Channel</th><th>Status / payment</th><th>Subtotal / tax</th><th>Total</th></tr></thead><tbody>
            {report.orders.map((order) => <tr key={order.id}>
              <td><strong>Serial #{order.daily_serial ?? order.order_number}</strong><small>{displayDate(order.created_at)}</small></td>
              {platform && <td>{order.restaurant_name}</td>}
              <td><strong>{order.customer_name || 'Customer'}</strong><small>{order.customer_phone || 'No phone'}</small><small>{order.fulfillment_type}{order.delivery_address ? ` · ${order.delivery_address}` : ''}</small></td>
              <td>{order.items.map((item) => `${item.item_name} × ${item.quantity}`).join(', ') || '—'}</td>
              <td>{order.source === 'store' ? 'Online store' : 'POS counter'}</td>
              <td><span className={statusClass(order.status)}>{statusLabel(order.status)}</span><small>{statusLabel(order.payment_status)}{order.payment_method ? ` · ${order.payment_method}` : ''}</small></td>
              <td>{money(order.subtotal)}<small>Tax {money(order.tax)}</small></td>
              <td><strong>{money(order.total)}</strong></td>
            </tr>)}
          </tbody></table></div> : <div className="report-empty">No orders in this date range.</div>}
        </section>
      </div>
      <div className="report-footnote">Report totals include the complete selected period; detailed order rows are paginated.</div>
    </section>
  )
}

function ReportStat({ label, value, note }) {
  return <article className="stat-card"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}
