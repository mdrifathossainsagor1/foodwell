import { getLocale } from '../../i18n'

const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export default function RestaurantReviewManagement({ report, loading, onRefresh }) {
  if (loading && !report) return <section className="owner-page"><div className="empty-state">Loading customer ratings and feedback…</div></section>
  if (!report) return <section className="owner-page"><div className="empty-state">Ratings are unavailable right now.<button className="secondary-button" onClick={onRefresh}>Try again</button></div></section>
  const { summary, products, reviews } = report
  return (
    <section className="owner-page review-management">
      <div className="section-heading"><div><h2>Customer ratings & feedback</h2><p>Private feedback is visible only to you and the platform administrator.</p></div><button className="secondary-button" onClick={onRefresh}>Refresh ratings</button></div>
      <div className="review-summary-grid">
        <article><span>Overall rating</span><strong>{summary.average_rating ? `${summary.average_rating} / 5` : '—'}</strong><small>{summary.rating_count || 0} food and service ratings</small></article>
        <article><span>Restaurant service</span><strong>{summary.service_average ? `${summary.service_average} / 5` : '—'}</strong><small>{summary.review_count || 0} completed-order reviews</small></article>
        <article><span>Food items rated</span><strong>{products.length}</strong><small>Product quality from purchased orders</small></article>
      </div>
      <div className="section-heading review-subheading"><div><h2>Product performance</h2><p>Compare food ratings to understand what customers like most.</p></div></div>
      {products.length ? <div className="product-rating-list">{products.map((product) => <article key={product.product_id}><div><strong>{product.product_name}</strong><small>{product.rating_count} customer rating{product.rating_count === 1 ? '' : 's'}</small></div><b>{product.average_rating} / 5</b></article>)}</div> : <div className="empty-state">Product ratings will appear after customers review completed orders.</div>}
      <div className="section-heading review-subheading"><div><h2>Recent private feedback</h2><p>Customer advice and service ratings.</p></div></div>
      {reviews.length ? <div className="private-review-list">{reviews.map((review) => <article key={review.id}>
        <header><div><strong>{review.customer_name}</strong><small>{review.customer_phone} · {displayDate(review.created_at)}</small></div><b>{review.service_rating} / 5 service</b></header>
        <p>{review.note || 'No note provided.'}</p>
        {!!review.products.length && <div className="private-review-products">{review.products.map((product) => <span key={`${review.id}-${product.name}`}>{product.name}: {product.rating} / 5</span>)}</div>}
      </article>)}</div> : <div className="empty-state">No customer feedback has been submitted yet.</div>}
    </section>
  )
}
