import { useState } from 'react'
import { Check, CreditCard } from 'lucide-react'
import { getLocale } from '../../i18n'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export default function SubscriptionPage({ restaurant, plans, paymentMethods, payments, onSubmit, busy }) {
  const [selectedPlanId, setSelectedPlanId] = useState(restaurant.plan_id || '')
  const [selectedMonths, setSelectedMonths] = useState(() => Number(new URLSearchParams(window.location.search).get('months')) === 12 ? 12 : 1)
  const [selectedMethodId, setSelectedMethodId] = useState(paymentMethods[0]?.id || '')
  const isActiveSubscription = restaurant.is_active && restaurant.subscription_status === 'active'
  const activeMethodId = paymentMethods.some((method) => method.id === selectedMethodId) ? selectedMethodId : paymentMethods[0]?.id || ''
  const currentPlan = plans.find((plan) => plan.id === restaurant.plan_id)
  const availablePlans = isActiveSubscription
    ? plans.filter((plan) => plan.id === restaurant.plan_id || Number(plan.monthly_price) > Number(restaurant.monthly_price || 0))
    : plans
  const activePlanId = availablePlans.some((plan) => plan.id === selectedPlanId)
    ? selectedPlanId
    : availablePlans.find((plan) => plan.id === restaurant.plan_id)?.id || availablePlans[0]?.id || ''
  const selectedPlan = availablePlans.find((plan) => plan.id === activePlanId)
  const selectedMethod = paymentMethods.find((method) => method.id === activeMethodId)
  const pendingPayment = payments.some((payment) => payment.status === 'pending')
  const monthlyAmount = isActiveSubscription && selectedPlan && selectedPlan.id !== restaurant.plan_id
    ? Number(selectedPlan.monthly_price) - Number(restaurant.monthly_price || 0)
    : Number(selectedPlan?.monthly_price || 0)
  const paidMonths = selectedMonths === 12 ? 10 : selectedMonths
  const amountDue = monthlyAmount * paidMonths
  const quotaDescription = (plan) => `${plan.max_products ? `${plan.max_products} products` : 'Unlimited products'} · ${plan.max_branches ? `${plan.max_branches} branches` : 'Unlimited branches'} · ${plan.max_staff ? `${plan.max_staff} staff` : 'Unlimited staff'} · ${plan.daily_order_limit ? `${Number(plan.daily_order_limit).toLocaleString(getLocale())} orders/day` : 'Unlimited orders'}`
  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>Subscription and payment</h2><p>Choose the selected plan, send payment to the displayed receiving number, then submit sender number and transaction ID. FoodWell activates paid features after the platform administrator verifies the transaction.</p></div></div>
      <div className="subscription-summary"><span className={`subscription-chip ${restaurant.subscription_status}`}>{restaurant.subscription_status}</span><strong>{currentPlan ? `${currentPlan.name} · ${money(currentPlan.monthly_price)}/month` : 'No plan assigned'}</strong><span>{currentPlan ? quotaDescription(currentPlan) : 'Plan quotas are set by the platform administrator.'}</span><span>{restaurant.subscription_expires_at ? `Expires ${displayDate(restaurant.subscription_expires_at)}` : 'No active subscription period'}</span></div>
      {!isActiveSubscription && <div className="notice-banner success">{restaurant.plan_id && restaurant.plan_id !== 'free'
        ? 'Your selected paid plan is reserved. Complete the payment details below; the store becomes public after payment verification.'
        : 'Your account starts on the Free plan. No trial is required; upgrade any time to increase your daily order capacity.'}</div>}
      {availablePlans.length ? (
        <form className="plan-request-form" onSubmit={onSubmit}>
          <label>Available plan<select name="planId" required value={activePlanId} onChange={(event) => setSelectedPlanId(event.target.value)}><option value="" disabled>Select a plan</option>{availablePlans.map((plan) => <option value={plan.id} key={plan.id}>{plan.name}{isActiveSubscription && plan.id === restaurant.plan_id ? ' · renew current plan' : isActiveSubscription ? ` · upgrade (+${money(Number(plan.monthly_price) - Number(restaurant.monthly_price || 0))}/month)` : ''} — {money(plan.monthly_price)} / month · {quotaDescription(plan)}</option>)}</select></label>
          <label>Subscription period<select name="months" value={selectedMonths} onChange={(event) => setSelectedMonths(Number(event.target.value))}><option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months · 2 Month Free</option></select></label>
          {Number(selectedPlan?.monthly_price) === 0 ? <div className="free-plan-action">
            {isActiveSubscription
              ? <div className="info-card"><strong>Your Free plan is active</strong><p>Upgrade to a paid plan when you need more daily orders or menu capacity.</p></div>
              : <><p className="subtle-copy">The Free plan has no subscription payment. Your store will be activated immediately.</p><button className="primary-button" disabled={busy || pendingPayment}><Check size={16} /> {busy ? 'Activating…' : 'Activate Free plan'}</button></>}
          </div> : <>
            <div className="subscription-amount-due" aria-live="polite">
              <span>Total to pay</span>
              <strong>{money(amountDue)}</strong>
            </div>
            {paymentMethods.length ? <>
              <label>Pay with<select name="paymentMethodId" required value={activeMethodId} onChange={(event) => setSelectedMethodId(event.target.value)}>{paymentMethods.map((method) => <option key={method.id} value={method.id}>{method.name}</option>)}</select></label>
              {selectedMethod && <div className="subscription-receiving-account"><span>Step 1 · Send exactly {money(amountDue)} to {selectedMethod.name}</span><strong>{selectedMethod.platform_receive_number}</strong><small>Step 2 · Enter the number you paid from and the transaction ID. Step 3 · Wait for admin verification; the selected plan activates after approval.</small></div>}
              <div className="subscription-charge-note">{selectedPlan?.id !== restaurant.plan_id && isActiveSubscription ? `Upgrade charge: (${money(selectedPlan?.monthly_price)} − ${money(restaurant.monthly_price)}) × ${paidMonths} paid month${paidMonths === 1 ? '' : 's'} = ${money(amountDue)}.` : `Subscription charge: ${money(selectedPlan?.monthly_price)}/month × ${paidMonths} paid month${paidMonths === 1 ? '' : 's'} = ${money(amountDue)}.`} {selectedMonths === 12 ? 'Two months are free; service is extended for 12 months.' : ''} Admin verification applies the selected plan.</div>
              <label>Number you paid from<input name="senderNumber" type="tel" required maxLength="40" placeholder="Your MFS sender number" /></label>
              <label>Transaction ID<input name="transactionId" required maxLength="100" placeholder="Enter the payment transaction ID" /></label>
              <label>Payment note (optional)<input name="note" maxLength="300" placeholder="Optional note for the administrator" /></label>
              {pendingPayment && <div className="notice-banner warning">A subscription payment is already waiting for verification.</div>}
              <button className="primary-button" disabled={busy || pendingPayment || !selectedPlan || !selectedMethod}><CreditCard size={16} /> {busy ? 'Sending…' : 'Submit payment for verification'}</button>
            </> : <div className="empty-state">The platform administrator has not configured a payment method yet.</div>}
          </>}
        </form>
      ) : <div className="empty-state">{plans.length ? 'No eligible renewal or upgrade plans are available. Contact the platform administrator.' : 'The platform administrator has not published a subscription plan yet.'}</div>}
      {!!payments.length && <div className="subscription-payment-history"><div className="section-heading"><div><h2>Subscription payment history</h2><p>Payment details and verification status.</p></div></div>{payments.map((payment) => <article className="subscription-payment-row" key={payment.id}><div><strong>{payment.plan_name} · {payment.months} month{payment.months === 1 ? '' : 's'}</strong><small>{payment.provider_name} · transaction {payment.transaction_id}</small><small>From {payment.sender_number} to {payment.receiver_number} · {displayDate(payment.created_at)}</small>{payment.review_note && <small>Admin note: {payment.review_note}</small>}</div><b>{money(payment.amount)}</b><span className={`subscription-chip ${payment.status === 'accepted' ? 'active' : payment.status === 'cancelled' ? 'expired' : ''}`}>{payment.status}</span></article>)}</div>}
    </section>
  )
}
