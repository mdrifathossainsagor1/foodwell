import { useState } from 'react'
import { getLocale } from '../../i18n'

const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export default function CustomerManagement({ customers, loading, error, onRetry, onBlock, onUnblock, busy }) {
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
