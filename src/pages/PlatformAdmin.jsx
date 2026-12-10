import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BarChart3, BookOpen, Check, CreditCard, ExternalLink, Gift, KeyRound, LayoutDashboard,
  LogOut, Plus, RefreshCw, Star, Store, Trash2, X,
} from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import ReportsPanel from '../components/ReportsPanel'
import StoreQrCard from '../components/StoreQrCard'
import { createPasswordCredential, derivePasswordProof } from '../passwordProof'
import { getLocale } from '../i18n'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium' }) : '—'

export default function PlatformAdmin({ request, user, onLogout, cloudflareRuntime, language, onChangeLanguage }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedSection = searchParams.get('section') || 'overview'
  const section = ['overview', 'restaurants', 'reviews', 'reports', 'plans', 'tutorials', 'payments', 'referrals', 'old-orders', 'security'].includes(requestedSection)
    ? requestedSection
    : 'overview'
  const setSection = (nextSection) => {
    if (nextSection === section) return
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('section', nextSection)
    setSearchParams(nextParams)
  }
  const [overview, setOverview] = useState(null)
  const [restaurants, setRestaurants] = useState([])
  const [plans, setPlans] = useState([])
  const [ratingData, setRatingData] = useState(null)
  const [referralData, setReferralData] = useState(null)
  const [paymentData, setPaymentData] = useState(null)
  const [report, setReport] = useState(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [oldOrderData, setOldOrderData] = useState(null)
  const [oldOrdersLoading, setOldOrdersLoading] = useState(false)
  const [selectedOrders, setSelectedOrders] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [overviewResult, restaurantResult, planResult] = await Promise.all([
        request('/api/admin/overview'),
        request('/api/admin/restaurants'),
        request('/api/admin/plans'),
      ])
      setError('')
      setOverview(overviewResult.overview)
      setRestaurants(restaurantResult.restaurants)
      setPlans(planResult.plans)
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [request])

  const loadReport = useCallback(async ({ startDate, endDate, page = 1 } = {}) => {
    setReportLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page) })
      if (startDate) params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)
      const result = await request(`/api/admin/reports?${params}`)
      setReport(result)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
      setNotice('')
    } finally {
      setReportLoading(false)
    }
  }, [request])

  const loadReferrals = useCallback(async () => {
    try {
      const result = await request('/api/admin/referrals')
      setReferralData(result)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [request])

  const loadPayments = useCallback(async () => {
    try {
      const result = await request('/api/admin/payments')
      setPaymentData(result)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [request])

  const loadReviews = useCallback(async () => {
    try {
      const result = await request('/api/admin/reviews')
      setRatingData(result)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [request])

  const loadOldOrders = useCallback(async () => {
    setOldOrdersLoading(true)
    try {
      const result = await request('/api/admin/old-orders')
      setOldOrderData(result)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setOldOrdersLoading(false)
    }
  }, [request])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) return loadData() })
    return () => { active = false }
  }, [loadData])

  useEffect(() => {
    let active = true
    if (section === 'reports') Promise.resolve().then(() => { if (active) return loadReport() })
    return () => { active = false }
  }, [section, loadReport])

  useEffect(() => {
    if (section === 'referrals') Promise.resolve().then(() => loadReferrals())
  }, [section, loadReferrals])

  useEffect(() => {
    if (section === 'payments') Promise.resolve().then(() => loadPayments())
  }, [section, loadPayments])

  useEffect(() => {
    if (section === 'old-orders') Promise.resolve().then(() => loadOldOrders())
  }, [section, loadOldOrders])

  useEffect(() => {
    if (section === 'reviews') Promise.resolve().then(() => loadReviews())
  }, [section, loadReviews])

  useEffect(() => {
    if (!['overview', 'restaurants'].includes(section)) return undefined
    let active = true
    const refreshTraffic = async () => {
      try {
        const result = await request('/api/admin/traffic')
        if (!active) return
        setOverview((current) => current ? { ...current, ...result.traffic } : current)
        const storesById = new Map(result.traffic.stores.map((store) => [store.id, store]))
        setRestaurants((current) => current.map((restaurant) => {
          const traffic = storesById.get(restaurant.id)
          return traffic ? {
            ...restaurant,
            views_today: traffic.viewsToday,
            live_visitors: traffic.liveVisitors,
            daily_order_limit: traffic.dailyOrderLimit,
            orders_today: traffic.ordersToday,
            order_limit_reached: Number(traffic.orderLimitReached),
          } : restaurant
        }))
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }
    refreshTraffic()
    const timer = window.setInterval(refreshTraffic, 20000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [request, section])

  const createPlan = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setError('')
    try {
      const formData = new FormData(form)
      await request('/api/admin/plans', {
        method: 'POST',
        body: {
          name: formData.get('name'),
          description: formData.get('description'),
          monthlyPrice: Number(formData.get('monthlyPrice')),
          maxProducts: Number(formData.get('maxProducts')),
          maxBranches: Number(formData.get('maxBranches')),
          maxStaff: Number(formData.get('maxStaff')),
          dailyOrderLimit: Number(formData.get('dailyOrderLimit')),
        },
      })
      form.reset()
      setNotice('Monthly plan created.')
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const createReferral = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    setBusy(true)
    setError('')
    try {
      await request('/api/admin/referrals', {
        method: 'POST',
        body: {
          referrerName: formData.get('referrerName'),
          referrerContact: formData.get('referrerContact'),
          code: formData.get('code'),
          monthlyCommission: Number(formData.get('monthlyCommission')),
        },
      })
      form.reset()
      setNotice('Referral code created.')
      await loadReferrals()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const updateReferral = async (referral, updates) => {
    setBusy(true)
    setError('')
    try {
      await request(`/api/admin/referrals/${referral.id}`, { method: 'PATCH', body: updates })
      setNotice(`Referral code ${referral.code} updated. Existing stores keep their original commission rate.`)
      await loadReferrals()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const updateCommission = async (commission, updates) => {
    setBusy(true)
    setError('')
    try {
      await request(`/api/admin/referral-commissions/${commission.id}`, { method: 'PATCH', body: updates })
      setNotice(`Commission for ${commission.restaurant_name} updated.`)
      await loadReferrals()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const createPaymentMethod = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    setBusy(true)
    setError('')
    try {
      await request('/api/admin/payment-methods', {
        method: 'POST',
        body: { name: formData.get('name'), receiveNumber: formData.get('receiveNumber') },
      })
      form.reset()
      setNotice('Platform payment method added.')
      await loadPayments()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const updatePaymentMethod = async (method, updates) => {
    setBusy(true)
    setError('')
    try {
      await request(`/api/admin/payment-methods/${method.id}`, { method: 'PATCH', body: updates })
      setNotice(`${method.name} payment settings saved.`)
      await loadPayments()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const reviewSubscriptionPayment = async (payment, action, reviewNote) => {
    setBusy(true)
    setError('')
    try {
      await request(`/api/admin/subscription-payments/${payment.id}`, {
        method: 'PATCH',
        body: { action, reviewNote },
      })
      setNotice(`${payment.restaurant_name}: subscription payment ${action === 'accept' ? 'verified' : 'cancelled'}.`)
      await Promise.all([loadPayments(), loadData()])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const updatePlan = async (plan, updates) => {
    try {
      await request(`/api/admin/plans/${plan.id}`, {
        method: 'PATCH',
        body: {
          name: updates.name ?? plan.name,
          description: updates.description ?? plan.description,
          monthlyPrice: updates.monthlyPrice ?? plan.monthly_price,
          maxProducts: updates.maxProducts ?? plan.max_products,
          maxBranches: updates.maxBranches ?? plan.max_branches,
          maxStaff: updates.maxStaff ?? plan.max_staff,
          dailyOrderLimit: updates.dailyOrderLimit ?? plan.daily_order_limit,
          isActive: updates.isActive ?? Boolean(plan.is_active),
        },
      })
      setNotice('Plan updated.')
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const reviewSubscription = async (restaurant, action, form) => {
    const formData = new FormData(form)
    setBusy(true)
    setError('')
    try {
      await request(`/api/admin/restaurants/${restaurant.id}/subscription`, {
        method: 'PATCH',
        body: {
          action,
          note: formData.get('note') || '',
        },
      })
      setNotice(`${restaurant.name}: subscription ${action} successful.`)
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteRestaurant = async (restaurant) => {
    const confirmationMessage = getLocale() === 'bn-BD'
      ? `${restaurant.name} এবং এর সব তথ্য স্থায়ীভাবে মুছতে স্টোরের ঠিকানা "${restaurant.slug}" লিখুন।`
      : `Permanently delete ${restaurant.name} and all its data? Type the store address "${restaurant.slug}" to confirm.`
    const confirmation = window.prompt(confirmationMessage)
    if (confirmation !== restaurant.slug) return
    setBusy(true)
    setError('')
    try {
      await request(`/api/admin/restaurants/${restaurant.id}`, { method: 'DELETE' })
      setNotice(`${restaurant.name} and its associated data were permanently deleted.`)
      await loadData()
      if (ratingData) await loadReviews()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const openOrders = async (restaurant) => {
    try {
      const result = await request(`/api/admin/restaurants/${restaurant.id}/orders`)
      setSelectedOrders({ restaurant, orders: result.orders })
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const deleteOldOrder = async (order) => {
    const orderLabel = order.daily_serial == null ? `Order #${order.order_number}` : `Serial #${order.daily_serial}`
    if (!window.confirm(`Permanently delete ${orderLabel} for ${order.restaurant_name}? Only order history older than 30 days can be deleted.`)) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request(`/api/admin/old-orders/${order.id}`, { method: 'DELETE' })
      setNotice(`${orderLabel} was permanently deleted.`)
      await Promise.all([loadOldOrders(), loadData()])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const purgeOldOrders = async () => {
    const count = Number(oldOrderData?.count || 0)
    if (!count || !window.confirm(`Permanently delete all ${count} order history records older than 30 days? Customer accounts and subscription/referral records will be retained.`)) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await request('/api/admin/old-orders/purge', { method: 'POST' })
      setNotice(`${result.deleted} expired order history record${result.deleted === 1 ? '' : 's'} permanently deleted.`)
      await Promise.all([loadOldOrders(), loadData()])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const currentPassword = formData.get('currentPassword')
    const newPassword = formData.get('newPassword')
    if (newPassword !== formData.get('confirmPassword')) {
      setError('The new passwords do not match.')
      return
    }
    if (newPassword === currentPassword) {
      setError('Choose a new password that is different from the current password.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      let body = { currentPassword, newPassword }
      if (cloudflareRuntime) {
        const { salt } = await request('/api/auth/credential')
        const newCredential = await createPasswordCredential(newPassword)
        body = {
          currentPasswordSalt: salt,
          currentPasswordProof: await derivePasswordProof(currentPassword, salt),
          newPasswordLength: newPassword.length,
          newPasswordSalt: newCredential.passwordSalt,
          newPasswordProof: newCredential.passwordProof,
        }
      }
      await request('/api/admin/account/password', {
        method: 'PATCH',
        body,
      })
      form.reset()
      setNotice('Password changed. Other platform-admin sessions have been signed out.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  if (!overview) {
    return <main className="loading-view">{error || 'Loading platform administration…'}{error && <button className="secondary-button" onClick={loadData}>Try again</button>}</main>
  }

  return (
    <div className="workspace">
      <aside className="workspace-sidebar admin-sidebar">
        <div className="workspace-brand"><BrandLogo className="admin-brand-mark" /><span><strong>FoodWell</strong><small>PLATFORM ADMIN</small></span></div>
        <div className="workspace-restaurant"><BrandLogo className="workspace-logo-fallback" /><span><strong>All restaurants</strong><small>Platform overview</small></span></div>
        <nav className="workspace-nav" aria-label="Platform administration">
          <button className={section === 'overview' ? 'selected' : ''} aria-label="Overview" title="Overview" onClick={() => setSection('overview')}><LayoutDashboard size={18} /><span>Overview</span></button>
          <button className={section === 'restaurants' ? 'selected' : ''} aria-label="Restaurants" title="Restaurants" onClick={() => setSection('restaurants')}><Store size={18} /><span>Restaurants</span>{overview.pendingSubscriptions > 0 && <b className="nav-count">{overview.pendingSubscriptions}</b>}</button>
          <button className={section === 'reviews' ? 'selected' : ''} aria-label="Ratings and feedback" title="Ratings and feedback" onClick={() => setSection('reviews')}><Star size={18} /><span>Ratings</span></button>
          <button className={section === 'reports' ? 'selected' : ''} aria-label="Reports" title="Reports" onClick={() => { setSection('reports'); setError(''); setNotice('') }}><BarChart3 size={18} /><span>Reports</span></button>
          <button className={section === 'plans' ? 'selected' : ''} aria-label="Subscription plans" title="Subscription plans" onClick={() => setSection('plans')}><CreditCard size={18} /><span>Subscription plans</span></button>
          <button className={section === 'tutorials' ? 'selected' : ''} aria-label="Tutorials and help" title="Tutorials and help" onClick={() => setSection('tutorials')}><BookOpen size={18} /><span>Tutorials & help</span></button>
          <button className={section === 'payments' ? 'selected' : ''} aria-label="Payment verification" title="Payment verification" onClick={() => { setSection('payments'); setError(''); setNotice('') }}><CreditCard size={18} /><span>Payments</span></button>
          <button className={section === 'referrals' ? 'selected' : ''} aria-label="Referrals" title="Referrals" onClick={() => { setSection('referrals'); setError(''); setNotice('') }}><Gift size={18} /><span>Referrals</span></button>
          <button className={section === 'old-orders' ? 'selected' : ''} aria-label="Order retention" title="Order retention" onClick={() => { setSection('old-orders'); setError(''); setNotice('') }}><Trash2 size={18} /><span>Order history</span></button>
          <button className={section === 'security' ? 'selected' : ''} aria-label="Security" title="Security" onClick={() => setSection('security')}><KeyRound size={18} /><span>Security</span></button>
        </nav>
        <button className="workspace-logout" aria-label="Sign out" title="Sign out" onClick={onLogout}><LogOut size={17} /> Sign out <small>{user.name}</small></button>
      </aside>

      <main className="workspace-main">
        <header className="workspace-header"><div><span className="eyebrow">PLATFORM ADMINISTRATION</span><h1>{section === 'overview' ? 'Overview' : section === 'restaurants' ? 'Restaurants' : section === 'reviews' ? 'Ratings & feedback' : section === 'reports' ? 'Reports' : section === 'security' ? 'Security' : section === 'referrals' ? 'Referrals' : section === 'payments' ? 'Payment verification' : section === 'tutorials' ? 'Tutorials & help' : section === 'old-orders' ? 'Order retention' : 'Subscription plans'}</h1></div><button className="secondary-button workspace-header-action" aria-label="Refresh data" title="Refresh data" onClick={section === 'reports' ? () => loadReport(report?.range ? { ...report.range, page: report.pagination.page } : {}) : section === 'referrals' ? loadReferrals : section === 'reviews' ? loadReviews : section === 'payments' ? loadPayments : section === 'old-orders' ? loadOldOrders : loadData}><RefreshCw size={15} /><span>Refresh data</span></button></header>
        {(error || notice) && <div className={error ? 'notice-banner error' : 'notice-banner success'} role={error ? 'alert' : 'status'}>{error || notice}<button onClick={() => { setError(''); setNotice('') }} aria-label="Dismiss"><X size={15} /></button></div>}
        {section === 'overview' && <AdminOverview overview={overview} restaurants={restaurants} setSection={setSection} />}
        {section === 'restaurants' && <RestaurantManagement restaurants={restaurants} review={reviewSubscription} openOrders={openOrders} onDelete={deleteRestaurant} busy={busy} />}
        {section === 'reviews' && <PlatformReviewManagement data={ratingData} onRefresh={loadReviews} />}
        {section === 'reports' && (report
          ? <ReportsPanel
            report={report}
            loading={reportLoading}
            platform
            onFilter={(startDate, endDate) => loadReport({ startDate, endDate, page: 1 })}
            onPage={(page) => loadReport({ ...report.range, page })}
          />
          : <section className="owner-page"><div className="empty-state">Full platform reports are loading…{error && <button className="secondary-button" onClick={() => loadReport()}>Try again</button>}</div></section>)}
        {section === 'plans' && <PlanManagement plans={plans} onCreate={createPlan} onUpdate={updatePlan} busy={busy} />}
        {section === 'tutorials' && <TutorialManagement request={request} />}
        {section === 'payments' && <PaymentManagement data={paymentData} onCreate={createPaymentMethod} onUpdate={updatePaymentMethod} onReview={reviewSubscriptionPayment} busy={busy} onRefresh={loadPayments} />}
        {section === 'referrals' && <ReferralManagement data={referralData} onCreate={createReferral} onUpdate={updateReferral} onUpdateCommission={updateCommission} busy={busy} onRefresh={loadReferrals} />}
        {section === 'old-orders' && <OrderRetentionManagement data={oldOrderData} loading={oldOrdersLoading} busy={busy} onDelete={deleteOldOrder} onPurge={purgeOldOrders} onRefresh={loadOldOrders} />}
        {section === 'security' && <>
          <div className="language-settings-card"><div><strong>Language</strong><small>Choose the language used across FoodWell on this device.</small></div><LanguageControl language={language} onChange={onChangeLanguage} /></div>
          <AdminSecurity onSubmit={changePassword} busy={busy} />
        </>}
      </main>

      {selectedOrders && <RestaurantOrdersModal record={selectedOrders} onClose={() => setSelectedOrders(null)} />}
    </div>
  )
}

function OrderRetentionManagement({ data, loading, busy, onDelete, onPurge, onRefresh }) {
  if (!data) return <section className="owner-page"><div className="empty-state">Expired order history is loading…{!loading && <button className="secondary-button" onClick={onRefresh}>Try again</button>}</div></section>

  return (
    <section className="owner-page">
      <div className="notice-banner warning order-retention-notice">
        Orders older than 30 days are automatically purged hourly. Deletion permanently removes order records, their items, and attached payment proofs. Customer accounts and all restaurant, subscription, referral, and commission records are retained.
      </div>
      <div className="section-heading order-retention-heading">
        <div><h2>{Number(data.count).toLocaleString(getLocale())} expired order{Number(data.count) === 1 ? '' : 's'}</h2><p>Eligible for permanent deletion since before {displayDate(data.cutoff)}.</p></div>
        <button className="text-danger" disabled={busy || loading || !data.count} onClick={onPurge}><Trash2 size={14} /> Delete all expired orders</button>
      </div>
      {data.orders.length ? <div className="expired-order-list">
        {data.orders.map((order) => (
          <article className="expired-order-card" key={order.id}>
            <div className="expired-order-details">
              <strong>{order.restaurant_name || 'Restaurant'} · {order.daily_serial == null ? `Order #${order.order_number}` : `Serial #${order.daily_serial} · Order #${order.order_number}`}</strong>
              <span>{order.customer_name || 'Customer'} · {order.customer_phone || 'No phone'} · {displayDate(order.created_at)}</span>
              <small>{order.status} · {order.payment_status} · {money(order.total)}</small>
            </div>
            <button className="text-danger small-button" disabled={busy || loading} onClick={() => onDelete(order)}><Trash2 size={13} /> Delete permanently</button>
          </article>
        ))}
        {data.hasMore && <p className="expired-order-more">Showing the 100 oldest records. “Delete all expired orders” applies to all {Number(data.count).toLocaleString(getLocale())} eligible records.</p>}
      </div> : <div className="empty-state">No order history is older than 30 days.</div>}
    </section>
  )
}

function AdminSecurity({ onSubmit, busy }) {
  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>Change administrator password</h2><p>Use your current password to set a new password. It must be at least 16 characters.</p></div></div>
      <form className="admin-security-form" onSubmit={onSubmit}>
        <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required maxLength="128" /></label>
        <label>New password<input name="newPassword" type="password" autoComplete="new-password" required minLength="16" maxLength="128" /></label>
        <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" required minLength="16" maxLength="128" /></label>
        <button className="primary-button" disabled={busy}>Change password</button>
      </form>
    </section>
  )
}

function AdminOverview({ overview, restaurants, setSection }) {
  return (
    <section className="owner-page">
      <div className="stats-grid">
        <AdminStat label="Restaurants" value={overview.restaurants} note="Registered business accounts" />
        <AdminStat label="Active stores" value={overview.activeRestaurants} note="Current paid subscription" />
        <AdminStat label="Pending approvals" value={overview.pendingSubscriptions} note="Manual subscription review" />
        <AdminStat label="Recorded revenue" value={money(overview.revenue)} note={`${overview.orders} recorded orders across stores`} />
      </div>
      <div className="traffic-grid">
        <AdminStat label="Store views today" value={overview.viewsToday || 0} note="Across all stores · Bangladesh time" />
        <AdminStat label="Live visitors" value={overview.liveVisitors || 0} note="Active in the last minute" />
        <AdminStat label="Stores at order limit" value={overview.storesAtOrderLimit || 0} note="Online ordering paused for today" />
      </div>
      <div className="section-heading"><div><h2>Latest restaurant accounts</h2><p>Review the newest store applications and subscription requests.</p></div><button className="secondary-button" onClick={() => setSection('restaurants')}>Manage all</button></div>
      <RestaurantTable restaurants={restaurants.slice(0, 6)} review={() => {}} openOrders={() => setSection('restaurants')} compact />
    </section>
  )
}

function RestaurantManagement({ restaurants, review, openOrders, onDelete, busy }) {
  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>{restaurants.length} registered restaurant{restaurants.length === 1 ? '' : 's'}</h2><p>Business contact information, storefront status, subscriptions, sales and order history.</p></div></div>
      <RestaurantTable restaurants={restaurants} review={review} openOrders={openOrders} onDelete={onDelete} busy={busy} />
      {!restaurants.length && <div className="empty-state">No restaurant accounts have signed up yet.</div>}
    </section>
  )
}

function PaymentManagement({ data, onCreate, onUpdate, onReview, busy, onRefresh }) {
  if (!data) return <section className="owner-page"><div className="empty-state">Payment settings are loading…<button className="secondary-button" onClick={onRefresh}>Try again</button></div></section>
  const pendingPayments = data.subscriptionPayments.filter((payment) => payment.status === 'pending')
  return (
    <section className="owner-page payment-management">
      <div className="section-heading"><div><h2>Platform MFS accounts</h2><p>These are the receiving accounts shown to restaurant owners when they pay subscriptions.</p></div></div>
      <form className="provider-create-form" onSubmit={onCreate}>
        <label>Provider name<input name="name" required maxLength="40" placeholder="bKash, Nagad, Rocket…" /></label>
        <label>Platform receiving number<input name="receiveNumber" type="tel" required maxLength="40" placeholder="Number that receives subscription payments" /></label>
        <button className="primary-button" disabled={busy}><Plus size={15} /> Add payment method</button>
      </form>
      {data.methods.length ? <div className="provider-method-list">{data.methods.map((method) => <form className="provider-method-card" key={method.id} onSubmit={(event) => {
        event.preventDefault()
        const values = new FormData(event.currentTarget)
        onUpdate(method, {
          name: values.get('name'),
          receiveNumber: values.get('receiveNumber'),
          isActive: values.get('isActive') === 'on',
        })
      }}>
        <label>Provider<input name="name" required maxLength="40" defaultValue={method.name} /></label>
        <label>Platform receiving number<input name="receiveNumber" type="tel" required maxLength="40" defaultValue={method.platform_receive_number} /></label>
        <label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(method.is_active)} /> Active for subscriptions</label>
        <button className="secondary-button small-button" disabled={busy}>Save</button>
      </form>)}</div> : <div className="empty-state">No MFS payment method configured. Add one before accepting subscription payments.</div>}

      <div className="section-heading payment-review-heading"><div><h2>Subscription payment verification</h2><p>Each transaction can be accepted or cancelled only once.</p></div><span className="customer-count">{pendingPayments.length} pending</span></div>
      {pendingPayments.length ? <div className="subscription-review-list">{pendingPayments.map((payment) => <SubscriptionPaymentCard key={payment.id} payment={payment} onReview={onReview} busy={busy} />)}</div>
        : <div className="empty-state">No subscription payments are waiting for verification.</div>}
      {data.subscriptionPayments.some((payment) => payment.status !== 'pending') && <details className="payment-history-details">
        <summary>Reviewed payments</summary>
        <div className="subscription-review-list">{data.subscriptionPayments.filter((payment) => payment.status !== 'pending').map((payment) => <SubscriptionPaymentCard key={payment.id} payment={payment} onReview={onReview} busy={busy} readOnly />)}</div>
      </details>}
    </section>
  )
}

function SubscriptionPaymentCard({ payment, onReview, busy, readOnly = false }) {
  const [reviewNote, setReviewNote] = useState('')
  const submitReview = (action) => {
    if (action === 'cancel' && !window.confirm(`Cancel ${payment.restaurant_name}'s subscription payment request?`)) return
    onReview(payment, action, reviewNote)
  }
  return (
    <article className="subscription-review-card">
      <div className="subscription-review-title">
        <div><strong>{payment.restaurant_name}</strong><span>{payment.owner_name} · <a href={`mailto:${payment.owner_email}`}>{payment.owner_email}</a></span></div>
        <span className={`subscription-chip ${payment.status === 'accepted' ? 'active' : payment.status === 'cancelled' ? 'expired' : ''}`}>{payment.status}</span>
      </div>
      <div className="subscription-review-details">
        <span><b>Plan</b>{payment.plan_name} · {payment.months} month{payment.months === 1 ? '' : 's'}</span>
        <span><b>Amount</b>{money(payment.amount)}</span>
        <span><b>Provider / received at</b>{payment.provider_name} · {payment.receiver_number}</span>
        <span><b>Sender number</b>{payment.sender_number}</span>
        <span><b>Transaction ID</b><code>{payment.transaction_id}</code></span>
        <span><b>Submitted</b>{displayDate(payment.created_at)}</span>
        {payment.owner_note && <span><b>Owner note</b>{payment.owner_note}</span>}
        {payment.review_note && <span><b>Review note</b>{payment.review_note}</span>}
      </div>
      {!readOnly && <div className="subscription-review-actions">
        <label>Admin note<input value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} maxLength="300" placeholder="Optional verification note" /></label>
        <button className="primary-button small-button" disabled={busy} onClick={() => submitReview('accept')}><Check size={14} /> Verify & activate</button>
        <button className="secondary-button small-button" disabled={busy} onClick={() => submitReview('cancel')}>Cancel payment</button>
      </div>}
      {readOnly && <small className="subscription-review-date">Reviewed {displayDate(payment.reviewed_at)}</small>}
    </article>
  )
}

function RestaurantTable({ restaurants, review, openOrders, onDelete, busy, compact = false }) {
  if (!restaurants.length) return <div className="empty-state">No restaurants to show.</div>
  return (
    <div className="admin-restaurant-list">
      {restaurants.map((restaurant) => (
        <article className="admin-restaurant-card" key={restaurant.id}>
          <div className="admin-restaurant-heading">
            <div className="admin-restaurant-title"><span className="admin-restaurant-logo"><BrandLogo className="admin-restaurant-brand-fallback" />{restaurant.logo_path && <img src={restaurant.logo_path} alt="" />}</span><div><h3>{restaurant.name}</h3><span>{restaurant.owner_name} · <a href={`mailto:${restaurant.owner_email}`}>{restaurant.owner_email}</a></span></div></div>
            <span className={`subscription-chip ${restaurant.subscription_status}`}>{restaurant.subscription_status}</span>
          </div>
          <div className="admin-restaurant-details">
            <span><b>Store</b><a href={`/store/${restaurant.slug}`} target="_blank" rel="noreferrer">/store/{restaurant.slug} <ExternalLink size={12} /></a></span>
            <span><b>Contact phone</b>{restaurant.phone || '—'}</span>
            <span><b>Restaurant address</b>{restaurant.address || '—'}</span>
            <span><b>Store description</b>{restaurant.description || 'No description'}</span>
            <span><b>Plan</b>{restaurant.plan_name ? `${restaurant.plan_name} · ${money(restaurant.monthly_price)}/mo` : 'No plan assigned'}</span>
            <span><b>Customer rating</b>{restaurant.average_rating ? `${restaurant.average_rating} / 5 · ${restaurant.review_count || 0} reviews` : 'No ratings yet'}</span>
            <span><b>Referral</b>{restaurant.referral_code ? `${restaurant.referral_code} · ${restaurant.referrer_name} · ${money(restaurant.referral_commission_per_month)}/paid month` : 'Direct signup'}</span>
            <span><b>Expires</b>{displayDate(restaurant.subscription_expires_at)}</span>
            <span><b>Free trial</b>Disabled · free plan available</span>
            <span><b>Orders / sales</b>{restaurant.order_count} orders · {money(restaurant.revenue)}</span>
            <span><b>Traffic today</b>{restaurant.views_today || 0} views · {restaurant.live_visitors || 0} live</span>
            <span><b>Plan quotas</b>{restaurant.max_products ? `${restaurant.menu_count}/${restaurant.max_products} products` : `${restaurant.menu_count} products · Unlimited`} · {restaurant.daily_order_limit ? `${restaurant.orders_today || 0}/${restaurant.daily_order_limit} daily orders${restaurant.order_limit_reached ? ' · Limit reached' : ''}` : 'Unlimited daily orders'}</span>
            <span><b>Fulfillment</b>{restaurant.fulfillment_mode === 'pickup_only' ? 'Pickup only' : 'Pickup and delivery'}</span>
            <span><b>Customer prepayment</b>{restaurant.prepayment_required ? 'Required before online order' : 'Not required'}</span>
            <span><b>Tax rate / account</b>{restaurant.tax_rate}% · {restaurant.is_active ? 'Enabled' : 'Disabled'}</span>
            <span><b>Account created</b>{displayDate(restaurant.created_at)}</span>
            {!compact && <span><b>Subscription note</b>{restaurant.subscription_note || 'No payment note provided'}</span>}
          </div>
          {!compact && <div className="admin-store-tools"><StoreQrCard restaurant={restaurant} /></div>}
          <div className="admin-restaurant-actions">
            <button className="secondary-button small-button" onClick={() => openOrders(restaurant)}>{compact ? 'Manage account' : 'View orders'}</button>
            {!compact && <form id={`review-${restaurant.id}`} className="review-controls">
              <input name="note" maxLength="300" placeholder="Admin note / payment reference" aria-label={`Admin note for ${restaurant.name}`} />
              {restaurant.subscription_status === 'suspended' && <button type="button" className="secondary-button small-button" disabled={busy} onClick={(event) => review(restaurant, 'restore', event.currentTarget.form)}>Restore store</button>}
              <button type="button" className="secondary-button small-button" disabled={busy} onClick={(event) => review(restaurant, 'suspend', event.currentTarget.form)}>Suspend</button>
              {restaurant.subscription_status === 'pending' && <button type="button" className="text-danger" disabled={busy} onClick={(event) => review(restaurant, 'reject', event.currentTarget.form)}>Reject request</button>}
            </form>}
            {!compact && <button type="button" className="text-danger" disabled={busy} onClick={() => onDelete(restaurant)}><Trash2 size={14} /> Permanently delete store</button>}
          </div>
        </article>
      ))}
    </div>
  )
}

function PlatformReviewManagement({ data, onRefresh }) {
  if (!data) return <section className="owner-page"><div className="empty-state">Ratings and feedback are loading…<button className="secondary-button" onClick={onRefresh}>Try again</button></div></section>
  return (
    <section className="owner-page review-management">
      <div className="section-heading"><div><h2>Restaurant ratings</h2><p>Store scores combine service and purchased-food ratings. Feedback notes are private to platform administrators and the restaurant owner.</p></div></div>
      {data.stores.length ? <div className="platform-rating-list">{data.stores.map((store) => <article key={store.id}>
        <div><strong>{store.name}</strong><small>/{store.slug} · {store.owner_name}</small></div>
        <b>{store.average_rating ? `${store.average_rating} / 5` : '—'}</b>
        <span>{store.review_count} review{store.review_count === 1 ? '' : 's'}</span>
      </article>)}</div> : <div className="empty-state">No restaurant accounts to rate yet.</div>}
      <div className="section-heading review-subheading"><div><h2>Recent customer notes</h2><p>Notes are never displayed on public restaurant pages.</p></div></div>
      {data.reviews.length ? <div className="private-review-list">{data.reviews.map((review) => <article key={review.id}>
        <header><div><strong>{review.restaurant_name}</strong><small>{review.customer_name} · {displayDate(review.created_at)}</small></div><b>{review.service_rating} / 5 service</b></header>
        <p>{review.note || 'No note provided.'}</p>
      </article>)}</div> : <div className="empty-state">No customer feedback has been submitted yet.</div>}
    </section>
  )
}

function ReferralManagement({ data, onCreate, onUpdate, onUpdateCommission, busy, onRefresh }) {
  if (!data) return <section className="owner-page"><div className="empty-state">Referral data is loading…<button className="secondary-button" onClick={onRefresh}>Try again</button></div></section>
  const { referralCodes, referredStores, commissions } = data
  const accruedTotal = referralCodes.reduce((sum, referral) => sum + Number(referral.accrued_amount || 0), 0)
  const unpaidTotal = referralCodes.reduce((sum, referral) => sum + Number(referral.unpaid_amount || 0), 0)

  return (
    <section className="owner-page referral-management">
      <div className="section-heading">
        <div><h2>Referral codes and commissions</h2><p>Each code has a fixed BDT amount per paid subscription month. Rates are saved with the store when it signs up.</p></div>
      </div>
      <div className="stats-grid referral-stats">
        <AdminStat label="Referral codes" value={referralCodes.length} note="Active and inactive codes" />
        <AdminStat label="Referred stores" value={referredStores.length} note="Stores attributed to a code" />
        <AdminStat label="Total commission" value={money(accruedTotal)} note="Accrued on approved paid months" />
        <AdminStat label="Unpaid commission" value={money(unpaidTotal)} note="Outstanding referrer balance" />
      </div>

      <div className="section-heading"><div><h2>Create a referral code</h2><p>Only active codes can be used during restaurant signup.</p></div></div>
      <form className="referral-create-form" onSubmit={onCreate}>
        <label>Referrer name<input name="referrerName" required maxLength="100" placeholder="Partner or referrer name" /></label>
        <label>Referral code<input name="code" required minLength="3" maxLength="32" pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,31}" placeholder="PARTNER2026" /></label>
        <label>Contact details<input name="referrerContact" maxLength="120" placeholder="Phone or email (optional)" /></label>
        <label>Commission per paid month (৳)<input name="monthlyCommission" type="number" min="0" max="10000000" step="1" required placeholder="e.g. 300" /></label>
        <button className="primary-button" disabled={busy}><Plus size={16} /> Create code</button>
      </form>

      <div className="section-heading"><div><h2>Manage referrers</h2><p>Changing a commission rate only affects stores that sign up with that code later.</p></div></div>
      <div className="referral-code-list">
        {referralCodes.map((referral) => (
          <form className="referral-code-card" key={referral.id} onSubmit={(event) => {
            event.preventDefault()
            const formData = new FormData(event.currentTarget)
            onUpdate(referral, {
              referrerName: formData.get('referrerName'),
              referrerContact: formData.get('referrerContact'),
              monthlyCommission: Number(formData.get('monthlyCommission')),
              isActive: formData.has('isActive'),
            })
          }}>
            <div className="referral-code-heading"><div><strong>{referral.code}</strong><span>{referral.referred_store_count} referred store{Number(referral.referred_store_count) === 1 ? '' : 's'} · {referral.approved_months} paid month{Number(referral.approved_months) === 1 ? '' : 's'}</span></div><span className={`subscription-chip ${referral.is_active ? 'active' : 'expired'}`}>{referral.is_active ? 'active' : 'inactive'}</span></div>
            <div className="referral-code-fields">
              <label>Referrer<input name="referrerName" defaultValue={referral.referrer_name} required maxLength="100" /></label>
              <label>Contact<input name="referrerContact" defaultValue={referral.referrer_contact} maxLength="120" /></label>
              <label>৳ per paid month<input name="monthlyCommission" type="number" min="0" max="10000000" step="1" defaultValue={referral.monthly_commission} required /></label>
              <label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(referral.is_active)} /> Active for new signups</label>
            </div>
            <div className="referral-code-summary"><span>Total accrued <b>{money(referral.accrued_amount)}</b></span><span>Unpaid <b>{money(referral.unpaid_amount)}</b></span><span>Paid <b>{money(referral.paid_amount)}</b></span><button className="secondary-button small-button" disabled={busy}>Save changes</button></div>
          </form>
        ))}
        {!referralCodes.length && <div className="empty-state">No referral codes yet. Create one above to start tracking signups.</div>}
      </div>

      <div className="section-heading"><div><h2>Stores opened with a referral</h2><p>Referral attribution and the saved commission rate for each store.</p></div></div>
      <div className="referral-store-list">
        {referredStores.map((store) => (
          <article className="referral-store-card" key={store.restaurant_id}>
            <div><strong>{store.restaurant_name}</strong><span>{store.owner_name} · {store.owner_email}</span></div>
            <div><b>Code / referrer</b><span>{store.code} · {store.referrer_name}</span></div>
            <div><b>Commission rate</b><span>{money(store.commission_per_month)} / paid month</span></div>
            <div><b>Approved paid months</b><span>{store.approved_months}</span></div>
            <div><b>Commission earned</b><span>{money(store.accrued_amount)} · unpaid {money(store.unpaid_amount)}</span></div>
            <div><b>Store opened</b><span>{displayDate(store.referred_at)}</span></div>
          </article>
        ))}
        {!referredStores.length && <div className="empty-state">No stores have signed up with a referral code.</div>}
      </div>

      <div className="section-heading"><div><h2>Commission ledger</h2><p>Each approval records the exact number of paid months and commission accrued.</p></div></div>
      <div className="referral-commission-list">
        {commissions.map((commission) => (
          <form className="referral-commission-card" key={commission.id} onSubmit={(event) => {
            event.preventDefault()
            const formData = new FormData(event.currentTarget)
            onUpdateCommission(commission, {
              status: commission.status === 'paid' ? 'unpaid' : 'paid',
              payoutNote: formData.get('payoutNote'),
            })
          }}>
            <div className="referral-commission-info">
              <strong>{commission.restaurant_name}</strong>
              <span>{commission.code} · {commission.referrer_name} · {commission.months} month{Number(commission.months) === 1 ? '' : 's'} × {money(commission.commission_per_month)}</span>
              <small>{displayDate(commission.created_at)}{commission.paid_at ? ` · Paid ${displayDate(commission.paid_at)}` : ''}</small>
            </div>
            <strong className="referral-commission-amount">{money(commission.amount)}</strong>
            <span className={`subscription-chip ${commission.status === 'paid' ? 'active' : ''}`}>{commission.status}</span>
            <input name="payoutNote" maxLength="200" defaultValue={commission.payout_note} placeholder="Payout reference / note" aria-label={`Payout note for ${commission.restaurant_name}`} />
            <button className={commission.status === 'paid' ? 'secondary-button small-button' : 'primary-button small-button'} disabled={busy}>{commission.status === 'paid' ? 'Mark unpaid' : 'Mark paid'}</button>
          </form>
        ))}
        {!commissions.length && <div className="empty-state">No commission is due yet. Commission is added when a referred store's paid months are approved.</div>}
      </div>
    </section>
  )
}

function PlanManagement({ plans, onCreate, onUpdate, busy }) {
  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>Subscription plans</h2><p>Free trials are disabled. Publish or pause the ৳0 Free plan here; an unpublished Free plan blocks new restaurant signups. Plan limits control products, branches, active staff and daily orders, while store views stay unlimited. A limit of 0 means unlimited.</p></div></div>
      <form className="plan-create-form" onSubmit={onCreate}>
        <label>Plan name<input name="name" required maxLength="60" placeholder="Starter" /></label>
        <label>Monthly price (৳)<input name="monthlyPrice" type="number" min="0" max="10000000" step="1" required placeholder="e.g. 1500" /></label>
        <label>Maximum menu products<input name="maxProducts" type="number" min="0" max="10000000" step="1" defaultValue="0" required /><small>0 = unlimited</small></label>
        <label>Maximum active branches<input name="maxBranches" type="number" min="0" max="10000000" step="1" defaultValue="0" required /><small>0 = unlimited · includes the main branch</small></label>
        <label>Maximum active staff<input name="maxStaff" type="number" min="0" max="10000000" step="1" defaultValue="0" required /><small>0 = unlimited</small></label>
        <label>Daily order limit<input name="dailyOrderLimit" type="number" min="0" max="10000000" step="1" defaultValue="100" required /><small>0 = unlimited · Free plan starts at 100 orders per day</small></label>
        <label>Features / description<input name="description" maxLength="250" placeholder="Menu, POS, online store…" /></label>
        <button className="primary-button" disabled={busy}><Plus size={16} /> Create plan</button>
      </form>
      <div className="plan-admin-list">
        {plans.map((plan) => <PlanEditor key={plan.id} plan={plan} onUpdate={onUpdate} busy={busy} />)}
        {!plans.length && <div className="empty-state">Create a monthly plan. Restaurant owners can request activation after plans are published.</div>}
      </div>
    </section>
  )
}

function TutorialManagement({ request }) {
  const emptyDraft = { id: '', title: '', description: '', videoUrl: '', sortOrder: 0, isPublished: true }
  const [tutorials, setTutorials] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadTutorials = useCallback(() => request('/api/admin/tutorials')
    .then(({ tutorials: items }) => setTutorials(items || []))
    .catch((requestError) => setError(requestError.message)), [request])

  const refreshTutorials = useCallback(() => {
    setTutorials(null)
    setError('')
    return loadTutorials()
  }, [loadTutorials])

  useEffect(() => { loadTutorials() }, [loadTutorials])

  const save = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    const body = {
      title: draft.title,
      description: draft.description,
      videoUrl: draft.videoUrl,
      sortOrder: Number(draft.sortOrder),
      isPublished: Boolean(draft.isPublished),
    }
    try {
      await request(draft.id ? `/api/admin/tutorials/${draft.id}` : '/api/admin/tutorials', {
        method: draft.id ? 'PATCH' : 'POST',
        body,
      })
      setDraft(emptyDraft)
      setNotice(draft.id ? 'Tutorial updated.' : 'Tutorial added and published.')
      await refreshTutorials()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (tutorial) => {
    if (!window.confirm(`Delete “${tutorial.title}”?`)) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request(`/api/admin/tutorials/${tutorial.id}`, { method: 'DELETE' })
      setNotice('Tutorial deleted.')
      if (draft.id === tutorial.id) setDraft(emptyDraft)
      await refreshTutorials()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>Manage tutorial and help videos</h2><p>Add a heading, short description and YouTube video link. Published entries appear on the public Tutorial / Help page.</p></div><a className="secondary-button" href="/tutorial" target="_blank" rel="noreferrer">Preview public page <ExternalLink size={14} /></a></div>
      {(error || notice) && <div className={`notice-banner ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>{error || notice}</div>}
      <form className="tutorial-editor" onSubmit={save}>
        <h3>{draft.id ? 'Edit tutorial' : 'Add tutorial'}</h3>
        <label>Title<input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} maxLength="120" required /></label>
        <label>Description<textarea value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} maxLength="1000" rows="3" /></label>
        <label>YouTube video URL<input type="url" value={draft.videoUrl} onChange={(event) => setDraft((current) => ({ ...current, videoUrl: event.target.value }))} placeholder="https://youtu.be/..." maxLength="500" required /></label>
        <div className="form-columns">
          <label>Display order<input type="number" min="0" max="10000000" value={draft.sortOrder} onChange={(event) => setDraft((current) => ({ ...current, sortOrder: event.target.value }))} /></label>
          <label className="checkbox-label"><input type="checkbox" checked={draft.isPublished} onChange={(event) => setDraft((current) => ({ ...current, isPublished: event.target.checked }))} /> Published on help page</label>
        </div>
        <div className="modal-buttons"><button type="button" className="secondary-button" disabled={busy || !draft.id} onClick={() => setDraft(emptyDraft)}>Cancel edit</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : draft.id ? 'Save tutorial' : 'Add tutorial'}</button></div>
      </form>
      <div className="tutorial-admin-list">
        <div className="section-heading"><div><h2>Help content</h2><p>{tutorials?.length || 0} tutorial{tutorials?.length === 1 ? '' : 's'} configured</p></div><button className="secondary-button" onClick={refreshTutorials} disabled={!tutorials}>Refresh list</button></div>
        {!tutorials && !error && <div className="empty-state">Loading help content…</div>}
        {tutorials?.map((tutorial) => <article className="tutorial-admin-card" key={tutorial.id}>
          <div><strong>{tutorial.title}</strong><p>{tutorial.description || 'No description'}</p><small>{tutorial.video_url}</small></div>
          <span className={`subscription-chip ${tutorial.is_published ? 'active' : 'expired'}`}>{tutorial.is_published ? 'Published' : 'Draft'}</span>
          <div><button className="secondary-button small-button" disabled={busy} onClick={() => setDraft({
            id: tutorial.id,
            title: tutorial.title,
            description: tutorial.description,
            videoUrl: tutorial.video_url,
            sortOrder: tutorial.sort_order,
            isPublished: Boolean(tutorial.is_published),
          })}>Edit</button><button className="text-danger" disabled={busy} onClick={() => remove(tutorial)}>Delete</button></div>
        </article>)}
        {tutorials && !tutorials.length && <div className="empty-state">No tutorials yet. Add the first help video above.</div>}
      </div>
    </section>
  )
}

function PlanEditor({ plan, onUpdate, busy }) {
  const [name, setName] = useState(plan.name)
  const [description, setDescription] = useState(plan.description)
  const [price, setPrice] = useState(String(plan.monthly_price))
  const [maxProducts, setMaxProducts] = useState(String(plan.max_products || 0))
  const [maxBranches, setMaxBranches] = useState(String(plan.max_branches || 0))
  const [maxStaff, setMaxStaff] = useState(String(plan.max_staff || 0))
  const [dailyOrderLimit, setDailyOrderLimit] = useState(String(plan.daily_order_limit || 0))
  const [active, setActive] = useState(Boolean(plan.is_active))
  return (
    <form className="plan-editor" onSubmit={(event) => { event.preventDefault(); onUpdate(plan, { name, description, monthlyPrice: Number(price), maxProducts: Number(maxProducts), maxBranches: Number(maxBranches), maxStaff: Number(maxStaff), dailyOrderLimit: Number(dailyOrderLimit), isActive: active }) }}>
      <label>Plan name<input value={name} onChange={(event) => setName(event.target.value)} maxLength="60" required /></label>
      <label>Monthly price<input type="number" min="0" max="10000000" step="1" value={price} onChange={(event) => setPrice(event.target.value)} required /></label>
      <label>Max products<input type="number" min="0" max="10000000" step="1" value={maxProducts} onChange={(event) => setMaxProducts(event.target.value)} required /></label>
      <label>Max active branches<input type="number" min="0" max="10000000" step="1" value={maxBranches} onChange={(event) => setMaxBranches(event.target.value)} required /></label>
      <label>Max active staff<input type="number" min="0" max="10000000" step="1" value={maxStaff} onChange={(event) => setMaxStaff(event.target.value)} required /></label>
      <label>Orders / day<input type="number" min="0" max="10000000" step="1" value={dailyOrderLimit} onChange={(event) => setDailyOrderLimit(event.target.value)} required /></label>
      <label>Description<input value={description} onChange={(event) => setDescription(event.target.value)} maxLength="250" /></label>
      <label className="checkbox-label"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Published</label>
      <button className="secondary-button" disabled={busy}><Check size={15} /> Save plan</button>
    </form>
  )
}

function RestaurantOrdersModal({ record, onClose }) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section className="edit-modal admin-orders-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="section-heading"><div><span className="eyebrow">PLATFORM ADMIN</span><h2>{record.restaurant.name} orders</h2></div><button className="icon-button" onClick={onClose} aria-label="Close orders"><X size={18} /></button></div>
        {record.orders.length ? record.orders.map((order) => <article className="admin-order-line" key={order.id}><div><strong>Serial #{order.daily_serial ?? order.order_number} · Order #{order.order_number} · {money(order.total)}</strong><span>{order.customer_name || 'Customer'} · {order.customer_phone || '—'} · {displayDate(order.created_at)}</span></div><span>{order.source} · {order.fulfillment_type} · {order.status} · {order.payment_status} · {order.payment_method || 'No payment method'}</span><small>{order.items.map((item) => `${item.item_name} × ${item.quantity}`).join(', ')}</small>{order.requires_prepayment ? <small>Transaction {order.payment_reference || '—'} · From {order.payment_sender_number || '—'} · To {order.payment_receiver_number || '—'}{order.payment_proof_path && <> · <a href={`/api/admin/restaurants/${record.restaurant.id}/orders/${order.id}/payment-proof`} target="_blank" rel="noreferrer">Legacy proof</a></>}</small> : null}</article>) : <div className="empty-state">No orders for this restaurant.</div>}
      </section>
    </div>
  )
}

function AdminStat({ label, value, note }) {
  return <article className="stat-card"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

